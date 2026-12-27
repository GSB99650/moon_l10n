///|
test "blank labels include full-width and nonbreaking spaces" {
  verify({ "x": "Logout" }, { "x": "　\u{a0}\u{202f}" }, ["empty:/x"], 1)
}

///|
test "zero-width characters alone are not a label" {
  verify({ "x": "Pay" }, { "x": "\u{feff}\u{200b}" }, ["empty:/x"], 1)
}

///|
test "blank resource on both sides" {
  verify({ "x": "　" }, { "x": "\t" }, [], 0)
}

///|
test "visible content surrounded by zero-width spaces" {
  verify({ "x": "Hello" }, { "x": "\u{200b}你好\u{200b}" }, [], 0)
}

///|
test "escaped dollar opener is literal" {
  verify({ "x": "\\${name}" }, { "x": "文本" }, [], 0)
}

///|
test "escaped double braces do not expose a single-brace token" {
  verify({ "x": "\\{{name}} {n}" }, { "x": "{n}" }, [], 0)
}

///|
test "paired backslashes leave the opener active" {
  verify({ "x": "\\\\{name}" }, { "x": "文本" }, ["placeholder:/x"], 1)
}

///|
test "Chinese variable renamed" {
  verify({ "x": "{用户名}" }, { "x": "{昵称}" }, ["placeholder:/x"], 1)
}

///|
test "full-width padding around interpolation name" {
  verify({ "x": "{{　账户.id　}}" }, { "x": "{{账户.id}}" }, [], 0)
}

///|
test "padded order ID must not disappear" {
  verify({ "x": "ID: %02d" }, { "x": "编号" }, ["placeholder:/x"], 1)
}

///|
test "preserve currency precision" {
  verify({ "x": "%.2f" }, { "x": "%.1f" }, ["placeholder:/x"], 1)
}

///|
test "indexed printf fields with width and precision can be reordered" {
  verify({ "x": "%1$04d %2$8.2f" }, { "x": "%2$8.2f %1$04d" }, [], 0)
}

///|
test "escaped percent and incomplete conversions" {
  verify({ "x": "100% off %%02d %. %1$ %0$d %." }, { "x": "文本" }, [], 0)
}

///|
test "sequential width and precision diagnostic is exact" {
  let r = @moon_l10n.audit({ "x": "%s %.2f" }, { "x": "%s %f" })
  inspect(r.issues[0].expected, content="#2:%.2f")
  inspect(r.issues[0].actual, content="#2:%f")
}

///|
test "pointer escapes are not decoded twice" {
  verify(
    { "~1/~/": { "x.y": "Hi" } },
    { "~1/~/": { "x.y": false } },
    ["type:/~01~1~0~1/x.y"],
    1,
  )
}
