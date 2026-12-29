///|
/// Exercise the public API only. No host filesystem, JS or network required.
fn print_finding(item : @l10n.Finding) -> Unit {
  let detail = match item.code {
    "placeholder" =>
      "占位符不同，缺少「\{item.expected}」，多出「\{item.actual}」"
    "empty" => "译文为空，原文为「\{item.expected}」"
    "stale" =>
      "原文从「\{item.actual}」改成「\{item.expected}」，译文未变，请复核"
    "type" => "应为 \{item.expected}，实际为 \{item.actual}"
    "missing" => "缺少字段，类型为 \{item.expected}"
    "extra" => "译文有额外字段，请复核"
    _ => item.code
  }
  println("  \{item.path}  \{detail}")
}

///|
fn main {
  let source : Json = {
    "account": {
      "welcome": "Welcome, {name}!",
      "trial": "Free for 30 days",
      "logout": "Sign out",
    },
    "cart": { "items": "{count} items", "payment": "Pay now" },
    "help": ["Support", "Terms"],
  }
  let target : Json = {
    "account": {
      "welcome": "欢迎，{name}！",
      "trial": "免费试用 7 天",
      "logout": "",
    },
    "cart": { "items": "共 {total} 件", "coupon": "优惠券" },
    "help": ["客服", false],
  }
  let fixed : Json = {
    "account": {
      "welcome": "欢迎，{name}！",
      "trial": "免费试用 30 天",
      "logout": "退出登录",
    },
    "cart": { "items": "共 {count} 件", "payment": "立即支付" },
    "help": ["客服", "条款"],
  }
  let previous : (Json, Json) = (
    { "account": { "trial": "Free for 7 days" } },
    { "account": { "trial": "免费试用 7 天" } },
  )
  let plan = @l10n.prepare(source)
  let current = plan.audit(target)
  println(
    "仅检查当前版本    \{current.errors} 个错误，\{current.warnings} 个提醒",
  )
  let report = plan.audit(target, previous~)
  println(
    "加入上一版本对照  \{report.errors} 个错误，\{report.warnings} 个提醒",
  )
  for item in report.issues {
    print_finding(item)
  }
  let clean = plan.audit(fixed, previous~)
  println(
    "修复后再次检查    \{clean.errors} 个错误，\{clean.warnings} 个提醒",
  )
}
