///|
fn nested(levels : Int32) -> String {
  "{\"key\":" + "[".repeat(levels - 1) + "0" + "]".repeat(levels - 1) + "}"
}

///|
test "root counts as one container, depth 256 still runs" {
  let s = nested(256)
  assert_true(@moon_l10n.check_json(s, s).contains("\"errors\":0"))
}

///|
test "an excessive target is rejected even at an unmatched key" {
  let r = @moon_l10n.check_json("{}", nested(257))
  assert_true(
    r.contains("target") && r.contains("256") && !r.contains("issues"),
  )
}

///|
test "history and review inputs use the same depth limit" {
  let s = nested(300)
  assert_true(
    @moon_l10n.compare_json("{}", "{}", s, "{}").contains("previousSource"),
  )
  assert_true(@moon_l10n.review_json("{}", "{}", "{}", "{}", s).contains("256"))
}

///|
test "a deep batch member never yields partial success" {
  let r = @moon_l10n.check_many_json("{}", ["{}", nested(1501)])
  assert_true(
    r.contains("target[1]") && r.contains("256") && !r.contains("reports"),
  )
}

///|
test "brackets and escaped quotes inside a message do not count" {
  let s = "{\"test\":\"" + "\\\"[{}]".repeat(500) + "\"}"
  assert_true(@moon_l10n.check_json(s, s).contains("\"errors\":0"))
}

///|
test "deep object branch in the source is rejected before matching" {
  let s = "{\"x\":".repeat(256) + "{}" + "}".repeat(256)
  let r = @moon_l10n.check_json(s, "{}")
  assert_true(r.contains("source") && r.contains("256"))
}
