///|
/// A translator's decision about one specific source edit. Records contain
/// real copy and should be stored with the matching product and locale.
#derive(ToJson, FromJson, Eq)
pub(all) struct Decision {
  path : String
  before : String
  after : String
  translation : String
  reason : String
}

///|
#derive(ToJson)
pub(all) struct ReviewReport {
  errors : Int32
  warnings : Int32
  issues : Array[Finding]
  applied : Array[Decision]
  unused : Array[Decision]
}

///|
pub(all) suberror ReviewError {
  BadDecision(String)
}

///|
priv struct ReviewIndex {
  remaining : Map[String, Decision]
  applied : Array[Decision]
}

///|
fn valid_pointer(path : String) -> Bool {
  if !path.has_prefix("/") {
    return false
  }
  let mut escaped = false
  for c in path {
    if escaped {
      if c != '0' && c != '1' {
        return false
      }
      escaped = false
    } else if c == '~' {
      escaped = true
    }
  }
  !escaped
}

///|
fn index_records(records : Array[Decision]) -> ReviewIndex raise ReviewError {
  let remaining : Map[String, Decision] = Map([])
  for i, d in records {
    if !valid_pointer(d.path) {
      raise BadDecision("records[\{i}]: invalid JSON Pointer")
    }
    if blank(d.reason) {
      raise BadDecision("records[\{i}]: missing review reason")
    }
    if d.before == d.after {
      raise BadDecision("records[\{i}]: source text did not change")
    }
    if remaining.contains(d.path) {
      raise BadDecision("records[\{i}]: duplicate path")
    }
    remaining[d.path] = d
  }
  { remaining, applied: [], }
}

///|
/// Called only after structure, empty-label and placeholder checks pass
/// and the four-way comparison actually finds an unchanged translation.
fn ReviewIndex::accept(
  self : ReviewIndex,
  path : String,
  old : String,
  current : String,
  target : String,
) -> Bool {
  match self.remaining.get(path) {
    Some(d) if d.before == old && d.after == current && d.translation == target => {
      self.applied.push(d)
      self.remaining.remove(path)
      true
    }
    _ => false
  }
}

///|
/// Apply explicit decisions only to stale messages. Unused decisions are
/// returned in input order; callers can remove them after inspecting changes.
pub fn review(
  src : Json,
  dst : Json,
  previous~ : (Json, Json),
  records~ : Array[Decision],
) -> ReviewReport raise ReviewError {
  let index = index_records(records)
  let r = compare(src, dst, Some(previous), None, review=Some(index))
  {
    errors: r.errors,
    warnings: r.warnings,
    issues: r.issues,
    applied: index.applied,
    unused: records.filter(fn(d) { index.remaining.contains(d.path) }),
  }
}

///|
fn parse_reviews(text : String) -> Array[Decision] raise InputError {
  let root = read_catalog(text, "reviews")
  match root {
    Object(m) if m.length() == 2 && m.get("version") == Some(Json::number(1.0)) =>
      match m.get("records") {
        Some(Array(entries)) => {
          let records : Array[Decision] = []
          for i, entry in entries {
            match entry {
              Object(obj) if obj.length() == 5 => ()
              _ =>
                raise Invalid(
                  "reviews",
                  "records[\{i}]: expected exactly five fields",
                )
            }
            let d : Decision = @json.from_json(entry) catch {
              _ =>
                raise Invalid(
                  "reviews",
                  "records[\{i}]: expected string path, before, after, translation and reason",
                )
            }
            records.push(d)
          }
          records
        }
        _ => raise Invalid("reviews", "Expected records array")
      }
    _ => raise Invalid("reviews", "Expected version 1 and records")
  }
}

///|
fn run_review(
  src : String,
  dst : String,
  old_src : String,
  old_dst : String,
  text : String,
) -> String raise InputError {
  let base = read_catalog(src, "source")
  let target = read_catalog(dst, "target")
  let old = read_catalog(old_src, "previousSource")
  let prior = read_catalog(old_dst, "previousTarget")
  let records = parse_reviews(text)
  let r = review(base, target, previous=(old, prior), records~) catch {
    BadDecision(msg) => raise Invalid("reviews", msg)
  }
  @json.to_json(r).stringify()
}

///|
/// JSON interface for offline and CI workflows. Invalid records return a
/// tagged input error rather than silently treating the review as successful.
pub fn review_json(
  src : String,
  dst : String,
  old_src : String,
  old_dst : String,
  decisions : String,
) -> String {
  run_review(src, dst, old_src, old_dst, decisions) catch {
    err => encode_error(err)
  }
}
