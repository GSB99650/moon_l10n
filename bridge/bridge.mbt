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
