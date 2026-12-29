///|
/// Refuse escaped, nested, mixed, positional and repeated fields even when
/// only one token is mismatched.
fn lone_field(text : String) -> (String, String)? {
  if text.contains_char('\\') || text.contains_char('%') {
    return None
  }
  guard tokens(text) is [token] else { return None }
  let style = if token.has_prefix("{{") {
    "{{"
  } else if token.has_prefix("$") {
    "$" + "{"
  } else {
    "{"
  }
  let width = if style == "{{" { 2 } else { 1 }
  let mut left = 0
  let mut right = 0
  for ch in text {
    if ch == '{' {
      left += 1
    }
    if ch == '}' {
      right += 1
    }
  }
  if left != width || right != width {
    return None
  }
  let cs = token.to_array()
  let first = style.length()
  if cs[first].is_ascii_digit() || ".-".contains_char(cs[first]) {
    return None
  }
  Some((style, String::from_array(cs[first:cs.length() - width])))
}

///|
/// Preserve translated text and whitespace around a single named argument.
/// Re-scan the proposed edit before returning it.
pub fn repair_placeholder(source : String, target : String) -> String? {
  guard lone_field(source) is Some((style, wanted)) else { return None }
  guard lone_field(target) is Some((actual, found)) else { return None }
  if style != actual || wanted == found {
    return None
  }
  let cs = target.to_array()
  let mut i = 0
  while i < cs.length() && cs[i] != '{' {
    i += 1
  }
  i += if style == "{{" { 2 } else { 1 }
  while i < cs.length() && cs[i].is_whitespace() {
    i += 1
  }
  let end = i + found.to_array().length()
  if end > cs.length() {
    return None
  }
  let value = String::from_array(cs[:i]) + wanted + String::from_array(cs[end:])
  if tokens(value) == tokens(source) {
    Some(value)
  } else {
    None
  }
}

///|
/// Isolate a single unsigned ASCII integer in ordinary copy.
fn integer_parts(text : String) -> (String, String, String)? {
  let cs = text.to_array()
  let mut start = -1
  let mut end = -1
  for i, ch in cs {
    if "{}%$\\<>".contains_char(ch) {
      return None
    }
    if ch.is_ascii_digit() {
      if start < 0 {
        start = i
      } else if end != i {
        return None
      }
      end = i + 1
    }
  }
  if start < 0 || (cs[start] == '0' && end - start > 1) {
    return None
  }
  if start > 0 {
    let c = cs[start - 1]
    if c.is_ascii_alphabetic() || "+-−.,:/_".contains_char(c) {
      return None
    }
  }
  if end < cs.length() {
    let c = cs[end]
    if c.is_ascii_alphabetic() || "+-−:/_".contains_char(c) {
      return None
    }
  }
  Some(
    (
      String::from_array(cs[:start]),
      String::from_array(cs[start:end]),
      String::from_array(cs[end:]),
    ),
  )
}

///|
/// Manual opt-in only. A matching number cannot prove shared meaning or units.
pub fn suggest_number(
  source : String,
  target : String,
  previous~ : (String, String),
) -> String? {
  let (old, prior) = previous
  if prior != target || old == source {
    return None
  }
  guard integer_parts(old) is Some((prefix, original, suffix)) else {
    return None
  }
  guard integer_parts(source) is Some((before, updated, after)) else {
    return None
  }
  if prefix != before || suffix != after {
    return None
  }
  guard integer_parts(target) is Some((left, value, right)) else { return None }
  if value != original {
    return None
  }
  Some(left + updated + right)
}
