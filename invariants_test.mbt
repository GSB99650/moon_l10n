///|
/// Compare all ordered pairs of representative scalar and container types.
test "type mismatch is symmetric and stops at the first incompatible node" {
  let values : Array[Json] = [null, true, 0, "hello", { "n": 1 }, [1]]
  for i, left in values {
    for j, right in values {
      if i == j {
        verify({ "k": left }, { "k": right }, [], 0)
      } else {
        verify({ "k": left }, { "k": right }, ["type:/k"], 1)
      }
    }
  }
}

///|
/// Previously confirmed translations should not be re-flagged on an
/// unchanged release, even when the two languages are very different.
test "using the current pair as history never introduces an issue" {
  let a : Json = {
    "price": "USD %.2f",
    "name": "Hello {first} {last}",
    "errors": ["Retry", "Cancel"],
  }
  let b : Json = {
    "price": "%.2f 美元",
    "name": "{last}{first}，你好",
    "errors": ["重试", "取消"],
  }
  verify(a, b, [], 0, previous=(a, b))
}

///|
test "extra subtree and missing subtree exchange roles on reversal" {
  let a : Json = { "items": [{ "name": "test", "id": 1 }] }
  let b : Json = { "items": [] }
  verify(a, b, ["missing:/items/0"], 1)
  verify(b, a, ["extra:/items/0"], 0)
}

///|
test "batch reports match separate checks without cross contamination" {
  let base : Json = { "a": { "b": "{id}" } }
  let cases : Array[Json] = [
    {},
    { "a": null },
    { "a": { "b": "{id}" } },
    { "a": { "b": "{name}" } },
  ]
  let reports = @moon_l10n.audit_many(base, cases).reports
  for i, target in cases {
    let single = @moon_l10n.audit(base, target)
    assert_true(single.issues == reports[i].issues)
    assert_true(single.errors == reports[i].errors)
    assert_true(single.warnings == reports[i].warnings)
  }
}

///|
test "equivalent escaped JSON keys must be rejected as duplicates" {
  let s = @moon_l10n.check_json("{\"a\":1,\"\\u0061\":2}", "{}")
  assert_true(s.contains("Duplicate"))
}

///|
test "each supported percent specifier preserves the original format" {
  for spec in ["%s", "%02d", "%u", "%.2f", "%i", "%1$08.3f", "%-8s"] {
    let t = @moon_l10n.tokens("A " + spec + " B")
    assert_true(t.length() == 1 && t[0].has_suffix(spec[:]))
  }
}
