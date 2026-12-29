///|
/// A private snapshot with lazy indexes. Each cache is scoped to one
/// source, never global. Missing target subtrees do not have to be indexed.
struct Catalog {
  source : Json
  keys : Map[String, Array[String]]
  params : Map[String, Array[String]]
}

///|
fn copy_source(value : Json) -> Json {
  match value {
    Object(a) => Json::object(a.map(fn(_, v) { copy_source(v) }))
    Array(a) => Json::array(a.map(copy_source))
    _ => value
  }
}

///|
fn catalog(source : Json) -> Catalog {
  { source, keys: Map([]), params: Map([]), }
}

///|
/// Take a snapshot for repeated checks. Mutating the caller's arrays or
/// objects later cannot change the cached keys or source text.
pub fn prepare(src : Json) -> Catalog {
  catalog(copy_source(src))
}

///|
/// Run a new comparison without retaining any target or previous release.
pub fn Catalog::audit(
  self : Catalog,
  dst : Json,
  previous? : (Json, Json),
) -> Report {
  compare(self.source, dst, previous, Some(self))
}

///|
fn sorted_keys(obj : Map[String, Json]) -> Array[String] {
  let keys = obj.keys().to_array()
  keys.sort()
  keys
}
