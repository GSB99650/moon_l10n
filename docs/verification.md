# MoonL10n 0.6.0 复验清单

在仓库根目录执行。前两节只需要 MoonBit 工具链。完整复验使用 Node.js 和 npm。测试基准环境见 [README](../README.md)。

## 1. 运行核心库

```sh
moon check --target wasm --deny-warn
moon run cmd/demo
moon test --target wasm
```

演示应依次输出 4 个错误和 1 个提醒、4 个错误和 2 个提醒、0 个错误和 0 个提醒。新增的提醒是 `/account/trial`。Wasm 应通过 124 个测试，其中 6 个检查文件命令的参数和退出码。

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
- Wasm GC、JavaScript 各运行相同的 118 个测试，Wasm 另含 6 个文件命令测试。三个目标重复执行的用例不累加为独立测试数。
- `tools/parity-test.mjs` 比较 20 组 Wasm 与 Node.js 的 JSON 结果及退出码，包含带空格的中文文件名、UTF-8 BOM、非法编码、转义后的重复键、嵌套上限、动态格式参数、历史记录和批量输入。
- `tools/load-test.mjs` 检查 10,000 个键及 100 处预设问题的精确路径。
- `tools/bench-batch.mjs` 在同一进程中对 9,000 条原文和 6 份译文交替测量逐份调用与批量调用。两种方式均包含 JSON 解析和报告序列化。先预热，再各测 7 次，取中位数。脚本要求诊断一致，不以某台机器的耗时作为通过条件。

## 4. 可选浏览器检查

安装 Playwright 并准备 Chrome 后运行 `node tools/browser-test.cjs`。测试使用本地 HTML 和合成文件。可通过 `BROWSER_CHANNEL=msedge` 选择 Edge。Windows PowerShell 用以下命令。

```powershell
$env:BROWSER_CHANNEL = 'msedge'
node tools/browser-test.cjs
node tools/workspace-test.cjs
```

验证范围包括自动修复预览、数字单独勾选、撤销、原文保护、保留未修改的大数与换行、导入本地 JSON、读取失败与延迟返回、重复键拦截、点击定位、长列表搜索、完整报告下载、复核记录导入导出与过期处理，以及 390 像素宽的页面布局。

第二组浏览器测试从 6 个问题的样例出发，在译文清单中完成修复和补译。中途保存进度，刷新后重新载入，最终将导出的译文与 `examples/zh.fixed.json` 做结构化对比。还会检查搜索范围、同文案复用与冲突抑制、多步撤销、特殊键、数组和大整数，以及错误进度文件的处理。

## 5. 项目组成

- `audit.mbt`、`tokens.mbt`、`printf.mbt`、`repair.mbt`、`reuse.mbt`、`batch.mbt`、`catalog.mbt`、`review.mbt` 实现全部检查和决策逻辑。
- `cmd/check` 使用 MoonBit 标准库读取文件。`cmd/demo` 不需要外部文件。
- `bridge` 暴露 JS 入口。`web` 负责离线编辑器，`cli.mjs` 提供 Node.js 适配。
- 项目代码采用 [MIT](../LICENSE)。标准库许可与归属见 [LICENSE-core.txt](../LICENSE-core.txt) 及 [THIRD_PARTY.md](../THIRD_PARTY.md)。进一步阅读[技术设计与变更记录](design.md)。`dist` 是构建产物，源码仓库不包含该目录。
