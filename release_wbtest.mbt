///|
test "prose percentages and explicit modes" {
  assert_true(tokens_for("100%free", Plain).is_empty())
  assert_true(tokens("100%free").is_empty())
  assert_eq(tokens_for("%f %s %d", Printf).length(), 3)
  assert_true(tokens_for("{x} %f", Named) == ["{x}"])
  assert_true(tokens_for("{x} %f", Printf) == ["#1:%f"])
}

///|
test "quoted braces, contractions, nested select and ordinal" {
  let msg = "It's '{literal}' {kind, select, new {{n, selectordinal, one {#st} other {#th}}} other {{user}}}"
  assert_true(inspect_message(msg, msg, locale="en") is None)
  assert_true(
    inspect_message(
      msg,
      msg.replace_all(old="{user}", new="{other}"),
      locale="en",
    )
    is Some(_),
  )
  assert_true(
    inspect_message(
      msg,
      msg.replace_all(old="selectordinal", new="plural"),
      locale="en",
    )
    is Some(_),
  )
}

///|
test "plural adaptation still preserves exact branches and nested parameters" {
  let a = "{n,plural, =0 {none} one {# item} other {# {user}}}"
  let b = "{n,plural, =0 {无} other {# {user}}}"
  assert_true(inspect_message(a, b, locale="zh-Hans") is None)
  assert_true(inspect_message(a, b, locale="en") is Some(_))
  assert_true(
    inspect_message(a, "{n,plural,other {# {user}}}", locale="zh") is Some(_),
  )
  assert_true(inspect_message(b, a, locale="ru") is Some(_))
}

///|
test "syntax errors include location and actionable cause" {
  for
    bad in [
      "{x,select, a {A}}", "{x,plural,one {a} one {b} other {}}", "{x,plural,=01 {} other {}}",
      "{x,plural,offset:1 other {}}", "}", "{", "{n,number,integer}",
    ] {
    let r = inspect_message("ok", "🌙 " + bad, path="/a~1b", locale="zh")
    guard r is Some(issue) else { fail(bad) }
    assert_true(
      issue.position >= 2 &&
      issue.path == "/a~1b" &&
      issue.file == "target" &&
      !issue.suggestion.is_empty(),
    )
  }
}

///|
test "limits reject oversized messages, branch count and recursion" {
  for
    s in [
      "x".repeat(65537),
      "{x}".repeat(513),
      "{x,select,other {".repeat(17) + "}}".repeat(17),
      "{x,select," +
      Array::makei(64, fn(i) { "k\{i} {} " }).join("") +
      "other {}}",
    ] {
    assert_true(inspect_message(s, "ok", locale="en") is Some(_))
  }
}

///|
test "version impact uses unique evidence and escaped paths" {
  let delta = diff_catalogs(
    { "a/b": "Save", "foo": "OK", "bar": "OK", "n": 0, "t": "Hi {x}" },
    { "new": "Save", "maybe": "OK", "n": "0", "t": "Hello {y}" },
  )
  assert_eq(delta.candidates.length(), 1)
  assert_eq(delta.candidates[0].from, "/a~1b")
  assert_true(delta.changes.map(fn(c) { c.kind }).contains("parameters"))
  assert_true(delta.changes.map(fn(c) { c.kind }).contains("type"))
}

///|
test "missing subtree counts each leaf, wrong container never looks complete" {
  let r = analyze(
    "{\"source\":{\"a\":[\"x\",\"y\"],\"b\":[\"z\"]},\"locales\":[{\"locale\":\"fr\",\"target\":{\"b\":{\"0\":\"z\"}}}]}",
  )
  assert_eq(r.tasks.length(), 3)
  assert_eq(r.locales[0].pending, 2)
  assert_eq(r.locales[0].invalid, 1)
  assert_eq(r.errors, 2)
}

///|
test "a policy can fail a warning-only release" {
  let source =
    #|{"source":{"x":"new"},"previousSource":{"x":"old"},"locales":[{"locale":"zh","target":{"x":"中"},"previousTarget":{"x":"中"}}],"policy":{"maxStale":0}}
  let r = analyze(source)
  assert_true(r.blocked && r.warnings == 1 && r.errors == 0)
  assert_false(analyze(source.replace_all(old=":0", new=":1")).blocked)
}

///|
test "invalid input never becomes an empty successful report" {
  for
    s in [
      "{}", "{\"source\":{},\"locales\":[]}", "{\"source\":{},\"policy\":{\"maxStale\":-1}}",
      "{\"source\":{},\"mode\":\"typo\"}", "{\"source\":{},\"locales\":[{\"locale\":\"en\",\"target\":{}},{\"locale\":\"en\",\"target\":{}}]}",
    ] {
    assert_true(diff_json(s).contains("\"error\""))
  }
}

///|
test "HTML and CSV escape untrusted names" {
  let s =
    #|{"source":{"</script>":"Hi"},"locales":[{"locale":" =cmd","target":{}}]}
  assert_false(export_report(s, "html").contains("</script>"))
  assert_true(export_report(s, "csv").contains("' =cmd"))
}

///|
test "repair candidate must still match original literal" {
  let candidates =
    #|[{"path":"/x","code":"placeholder","start":5,"end":10,"before":"{b}","src":"{a}","prior":""}]
  assert_true(
    plan_json("{\"x\":\"{b}\"}", candidates).contains("\"after\":\"{a}\""),
  )
  assert_eq(plan_json("{\"x\":\"{c}\"}", candidates), "[]")
}
