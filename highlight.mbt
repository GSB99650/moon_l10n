///|
/// A single replacement with unchanged context. All fragments are decoded
/// text, not HTML. Before and after can each be reconstructed exactly.
#derive(ToJson, Eq)
pub(all) struct RevisionSpan {
  prefix : String
  removed : String
  inserted : String
  suffix : String
}

///|
/// Highlight the smallest contiguous edit without splitting Unicode scalars.
/// Extend the boundaries for a changed decimal run (7 -> 17, 30 -> 31).
pub fn revision_span(before : String, after : String) -> RevisionSpan {
  if before == after {
    return { prefix: before, removed: "", inserted: "", suffix: "", }
  }
  let a = before.to_array()
  let b = after.to_array()
  let mut left = 0
  let mut end_a = a.length()
  let mut end_b = b.length()
  while left < end_a && left < end_b && a[left] == b[left] {
    left += 1
  }
  while end_a > left && end_b > left && a[end_a - 1] == b[end_b - 1] {
    end_a -= 1
    end_b -= 1
  }
  if (left < end_a && a[left].is_ascii_digit()) ||
    (left < end_b && b[left].is_ascii_digit()) {
    while left > 0 && a[left - 1].is_ascii_digit() {
      left -= 1
    }
  }
  if (end_a > left && a[end_a - 1].is_ascii_digit()) ||
    (end_b > left && b[end_b - 1].is_ascii_digit()) {
    while end_a < a.length() && a[end_a].is_ascii_digit() {
      end_a += 1
      end_b += 1
    }
  }
  {
    prefix: String::from_array(a[:left]),
    removed: String::from_array(a[left:end_a]),
    inserted: String::from_array(b[left:end_b]),
    suffix: String::from_array(a[end_a:]),
  }
}
