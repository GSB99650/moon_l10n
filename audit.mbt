///|
#derive(ToJson, Eq)
pub(all) struct Finding {
  code : String
  path : String
  expected : String
  actual : String
}

///|
#derive(ToJson)
pub(all) struct Report {
  errors : Int32
  warnings : Int32
  issues : Array[Finding]
}

///|
fn child(path : String, key : String) -> String {
  if !key.contains_char('~') && !key.contains_char('/') {
    return path + "/" + key
  }
  path + "/" + key.replace_all(old="~", new="~0").replace_all(old="/", new="~1")
}

///|
fn kind(value : Json) -> String {
  match value {
    Object(_) => "object"
    Array(_) => "array"
    String(_) => "string"
    Number(_) => "number"
    True | False => "boolean"
    Null => "null"
  }
}

///|
fn field_at(value : Json?, key : String) -> Json? {
  match value {
    Some(Object(obj)) => obj.get(key)
    _ => None
  }
}

///|
fn index_at(value : Json?, i : Int32) -> Json? {
  match value {
    Some(Array(items)) if i < items.length() => Some(items[i])
    _ => None
  }
}

///|
/// A resource made entirely of Unicode whitespace, zero-width spaces
/// or stray byte order marks cannot supply a visible label.
fn blank(text : String) -> Bool {
  text.all(fn(c) { c.is_whitespace() || c == '\u{200b}' || c == '\u{feff}' })
}

///|
priv struct WalkState {
  out : Array[Finding]
  cache : Catalog?
  reviews : ReviewIndex?
  syntax : Syntax
}

///|
/// Report a missing subtree once at its root. History is only propagated
/// through matching containers, so a numeric object key is not an array index.
fn walk(
  src : Json,
  dst : Json,
  prev_src : Json?,
  prev_dst : Json?,
  path : String,
  state : WalkState,
) -> Unit {
  let out = state.out
  if kind(src) != kind(dst) {
    out.push({ code: "type", path, expected: kind(src), actual: kind(dst), })
    return
  }
  match (src, dst) {
    (Object(a), Object(b)) => {
      let keys = match state.cache {
        Some(c) => c.keys.get_or_init(path, fn() { sorted_keys(a) })
        None => sorted_keys(a)
      }
      let mut matched = 0
      for k in keys {
        let p = child(path, k)
        match b.get(k) {
          None =>
            out.push({
              code: "missing",
              path: p,
              expected: kind(a[k]),
              actual: "",
            })
          Some(v) => {
            matched += 1
            walk(
              a[k],
              v,
              field_at(prev_src, k),
              field_at(prev_dst, k),
              p,
              state,
            )
          }
        }
      }
      // Sorting is only needed for keys unique to the target.
      if matched == b.length() {
        return
      }
      let extra = b.keys().filter(fn(k) { !a.contains(k) }).to_array()
      extra.sort()
      for k in extra {
        out.push({
          code: "extra",
          path: child(path, k),
          expected: "",
          actual: kind(b[k]),
        })
      }
    }
    (Array(a), Array(b)) => {
      for i, v in a {
        let p = child(path, i.to_string())
        if i < b.length() {
          walk(v, b[i], index_at(prev_src, i), index_at(prev_dst, i), p, state)
        } else {
          out.push({ code: "missing", path: p, expected: kind(v), actual: "", })
        }
      }
      for i = a.length(); i < b.length(); i = i + 1 {
        out.push({
          code: "extra",
          path: child(path, i.to_string()),
          expected: "",
          actual: kind(b[i]),
        })
      }
    }
    (String(a), String(b)) => {
      if blank(b) && !blank(a) {
        out.push({ code: "empty", path, expected: a, actual: b, })
        return
      }
      let left = match state.cache {
        Some(c) => c.params.get_or_init(a, fn() { tokens(a) })
        None => tokens_for(a, state.syntax)
      }
      let right = tokens_for(b, state.syntax)
      if left != right {
        out.push({
          code: "placeholder",
          path,
          expected: difference(left, right).join(" "),
          actual: difference(right, left).join(" "),
        })
        return
      }
      match (prev_src, prev_dst) {
        (Some(String(old)), Some(String(prior))) if old != a && prior == b =>
          match state.reviews {
            Some(index) if index.accept(path, old, a, b) => ()
            _ => out.push({ code: "stale", path, expected: a, actual: old, })
          }
        _ => ()
      }
    }
    _ => ()
  }
}

///|
/// Compare parsed catalogs. A warning is either an extra key or a possible
/// stale translation. Other findings are errors.
pub fn audit(src : Json, dst : Json, previous? : (Json, Json)) -> Report {
  compare(src, dst, previous, None)
}

///|
fn compare(
  src : Json,
  dst : Json,
  previous : (Json, Json)?,
  cache : Catalog?,
  review~ : ReviewIndex? = None,
  syntax~ : Syntax = Auto,
) -> Report {
  let issues = []
  let state : WalkState = { out: issues, cache, reviews: review, syntax, }
  match previous {
    Some((a, b)) => walk(src, dst, Some(a), Some(b), "", state)
    None => walk(src, dst, None, None, "", state)
  }
  let mut warnings = 0
  for item in issues {
    if item.code == "stale" || item.code == "extra" {
      warnings += 1
    }
  }
  { errors: issues.length() - warnings, warnings, issues, }
}

///|
priv suberror InputError {
  Invalid(String, String)
}

///|
/// The JSON parser can represent trees much deeper than recursive audit
/// and UI location walks can safely traverse. Inspect all branches including
/// unmatched subtrees, stopping at the first disallowed container.
fn within_depth(value : Json, budget : Int32) -> Bool {
  match value {
    Object(obj) => {
      if budget == 0 {
        return false
      }
      for _, v in obj {
        if !within_depth(v, budget - 1) {
          return false
        }
      }
    }
    Array(arr) => {
      if budget == 0 {
        return false
      }
      for v in arr {
        if !within_depth(v, budget - 1) {
          return false
        }
      }
    }
    _ => ()
  }
  true
}

///|
fn read_catalog(text : String, side : String) -> Json raise InputError {
  if text.length() > 16777216 {
    raise Invalid(side, "Input exceeds 16 Mi UTF-16 units")
  }
  let value = @json.parse(
    text[:],
    reject_duplicate_keys=true,
    preserve_number_repr=true,
  ) catch {
    err => raise Invalid(side, err.to_string())
  }
  match value {
    Object(_) => {
      if !within_depth(value, 256) {
        raise Invalid(side, "JSON nesting exceeds 256 containers")
      }
      measure(value, 0, { nodes: 0, units: 0, }, side)
      value
    }
    _ => raise Invalid(side, "Expected a JSON object")
  }
}

///|
fn run(
  src : String,
  dst : String,
  history : (String, String)?,
) -> String raise InputError {
  let a = read_catalog(src, "source")
  let b = read_catalog(dst, "target")
  let report = match history {
    None => audit(a, b)
    Some((old, prior)) =>
      audit(
        a,
        b,
        previous=(
          read_catalog(old, "previousSource"),
          read_catalog(prior, "previousTarget"),
        ),
      )
  }
  @json.to_json(report).stringify()
}

///|
fn encode_error(err : InputError) -> String {
  let Invalid(side, message) = err
  let value : Json = {
    "error": Json::string(message),
    "file": Json::string(side),
  }
  value.stringify()
}

///|
/// Check two JSON texts, returning either a Report or an input error as JSON.
pub fn check_json(src : String, dst : String) -> String {
  run(src, dst, None) catch {
    err => encode_error(err)
  }
}

///|
/// Compare the current translation pair against the previous release.
pub fn compare_json(
  src : String,
  dst : String,
  old_src : String,
  old_dst : String,
) -> String {
  run(src, dst, Some((old_src, old_dst))) catch {
    err => encode_error(err)
  }
}
