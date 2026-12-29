///|
/// Index after a non-zero "n$" reference, or the original position.
/// Preserve indices as text. No conversion to machine integers is needed.
fn after_position(cs : Array[Char], i : Int32) -> Int32 {
  if i >= cs.length() || cs[i] == '0' || !cs[i].is_ascii_digit() {
    return i
  }
  let mut j = i + 1
  while j < cs.length() && cs[j].is_ascii_digit() {
    j += 1
  }
  if j < cs.length() && cs[j] == '$' {
    j + 1
  } else {
    i
  }
}

///|
/// Width and precision may be literal digits or a star consuming an
/// argument. A positional conversion must also number its stars.
fn read_extent(cs : Array[Char], i : Int32, numbered : Bool) -> Int32? {
  if i >= cs.length() {
    return None
  }
  if cs[i] == '*' {
    let j = after_position(cs, i + 1)
    if numbered != (j != i + 1) {
      return None
    }
    return Some(j)
  }
  let mut j = i
  while j < cs.length() && cs[j].is_ascii_digit() {
    j += 1
  }
  if j == i {
    None
  } else {
    Some(j)
  }
}

///|
/// Return the exclusive end and the number of sequential arguments used.
/// The value follows the optional width and precision in the argument list.
fn printf_at(cs : Array[Char], start : Int32) -> (Int32, Int32)? {
  let n = cs.length()
  let mut j = after_position(cs, start + 1)
  let numbered = j != start + 1
  let mut count = 1
  while j < n && "-+0#".contains_char(cs[j]) {
    j += 1
  }
  if j < n && (cs[j] == '*' || cs[j].is_ascii_digit()) {
    if cs[j] == '*' {
      count += 1
    }
    guard read_extent(cs, j, numbered) is Some(end) else { return None }
    j = end
  }
  if j < n && cs[j] == '.' {
    j += 1
    guard read_extent(cs, j, numbered) is Some(end) else { return None }
    if cs[j] == '*' {
      count += 1
    }
    j = end
  }
  let length = j
  if j < n && "hljztL".contains_char(cs[j]) {
    j += 1
    if j < n && (cs[length] == 'h' || cs[length] == 'l') && cs[j] == cs[length] {
      j += 1
    }
  }
  if j >= n {
    return None
  }
  let valid = match cs[j] {
    'd' | 'i' | 'u' => cs[length] != 'L'
    'f' =>
      length == j ||
      (j == length + 1 && (cs[length] == 'l' || cs[length] == 'L'))
    's' => length == j || (j == length + 1 && cs[length] == 'l')
    '@' => length == j
    _ => false
  }
  if !valid {
    return None
  }
  Some((j + 1, if numbered { 0 } else { count }))
}
