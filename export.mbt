///|
fn safe_html(text : String) -> String {
  text
  .replace_all(old="&", new="&amp;")
  .replace_all(old="<", new="&lt;")
  .replace_all(old=">", new="&gt;")
  .replace_all(old="\"", new="&quot;")
  .replace_all(old="'", new="&#39;")
}

///|
fn csv_cell(text : String) -> String {
  let mut prefix = ""
  for c in text {
    if c.is_whitespace() || c == '\u{feff}' {
      continue
    }
    if "=+-@".contains_char(c) {
      prefix = "'"
    }
    break
  }
  "\"" + prefix + text.replace_all(old="\"", new="\"\"") + "\""
}

///|
fn export_rows(report : ReleaseReport, html : Bool) -> String {
  let out = StringBuilder()
  let headers = [
    "locale", "severity", "code", "file", "path", "position", "reason", "suggestion",
  ]
  if html {
    let head =
      #|<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>MoonL10n · 质量报告</title>
      #|<style>body{font:15px/1.6 system-ui;color:#192b42;margin:4vw}table{width:100%;border-collapse:collapse}th,td{padding:10px;text-align:left;overflow-wrap:anywhere;border-bottom:1px solid #dde5ec}th{background:#edf6f5}h1{color:#06665b}section{overflow:auto}code{white-space:pre-wrap}</style><h1>MoonL10n · 质量报告</h1>
    out.write_string(head)
    out.write_string(
      "<p>错误 \{report.errors}　提醒 \{report.warnings}　原文变更 \{report.changes.length()}　策略拦截 \{report.blocked}</p>",
    )
    for q in report.locales {
      out.write_string(
        "<h2>" +
        safe_html(q.locale) +
        "</h2><p>完成 \{q.complete}　待译 \{q.pending}　待复核 \{q.review}　异常 \{q.invalid}</p>",
      )
      for msg in q.blocked {
        out.write_string("<p>" + safe_html(msg) + "</p>")
      }
    }
    out.write_string(
      "<section><table><tr><th>" + headers.join("</th><th>") + "</th></tr>",
    )
  } else {
    out.write_string(headers.join(",") + "\r\n")
  }
  for q in report.locales {
    for d in q.diagnostics {
      let row = [
        q.locale,
        d.severity,
        d.code,
        d.file,
        d.path,
        d.position.to_string(),
        d.reason,
        d.suggestion,
      ]
      if html {
        out.write_string(
          "<tr><td>" + row.map(safe_html).join("</td><td>") + "</td></tr>",
        )
      } else {
        out.write_string(row.map(csv_cell).join(",") + "\r\n")
      }
    }
  }
  if html {
    out.write_string("</table></section><h2>原文变更</h2>")
    for c in report.changes {
      out.write_string(
        "<p><code>" +
        safe_html(c.kind + " " + c.path) +
        "</code>　" +
        safe_html(c.before) +
        " → " +
        safe_html(c.after) +
        "</p>",
      )
    }
    out.write_string("</html>")
  }
  out.to_string()
}

///|
/// Export from the same manifest, never from a mutable DOM or an untrusted report.
pub fn export_report(text : String, format : String) -> String {
  let r = analyze(text) catch { err => return encode_error(err) }
  match format {
    "tasks" => @json.to_json(r.tasks).stringify()
    "task_csv" => {
      let out = StringBuilder()
      out.write_string(
        "语种,字段路径,处理状态,原文,当前译文,建议译文\r\n",
      )
      for t in r.tasks {
        let status = match t.status {
          "pending" => "待翻译"
          "review" => "待复核"
          _ => "格式异常"
        }
        let cells = [t.locale, t.path, status, t.source, t.translation, ""]
        out.write_string(cells.map(csv_cell).join(",") + "\r\n")
      }
      out.to_string()
    }
    "csv" => export_rows(r, false)
    "html" => export_rows(r, true)
    "json" => @json.to_json(r).stringify()
    _ =>
      encode_error(
        Invalid("format", "Expected json, tasks, task_csv, csv or html"),
      )
  }
}
