///|
fn decision(
  path~ : String = "/key",
  before~ : String = "Log in",
  after~ : String = "Sign in",
  translation~ : String = "登录",
  reason~ : String = "同一个操作",
) -> @moon_l10n.Decision {
  { path, before, after, translation, reason, }
}

///|
fn apply_one(
  d : @moon_l10n.Decision,
) -> @moon_l10n.ReviewReport raise @moon_l10n.ReviewError {
  @moon_l10n.review(
    { "key": "Sign in" },
    { "key": "登录" },
    previous=({ "key": "Log in" }, { "key": "登录" }),
    records=[d],
  )
}

///|
test "an exact decision moves one stale notification to applied" {
  let d = decision()
  let r = apply_one(d)
  assert_true(r.errors == 0 && r.warnings == 0 && r.issues.is_empty())
  assert_true(r.applied == [d] && r.unused.is_empty())
}

///|
test "changing any identity field invalidates the decision" {
  for
    d in [
      decision(before="Login"),
      decision(after="Sign in!"),
      decision(translation="登入"),
      decision(path="/other"),
    ] {
    let r = apply_one(d)
    assert_true(r.warnings == 1 && r.issues[0].code == "stale")
    assert_true(r.unused == [d] && r.applied.is_empty())
  }
}

///|
test "changed translation needs no exception" {
  let d = decision()
  let r = @moon_l10n.review(
    { "key": "Sign in" },
    { "key": "登录" },
    previous=({ "key": "Log in" }, { "key": "登入" }),
    records=[d],
  )
  assert_true(r.issues.is_empty() && r.unused == [d])
}

///|
test "a previously accepted warning cannot hide a missing field" {
  let r = @moon_l10n.review(
    { "key": "Sign in" },
    {},
    previous=({ "key": "Log in" }, { "key": "登录" }),
    records=[decision()],
  )
  assert_true(
    r.errors == 1 && r.unused.length() == 1 && r.issues[0].code == "missing",
  )
}

///|
test "matching decisions cannot mask placeholder loss" {
  let d = decision(after="Sign in {id}")
  let r = @moon_l10n.review(
    { "key": "Sign in {id}" },
    { "key": "登录" },
    previous=({ "key": "Log in" }, { "key": "登录" }),
    records=[d],
  )
  assert_true(
    r.errors == 1 && r.unused == [d] && r.issues[0].code == "placeholder",
  )
}

///|
test "a decision never accepts blank text" {
  let d = decision(translation=" ")
  let r = @moon_l10n.review(
    { "key": "Sign in" },
    { "key": " " },
    previous=({ "key": "Log in" }, { "key": " " }),
    records=[d],
  )
  assert_true(r.errors == 1 && r.unused == [d] && r.issues[0].code == "empty")
}

///|
test "type change wins over reviews" {
  let r = @moon_l10n.review(
    { "key": "Sign in" },
    { "key": false },
    previous=({ "key": "Log in" }, { "key": "登录" }),
    records=[decision()],
  )
  assert_true(
    r.errors == 1 && r.applied.is_empty() && r.issues[0].code == "type",
  )
}

///|
test "extra fields are still warnings" {
  let r = @moon_l10n.review(
    {},
    { "key": "登录" },
    previous=({ "key": "Log in" }, { "key": "登录" }),
    records=[decision()],
  )
  assert_true(
    r.warnings == 1 && r.applied.is_empty() && r.issues[0].code == "extra",
  )
}

///|
test "no wildcard matching and unused order is preserved" {
  let d1 = decision(path="/*")
  let d2 = decision(path="/z")
  let d3 = decision(path="/a")
  let r = @moon_l10n.review(
    { "key": "Sign in" },
    { "key": "登录" },
    previous=({ "key": "Log in" }, { "key": "登录" }),
    records=[d1, d2, d3],
  )
  assert_true(r.warnings == 1 && r.unused == [d1, d2, d3])
}

///|
test "reviewed array path under escaped key" {
  let d = decision(path="/a~1b~0/0")
  let dst : Json = { "a/b~": ["登录", "登录"] }
  let r = @moon_l10n.review(
    { "a/b~": ["Sign in", "Sign in"] },
    dst,
    previous=({ "a/b~": ["Log in", "Log in"] }, dst),
    records=[d],
  )
  assert_true(
    r.applied == [d] && r.warnings == 1 && r.issues[0].path == "/a~1b~0/1",
  )
}

///|
test "review records are not mutated or retained" {
  let d = decision()
  let r1 = apply_one(d)
  let r2 = apply_one(d)
  assert_true(r1.applied == r2.applied && r2.applied == [d])
  let plain = @moon_l10n.audit(
    { "key": "Sign in" },
    { "key": "登录" },
    previous=({ "key": "Log in" }, { "key": "登录" }),
  )
  assert_true(plain.warnings == 1)
}

///|
test "malformed pointer or empty reason fails closed" {
  for
    d in [
      decision(path="key"),
      decision(path="/a~2"),
      decision(path="/a~"),
      decision(reason="　\u{200b}"),
      decision(before="Sign in"),
    ] {
    let failed = try {
      ignore(apply_one(d))
      false
    } catch {
      _ => true
    }
    assert_true(failed)
  }
}

///|
test "duplicate decisions rejected even when identical" {
  let d = decision()
  let failed = try {
    ignore(@moon_l10n.review({}, {}, previous=({}, {}), records=[d, d]))
    false
  } catch {
    _ => true
  }
  assert_true(failed)
}

///|
test "bad schema returns tagged error not empty issues" {
  for
    s in [
      "[]", "{}", "{\"version\":1,\"records\":null}", "{\"version\":2,\"records\":[]}",
      "{\"version\":1,\"records\":[],\"ignore\":true}", "{\"version\":1,\"records\":[{}]}",
      "{\"version\":1,\"version\":1,\"records\":[]}",
    ] {
    let r = @moon_l10n.review_json("{}", "{}", "{}", "{}", s)
    assert_true(r.contains("reviews") && !r.contains("issues"))
  }
}

///|
test "invalid historical data is attributed to its file" {
  let s = @moon_l10n.review_json("{}", "{}", "{}", "[]", "{}")
  assert_true(s.contains("previousTarget"))
}

///|
test "text reviews round-trip a non-ASCII reason through the schema" {
  let record = @json.to_json(decision()).stringify()
  let records = "{\"version\":1,\"records\":[" + record + "]}"
  let target = "{\"key\":\"登录\"}"
  let r = @moon_l10n.review_json(
    "{\"key\":\"Sign in\"}", target, "{\"key\":\"Log in\"}", target, records,
  )
  assert_true(
    r.contains("\"applied\":[" + record + "]") && r.contains("\"warnings\":0"),
  )
}

///|
test "five fields with invalid types cannot suppress a warning" {
  let text = "{\"version\":1,\"records\":[{\"path\":\"/key\",\"before\":\"A\",\"after\":\"B\",\"translation\":\"译文\",\"reason\":false}]}"
  let r = @moon_l10n.review_json("{}", "{}", "{}", "{}", text)
  assert_true(
    r.contains("reviews") && r.contains("records[0]") && !r.contains("issues"),
  )
}

///|
test "a typed validation failure reaches the JSON caller" {
  let record = @json.to_json(decision(reason=" ")).stringify()
  let text = "{\"version\":1,\"records\":[" + record + "]}"
  let r = @moon_l10n.review_json("{}", "{}", "{}", "{}", text)
  assert_true(
    r.contains("reviews") &&
    r.contains("missing review reason") &&
    !r.contains("issues"),
  )
}
