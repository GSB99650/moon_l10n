///|
test "prepared source owns a deep snapshot" {
  let msgs : Array[Json] = ["hello {name}"]
  let obj : Map[String, Json] = { "k": Json::array(msgs) }
  let plan = @moon_l10n.prepare(Json::object(obj))
  msgs[0] = Json::string("changed")
  obj["added"] = Json::string("new")
  let r = plan.audit({ "k": ["text"] })
  assert_true(r.errors == 1 && r.warnings == 0)
  inspect(r.issues[0].expected, content="{name}")
}

///|
test "prepared plan handles missing subtree followed by new siblings" {
  let src : Json = { "nested": { "x": "{a}", "y": "Y" } }
  let plan = @moon_l10n.prepare(src)
  assert_true(plan.audit({}).errors == 1)
  let b : Json = { "nested": { "x": "{n}", "y": "Y", "x/y": true } }
  assert_true(plan.audit(b).issues == @moon_l10n.audit(src, b).issues)
  assert_true(plan.audit(src).issues.is_empty())
}

///|
test "keys that collide without pointer escaping stay independent" {
  let base : Json = { "a/b": { "x": "a" }, "a": { "b": { "y": "b" } } }
  let plan = @moon_l10n.prepare(base)
  assert_true(plan.audit(base).issues.is_empty())
  let r = plan.audit({ "a/b": {}, "a": { "b": {} } })
  assert_true(r.errors == 2)
  assert_true(r.issues.map(fn(i) { i.path }).contains("/a~1b/x"))
}

///|
test "prepared history cannot leak into another target" {
  let plan = @moon_l10n.prepare({ "a": "30 days" })
  let dst : Json = { "a": "7 天" }
  let prev : (Json, Json) = ({ "a": "7 days" }, dst)
  assert_true(plan.audit(dst, previous=prev).warnings == 1)
  assert_true(plan.audit(dst).warnings == 0)
}

///|
test "ordered extras are stable when input order changes" {
  let plan = @moon_l10n.prepare({ "a": "x" })
  let x = plan.audit({ "c": 0, "b": 1 })
  let y = plan.audit({ "b": 1, "c": 0 })
  assert_true(x.issues == y.issues && x.warnings == 2 && y.errors == 1)
}
