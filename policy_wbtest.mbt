///|
test "ICU release policy compares previous defects rather than blocking them twice" {
  let data =
    #|{"mode":"icu","source":{"x":"{n,plural,one {# item} other {# items}}","z":"{name}","g":"Hello"},"previousSource":{"x":"{n}","z":"{name}","g":"Hi"},"locales":[{"locale":"zh","target":{"x":"{n,plural,other {# 件}}","z":"{wrong}","g":"你好"},"previousTarget":{"x":"{n}","z":"{wrong}","g":"你好"}}],"policy":{"noNewPlaceholders":true,"critical":["/x"]}}
  let r = analyze(data)
  assert_false(r.blocked)
  assert_eq(r.locales[0].invalid, 1)
  assert_eq(r.locales[0].review, 1)
  assert_eq(r.locales[0].complete, 1)
  let bad = data.replace_all(old="/x", new="/untranslated")
  assert_true(export_report(bad, "html").contains("critical /untranslated"))
  assert_true(export_report(bad, "tasks").contains("review"))
  assert_eq(export_report(data, "json"), diff_json(data))
  assert_true(export_report("bad", "csv").contains("manifest"))
}

///|
test "mode selection isolates printf vs braces at release level" {
  let data =
    #|{"mode":"plain","source":{"x":"100%free","v":"{name}","p":"%d"},"locales":[{"locale":"zh","target":{"x":"免费","v":"名称","p":"个"}}],"policy":{"noNewPlaceholders":true}}
  assert_eq(analyze(data).errors, 0)
  for (mode, n) in [("named", 1), ("printf", 2), ("auto", 2)] {
    let r = analyze(data.replace_all(old="plain", new=mode))
    assert_true(r.blocked && r.errors == n)
  }
}

///|
test "release reviews bind to the before and after strings" {
  let src =
    #|{"source":{"x":"Log in"},"previousSource":{"x":"Sign in"},"locales":[{"locale":"zh","target":{"x":"登录"},"previousTarget":{"x":"登录"},"reviews":{"version":1,"records":[{"path":"/x","before":"Sign in","after":"Log in","translation":"登录","reason":"同义"}]}}]}
  assert_eq(analyze(src).warnings, 0)
  assert_eq(
    analyze(src.replace_all(old="\"x\":\"Log in\"", new="\"x\":\"Open\"")).warnings,
    1,
  )
  assert_true(
    diff_json(src.replace_all(old="同义", new="")).contains("error"),
  )
}

///|
test "bad history and policies fail closed" {
  for
    text in [
      (
        #|{"source":{},"locales":[{"locale":"zh","target":{},"previousTarget":{}}]}
      ),
      (
        #|{"source":{},"locales":[{"locale":"zh","target":{},"reviews":{}}]}
      ),
      (
        #|{"source":{},"policy":{"critical":["bad"]}}
      ),
      (
        #|{"source":{},"policy":{"noNewPlaceholder":true}}
      ),
    ] {
    assert_true(diff_json(text).contains("\"error\""))
  }
}

///|
test "escaped paths and batch limits are checked before output" {
  assert_true(check_many_json("{}", Array::make(33, "{}")).contains("32"))
  let a = "{\"" + "a".repeat(8193) + "\":1}"
  let b = "{\"" + "/".repeat(4096) + "\":1}"
  assert_true(check_json(a, "{}").contains("8192"))
  assert_true(check_json("{}", b).contains("8192"))
}

///|
test "ICU controls permit reordering and reject duplicate or missing arguments" {
  let x = "{n,plural,one {#} other {#}}"
  let y = "{n,plural,other {#} one {#}}"
  assert_true(tokens_for(x, Icu) == tokens_for(y, Icu))
  assert_true(tokens_for("{n,plural,= {}}", Icu).is_empty())
  assert_true(inspect_message("{x}", "{x}{x}", locale="de") is Some(_))
  assert_true(inspect_message("{x}", "", locale="de") is Some(_))
  assert_true(inspect_message("'' '{it''s}'", "ok", locale="ja") is None)
  assert_true(inspect_message("{x,unknown}", "", locale="en") is Some(_))
}

///|
test "plan rejects malformed, overlapping and out of date ranges" {
  let c =
    #|{"path":"/x","code":"stale","start":5,"end":10,"before":"7 天","src":"30 days","prior":"7 days"}
  let doc = "{\"x\":\"7 天\"}"
  assert_true(plan_json(doc, "[" + c + "]").contains("30 天"))
  for
    raw in [
      "invalid",
      "{}",
      "[" + c + "," + c + "]",
      "[" + c.replace_all(old="10", new="11") + "]",
    ] {
    assert_eq(plan_json(doc, raw), "[]")
  }
}
