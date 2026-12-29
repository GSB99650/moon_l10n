///|
test "source and target plus flags" {
  guard parse_args(["--strict", "a", "b", "--json"]) is Some(v) else {
    fail("expected options")
  }
  assert_true(v.files == ["a", "b"] && !v.batch && v.strict)
}

///|
test "batch order" {
  guard parse_args(["--batch", "source", "zh", "ja", "fr"]) is Some(v) else {
    fail("expected batch")
  }
  assert_true(v.files == ["source", "zh", "ja", "fr"] && v.batch)
  inspect(label(v.batch, 3), content="target[2]")
}

///|
test "previous and review file are named" {
  guard parse_args(["a", "b", "--previous", "c", "d", "--reviews", "e"])
    is Some(v) else {
    fail("expected history")
  }
  assert_true(v.files == ["a", "b", "c", "d", "e"])
  inspect(label(v.batch, 4), content="reviews")
}

///|
test "missing and conflicting arguments" {
  for
    args in [
      [],
      ["a"],
      ["a", "b", "c"],
      ["a", "b", "--reviews", "d"],
      ["--batch", "a", "b", "--previous", "c", "d"],
      ["a", "b", "--strict", "--strict"],
      ["a", "b", "--json", "--json"],
      ["a", "b", "--previous", "c", "d", "--reviews", "--help"],
    ] {
    assert_true(parse_args(args) is None)
  }
}

///|
test "exit code reflects warning policy" {
  let result = evaluate(["{}", "{\"x\":1}"], false)
  assert_true(exit_code(result, false) == 0 && exit_code(result, true) == 1)
}

///|
test "batch error vs malformed input" {
  assert_true(exit_code(evaluate(["{\"x\":1}", "{}", "{}"], true), false) == 1)
  assert_true(exit_code(evaluate(["{}", "[]"], true), false) == 2)
  assert_true(exit_code("not json", true) == 2)
}
