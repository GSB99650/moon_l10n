///|
#derive(ToJson)
pub(all) struct Task {
  locale : String
  path : String
  source : String
  translation : String
  status : String
}

///|
#derive(ToJson)
pub(all) struct Quality {
  locale : String
  pending : Int32
  review : Int32
  complete : Int32
  invalid : Int32
  counts : Map[String, Int32]
  diagnostics : Array[Diagnostic]
  blocked : Array[String]
}

///|
#derive(ToJson)
pub(all) struct ReleaseReport {
  version : Int32
  errors : Int32
  warnings : Int32
  changes : Array[Change]
  candidates : Array[MoveHint]
  locales : Array[Quality]
  tasks : Array[Task]
  blocked : Bool
}

///|
priv struct Policy {
  critical : Array[String]
  maxStale : Int32
  noNewPlaceholders : Bool
}

///|
fn object_at(v : Json?, name : String) -> Json raise InputError {
  match v {
    Some(Object(_) as obj) => obj
    _ => raise Invalid(name, "Expected object")
  }
}

///|
fn policy_for(raw : Json?) -> Policy raise InputError {
  let policy : Policy = {
    critical: [],
    maxStale: -1,
    noNewPlaceholders: false,
  }
  guard raw is Some(Object(m)) else {
    if raw is None {
      return policy
    }
    raise Invalid("policy", "Expected object")
  }
  let mut maxStale = -1
  let mut noNewPlaceholders = false
  for k, v in m {
    match (k, v) {
      ("critical", Array(a)) =>
        for p in a {
          guard p is String(path) && valid_pointer(path) else {
            raise Invalid("policy", "Expected JSON Pointers")
          }
          policy.critical.push(path)
        }
      ("maxStale", Number(n, ..)) if n >= 0 &&
        n <= 500000 &&
        n.to_int().to_double() == n => maxStale = n.to_int()
      ("noNewPlaceholders", True) => noNewPlaceholders = true
      ("noNewPlaceholders", False) => ()
      _ => raise Invalid("policy", "Unknown or malformed option " + k)
    }
  }
  { critical: policy.critical, maxStale, noNewPlaceholders, }
}

///|
fn syntax_of(value : Json?) -> Syntax raise InputError {
  match value {
    None | Some(String("auto")) => Auto
    Some(String("plain")) => Plain
    Some(String("named")) => Named
    Some(String("printf")) => Printf
    Some(String("icu")) => Icu
    _ => raise Invalid("mode", "Expected auto, plain, named, printf or icu")
  }
}

///|
fn contract_error(code : String) -> Bool {
  code == "placeholder" || code == "icu_syntax" || code == "icu_structure"
}

// All translated leaves have exactly one status. A missing container produces
// one diagnostic but still yields a separate task for every string below it.

///|
fn quality(
  source : Json,
  target : Json,
  previous : (Json, Json)?,
  index : Map[String, Json],
  paths : Array[String],
  locale : String,
  syntax : Syntax,
  policy : Policy,
  tasks : Array[Task],
  review : ReviewIndex?,
) -> Quality {
  let dst = index_values(target)
  let base = compare(
    source,
    target,
    previous,
    None,
    review~,
    syntax=if syntax == Icu { Plain } else { syntax },
  )
  let diagnostics : Array[Diagnostic] = []
  let states : Map[String, String] = Map([])
  let counts : Map[String, Int32] = Map([])
  let blocked = []
  let mut pending = 0
  let mut complete = 0
  let mut invalid = 0
  let mut stale = 0
  for f in base.issues {
    states[f.path] = f.code
    if syntax != Icu || f.code != "stale" {
      diagnostics.push(diagnosed(f))
    }
  }
  for path in paths {
    let value = index[path]
    guard value is String(src) else {
      if states.get(path) == Some("type") {
        match value {
          Object(obj) =>
            for k, _ in obj {
              states[child(path, k)] = "type"
            }
          Array(a) =>
            for i, _ in a {
              states[child(path, i.to_string())] = "type"
            }
          _ => ()
        }
      }
      continue
    }
    let text = match dst.get(path) {
      Some(String(s)) => s
      _ => ""
    }
    let mut code = states
      .get(path)
      .unwrap_or(if dst.contains(path) { "" } else { "missing" })
    if syntax == Icu {
      let check = inspect_message(
        src,
        if ["missing", "empty", "type"].contains(code) {
          src
        } else {
          text
        },
        locale~,
        path~,
      )
      if check is Some(issue) {
        code = issue.code
        diagnostics.push(issue)
      } else if code == "stale" {
        diagnostics.push(
          problem(
            "target", path, "stale", 0, "Translation unchanged", "Review the new source",
          ),
        )
      }
    }
    if code == "" {
      complete += 1
      continue
    }
    let status = match code {
      "missing" | "empty" => {
        pending += 1
        "pending"
      }
      "stale" => {
        stale += 1
        "review"
      }
      _ => {
        invalid += 1
        "invalid"
      }
    }
    tasks.push({ locale, path, source: src, translation: text, status, })
  }
  for key in policy.critical {
    if !index.contains(key) ||
      !dst.contains(key) ||
      states.get(key) == Some("empty") ||
      states.get(key) == Some("type") {
      blocked.push("critical " + key)
    }
  }
  if policy.maxStale >= 0 && stale > policy.maxStale {
    blocked.push("maxStale")
  }
  let prior_errors : Map[String, Bool] = Map([])
  if policy.noNewPlaceholders && previous is Some((a, b)) {
    let old_index = index_values(a)
    let previous_quality = quality(
      a,
      b,
      None,
      old_index,
      sorted_keys(old_index),
      locale,
      syntax,
      { critical: [], noNewPlaceholders: false, maxStale: -1, },
      [],
      None,
    )
    for d in previous_quality.diagnostics {
      if contract_error(d.code) {
        prior_errors[d.path] = true
      }
    }
  }
  for i, d in diagnostics {
    counts[d.code] = counts.get(d.code).unwrap_or(0) + 1
    if policy.noNewPlaceholders &&
      contract_error(d.code) &&
      !prior_errors.contains(d.path) {
      blocked.push("noNewPlaceholders " + d.path)
    }
    if d.file == "target" {
      diagnostics[i] = { ..d, file: locale, }
    }
  }
  {
    locale,
    complete,
    pending,
    invalid,
    review: stale,
    counts,
    diagnostics,
    blocked,
  }
}

///|
fn analyze(text : String) -> ReleaseReport raise InputError {
  let root = read_catalog(text, "manifest")
  let get = fn(k) { field_at(Some(root), k) }
  let source = object_at(get("source"), "source")
  let index = index_values(source)
  let paths = sorted_keys(index)
  let previous = match get("previousSource") {
    None => None
    Some(v) => Some(object_at(Some(v), "previousSource"))
  }
  let policy = policy_for(get("policy"))
  let syntax = syntax_of(get("mode"))
  guard get("locales") is Some(Array(items)) &&
    items.length() > 0 &&
    items.length() <= 32 else {
    raise Invalid("locales", "Expected 1 to 32 locales")
  }
  if index.length() * items.length() > 500000 {
    raise Invalid("locales", "Combined analysis exceeds 500000 source nodes")
  }
  // Bound worst-case expansion when all locales need the same long labels.
  let mut expanded = 0
  for path, v in index {
    expanded += path.length()
    if v is String(s) {
      expanded += s.length()
    }
    if expanded > 33554432 / items.length() {
      raise Invalid("locales", "Split large translations across manifests")
    }
  }
  let delta : Changes = match previous {
    None => { changes: [], candidates: [], }
    Some(old) => changes_between(index_values(old), index, syntax)
  }
  let locales = []
  let tasks = []
  let mut errors = 0
  let mut warnings = 0
  let mut blocked = false
  let names : Map[String, Bool] = Map([])
  for i, item in items {
    let role = "locales[\{i}]"
    guard field_at(Some(item), "locale") is Some(String(locale)) &&
      !blank(locale) &&
      locale.length() <= 64 &&
      !names.contains(locale) else {
      raise Invalid(role, "Expected unique nonblank locale (up to 64 units)")
    }
    names[locale] = true
    let target = object_at(field_at(Some(item), "target"), role + ".target")
    let history = match (previous, field_at(Some(item), "previousTarget")) {
      (Some(a), Some(b)) =>
        Some((a, object_at(Some(b), role + ".previousTarget")))
      (_, None) => None
      _ => raise Invalid(role, "previousTarget requires previousSource")
    }
    let review = match field_at(Some(item), "reviews") {
      None => None
      Some(v) => {
        if history is None {
          raise Invalid(role, "Reviews require both snapshots")
        }
        let entries = parse_reviews(v.stringify())
        let decisions = index_records(entries) catch {
          BadDecision(msg) => raise Invalid(role, msg)
        }
        Some(decisions)
      }
    }
    let result = quality(
      source, target, history, index, paths, locale, syntax, policy, tasks, review,
    )
    for d in result.diagnostics {
      if d.severity == "warning" {
        warnings += 1
      } else {
        errors += 1
      }
    }
    if !result.blocked.is_empty() {
      blocked = true
    }
    locales.push(result)
  }
  {
    version: 1,
    errors,
    warnings,
    locales,
    tasks,
    blocked,
    changes: delta.changes,
    candidates: delta.candidates,
  }
}

///|
/// Versioned, deterministic JSON. Input failures use the legacy file/error envelope.
pub fn diff_json(text : String) -> String {
  let report = analyze(text) catch { err => return encode_error(err) }
  @json.to_json(report).stringify()
}
