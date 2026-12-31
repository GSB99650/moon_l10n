///|
#derive(ToJson)
pub(all) struct Change {
  path : String
  kind : String
  before : String
  after : String
}

///|
#derive(ToJson)
pub(all) struct MoveHint {
  from : String
  to : String
  confidence : Int32
  evidence : String
}

///|
#derive(ToJson)
pub(all) struct Changes {
  changes : Array[Change]
  candidates : Array[MoveHint]
}

///|
fn flatten(v : Json, path : String, out : Map[String, Json]) -> Unit {
  if !path.is_empty() {
    out[path] = v
  }
  match v {
    Object(m) =>
      for k, x in m {
        flatten(x, child(path, k), out)
      }
    Array(a) =>
      for i, x in a {
        flatten(x, child(path, i.to_string()), out)
      }
    _ => ()
  }
}

///|
fn index_values(value : Json) -> Map[String, Json] {
  let out = Map([])
  flatten(value, "", out)
  out
}

///|
fn label(v : Json) -> String {
  match v {
    String(s) => s
    Object(_) | Array(_) => kind(v)
    _ => v.stringify()
  }
}

// Keep only unique source text. Repeated labels like "OK" are ambiguous.

///|
fn unique_text(m : Map[String, Json]) -> Map[String, String] {
  let result : Map[String, String] = Map([])
  for p, v in m {
    if v is String(s) && !blank(s) {
      result[s] = if result.contains(s) { "" } else { p }
    }
  }
  result
}

///|
fn changes_between(
  old : Map[String, Json],
  now : Map[String, Json],
  syntax : Syntax,
) -> Changes {
  let changes : Array[Change] = []
  let candidates : Array[MoveHint] = []
  let before_paths = unique_text(old)
  let after_paths = unique_text(now)
  for path in sorted_keys(old) {
    let v = old[path]
    match now.get(path) {
      None =>
        changes.push({ path, kind: "removed", before: label(v), after: "", })
      Some(w) if kind(w) != kind(v) =>
        changes.push({ path, kind: "type", before: kind(v), after: kind(w), })
      Some(w) => {
        if v is Object(_) || v is Array(_) {
          continue
        }
        if label(v) != label(w) {
          changes.push({
            path,
            kind: "changed",
            before: label(v),
            after: label(w),
          })
          if v is String(a) &&
            w is String(b) &&
            tokens_for(a, syntax) != tokens_for(b, syntax) {
            changes.push({ path, kind: "parameters", before: a, after: b, })
          }
        }
      }
    }
  }
  for path in sorted_keys(now) {
    if old.contains(path) {
      continue
    }
    let v = now[path]
    changes.push({ path, kind: "added", before: "", after: label(v), })
    if v is String(s) &&
      after_paths.get(s) == Some(path) &&
      before_paths.get(s) is Some(p) &&
      p != "" &&
      !now.contains(p) {
      candidates.push({
        from: p,
        to: path,
        confidence: 90,
        evidence: "Unique identical source text at one removed and one added path",
      })
    }
  }
  { changes, candidates, }
}

///|
/// Compare source versions without any translation files. Hints never edit a resource.
pub fn diff_catalogs(
  previous : Json,
  current : Json,
  syntax~ : Syntax = Auto,
) -> Changes {
  changes_between(index_values(previous), index_values(current), syntax)
}
