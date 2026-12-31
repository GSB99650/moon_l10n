# MoonL10n 0.8.3 复验清单

除离线体验和全新消费工程外，在仓库根目录执行。完整复验使用 Node.js 和 npm。测试基准环境见 [README](../README.md)。

## 离线体验

解压仓库 ZIP，双击根目录的 `MoonL10n.html`。核对左上角的 v0.8.3，点击「一键演示」。约 16 秒后应停在复查结果。重播并暂停，分别查看第 3 步和第 4 步。第 3 步把 `{total}` 改为 `{count}`，保留 7 天。第 4 步按示例预先确认的条件改成 30 天。最后一步读取含其余四项手工修改的 `examples/zh.fixed.json` 并重新检查。可以按 Esc 关闭。

首屏展示试用期、变量名、支付按钮三项差异。展开后应有 6 行。点击「查看完整原文」核对 `account.trial` 的值，再进入工作台查看原始译文。修改译文后返回「示例对照」再进入工作台，修改和撤销记录应保留。

`npm run bundle` 从源码生成离线入口。`npm run verify` 核对根目录入口和新构建的页面、示例及许可，允许编译器生成的内部标识符变化。浏览器测试实际运行两个入口核对检查结果。

## Mooncakes 0.8.3

从一个没有本地路径覆盖、尚未安装本模块的目录开始。需要连接 Mooncakes。

```sh
moon view GSB99650/moon_l10n@0.8.3
moon new --user verify --name consumer consumer
cd consumer
moon add GSB99650/moon_l10n@0.8.3
```

核对 `moon.mod` 中的版本。按 [README 的 SDK 示例](../README.md#安装-sdk) 填写 `moon.pkg` 和 `sdk_test.mbt`，随后运行以下命令。

```sh
moon check --deny-warn
moon test --target wasm-gc
moon test --target js
moon test --target wasm
```

三项测试分别覆盖纯文本中的百分号、数字 7 到 30 的替换区间、仅导出缺失译文 `/pay` 的任务清单。测试使用注册表模块，不能用本地源码替代安装验证。

核对文件时，请先在独立目录检出[发布记录](https://github.com/GSB99650/moon_l10n/releases/tag/v0.8.3)所列的 **Mooncakes 打包提交**，再运行 `python tools/stage.py verify <已安装模块的绝对路径>`。脚本比较所有非隐藏发行文件，按发布规则转换模块前缀。GitHub 标签早于此次文档同步，核对代码时可执行 `git diff --exit-code v0.8.3 HEAD -- . ':(exclude)*.md'`。GitHub 的旧标签中安装说明保留原始快照，请以本节和主分支 README 为准。

## 1. 运行核心库

```sh
moon check --target wasm --deny-warn
moon run cmd/demo
moon test --target wasm
```

演示应依次输出 4 个错误和 1 个提醒、4 个错误和 2 个提醒、0 个错误和 0 个提醒。新增的提醒是 `/account/trial`。Wasm 应通过 145 个测试，其中 6 个检查文件命令的参数和退出码。

## 2. 使用自己的文件

```sh
moon run --target wasm cmd/check -- examples/en.json examples/zh.json --previous examples/en.old.json examples/zh.old.json
moon run --target wasm cmd/check -- --batch examples/en.json examples/zh.fixed.json examples/ja.json --strict
```

首条故意输入错误样例，退出码应为 1。第二条同时检查中文和日文的修复版，退出码应为 0。两条应分开执行，避免首条的预期错误中止后面的命令。

| 检查项 | 样例路径 | 预期 |
| --- | --- | --- |
| 占位符 | `/cart/items` | 缺少 `{count}`，多出 `{total}` |
| 缺少字段 | `/cart/payment` | 需要字符串 |
| 额外字段 | `/cart/coupon` | 提醒确认是否仍使用优惠券 |
| 类型冲突 | `/help/1` | 需要字符串，实为布尔值 |
| 空译文 | `/account/logout` | 缺少退出按钮文案 |
| 跨版本复核 | `/account/trial` | 原文从 7 天改成 30 天，译文未变 |

再按[译文复核指南](review.md)验证已确认、失效和撤销三种情况。

## 3. 全量检查

```sh
npm run verify
moon coverage analyze -p moonl10n/moon_l10n
node tools/bench-batch.mjs
```

- `npm run verify` 启动格式检查、三目标无警告编译、自动化测试、构建和交付文件检查。任何一环失败会返回非零状态。覆盖率和计时单独执行。
- `moon coverage analyze` 这里仅测核心包的行覆盖，不统计浏览器和命令行适配层。覆盖了某行也不能保证所有输入都正确。
- `matrix_test.mbt` 在一个测试中生成 336 种输入组合，分别检查直接调用与复用原文快照时的诊断。
- Wasm GC、JavaScript 各运行相同的 139 个测试，Wasm 另含 6 个文件命令测试。三个目标重复执行的用例不累加为独立测试数。
- `tools/parity-test.mjs` 比较 24 组 Wasm 与 Node.js 的 JSON 结果及退出码，包含带空格的中文文件名、UTF-8 BOM、非法编码、转义后的重复键、嵌套上限、动态格式参数、历史记录和批量输入。
- `tools/load-test.mjs` 检查 10,000 个键及 100 处预设问题的精确路径。
- `tools/bench-batch.mjs` 在同一进程中对 9,000 条原文和 6 份译文交替测量逐份调用与批量调用。两种方式均包含 JSON 解析和报告序列化。先预热，再各测 7 次，取中位数。脚本要求诊断一致，不以某台机器的耗时作为通过条件。

## 4. 可选浏览器检查

安装 Playwright 并准备 Chrome 后运行 `node tools/browser-test.cjs`。测试使用本地 HTML 和合成文件。可通过 `BROWSER_CHANNEL=msedge` 选择 Edge。Windows PowerShell 用以下命令。

```powershell
$env:BROWSER_CHANNEL = 'msedge'
node tools/browser-test.cjs
node tools/workspace-test.cjs
node tools/quality-test.cjs
node tools/dashboard-test.cjs
```

验证范围包括自动修复预览、数字单独勾选、撤销、原文保护、保留未修改的大数与换行、导入本地 JSON、读取失败与延迟返回、重复键拦截、点击定位、长列表搜索、完整报告下载、复核记录导入导出与过期处理，以及 390 像素宽的页面布局。

第二组浏览器测试从 6 个问题的样例出发，在译文清单中完成修复和补译。中途保存进度，刷新后重新载入，最终将导出的译文与 `examples/zh.fixed.json` 做结构化对比。还会检查搜索范围、同文案复用与冲突抑制、多步撤销、特殊键、数组和大整数，以及错误进度文件的处理。

第三组覆盖当前语言和全语言报告、筛选、不同格式的下载及旧修复计划拒绝。第四组核对三栏中 2 条通过、4 个错误和 2 个提醒，分别点击原译文检查选区，并在搜索后下载完整原文和历史文件。还检查 320、390、768、1024、1366 像素视口，实际拖入五个文件，手选原文，复核历史配对、跨语言撤销隔离、进度恢复、待办 CSV、保留大整数和换行、错误文件回滚。

## 5. 项目组成

- `audit.mbt`、`tokens.mbt`、`printf.mbt`、`repair.mbt`、`reuse.mbt`、`batch.mbt`、`catalog.mbt`、`review.mbt` 与 icu、diagnostic、release、changes、plan、export 共同实现检查和决策。
- `cmd/check` 使用 MoonBit 标准库读取文件。`cmd/demo` 不需要外部文件。
- `bridge` 暴露 JS 入口。`web` 负责离线编辑器，`cli.mjs` 提供 Node.js 适配。
- 项目代码采用 [MIT](../LICENSE)。标准库许可与归属见 [LICENSE-core.txt](../LICENSE-core.txt) 及 [THIRD_PARTY.md](../THIRD_PARTY.md)。进一步阅读[技术设计与变更记录](design.md)。`dist` 是构建产物，源码仓库不包含该目录。


## 6. 独立对照与真实文件基准

```sh
npm ci --prefix tools/reference --ignore-scripts
node tools/reference/compare.mjs
moon coverage analyze -p moonl10n/moon_l10n
moon coverage report -p moonl10n/moon_l10n -f full_summary
node tools/bench-files.mjs
```

本地 Windows x64，moon 与 moonrun 0.1.20261218 (6ec65ea)，moonc v1.0.0-rc3+59b6157b9，Node 24.20.0。核心包覆盖计数 1011/1045（96.75%），全工程同次计数 1055/1186（88.95%）。浏览器和独立进程的执行不并入该仪表数据。24 组 CLI 对照之外，还逐一比较任务、CSV、HTML 导出。

FormatJS 对照 185 组，sprintf-js 对照 14 组，覆盖双方共同支持的语法，不包含所有 C 扩展。固定种子 0x5eeda11 生成嵌套消息和三种语言的 300 个历史字段，另测 100 组修复幂等、参数重排与重复。JS 和 Wasm 文件入口比对完整诊断顺序及退出码。Edge 离线四组脚本验证报告、筛选、编辑、下载与过期修复。CI 使用 Chromium。

下表为 0.7.0 跨版本检查基线，未将网页渲染计入耗时。

| 每份文件的字段数 | 三次毫秒 | 中位数 ms | 最大峰值 MiB | 错误 / 提醒 |
| ---: | --- | ---: | ---: | ---: |
| 10,000 | 58.9 / 65.5 / 62.4 | 62.4 | 76.8 | 50 / 50 |
| 50,000 | 222.6 / 210.1 / 217.1 | 217.1 | 190.6 | 250 / 250 |
| 100,000 | 468.0 / 457.5 / 429.8 | 457.5 | 268.1 | 500 / 500 |

每档生成四个真实 UTF-8 文件，在三个独立 Node 进程中分别计时。区间包含读盘、compare_json 和报告解码，不含数据生成与启动。峰值为 process.resourceUsage().maxRSS 除以 1024，包含运行时。数据只适用于这组短文案和本机，不代表 ICU 清单或浏览器上限。改为直接计算转义路径长度前，本机同一 10 万字段脚本三次中位数 590.9 ms，最大峰值 267.5 MiB。计时有波动，未观察到对应的峰值内存下降。
