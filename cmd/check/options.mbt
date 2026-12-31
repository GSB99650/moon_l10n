///|
priv struct Options {
  files : Array[String]
  batch : Bool
  strict : Bool
}

///|
/// Keep argument parsing independent of the filesystem and platform.
fn parse_args(args : Array[String]) -> Options? {
  let mut batch = false
  let mut strict = false
  let mut json = false
  let positional = []
  for arg in args {
    match arg {
      "--batch" if !batch => batch = true
      "--strict" if !strict => strict = true
      "--json" if !json => json = true
      _ => positional.push(arg)
    }
  }
  let n = positional.length()
  if n < 2 {
    return None
  }
  if !batch && n != 2 && n != 5 && n != 7 {
    return None
  }
  let files = []
  for i, arg in positional {
    if !batch && i == 2 {
      if arg != "--previous" {
        return None
      }
    } else if !batch && i == 5 {
      if arg != "--reviews" {
        return None
      }
    } else {
      if arg.has_prefix("--") || arg.is_empty() {
        return None
      }
      files.push(arg)
    }
  }
  Some({ files, batch, strict, })
}

///|
fn label(batch : Bool, i : Int32) -> String {
  if batch && i > 0 {
    return "target[\{i-1}]"
  }
  match i {
    0 => "source"
    1 => "target"
    2 => "previousSource"
    3 => "previousTarget"
    _ => "reviews"
  }
}

///|
fn evaluate(texts : Array[String], batch : Bool) -> String {
  if batch {
    return @l10n.check_many_json(texts[0], texts[1:].to_owned())
  }
  match texts {
    [a, b] => @l10n.check_json(a, b)
    [a, b, c, d] => @l10n.compare_json(a, b, c, d)
    [a, b, c, d, r] => @l10n.review_json(a, b, c, d, r)
    _ => "{\"error\":\"Invalid file count\"}"
  }
}

///|
fn exit_code(text : String, strict : Bool) -> Int32 {
  let result = @json.parse(text[:]) catch { _ => return 2 }
  match result {
    Object(fields) =>
      match (fields.get("errors"), fields.get("warnings")) {
        (Some(Number(errors, ..)), Some(Number(warnings, ..))) =>
          if fields.get("blocked") == Some(Json::boolean(true)) ||
            errors > 0 ||
            (strict && warnings > 0) {
            1
          } else {
            0
          }
        _ => 2
      }
    _ => 2
  }
}
