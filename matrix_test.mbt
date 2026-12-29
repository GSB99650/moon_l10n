///|
/// Wrap the same leaf in an independently specified object/array path.
/// Expected pointers are literals, never encoded with production helpers.
fn wrap_leaf(key : String, shape : Int32, leaf : Json) -> Json {
  let value : Json = match shape {
    0 => leaf
    1 => [leaf]
    2 => { "0": leaf }
    3 => [true, { "": leaf }]
    4 => { "x/y": [0, leaf] }
    _ => [null, false, [{ "~1": leaf }]]
  }
  let map : Map[String, Json] = Map([])
  map[key] = value
  Json::object(map)
}

///|
/// 8 keys × 6 container shapes × 7 single changes. Each case has one
/// predeclared outcome; neither the direct nor prepared API is the oracle.
test "single-change matrix checks pointers, severity and history" {
  let keys = [
    ("", "/"),
    ("0", "/0"),
    ("user.name", "/user.name"),
    ("/", "/~1"),
    ("~/", "/~0~1"),
    ("~1", "/~01"),
    ("登录🌙", "/登录🌙"),
    ("a\"b", "/a\"b"),
  ]
  let suffixes = ["", "/0", "/0", "/1/", "/x~1y/1", "/2/0/~01"]
  let source : Json = { "n": "30 days for {name}" }
  let target : Json = { "n": "{name} 试用 7 天" }
  let old_source : Json = { "n": "7 days for {name}" }
  let cases : Array[(Json, String, Int32)] = [
    ({}, "missing", 1),
    ({ "n": false }, "type", 1),
    ({ "n": "　" }, "empty", 1),
    ({ "n": "{user} 试用 7 天" }, "placeholder", 1),
    ({ "n": "{name} 试用 30 天", "more": true }, "extra", 0),
    (target, "stale", 0),
    ({ "n": "{name} 试用 30 天" }, "", 0),
  ]
  for (key, prefix) in keys {
    for shape, suffix in suffixes {
      let src = wrap_leaf(key, shape, source)
      let prepared = @moon_l10n.prepare(src)
      let previous = (
        wrap_leaf(key, shape, old_source),
        wrap_leaf(key, shape, target),
      )
      for (value, code, errors) in cases {
        let dst = wrap_leaf(key, shape, value)
        let path = prefix +
          suffix +
          (if code == "extra" { "/more" } else { "/n" })
        let expected = if code.is_empty() { [] } else { [code + ":" + path] }
        verify(src, dst, expected, errors, previous~)
        let r = prepared.audit(dst, previous~)
        assert_true(r.issues.map(fn(i) { i.code + ":" + i.path }) == expected)
        assert_true(
          r.errors == errors && r.warnings == expected.length() - errors,
        )
        if code == "stale" {
          assert_true(prepared.audit(dst).issues.is_empty())
        }
      }
    }
  }
}
