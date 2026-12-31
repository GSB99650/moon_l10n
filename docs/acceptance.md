# 十二月黑客松验收自查

依据[十二月活动页](https://moonbitlang.github.io/Hackathon2026/events/2026-12/)和[正式章程第三阶段](https://bxup9uklfcb.feishu.cn/wiki/Dx4Bwd6D1i3GfHkajQCcF7SznEd)。本表区分可复现实测与外部发布证据，最终结论由组委会给出。

| 要求 | 文件、命令或外部证据 | 0.7.0 核查方式及结果 |
| --- | --- | --- |
| 1 主要实现语言 | [公开接口](../pkg.generated.mbti)、[架构](architecture.md) | 解析、诊断、差异、复核、策略、修复计划与报告均在 MoonBit 中，JS 负责网页与平台交互 |
| 2 公开仓库与历史 | [仓库提交](https://github.com/GSB99650/moon_l10n/commits/main/) | 公开，按功能、测试和文档分组，可追溯 |
| 3 清晰结构和核心功能 | [版本样例](../examples/release.json)，node dist/cli.mjs diff examples/release.json | 2 个错误、1 个提醒、3 个任务，策略拦截，退出 1 |
| 4 可复现说明 | [README](../README.md) | 提供安装、SDK、命令行、网页与输入限制，npm run verify 核对示例和链接 |
| 5 持续集成 | [工作流](../.github/workflows/ci.yml) 与 [Actions](https://github.com/GSB99650/moon_l10n/actions/workflows/ci.yml) | Ubuntu 与 Windows 分别检查、构建、测试和验证发布目录，以发版 SHA 对应的两项结果为准 |
| 6 最小样例 | [demo](../cmd/demo/main.mbt)，moon run cmd/demo | 三次检查的错误与提醒数分别为 4/1、4/2、0/0 |
| 7 核心路径测试 | [复验记录](verification.md) | 本地三后端、两套参考解析器、真实文件及浏览器流程已运行 |
| 8 Mooncakes | [模块](https://mooncakes.io/docs/GSB99650/moon_l10n)，moon view GSB99650/moon_l10n | 已验证发布目录与权限。正式证据须核对 0.7.0 注册表、全新安装和 [Release 记录](https://github.com/GSB99650/moon_l10n/releases/tag/v0.7.0)，预检本身不算发布 |
| 9 开源授权 | [MIT](../LICENSE)、[moon.mod](../moon.mod)、[依赖声明](../THIRD_PARTY.md) | 项目 MIT，保留标准库 Apache-2.0 与 NOTICE，独立对照库仅用于开发 |

[AI 辅助范围](AI_USAGE.md)及[后续计划](ROADMAP.md)单列。
