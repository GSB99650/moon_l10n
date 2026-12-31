///|
let usage = "moon run --target wasm cmd/check -- [--batch] SOURCE TARGET [TARGET ... | --previous OLD_SOURCE OLD_TARGET [--reviews FILE]] [--strict] [--json] or diff MANIFEST [--json|--tasks|--html|--csv] [--strict]"

///|
#cfg(any(target="native", target="wasm"))
fn input_error(file : String, message : String) -> Unit {
  let value : Json = {
    "file": Json::string(file),
    "error": Json::string(message),
  }
  println(value.stringify())
  @env.exit(2)
}

///|
#cfg(any(target="native", target="wasm"))
async fn main {
  let args = @env.args()[1:].to_owned()
  if args.contains("--help") {
    println(usage)
    return
  }
  let diff = args.length() >= 2 &&
    args[0] == "diff" &&
    !args[1].has_prefix("--")
  let mut format = "json"
  let options = if diff {
    let mut strict = false
    let mut seen = false
    for opt in args[2:] {
      if opt == "--strict" && !strict {
        strict = true
        continue
      }
      if seen || !["--json", "--tasks", "--html", "--csv"].contains(opt) {
        input_error("arguments", usage)
        return
      }
      seen = true
      format = opt[2:].to_owned()
    }
    Options::{ files: [args[1]], batch: false, strict, }
  } else {
    match parse_args(args) {
      Some(v) => v
      None => {
        input_error("arguments", usage)
        return
      }
    }
  }
  if options.files.length() > 33 {
    input_error("targets", "At most 32 targets")
    return
  }
  let mut total : Int64 = 0
  let texts = []
  for i, file in options.files {
    let role = if diff { "manifest" } else { label(options.batch, i) }
    let size = @fs.file_size(file[:]) catch {
      _ => {
        input_error(role, "Cannot read file")
        return
      }
    }
    total += size
    if size > 33554432 || total > 67108864 {
      input_error(role, "File size limit exceeded")
      return
    }
    let data = @fs.read_binary(file[:]) catch {
      _ => {
        input_error(role, "Cannot read file")
        return
      }
    }
    let text = @utf8.decode(data[:], ignore_bom=true) catch {
      _ => {
        input_error(role, "Invalid UTF-8")
        return
      }
    }
    texts.push(text)
  }
  let report = if diff {
    @l10n.diff_json(texts[0])
  } else {
    evaluate(texts, options.batch)
  }
  if diff && format != "json" && exit_code(report, false) != 2 {
    println(@l10n.export_report(texts[0], format))
  } else {
    println(report)
  }
  let code = exit_code(report, options.strict)
  if code != 0 {
    @env.exit(code)
  }
}

///|
#cfg(not(any(target="native", target="wasm")))
fn main {
  println(usage)
  @env.exit(2)
}
