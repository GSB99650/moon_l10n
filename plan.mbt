///|
#derive(FromJson)
priv struct Candidate {
  path : String
  code : String
  src : String
  before : String
  prior : String
  start : Int32
  end : Int32
}

///|
#derive(ToJson)
pub(all) struct Edit {
  path : String
  src : String
  before : String
  after : String
  start : Int32
  end : Int32
  manual : Bool
}

// Offsets come from the raw editor buffer, in UTF-16 units. Validate each
// original literal before trusting the supplied offsets. Never parse numbers.

///|
pub fn plan_json(original : String, candidates : String) -> String {
  let values = @json.parse(candidates[:], reject_duplicate_keys=true) catch {
    _ => return "[]"
  }
  let items : Array[Candidate] = @json.from_json(values) catch {
    _ => return "[]"
  }
  let edits : Array[Edit] = []
  let mut cursor = 0
  items.sort_by_key(fn(c) { c.start })
  for c in items {
    if c.start < cursor ||
      c.start >= c.end ||
      c.end > original.length() ||
      !valid_pointer(c.path) {
      return "[]"
    }
    let literal = @json.parse(original[c.start:c.end]) catch {
      _ => return "[]"
    }
    if literal != Json::string(c.before) {
      return "[]"
    }
    cursor = c.end
    let proposed = match c.code {
      "placeholder" => repair_placeholder(c.src, c.before)
      "stale" => suggest_number(c.src, c.before, previous=(c.prior, c.before))
      _ => None
    }
    if proposed is Some(after) && after != c.before {
      edits.push({
        path: c.path,
        src: c.src,
        before: c.before,
        after,
        start: c.start,
        end: c.end,
        manual: c.code == "stale",
      })
    }
  }
  @json.to_json(edits).stringify()
}
