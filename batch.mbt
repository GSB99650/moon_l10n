///|
/// An ordered list, not a map: targets in separate directories may share
/// the same file name. Results always follow the caller's input order.
#derive(ToJson)
pub(all) struct BatchReport {
  errors : Int32
  warnings : Int32
  reports : Array[Report]
}

///|
/// Compare multiple already parsed targets with one source.
pub fn audit_many(src : Json, targets : Array[Json]) -> BatchReport {
  let plan = catalog(src)
  let reports = targets.map(fn(t) { plan.audit(t) })
  summarize(reports)
}

///|
fn summarize(reports : Array[Report]) -> BatchReport {
  let mut errors = 0
  let mut warnings = 0
  for report in reports {
    errors += report.errors
    warnings += report.warnings
  }
  { errors, warnings, reports, }
}

///|
/// Parse the source only once. Fail the batch on invalid input so callers
/// never mistake partial results for a successful release check.
pub fn check_many_json(src : String, targets : Array[String]) -> String {
  try {
    let base = catalog(read_catalog(src, "source"))
    if targets.is_empty() {
      raise Invalid("targets", "Expected at least one target")
    }
    if targets.length() > 32 {
      raise Invalid("targets", "At most 32 targets")
    }
    let mut total = 0
    let mut issues = 0
    let reports = []
    for i, text in targets {
      let target = read_catalog(text, "target[\{i}]")
      total += text.length()
      if total > 33554432 {
        raise Invalid("targets", "Target budget exceeded")
      }
      let r = base.audit(target)
      issues += r.issues.length()
      if issues > 200000 {
        raise Invalid("targets", "Too many issues in batch")
      }
      reports.push(r)
    }
    @json.to_json(summarize(reports)).stringify()
  } catch {
    err => encode_error(err)
  }
}
