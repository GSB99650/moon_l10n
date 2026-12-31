///|
test "diff shows the whole changed number and does not split emoji" {
  let s = @moon_l10n.revision_span("🎉 7 天", "🎉 17 天")
  assert_eq(s.removed, "7")
  assert_eq(s.inserted, "17")
  assert_eq(s.prefix, "🎉 ")
  let emoji = @moon_l10n.revision_span("😀{x}", "😎{x}")
  assert_eq(emoji.removed, "😀")
  assert_eq(emoji.suffix, "{x}")
}

///|
test "displayed ranges reconstruct both texts even with empty values" {
  let texts = [
    "", "welcome", "欢迎", "30 days", "31 days", "x", "7", "7天", "👨‍💻",
    "{x}", "<img>", "a\nb",
  ]
  for a in texts {
    for b in texts {
      let s = @moon_l10n.revision_span(a, b)
      assert_eq(s.prefix + s.removed + s.suffix, a)
      assert_eq(s.prefix + s.inserted + s.suffix, b)
    }
  }
}

///|
test "translator CSV quotes formula-like and multiline content, and omits completed text" {
  let data =
    #|{"source":{"a":"=2+3","b":"Done","c":"a,b\n\"x\""},"locales":[{"locale":"zh","target":{"b":"完成"}},{"locale":"ja","target":{"a":"ok","b":"OK","c":"ok"}}]}
  let sheet = @moon_l10n.export_report(data, "task_csv")
  assert_true(sheet.contains("\"'=2+3\""))
  assert_true(sheet.contains("\"a,b\n\"\"x\"\"\""))
  assert_false(sheet.contains("Done"))
  assert_false(sheet.contains("\"ja\""))
}
