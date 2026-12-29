///|
let usage = "moon run --target wasm cmd/check -- [--batch] SOURCE TARGET [TARGET ... | --previous OLD_SOURCE OLD_TARGET [--reviews FILE]] [--strict] [--json]"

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
  let options = match parse_args(args) {
    Some(v) => v
    None => {
      input_error("arguments", usage)
      return
    }
  }
  let texts = []
  for i, file in options.files {
    let role = label(options.batch, i)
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
  let report = evaluate(texts, options.batch)
  println(report)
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
