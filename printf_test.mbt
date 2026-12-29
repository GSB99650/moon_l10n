///|
test "dynamic precision alone cannot disappear" {
  verify({ "x": "Total %.*f" }, { "x": "总计" }, ["placeholder:/x"], 1)
}

///|
test "printf slots include width and precision arguments" {
  let both = @moon_l10n.tokens("%*.*f %s")
  assert_true(
    both.length() == 2 && both.contains("#3:%*.*f") && both.contains("#4:%s"),
  )
  let separate = @moon_l10n.tokens("%-*d %.*s")
  assert_true(
    separate.length() == 2 &&
    separate.contains("#2:%-*d") &&
    separate.contains("#4:%.*s"),
  )
}

///|
test "positional stars may move with the conversion" {
  verify(
    { "x": "%3$*1$.*2$f / %4$lld" },
    { "x": "%4$lld / %3$*1$.*2$f" },
    [],
    0,
  )
}

///|
test "swapping positional stars is a formatting change" {
  verify({ "x": "%3$*1$.*2$f" }, { "x": "%3$*2$.*1$f" }, ["placeholder:/x"], 1)
}

///|
test "integer length matters" {
  for spec in ["%hhd", "%hu", "%ld", "%lld", "%zu", "%jd", "%ti"] {
    verify(
      { "x": Json::string(spec) },
      { "x": "编号" },
      ["placeholder:/x"],
      1,
    )
  }
  verify({ "x": "%lld" }, { "x": "%ld" }, ["placeholder:/x"], 1)
}

///|
test "float and wide string modifiers" {
  assert_true(
    @moon_l10n.tokens("%lf %Lf %ls") == ["#1:%lf", "#2:%Lf", "#3:%ls"],
  )
}

///|
test "object substitutions respect index, multiplicity and escapes" {
  verify({ "x": "%1$@ %2$d" }, { "x": "%2$d %1$@" }, [], 0)
  verify({ "x": "%@ %@" }, { "x": "%@" }, ["placeholder:/x"], 1)
  assert_true(@moon_l10n.tokens("%%@ \\%@ %%lld \\%*d").is_empty())
}

///|
test "incomplete and mixed dynamic fields never eat later tokens" {
  for
    spec in [
      "%*", "%.*", "%ll", "%*3d", "%0$@", "%1$*f", "%*1$d", "%2$.*0$f", "%hhs", "%llf",
      "%L@",
    ] {
    assert_true(@moon_l10n.tokens(spec + " {rest}") == ["{rest}"])
  }
}

///|
test "reviews cannot cover missing dynamic precision" {
  verify(
    { "x": "%.*f" },
    { "x": "单价" },
    ["placeholder:/x"],
    1,
    previous=({ "x": "Price" }, { "x": "单价" }),
  )
}

///|
test "multiple-digit parameter references are exact, even with a truncated tail" {
  assert_true(@moon_l10n.tokens("%12$*10$.*11$f %lld %ll").length() == 2)
  verify({ "x": "%12$s" }, { "x": "%2$s" }, ["placeholder:/x"], 1)
}
