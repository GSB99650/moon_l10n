///|
#derive(ToJson, Eq)
pub(all) struct Diagnostic {
  file : String
  path : String
  code : String
  severity : String
  position : Int32
  reason : String
  suggestion : String
}

///|
fn problem(
  file : String,
  path : String,
  code : String,
  pos : Int32,
  reason : String,
  advice : String,
) -> Diagnostic {
  {
    file,
    path,
    code,
    position: pos,
    reason,
    suggestion: advice,
    severity: if code == "extra" || code == "stale" {
      "warning"
    } else {
      "error"
    },
  }
}

///|
fn diagnosed(f : Finding) -> Diagnostic {
  let (reason, advice) = match f.code {
    "empty" => ("Blank translation", "Translate the source label")
    "missing" =>
      ("Missing " + f.expected, "Add the corresponding key or array item")
    "extra" => ("Unexpected " + f.actual, "Check references before removing it")
    "type" =>
      (
        "Expected " + f.expected + ", got " + f.actual,
        "Restore the expected JSON type",
      )
    "stale" =>
      (
        "Source changed, translation unchanged", "Translate or review the change",
      )
    _ =>
      (
        "Missing [" + f.expected + "], unexpected [" + f.actual + "]",
        "Match format, names and multiplicity",
      )
  }
  problem("target", f.path, f.code, 0, reason, advice)
}

///|
fn base_locale(tag : String) -> String {
  if tag.is_empty() {
    return ""
  }
  tag.to_lower().replace_all(old="_", new="-").split("-").to_array()[0].to_owned()
}

///|
/// Categories reachable in the supported locale profiles. Exact selectors
/// and select cases are product decisions and never dropped for a locale.
fn category_supported(key : String, ty : String, locale : String) -> Bool {
  if ty == "select" || key == "other" || key.has_prefix("=") {
    return true
  }
  let lang = base_locale(locale)
  if ["zh", "ja", "ko", "th", "vi"].contains(lang) {
    return false
  }
  if ty == "selectordinal" {
    if lang == "en" {
      return ["one", "two", "few"].contains(key)
    }
    if lang == "fr" {
      return key == "one"
    }
    if ["de", "es", "ru", "ar"].contains(lang) {
      return false
    }
    return true
  }
  match lang {
    "en" | "de" => key == "one"
    "fr" | "es" => key == "one" || key == "many"
    "ru" | "pl" => ["one", "few", "many"].contains(key)
    _ => true
  }
}

///|
priv struct Arg {
  id : String
  ty : String
  at : Int32
  arms : Array[Branch]
}

///|
fn arguments(tree : Array[MessageNode]) -> Array[Arg] {
  let result : Array[Arg] = []
  for node in tree {
    match node {
      Argument(id, ty, arms, at) => result.push({ id, ty, arms, at, })
      Pound(at) => result.push({ id: "#", ty: "pound", arms: [], at, })
      Text(_, _) => ()
    }
  }
  result.sort_by_key(fn(a) { a.id + ":" + a.ty })
  result
}

///|
/// Compare named arguments at their actual branch boundary. For a new
/// target plural category, the source's other branch supplies the contract.
fn compare_tree(
  src : Array[MessageNode],
  dst : Array[MessageNode],
  locale : String,
  at : Int32,
  context : String,
) -> Unit raise MessageError {
  let left = arguments(src)
  let right = arguments(dst)
  for i, a in left {
    if i >= right.length() {
      raise InvalidMessage(
        at,
        context + " missing " + a.id,
        "Restore the missing argument in this branch",
      )
    }
    let b = right[i]
    if a.id != b.id || a.ty != b.ty {
      raise InvalidMessage(
        b.at,
        context +
        " expected " +
        a.id +
        ":" +
        a.ty +
        ", got " +
        b.id +
        ":" +
        b.ty,
        "Match the source argument name and type",
      )
    }
    if a.arms.is_empty() {
      continue
    }
    let expected : Map[String, Branch] = Map([])
    let actual : Map[String, Branch] = Map([])
    for arm in a.arms {
      expected[arm.key] = arm
    }
    for arm in b.arms {
      actual[arm.key] = arm
    }
    for arm in a.arms {
      if !actual.contains(arm.key) && category_supported(arm.key, a.ty, locale) {
        raise InvalidMessage(
          b.at,
          context + " missing branch " + a.id + "." + arm.key,
          "Add the missing selector with a translated message",
        )
      }
    }
    for arm in b.arms {
      if !expected.contains(arm.key) &&
        (
          a.ty == "select" ||
          arm.key.has_prefix("=") ||
          !category_supported(arm.key, a.ty, locale)
        ) {
        raise InvalidMessage(
          arm.position,
          context + " unexpected branch " + arm.key,
          "Use a source selector or target-language category",
        )
      }
      let reference = expected.get(arm.key).unwrap_or(expected["other"])
      compare_tree(
        reference.nodes,
        arm.nodes,
        locale,
        arm.position,
        context + "/" + a.id + "." + arm.key,
      )
    }
  }
  if right.length() > left.length() {
    let extra = right[left.length()]
    raise InvalidMessage(
      extra.at,
      context + " extra " + extra.id,
      "Check for repeated or unknown arguments",
    )
  }
}

///|
pub fn inspect_message(
  source : String,
  target : String,
  locale~ : String,
  path~ : String = "",
) -> Diagnostic? {
  let src = parse_message(source) catch {
    InvalidMessage(at, why, fix) =>
      return Some(problem("source", path, "icu_syntax", at, why, fix))
  }
  let dst = parse_message(target) catch {
    InvalidMessage(at, why, fix) =>
      return Some(problem("target", path, "icu_syntax", at, why, fix))
  }
  compare_tree(src, dst, locale, 0, "message") catch {
    InvalidMessage(at, why, fix) =>
      return Some(problem("target", path, "icu_structure", at, why, fix))
  }
  None
}
