///|
/// Source ranges and positions are zero-based Unicode scalar offsets.
/// Text spans preserve the original spelling, including apostrophe escapes.
pub(all) enum MessageNode {
  Text(Int32, Int32)
  Pound(Int32)
  Argument(String, String, Array[Branch], Int32)
}

///|
pub(all) struct Branch {
  key : String
  nodes : Array[MessageNode]
  position : Int32
}

///|
pub(all) suberror MessageError {
  InvalidMessage(Int32, String, String)
}

///|
priv struct Reader {
  cs : Array[Char]
  mut at : Int32
  mut total : Int32
}

///|
fn Reader::has(self : Reader, c : Char) -> Bool {
  self.at < self.cs.length() && self.cs[self.at] == c
}

///|
fn Reader::space(self : Reader) -> Unit {
  while self.at < self.cs.length() && self.cs[self.at].is_whitespace() {
    self.at += 1
  }
}

///|
fn Reader::expect(self : Reader, c : Char) -> Unit raise MessageError {
  self.space()
  if !self.has(c) {
    raise InvalidMessage(
      self.at,
      "Expected '\{c}'",
      "Check delimiters and branch bodies",
    )
  }
  self.at += 1
}

///|
fn Reader::word(
  self : Reader,
  exact~ : Bool = false,
) -> String raise MessageError {
  self.space()
  let start = self.at
  if exact && self.has('=') {
    self.at += 1
    let digits = self.at
    while self.at < self.cs.length() && self.cs[self.at].is_ascii_digit() {
      self.at += 1
    }
    if self.at == digits {
      raise InvalidMessage(
        start, "Missing exact value", "Use =0 or another unsigned integer",
      )
    }
    if self.at - digits > 9 || (self.at - digits > 1 && self.cs[digits] == '0') {
      raise InvalidMessage(
        start, "Unsupported exact value", "Use 0 to 999999999 without padding",
      )
    }
  } else {
    while self.at < self.cs.length() {
      let c = self.cs[self.at]
      if !(c.is_ascii_alphabetic() ||
        c.is_ascii_digit() ||
        c == '_' ||
        c == '-' ||
        (c >= '\u{4e00}' && c <= '\u{9fff}')) {
        break
      }
      self.at += 1
    }
  }
  if self.at == start {
    raise InvalidMessage(
      start, "Missing identifier", "Supply an argument name, type or branch key",
    )
  }
  String::from_array(self.cs[start:self.at])
}

///|
fn Reader::argument(
  self : Reader,
  depth : Int32,
) -> MessageNode raise MessageError {
  let pos = self.at
  self.at += 1
  self.total += 1
  if depth >= 16 || self.total > 512 {
    raise InvalidMessage(
      pos, "Message complexity limit", "Use at most 16 levels and 512 arguments",
    )
  }
  let name = self.word()
  self.space()
  if self.has('}') {
    self.at += 1
    return Argument(name, "string", [], pos)
  }
  self.expect(',')
  let ty = self.word()
  if ["number", "date", "time"].contains(ty) {
    self.expect('}')
    return Argument(name, ty, [], pos)
  }
  if !["plural", "select", "selectordinal"].contains(ty) {
    raise InvalidMessage(
      pos,
      "Unknown type \{ty}",
      "Use number, date, time, plural, select or selectordinal",
    )
  }
  self.expect(',')
  let arms : Array[Branch] = []
  let seen : Map[String, Bool] = Map([])
  self.space()
  while self.at < self.cs.length() && !self.has('}') {
    let start = self.at
    let key = self.word(exact=ty != "select")
    if seen.contains(key) {
      raise InvalidMessage(
        start,
        "Duplicate branch \{key}",
        "Keep exactly one branch per selector",
      )
    }
    if arms.length() >= 64 {
      raise InvalidMessage(
        start, "Too many branches", "Use at most 64 branches per argument",
      )
    }
    if ty != "select" &&
      !key.has_prefix("=") &&
      !["zero", "one", "two", "few", "many", "other"].contains(key) {
      raise InvalidMessage(
        start,
        "Unsupported plural selector \{key}",
        "Use a category or an exact integer. Offsets are not supported",
      )
    }
    seen[key] = true
    self.expect('{')
    let nodes = self.message(depth + 1, ty != "select")
    self.expect('}')
    arms.push({ key, nodes, position: start, })
    self.space()
  }
  if !seen.contains("other") {
    raise InvalidMessage(
      pos,
      "Missing other in \{name}",
      "Add an other {…} fallback",
    )
  }
  self.expect('}')
  Argument(name, ty, arms, pos)
}

///|
/// ICU optional apostrophe mode. Doubled apostrophes are literal. A quote
/// opens only before syntax, so ordinary contractions remain ordinary text.
fn Reader::message(
  self : Reader,
  depth : Int32,
  plural : Bool,
) -> Array[MessageNode] raise MessageError {
  let nodes = []
  let mut start = self.at
  while self.at < self.cs.length() {
    if self.has('}') {
      break
    }
    if self.has('\'') {
      self.at += 1
      if self.has('\'') {
        self.at += 1
        continue
      }
      if self.has('{') || self.has('}') || (plural && self.has('#')) {
        while self.at < self.cs.length() {
          self.at += 1
          if self.cs[self.at - 1] == '\'' {
            if self.has('\'') {
              self.at += 1
            } else {
              break
            }
          }
        }
      }
      continue
    }
    if self.has('{') || (plural && self.has('#')) {
      if start < self.at {
        nodes.push(Text(start, self.at))
      }
      if self.has('{') {
        nodes.push(self.argument(depth))
      } else {
        nodes.push(Pound(self.at))
        self.at += 1
      }
      start = self.at
    } else {
      self.at += 1
    }
  }
  if start < self.at {
    nodes.push(Text(start, self.at))
  }
  nodes
}

///|
pub fn parse_message(text : String) -> Array[MessageNode] raise MessageError {
  if text.length() > 65536 {
    raise InvalidMessage(
      0, "Message too long", "Split messages longer than 65536 UTF-16 units",
    )
  }
  let parser : Reader = { cs: text.to_array(), at: 0, total: 0, }
  let nodes = parser.message(0, false)
  if parser.at != parser.cs.length() {
    raise InvalidMessage(
      parser.at,
      "Unexpected closing brace",
      "Remove the extra brace or quote it",
    )
  }
  nodes
}

///|
fn message_signature(nodes : Array[MessageNode]) -> Array[String] {
  let fields = []
  for node in nodes {
    match node {
      Text(_, _) => ()
      Pound(_) => fields.push("#")
      Argument(name, ty, arms, _) => {
        let parts = []
        for arm in arms {
          parts.push(
            arm.key + "[" + message_signature(arm.nodes).join(",") + "]",
          )
        }
        parts.sort()
        fields.push(name + ":" + ty + "(" + parts.join("|") + ")")
      }
    }
  }
  fields.sort()
  fields
}
