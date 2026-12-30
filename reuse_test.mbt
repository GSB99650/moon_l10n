///|
test "one usable translation for a repeated label" {
  assert_true(
    @moon_l10n.reusable_translation("Pay now", [
      "", "立即支付", "立即支付", "　",
    ]) ==
    Some("立即支付"),
  )
}

///|
test "a conflicting translation is never decided by majority or order" {
  for
    values in [
      ["打开", "营业", "打开"],
      ["营业", "打开"],
      ["打开", "打开 "],
    ] {
    assert_true(@moon_l10n.reusable_translation("Open", values) is None)
  }
}

///|
test "reuse requires actual text on both sides" {
  assert_true(@moon_l10n.reusable_translation(" ", ["文字"]) is None)
  assert_true(@moon_l10n.reusable_translation("Save", []) is None)
  assert_true(@moon_l10n.reusable_translation("Save", ["\u{200b}"]) is None)
}

///|
test "do not propagate a broken argument between screens" {
  for target in ["{user}", "你好", "{name}{name}"] {
    assert_true(@moon_l10n.reusable_translation("Hi {name}", [target]) is None)
  }
  assert_true(
    @moon_l10n.reusable_translation("{n} for {user}", ["{user} 的 {n} 项"]) ==
    Some("{user} 的 {n} 项"),
  )
}
