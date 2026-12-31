///|
#export_name("check_json")
pub fn check_json(src : String, dst : String) -> String {
  @l10n.check_json(src, dst)
}

///|
#export_name("compare_json")
pub fn compare_json(
  src : String,
  dst : String,
  prior_src : String,
  prior_dst : String,
) -> String {
  @l10n.compare_json(src, dst, prior_src, prior_dst)
}

///|
#export_name("check_many_json")
pub fn check_many_json(src : String, targets : FixedArray[String]) -> String {
  @l10n.check_many_json(src, Array::from_fixed_array(targets))
}

///|
#export_name("review_json")
pub fn review_json(
  src : String,
  dst : String,
  prev_src : String,
  prev_dst : String,
  records : String,
) -> String {
  @l10n.review_json(src, dst, prev_src, prev_dst, records)
}

///|
/// Both proposals are nonempty by construction, so empty means "no edit".
#export_name("repair_placeholder")
pub fn repair_placeholder(src : String, dst : String) -> String {
  @l10n.repair_placeholder(src, dst).unwrap_or("")
}

///|
#export_name("suggest_number")
pub fn suggest_number(
  src : String,
  dst : String,
  old : String,
  prior : String,
) -> String {
  @l10n.suggest_number(src, dst, previous=(old, prior)).unwrap_or("")
}

///|
#export_name("reusable_translation")
pub fn reusable_translation(
  src : String,
  candidates : FixedArray[String],
) -> String {
  @l10n.reusable_translation(src, Array::from_fixed_array(candidates)).unwrap_or(
    "",
  )
}

///|
#export_name("plan_json")
pub fn plan_json(text : String, candidates : String) -> String {
  @l10n.plan_json(text, candidates)
}

///|
#export_name("diff_json")
pub fn diff_json(text : String) -> String {
  @l10n.diff_json(text)
}

///|
#export_name("export_report")
pub fn export_report(text : String, format : String) -> String {
  @l10n.export_report(text, format)
}

///|
#export_name("revision_span")
pub fn revision_span(a : String, b : String) -> String {
  @json.to_json(@l10n.revision_span(a, b)).stringify()
}
