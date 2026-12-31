///|
/// Keep brace style and multiplicity. Unlike named arguments, sequential
/// printf conversions cannot be reordered without changing their meaning.
pub fn tokens(text : String) -> Array[String] {
  tokens_for(text, Auto)
}

///|
/// Use Icu with inspect_message for structural branch validation.
#derive(Eq)
pub(all) enum Syntax {
  Auto
  Plain
  Printf
  Named
  Icu
}

///|
pub fn tokens_for(text : String, mode : Syntax) -> Array[String] {
  if mode == Plain || text.is_empty() {
    return []
  }
  if mode == Icu {
    let ast = parse_message(text) catch { _ => return [] }
    return message_signature(ast)
  }
  if !text.contains_char('{') && !text.contains_char('%') {
    return []
  }
  let chars = text.to_array()
  let n = chars.length()
  let result : Array[String] = []
  let mut i = 0
  let mut slot = 0
  while i < n {
    if chars[i] == '\\' {
      // Escape the entire opener. Otherwise the second brace in
      // a double-brace or dollar-brace token becomes a false match.
      let wide = i + 2 < n &&
        (chars[i + 1] == '$' || chars[i + 1] == '{') &&
        chars[i + 2] == '{'
      i += if wide { 3 } else { 2 }
      continue
    }
    if mode != Named && chars[i] == '%' && i + 1 < n {
      if chars[i + 1] == '%' {
        i += 2
        continue
      }
      if printf_at(chars, i) is Some((end, consumed)) {
        // Avoid reading a word after a numeric percentage as a conversion.
        // Explicit Printf is available for intentionally adjacent text.
        if mode == Auto &&
          i > 0 &&
          chars[i - 1].is_ascii_digit() &&
          end == i + 2 &&
          end < n &&
          chars[end].is_ascii_alphabetic() {
          i += 1
          continue
        }
        let spec = String::from_array(chars[i:end])
        if consumed == 0 {
          result.push(spec)
        } else {
          slot += consumed
          result.push("#\{slot}:\{spec}")
        }
        i = end
        continue
      }
    }
    let dollar = chars[i] == '$' && i + 1 < n && chars[i + 1] == '{'
    if mode != Printf && (dollar || chars[i] == '{') {
      let double = !dollar && i + 1 < n && chars[i + 1] == '{'
      let start = i + (if dollar || double { 2 } else { 1 })
      let mut j = start
      while j < n && chars[j].is_whitespace() {
        j += 1
      }
      let name_start = j
      while j < n &&
            (
              chars[j].is_ascii_alphabetic() ||
              (chars[j] >= '\u{4e00}' && chars[j] <= '\u{9fff}') ||
              chars[j].is_ascii_digit() ||
              "_.-".contains_char(chars[j])
            ) {
        j += 1
      }
      let end = j
      while j < n && chars[j].is_whitespace() {
        j += 1
      }
      if end > name_start &&
        j < n &&
        chars[j] == '}' &&
        (!double || (j + 1 < n && chars[j + 1] == '}')) {
        let name = String::from_array(chars[name_start:end])
        result.push(
          if double {
            "{{" + name + "}}"
          } else if dollar {
            String::from_array(chars[i:start]) + name + "}"
          } else {
            "{" + name + "}"
          },
        )
        i = j + (if double { 2 } else { 1 })
        continue
      }
      i = start
      continue
    }
    i += 1
  }
  result.sort()
  result
}

///|
/// Multiset subtraction on two sorted token lists, in linear time.
fn difference(a : Array[String], b : Array[String]) -> Array[String] {
  let diff = []
  let mut j = 0
  for item in a {
    while j < b.length() && b[j] < item {
      j += 1
    }
    if j < b.length() && b[j] == item {
      j += 1
    } else {
      diff.push(item)
    }
  }
  diff
}
