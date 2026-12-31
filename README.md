# MoonL10n · 多语言 JSON 翻译检查

**试用期改成了 30 天，中文页面却还写着 7 天。** MoonL10n 用 MoonBit 对比新旧原文和译文，在发布前发现过期文案、变量名错误和漏译。

**[下载离线演示 v0.8.3](https://github.com/GSB99650/moon_l10n/releases/download/v0.8.3/MoonL10n.html)** → 用浏览器打开 → 点击首页 **一键演示**。约 16 秒自动播完，无需安装、联网或导入文件。

也可以选择 **Code → Download ZIP**，解压后双击根目录的 `MoonL10n.html`。左上角显示版本号。

![MoonL10n 一键演示入口与试用天数、商品数量、支付按钮的中英对照](docs/first-look.png)

**演示里发生了什么？** 工具在本地检查[中文示例](examples/zh.json)，发现 6 个问题。修复商品数量变量后剩 5 项，按示例预先确认的试用天数更新后剩 4 项。最后用包含手动补译和字段整理的[修正样例](examples/zh.fixed.json)复查，剩余 0 项。检查通过只代表符合当前规则。

演示可以暂停、回看和重播。切换到其他标签页时自动暂停。点 **查看完整原文** 可对照两版英文 JSON。

## 体验完整工作台

点击 **进入工作台** 从原始示例开始。点击 **示例对照** 可返回演示，当前工作内容会保留。示例页始终只展示内置文件。

点击「翻译概览」旁的 **查看完整原文**，可阅读或下载完整的 [英文原文](examples/en.json)。有历史文件时还能切换到上一版本。搜索和筛选只影响列表，不会截断原文。

1. 工作台按 **原文、译文、检查结果** 对照显示。点击原文或译文可直接选中对应的 JSON 值。示例有 7 条英文文案、3 种译文，整体完成率为 71%。中文多了一个“优惠券”字段，所以对照表有 8 行。试用期已经从 7 天改为 30 天，译文还停留在 7 天。商品数量的变量名也不匹配。
2. 点击 **批量修复**。先看原文和差异，确认试用期确实改为 30 天后再勾选数字项。应用两条建议，完成率会升至 80%。可撤销或重做。
3. 点击 **法语**，将空白的支付按钮译为 `Payer`。切回中文，刚才的修改仍在。完成率只反映文案是否通过当前规则，多余字段单独计入问题数。
4. **下载当前译文** 交付当前语言的 JSON。**保存进度** 留下所有语种和复核记录。**导出全部待办 CSV** 可在表格中填写建议译文，不含已通过的字段。CSV 目前不支持回填。

<details>
<summary>查看多语言工作台截图</summary>

![工作台的进度、语种切换、逐项检查与编辑](docs/dashboard.png)

</details>

## 使用自己的文件

进入工作台点击 **导入语言文件** 或把多份 UTF-8 JSON 拖到页面，勾选一份原文再开始检查。支持分次添加，单批最多 32 份当前译文，合计不超过 32 MiB，同时受[清单资源限制](docs/architecture.md)约束。若文件名不包含语种代码，可直接用文件名区分。需要 ICU 复数适配时建议使用 zh-CN.json 等语言标签。

| 文件 | 用途 |
| --- | --- |
| en.json | 勾选为当前原文 |
| zh.json、ja.json、fr.json | 当前译文，点击语言进度切换 |
| en.old.json、zh.old.json | 可选历史，仅对同时具备两份历史的中文进行跨版本复核 |

直接试用仓库中的 [en.json](examples/en.json)、[zh.json](examples/zh.json)、[ja.json](examples/ja.json)、[fr.json](examples/fr.json)、[en.old.json](examples/en.old.json) 和 [zh.old.json](examples/zh.old.json)。若只有两段文本，点 **粘贴 JSON** 即可。导入时发现重复键、无效编码或历史文件无法配对，当前工作区会保留。

[复验清单](docs/verification.md) · [技术设计与变更记录](docs/design.md) · [复核操作指南](docs/review.md) · [MoonBit 接口](pkg.generated.mbti) · [示例文件](examples)

## 查看多语言报告与 ICU 示例

多语言报告默认汇总已导入的全部译文。若要检查另一套内置 ICU 数据，点击 **多语言报告 → 双语示例**。中文有一条漏译、一条旧参数和一条待复核译文。展开“原文变更”查看保存按钮的疑似移动。按语言、级别、类型和路径筛选，导出完整 HTML、JSON、问题 CSV 或译者待办。下载清单示例后替换其中的资源对象，再用“打开版本清单”载入。工作区模式切换只影响报告，原编辑器仍用自动规则。

![中文和法语发布检查](docs/quality.png)

```sh
npm run build
node dist/cli.mjs diff examples/release.json
moon run --target wasm cmd/check -- diff examples/release.json --tasks
node dist/cli.mjs diff examples/release.json --html > quality.html
```

示例故意保留问题，上述三次检查都应返回 1。无问题为 0，非法输入为 2。默认输出 v1 JSON，另可选 --csv，--strict 让提醒也阻止发布。重定向请使用 UTF-8 终端。清单支持 auto、plain、printf、named、icu。纯文案用 plain，明确的 ICU 消息用 icu。自动模式不会把 100%free 拆成 %f。详见[示例](examples/release.json)与[语法、策略和限制](docs/architecture.md)。

## 安装 SDK

离线网页可独立使用。要在自己的 MoonBit 工程中调用检查引擎，请安装 [Mooncakes 上的 GSB99650/moon_l10n](https://mooncakes.io/docs/GSB99650/moon_l10n)。

```sh
moon add GSB99650/moon_l10n@0.8.3
```

下方示例只在黑盒测试中调用 SDK。在消费工程根目录的 `moon.pkg` 加入测试专用导入，避免未使用的普通导入触发警告。若要在业务代码中使用，请把导入项放到普通 `import` 块中。

```moonbit
import {
  "GSB99650/moon_l10n" @l10n,
} for "test"
```

将下列测试保存为同目录下的 `sdk_test.mbt`，运行 `moon test`。三项分别验证跨语言检查、文本变更范围和译者待办导出。

```moonbit
test "check release" {
  let manifest =
    #|{"mode":"plain","source":{"offer":"100%free"},"locales":[{"locale":"zh","target":{"offer":"完全免费"}}]}
  assert_true(@l10n.diff_json(manifest).contains("\"complete\":1"))
}

///|
test "changed number" {
  let span = @l10n.revision_span("免费试用 7 天", "免费试用 30 天")
  assert_eq(span.removed, "7")
  assert_eq(span.inserted, "30")
}

///|
test "translator tasks" {
  let manifest =
    #|{"source":{"pay":"Pay now","done":"Done"},"locales":[{"locale":"zh","target":{"done":"完成"}}]}
  let csv = @l10n.export_report(manifest, "task_csv")
  assert_true(csv.contains("/pay"))
  assert_true(csv.contains("Pay now"))
  assert_false(csv.contains("/done"))
}
```

`diff_catalogs` 单独对比原文，`diff_json` 分析完整清单。`export_report` 支持 `json`、`tasks`、`task_csv`、`csv` 和 `html`。其中 `task_csv` 导出译者待办，`csv` 导出诊断。

GitHub 源码沿用本地模块名 `moonl10n/moon_l10n`。对外发布时由 [stage.py](tools/stage.py) 转换为注册表命名空间 `GSB99650/moon_l10n`，公开 API 相同。详见[安装与发布核对](docs/verification.md#mooncakes-083)。

### 适用场景

[Zhouz-z/moon_l10n](https://github.com/Zhouz-z/moon-l10n) 涉及 ICU 运行时和目录检查，[lampclaw/i18n](https://github.com/lampclaw/moonbit-i18n) 提供类型化的国际化开发能力，[mizchi/jsonschema](https://github.com/mizchi/jsonschema) 解决 JSON 结构约束。这里着重解决多版本发布时结构正确但译文仍过期的问题，将四份快照、可失效的人工复核记录、发布策略和离线改译放进同一流程。以上为用途对照，未移植其代码。

[验收自查](docs/acceptance.md) · [变更记录](CHANGELOG.md) · [贡献指南](CONTRIBUTING.md) · [AI 使用](docs/AI_USAGE.md) · [路线图](docs/ROADMAP.md)

## 逐条编辑译文

打开 `MoonL10n.html`，点“进入工作台 → 译文清单”。页面初始内容为内置示例，可直接试用。从源码构建需安装 MoonBit 和 Node.js，执行 `npm run build`。检查自己的文件时，点击“粘贴 JSON”，再将原文和译文分别拖到对应的编辑区，或直接粘贴内容。

![英文原文与中文译文逐条并排，可直接编辑、补译或复核](docs/translations.png)

1. 搜索 `Pay now`，点“补译”，输入“立即支付”。不需要输入 JSON 引号或逗号。保存会复查当前字段。若另一处原文完全相同且已通过检查，页面会展示一致的已有译法和来源，点“填入译文”后仍可修改。
2. 清空搜索再点“自动修复”，检查变量替换，核实试用期后勾选 30 天的建议。点击“应用修改”。
3. 编辑 Sign out 和 Terms，分别填入“退出登录”和“条款”。确认已废弃优惠券字段后点“移除”。实际项目中应先与开发者核实是否可以移除。
4. 确认没有待处理的错误和提醒后，点击“下载当前译文”。可以与 [预期译文](examples/zh.fixed.json) 对比。对象内的字段顺序可能不同。

**暂停和交付**　“保存进度”会下载包含两版资源、文件名、复核记录和筛选条件的本地 JSON 文件。“打开进度”可以加载它并重新检查。未填全或格式尚有问题的草稿也可保存。进度文件可能含内部资料，只交付译文时请用“下载当前译文”。复核记录另有独立的导出入口。工具不会自动持久化内容。

**编辑边界**　清单显示字符串文案和结构问题。可以补充已存在对象下缺失的字符串、在数组末尾按顺序补译、把不匹配的单个值改成字符串，或确认后移除单个多余值。整棵子树、非末尾数组删除等情况仍需在 JSON 编辑区处理。保存并处理下一项会跳转到当前筛选内可直接编辑的其他问题。

## 快速验证

只需 MoonBit 工具链即可从仓库根目录运行演示，不依赖 Node.js 或网络服务。

```sh
git clone https://github.com/GSB99650/moon_l10n.git
cd moon_l10n
moon run cmd/demo
```

| 步骤 | 错误 | 提醒 | 结果变化 |
| --- | ---: | ---: | --- |
| 只检查当前两个文件 | 4 | 1 | 查出空译文、类型错误、占位符不匹配、缺少和多余字段 |
| 加入上个版本 | 4 | 2 | 新增 `/account/trial` 复核提醒 |
| 换成修复后的译文 | 0 | 0 | 所有规则通过 |

## 直接用 MoonBit 检查文件

下面两条命令只需 MoonBit 工具链。第一条检查一份修复后的中文译文，第二条批量检查中文和日文。文件读写相关的标准库接口需要这里指定的 `wasm` 目标。

```sh
moon run --target wasm cmd/check -- examples/en.json examples/zh.fixed.json --strict
moon run --target wasm cmd/check -- --batch examples/en.json examples/zh.fixed.json examples/ja.json --strict
```

两条均应返回 0。将第一条的 `zh.fixed.json` 改成 `zh.json` 即可看到失败报告。命令行输出 JSON，支持下文介绍的 `--previous`、`--reviews` 和 `--batch`。已拿到预编译包时，也可使用 `moonrun dist/moonl10n.wasm examples/en.json examples/zh.fixed.json`。

## 离线网页

从源码开始，执行 `npm run build` 后打开 **dist/MoonL10n.html**。如果使用含 dist 的预编译包，直接双击即可。页面不请求网络，不会自动写入原文件。

![MoonL10n 对照中英文示例并定位 4 个错误、2 个提醒](docs/demo.png)

1. 在“问题示例”中搜索 `cart`，点击 `/cart/items`，页面会选中译文。将 `{total}` 改成 `{count}`，错误数降为 3。点击缺少字段的结果会选中原文。
2. 清空搜索，筛选“提醒”，查看 `/account/trial`。关闭“对照上一版本”，这条提醒会消失。切换到“修复示例”即可看到全部通过。
3. 选择“粘贴 JSON”后分别粘贴或导入两份 JSON。首次从示例导入本地文件会清空示例。文件读取中或读取失败时，涉及该文件的检查会暂停，旧结果无法导出。读取失败后可以重试、编辑或明确沿用原内容。勾选版本对照后，请在“上一版本”中补齐历史文件。未填齐时不会输出检查通过的结果。
4. “下载当前译文”保存当前版本的译文副本，不自动修改内容。“导出当前报告”始终包含全部问题，包括筛选之外和未展开的条目。刷新会清空工作区。报告可能含有原文片段。

### 自动修复与撤销

打开“问题示例”，点右上角“自动修复”。预览按当前译文的文件顺序列出建议，仅处理当前搜索词与分类匹配的条目，包括匹配但尚未展开的结果。要处理全部字段，请清空搜索并选“全部”。原文、修改前后的译文和路径可逐项核对。

- **变量名**默认勾选。示例把 `共 {total} 件` 改成 `共 {count} 件`。仅当两侧各有一个同样括号风格的具名变量时才建议替换。多变量、编号参数、printf、嵌套或混合表达式请手动检查。
- **数字**默认不勾选。开启版本对照后，若原文只替换一个整数、译文未变且保留旧数字，工具会建议同步数字。比如 7 天改成 30 天。请先核实单位与含义。缺字段、空译文、类型错误或需要重新翻译的内容仍需人工处理。
- 点击“应用修改”后会重新检查。只采用变量名时剩 3 个错误和 2 个提醒，同时采用数字建议则剩 3 个错误和 1 个提醒。清单编辑和自动修复支持多步撤销与重做，最多保留 20 步，大文件会减少步数。直接编辑 JSON、切换示例或导入新资源会清空撤销记录。进度文件不含撤销历史。
- “下载当前译文”保存修改后的副本。工具仅对选中的字符串值重新编码，保留其他字段的原始文本、排版与大数。刷新页面会丢失未保存的修改。文件命令仍只读。

![自动修复预览中默认选中变量名，数字需要人工确认](docs/repair.png)

### 人工复核与撤销

选择“复核示例”，点击 `/auth/action` 右侧的“复核”，输入沿用“登录”的理由并确认。可以撤销决定，也能导出记录供命令行使用。每条记录都绑定完整路径、上一版原文、当前原文和译文。将当前原文改成 `Continue`，旧决定会移入“未匹配”，并重新出现复核提醒。

复核记录不能跳过空译文或占位符错误。文件包含原文、译文和理由，请按项目及语种分别保存，刷新前请导出。参见[复核示例和文件格式](docs/review.md)。

## 构建与复验

测试环境为 Windows x64，moon 0.1.20261218、moonc v1.0.0-rc3、Node.js 24.20.0。使用 [MoonBit 工具链](https://www.moonbitlang.com/download/) 和 Node.js，日常构建与 npm run verify 只依赖 MoonBit 标准库和 Node 内置模块，独立对照与浏览器测试另装开发依赖。所有命令均从项目根目录执行。Windows 若限制运行 npm.ps1，请用 npm.cmd。

```sh
npm run verify
```

`npm run verify` 先检查代码格式与三个目标的编译警告，再执行 `npm test`，最后核对演示输出、文档本地链接、版本号和离线页内置的许可文本。首次运行会在本地生成构建目录。

`npm test` 在 Wasm GC 与 JS 上分别运行 139 个测试，Wasm 上运行 145 个测试（含 6 个文件命令测试），再构建网页和两个命令行入口，验证复核记录、批量一致性、跨入口退出码与万键样例。只构建时运行 `npm run build`。只验证核心时运行 `moon test --target wasm-gc`。dist 为生成目录，不必提交到 Git。

合成数据测试生成 10,000 个键，每隔 100 个键交替注入一种问题，逐项核对 50 条 stale 和 50 条 placeholder 的路径。运行耗时仅供本机参考。

可选浏览器测试需另外安装 Playwright 并准备 Chrome。构建后运行 `node tools/browser-test.cjs` 和 `node tools/workspace-test.cjs`。再运行 `node tools/quality-test.cjs` 和 `node tools/dashboard-test.cjs` 检查报告、导入与多语言进度。已安装 Edge 时可设置环境变量 `BROWSER_CHANNEL=msedge`。测试覆盖导入、报告下载、历史对照、路径定位、长列表、移动端宽度和异常输入。

## Node.js 命令行

从 GitHub 克隆后请先执行 `npm run build`。若使用预编译包，仅需 Node.js。下列第一条命令预期返回 1，第二条预期返回 0。

```sh
node dist/cli.mjs examples/en.json examples/zh.json --previous examples/en.old.json examples/zh.old.json
node dist/cli.mjs examples/en.json examples/zh.fixed.json --previous examples/en.old.json examples/zh.old.json --strict --json
```

- 前两个参数依次为当前原文和译文。`--previous` 后依次为旧原文和旧译文。四份文件无需包含完全相同的键。
- `--json` 输出机器可读报告。`--strict` 允许 CI 在只有提醒时也拦截提交。
- 退出码 0 表示通过，1 表示有错误或严格模式下有提醒，2 表示参数、文件或 JSON 输入异常。
- 默认输入为 UTF-8 JSON 对象。拒绝重复键、非对象根和超过 256 层的输入（根对象计一层，数组和对象各计一层）。此限制适用于所有 JSON 文本入口及复核文件。传入已解析 Json 的调用方应自行保证树无环、深度合理。读取或解码失败时，JSON 报告的 file 字段标明 source、target、previousSource 或 previousTarget，不输出本机路径。建议将含原文的报告保留在项目内部。

### 使用译者确认记录

```sh
node dist/cli.mjs examples/review/en.json examples/review/zh.json --previous examples/review/en.old.json examples/review/zh.json --reviews examples/review/decisions.json --strict --json
```

这条命令会列出 1 条已应用的记录，严格模式通过。去掉 `--reviews examples/review/decisions.json` 后，恢复 1 条提醒，严格模式返回 1。复核文件仅与 `--previous` 一起使用，输入格式错误返回 2。

### 多语种批量检查

```sh
node dist/cli.mjs --batch examples/en.json examples/zh.json examples/ja.json --json
node dist/cli.mjs --batch examples/en.json examples/zh.fixed.json examples/ja.json --strict
```

批量模式只解析一次原文，按输入顺序将报告放入 `reports`，索引从 0 起。第一条命令的中文译文有 4 个错误、1 个提醒，日文译文全部通过，合计返回 1。第二条命令两份译文均通过，返回 0。若有无效输入，则整批返回 2，`file` 指出 `source` 或 `target[序号]`。批量检查不与 `--previous` 同用，多语种历史分析可以使用 diff 清单。

## 六类检查

| 代码 | 级别 | 触发条件 |
| --- | --- | --- |
| missing | 错误 | 译文缺少字段或数组元素 |
| type | 错误 | 同一路径上的 JSON 类型不一致 |
| empty | 错误 | 非空原文对应的译文为空或仅含空白 |
| placeholder | 错误 | 占位符语法、名称、出现次数或顺序参数类型不匹配 |
| extra | 提醒 | 译文中存在原文没有的字段或元素 |
| stale | 提醒 | 四份文件中的同一路径均为字符串，原文已变，译文未变，当前未命中空值或占位符错误 |

报告示例节选如下。

```json
{
  "code": "placeholder",
  "path": "/cart/items",
  "expected": "{count}",
  "actual": "{total}"
}
```

结构问题的 expected 和 actual 分别记录两边的类型，缺失侧为空串。占位符问题记录缺少和多出的参数。空译文记录原文和当前译文。stale 记录新原文和旧原文。路径使用 [JSON Pointer](https://www.rfc-editor.org/rfc/rfc6901) 的转义规则，键中的 `~` 写成 `~0`，`/` 写成 `~1`。数组从 0 开始编号。

## 在 MoonBit 中使用

仓库中的 `bridge/moon.pkg` 展示了如何在子包导入 `"moonl10n/moon_l10n" @l10n`。以下为导入后可使用的示例。

```moonbit
test "detect changed variable" {
  let src : Json = { "greet": "Hi {name}" }
  let dst : Json = { "greet": "你好 {user}" }
  let catalog = @l10n.prepare(src)
  let r = catalog.audit(dst)
  assert_true(r.errors == 1)
  assert_true(r.issues[0].path == "/greet")
}
```

- `prepare(src)` 建立原文快照，按需缓存排序后的键与占位符。可反复调用 `catalog.audit(dst)`。原文发生变化后需重新创建快照。只检查一次时可以直接用 `audit`。
- `review(src, dst, previous=(old_src, old_dst), records=decisions)` 返回 `ReviewReport`，在普通报告字段之外列出 `applied` 和 `unused`。结构错误的记录会抛出 `ReviewError`。文本入口为 `review_json`。
- `audit(src, dst, previous=(old_src, old_dst))` 接受已经解析的 Json，返回 Report。previous 可省略。已解析值无法恢复被其他解析器丢弃的重复键。
- `check_json(src, dst)` 和 `compare_json(src, dst, old_src, old_dst)` 直接接收文本并检查输入。返回 JSON 字符串，成功包含 errors、warnings 和 issues，输入异常包含 file 和 error。
- `audit_many(src, targets)` 返回 BatchReport，`check_many_json(src, targets)` 接受原文文本和非空的译文文本数组，返回 JSON 字符串。
- `reusable_translation(source, candidates)` 对同一语种、同一原文的已有译法检查一致性和占位符。候选为空、存在冲突或参数不一致时返回 `None`。调用方应先排除有问题的记录。
- `repair_placeholder(source, target)` 和 `suggest_number(source, target, previous=(old, prior))` 返回可选的新译文字符串。未匹配时返回 `None`。数字建议始终需要用户判断。
- `tokens(text)` 返回排序后的占位符列表。完整签名见 pkg.generated.mbti。源码工程与注册表使用不同的所有者前缀，见安装说明。

## 实现和边界

`audit.mbt` 递归遍历当前两棵树，同时沿同一路径传递旧版本节点。按对象键或数组下标对齐，整棵子树缺失或类型不匹配时只报根部一次。数组发生重排时需人工确认。数字和布尔值只比较类型。没有历史数据时不会猜测旧译文。仅含 Unicode 空白、零宽空格或字节顺序标记的标签按空白处理。

`tokens.mbt` 按字符扫描，识别 `{name}`、`{{name}}`、`${name}`、`{0}` 等，名称支持 ASCII 字母、数字、下划线、连字符、点和 U+4E00 至 U+9FFF 的汉字。具名参数按多重集合做差，允许重排但保留次数。支持 `%s`、`%d`、`%f`、`%i`、`%u`、`%@`，包括 `%02d`、`%.2f`、`%1$08.3f` 等。保留宽度、精度和格式标志，格式不同也会报告。无编号参数按出现位置编号，%% 作为字面百分号处理，单个反斜杠转义后续起始符，包括双花括号和美元花括号。每串扫描后排序，含 k 个占位符时排序需要 O(k log k) 次比较，两个已排序列表以双指针求差。

`printf.mbt` 还识别动态宽度和精度。比如 `%*.*f %s` 先消耗宽度和精度，再读取数值与文本，报告中分别标为 `#3:%*.*f` 和 `#4:%s`。显式编号时，动态参数也需编号，例如 `%3$*1$.*2$f`。整数支持 hh、h、l、ll、j、z、t，浮点支持 l、L，字符串支持 l。识别只用于比较两份资源，不执行格式化。

仅支持上述语法子集。复杂 ICU MessageFormat、未列出的转换符、混用编号与顺序参数、嵌套表达式或混合模板需额外审查。检查规则不能判断语义是否正确。网页只有在用户确认预览后才应用建议。浏览器版本会整体读取和同步检查文件，大批量输入建议使用命令行。

## 开源说明

原创规则、示例和界面采用 [MIT](LICENSE)。标准库的许可及归属见 [LICENSE-core.txt](LICENSE-core.txt) 与 [THIRD_PARTY.md](THIRD_PARTY.md)。开发过程使用 AI 辅助编写代码、样例、测试和文档。
