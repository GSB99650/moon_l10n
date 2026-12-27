///|
test "batch totals and input order" {
  let r = @moon_l10n.audit_many({ "x": "Hello" }, [
    { "x": "你好" },
    { "y": "a" },
    { "x": " " },
    { "x": true },
  ])
  assert_true(r.errors == 3 && r.warnings == 1)
  assert_true(r.reports[0].issues.is_empty())
  inspect(r.reports[1].issues[0].path, content="/x")
  inspect(r.reports[2].issues[0].code, content="empty")
  inspect(r.reports[3].issues[0].code, content="type")
}

///|
test "same source with different placeholder translations" {
  let r = @moon_l10n.audit_many({ "x": "Hi {name}" }, [
    { "x": "Bonjour {name}" },
    { "x": "你好 {昵称}" },
  ])
  assert_true(r.errors == 1 && r.reports[0].errors == 0)
  inspect(r.reports[1].issues[0].expected, content="{name}")
}

///|
test "batch fails on duplicate target key with zero based index" {
  let s = @moon_l10n.check_many_json("{}", ["{}", "{\"x\":0,\"x\":1}", "{}"])
  assert_true(
    s.contains("target[1]") && s.contains("Duplicate") && !s.contains("reports"),
  )
}

///|
test "batch rejects invalid source before any target" {
  assert_true(@moon_l10n.check_many_json("[]", ["[]"]).contains("source"))
}

///|
test "empty text batch cannot pass silently" {
  assert_true(@moon_l10n.check_many_json("{}", []).contains("error"))
}

///|
test "repeated targets retain their own reports" {
  let r = @moon_l10n.audit_many({ "x": true }, [{}, {}])
  assert_true(r.reports.length() == 2 && r.errors == 2)
  r.reports[0].issues.clear()
  assert_true(r.reports[1].issues.length() == 1)
}
