///|
test "single variable retains translated prose and is idempotent" {
  let a = "{count} items"
  let b = "共 {total} 件"
  assert_true(@moon_l10n.repair_placeholder(a, b) == Some("共 {count} 件"))
  assert_true(@moon_l10n.repair_placeholder(a, "共 {count} 件") is None)
}

///|
test "match template style and preserve inner spacing and emoji" {
  assert_true(
    @moon_l10n.repair_placeholder("Hi {{ user.id }}", "🌙 {{　姓名　}}") ==
    Some("🌙 {{　user.id　}}"),
  )
  assert_true(
    @moon_l10n.repair_placeholder("$" + "{账户}", "名称 $" + "{id}") ==
    Some("名称 $" + "{账户}"),
  )
}

///|
test "ambiguous and unsupported templates have no fix" {
  for
    b in [
      "{x} {x}", "{x} {y}", "{{x}}", "{0}", "{-x}", "{x} %s", "%d", "no field", "{x}}",
      "\\{x}", "{fmt, {x}}",
    ] {
    assert_true(@moon_l10n.repair_placeholder("{name}", b) is None)
  }
  assert_true(@moon_l10n.repair_placeholder("{x} {y}", "{z}") is None)
}

///|
test "number follows one unchanged phrase" {
  let target = "免费试用 7 天"
  let old = "Free for 7 days"
  assert_true(
    @moon_l10n.suggest_number(
      "Free for 30 days",
      target,
      previous=(old, target),
    ) ==
    Some("免费试用 30 天"),
  )
}

///|
test "changed prose or translation invalidates number hint" {
  let old = "Free for 7 days"
  let target = "免费试用 7 天"
  for
    src in [old, "Try for 30 days", "Free for 30 months", "Free for seven days"] {
    assert_true(
      @moon_l10n.suggest_number(src, target, previous=(old, target)) is None,
    )
  }
  assert_true(
    @moon_l10n.suggest_number(
      "Free for 30 days",
      "7 天",
      previous=(old, target),
    )
    is None,
  )
  for t in ["免费试用 8 天", "一周"] {
    assert_true(
      @moon_l10n.suggest_number("Free for 30 days", t, previous=(old, target))
      is None,
    )
    assert_true(
      @moon_l10n.suggest_number("Free for 30 days", t, previous=(old, t))
      is None,
    )
  }
}

///|
test "numbers in structured labels are excluded" {
  for
    b in [
      "ID7", "07", "7z", "-7", "7%", "1.7", "7 of 8", "{7}", "7/", "7+", "V_7", "<7>",
    ] {
    assert_true(@moon_l10n.suggest_number("8", b, previous=("7", b)) is None)
  }
  assert_true(
    @moon_l10n.suggest_number("new", "7", previous=("old", "7")) is None,
  )
}
