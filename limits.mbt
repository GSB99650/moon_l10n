///|
priv struct Budget {
  mut nodes : Int32
  mut units : Int32
}

// Account for repeated parent names before materializing JSON Pointers.

///|
fn measure(
  value : Json,
  width : Int32,
  budget : Budget,
  side : String,
) -> Unit raise InputError {
  budget.nodes += 1
  budget.units += width
  if budget.nodes > 500000 || width > 8192 || budget.units > 33554432 {
    raise Invalid(
      side, "Resource limit: 500000 nodes, 8192 per path, 32 Mi total path units",
    )
  }
  match value {
    Object(m) =>
      for key, v in m {
        if key.length() > 8192 {
          raise Invalid(side, "Key exceeds 8192 UTF-16 units")
        }
        let mut size = key.length() + 1
        if key.contains_char('/') || key.contains_char('~') {
          for c in key {
            if c == '/' || c == '~' {
              size += 1
            }
          }
        }
        measure(v, width + size, budget, side)
      }
    Array(a) =>
      for i, v in a {
        measure(v, width + 1 + i.to_string().length(), budget, side)
      }
    _ => ()
  }
}
