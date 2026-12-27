///|
/// Keep brace style and multiplicity. Unlike named arguments, sequential
/// printf conversions cannot be reordered without changing their meaning.
pub fn tokens(text : String) -> Array[String] {
  let chars = text.to_array()
  let n = chars.length()
  let result : Array[String] = []
  let mut i = 0
  let mut slot = 0
  while i < n {
    if chars[i] == '\\' {
      i += 2
      continue
    }
    if chars[i] == '%' && i + 1 < n {
      if chars[i + 1] == '%' {
        i += 2
        continue
      }
      let mut j = i + 1
      while j < n && chars[j].is_ascii_digit() {
        j += 1
      }
      let numbered = j > i + 1 && j < n && chars[j] == '$'
      if numbered {
        j += 1
      }
      if (numbered || j == i + 1) && j < n && "sdfiu".contains_char(chars[j]) {
        let spec = String::from_array(chars[i:j + 1])
        if numbered {
          result.push(spec)
        } else {
          slot += 1
          result.push("#\{slot}:\{spec}")
        }
        i = j + 1
        continue
      }
    }
    let dollar = chars[i] == '$' && i + 1 < n && chars[i + 1] == '{'
    if dollar || chars[i] == '{' {
      let double = !dollar && i + 1 < n && chars[i + 1] == '{'
      let start = i + (if dollar || double { 2 } else { 1 })
      let mut j = start
      while j < n && chars[j].is_ascii_whitespace() {
        j += 1
      }
      let name_start = j
      while j < n &&
            (
              chars[j].is_ascii_alphabetic() ||
              chars[j].is_ascii_digit() ||
              "_.-".contains_char(chars[j])
            ) {
        j += 1
      }
      let end = j
      while j < n && chars[j].is_ascii_whitespace() {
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
