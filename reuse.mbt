///|
/// Pick a suggestion from reviewed occurrences of exactly the same source.
/// Callers supply candidates from one locale, excluding unresolved findings.
/// An empty translation supplies no evidence. A conflicting or broken
/// non-empty label disqualifies the whole suggestion, regardless of order.
/// The user still decides whether the context and meaning match.
pub fn reusable_translation(
  source : String,
  candidates : Array[String],
) -> String? {
  if blank(source) {
    return None
  }
  let mut result = None
  for candidate in candidates {
    if blank(candidate) {
      continue
    }
    match result {
      None => {
        if tokens(candidate) != tokens(source) {
          return None
        }
        result = Some(candidate)
      }
      Some(value) if value != candidate => return None
      _ => ()
    }
  }
  result
}
