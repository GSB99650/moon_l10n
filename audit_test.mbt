///|
/// Exercise the public API with parsed values; no production internals are used.
fn verify(
  a : Json,
  b : Json,
  want : Array[String],
  errors : Int32,
  previous? : (Json, Json),
) -> Unit raise {
  let report = @moon_l10n.audit(a, b, previous?)
  let got = report.issues.map(fn(i) { i.code + ":" + i.path })
  inspect(got.join(", "), content=want.join(", "))
  assert_true(report.errors == errors)
  assert_true(report.warnings == want.length() - errors)
}

///|
test "empty roots" {
  verify({}, {}, [], 0)
}

///|
test "translated string" {
  verify({ "a": "Hi" }, { "a": "您好" }, [], 0)
}

///|
test "renamed key" {
  verify({ "a": "A" }, { "b": "B" }, ["missing:/a", "extra:/b"], 1)
}

///|
test "missing subtree" {
  verify({ "a": { "b": "hi", "c": "hi" } }, {}, ["missing:/a"], 1)
}

///|
test "extra subtree" {
  verify({}, { "a": { "b": 0 } }, ["extra:/a"], 0)
}

///|
test "nested path" {
  verify(
    { "a": { "b": { "c": 1 } } },
    { "a": { "b": {} } },
    ["missing:/a/b/c"],
    1,
  )
}

///|
test "pointer escape" {
  verify({ "a~/b": { "": 0 } }, { "a~/b": {} }, ["missing:/a~0~1b/"], 1)
}

///|
test "dotted literal" {
  verify({ "a.b": 0 }, { "a": { "b": 0 } }, ["missing:/a.b", "extra:/a"], 1)
}

///|
test "numeric key" {
  verify({ "0": "yes" }, { "0": 1 }, ["type:/0"], 1)
}

///|
test "arrays short" {
  verify({ "a": [1, 2, 3] }, { "a": [1] }, ["missing:/a/1", "missing:/a/2"], 2)
}

///|
test "arrays long" {
  verify({ "a": [] }, { "a": [{}] }, ["extra:/a/0"], 0)
}

///|
test "array of objects" {
  verify({ "a": [{ "x": "ok" }] }, { "a": [{ "x": " " }] }, ["empty:/a/0/x"], 1)
}

///|
test "blank wins over tokens" {
  verify({ "a": "{name}" }, { "a": "\t " }, ["empty:/a"], 1)
}

///|
test "both blank" {
  verify({ "a": "" }, { "a": " " }, [], 0)
}

///|
test "bool values" {
  verify({ "a": true }, { "a": false }, [], 0)
}

///|
test "null vs string" {
  verify({ "a": null }, { "a": "null" }, ["type:/a"], 1)
}

///|
test "container mismatch" {
  verify({ "x": { "a": 1 } }, { "x": [] }, ["type:/x"], 1)
}

///|
test "order independent" {
  verify(
    { "z": 0, "a": 0 },
    { "t": 0, "f": 0 },
    ["missing:/a", "missing:/z", "extra:/f", "extra:/t"],
    2,
  )
}

///|
test "named reorder" {
  verify({ "a": "{n} {v}" }, { "a": "{v} {n}" }, [], 0)
}

///|
test "count duplicates" {
  verify({ "a": "{x} {x}" }, { "a": "{x}" }, ["placeholder:/a"], 1)
}

///|
test "double braces" {
  verify({ "a": "{{ name }}" }, { "a": "{{name}}" }, [], 0)
}

///|
test "style matters" {
  verify({ "a": "{{x}}" }, { "a": "{x}" }, ["placeholder:/a"], 1)
}

///|
test "interpolation" {
  verify({ "a": "${user.id}" }, { "a": "${id}" }, ["placeholder:/a"], 1)
}

///|
test "unicode" {
  verify({ "a": "🌗 欢迎 {0}" }, { "a": "{ 0 } !" }, [], 0)
}

///|
test "escaped tokens" {
  verify({ "a": "\\{example} %%s" }, { "a": "text" }, [], 0)
}

///|
test "positional reorder" {
  verify({ "a": "%1$s : %2$d" }, { "a": "%2$d %1$s" }, [], 0)
}

///|
test "sequential reorder" {
  verify({ "a": "%s %d" }, { "a": "%d %s" }, ["placeholder:/a"], 1)
}

///|
test "incomplete delimiters" {
  verify({ "a": "{{open} { % ${" }, { "a": "text" }, [], 0)
}

///|
test "stale release" {
  verify(
    { "a": "30 days" },
    { "a": "7 天" },
    ["stale:/a"],
    0,
    previous=({ "a": "7 days" }, { "a": "7 天" }),
  )
}

///|
test "translated correction" {
  verify(
    { "a": "30" },
    { "a": "三十" },
    [],
    0,
    previous=({ "a": "7" }, { "a": "七" }),
  )
}

///|
test "new key" {
  verify({ "a": "30" }, { "a": "七" }, [], 0, previous=({}, {}))
}

///|
test "unchanged source" {
  verify(
    { "a": "same" },
    { "a": "相同" },
    [],
    0,
    previous=({ "a": "same" }, { "a": "相同" }),
  )
}

///|
test "type change in history" {
  verify(
    { "a": ["one"] },
    { "a": ["二"] },
    [],
    0,
    previous=({ "a": { "0": "two" } }, { "a": { "0": "二" } }),
  )
}

///|
test "stale array" {
  verify(
    { "a": ["one"] },
    { "a": ["二"] },
    ["stale:/a/0"],
    0,
    previous=({ "a": ["two"] }, { "a": ["二"] }),
  )
}

///|
test "placeholder wins" {
  verify(
    { "a": "{count}" },
    { "a": "七" },
    ["placeholder:/a"],
    1,
    previous=({ "a": "7" }, { "a": "七" }),
  )
}

///|
test "duplicate key not silently overwritten" {
  let result = @moon_l10n.check_json("{\"x\":1,\"x\":2}", "{}")
  assert_true(result.contains("Duplicate") && result.contains("source"))
}

///|
test "bad target" {
  assert_true(@moon_l10n.check_json("{}", "{").contains("target"))
}

///|
test "root must be object" {
  assert_true(@moon_l10n.check_json("[]", "{}").contains("source"))
}

///|
test "bad history attributed to correct file" {
  assert_true(
    @moon_l10n.compare_json("{}", "{}", "{}", "null").contains("previousTarget"),
  )
}

///|
test "report carries precise missing and extra arguments" {
  let report = @moon_l10n.audit({ "a": "{a} {a} {x}" }, { "a": "{a} {z}" })
  inspect(report.issues[0].expected, content="{a} {x}")
  inspect(report.issues[0].actual, content="{z}")
}

///|
test "invariant across 256 generated catalog entries" {
  let a : Map[String, Json] = Map([])
  let b : Map[String, Json] = Map([])
  for i in 0..<256 {
    a["k/\{i}"] = Json::string("🌘 {\{i}} {name}")
    b["k/\{i}"] = Json::string("{name} {\{i}}")
  }
  verify(Json::object(a), Json::object(b), [], 0)
  b["k/175"] = Json::string("{name}")
  verify(Json::object(a), Json::object(b), ["placeholder:/k~1175"], 1)
}
