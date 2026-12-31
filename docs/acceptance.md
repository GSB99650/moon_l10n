# MoonL10n v0.8.3 · 十二月黑客松验收自查

依据[十二月活动页](https://moonbitlang.github.io/Hackathon2026/events/2026-12/)和[正式章程第三阶段](https://bxup9uklfcb.feishu.cn/wiki/Dx4Bwd6D1i3GfHkajQCcF7SznEd)。本表区分可复现实测与外部发布证据，最终结论由组委会给出。

**快速体验**　下载 [离线网页](https://github.com/GSB99650/moon_l10n/releases/download/v0.8.3/MoonL10n.html) 或解压源码 ZIP 并打开根目录的 `MoonL10n.html`。点击「一键演示」。6 个问题中，1 个变量名可自动修复，1 个数字使用示例预设确认，余下 4 项采用已整理的译文复查。检查通过只表示符合当前规则。

**核对版本**　[GitHub Release v0.8.3](https://github.com/GSB99650/moon_l10n/releases/tag/v0.8.3) 对应[源码 7e7917f](https://github.com/GSB99650/moon_l10n/commit/7e7917fd69f611727ee6a777bd9b44eeffea6447)。Mooncakes 同步仅更新文档，保留原有标签和可执行文件。注册表使用所有者前缀 `GSB99650`。

| 要求 | 文件、命令或外部证据 | v0.8.3 核查方式及结果 |
| --- | --- | --- |
| 1 主要实现语言 | [公开接口](../pkg.generated.mbti)、[架构](architecture.md) | 解析、诊断、差异、复核、策略、修复计划与报告均在 MoonBit 中，JS 负责网页与平台交互 |
| 2 公开仓库与历史 | [仓库提交](https://github.com/GSB99650/moon_l10n/commits/main/) | 公开，按功能、测试和文档分组，可追溯 |
| 3 清晰结构和核心功能 | [版本样例](../examples/release.json)，`npm run build` 后执行 `node dist/cli.mjs diff examples/release.json` | 2 个错误、1 个提醒、3 个任务，策略拦截，退出 1 |
| 4 可复现说明 | [README](../README.md) | 提供安装、SDK、命令行、网页与输入限制，npm run verify 核对示例和链接 |
| 5 持续集成 | [工作流](../.github/workflows/ci.yml) 与 [Actions](https://github.com/GSB99650/moon_l10n/actions/workflows/ci.yml) | [发布版本的 Ubuntu 与 Windows 检查](https://github.com/GSB99650/moon_l10n/actions/runs/53000683320)均通过，含三后端测试、浏览器交互和注册表命名空间校验 |
| 6 最小样例 | [demo](../cmd/demo/main.mbt)，moon run cmd/demo | 三次检查的错误与提醒数分别为 4/1、4/2、0/0 |
| 7 核心路径测试 | [复验记录](verification.md) | Wasm GC 和 JavaScript 各 139 项，Wasm 145 项。另有 24 组命令行对照、4 组浏览器测试和两套独立解析器对照 |
| 8 Mooncakes | [模块](https://mooncakes.io/docs/GSB99650/moon_l10n) · [全新工程复验](verification.md#mooncakes-083) | `moon view GSB99650/moon_l10n@0.8.3` 核对注册表版本，精确安装后测试 `diff_json`、`revision_span`、`export_report` 的 `task_csv` 输出。发布证明见 [Release 记录](https://github.com/GSB99650/moon_l10n/releases/tag/v0.8.3) |
| 9 开源授权 | [MIT](../LICENSE)、[moon.mod](../moon.mod)、[依赖声明](../THIRD_PARTY.md) | 项目 MIT，保留标准库 Apache-2.0 与 NOTICE，独立对照库仅用于开发 |

[AI 辅助范围](AI_USAGE.md)及[后续计划](ROADMAP.md)单列。
