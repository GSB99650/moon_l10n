# MoonL10n

多语言 JSON 资源检查与跨版本译文复核工具。核心库使用 MoonBit 编写，网页和命令行共用同一份编译结果。

某个产品将试用期从 7 天延长到 30 天。两个版本都有 `account.trial`，译文也不为空。只有拿到前后两个版本的原文和译文，才知道源文案变过，而译文仍是“免费试用 7 天”。MoonL10n 把这条记录交给译者复核。

## 用一分钟看懂结果

使用预编译包时，解压并双击 **dist/MoonL10n.html**。页面可离线运行。直接从源代码仓库开始时，先按下一节构建。

1. 初始示例有 4 个错误、2 个提醒。筛选“提醒”，查看 `/account/trial` 的原文变更。
2. 取消“对照上一版本”，提醒减为 1 个，仍有 4 个错误。选择“全部”，手动把译文的 `{total}` 换成 `{count}`，错误减为 3 个。
3. 选择“载入修复示例”，确认替换后检查通过。选择“导出报告”得到 JSON。
4. 使用自己的数据时，仅导入当前文件时，网页会自动关闭未替换的示例历史对照。手动粘贴且只有两份文件时，请关闭版本对照。若有历史版本，请在两个标签页中分别载入同一项目的原文和译文，替换全部四份示例。内容只在页面内存中处理，刷新会重置，导出的报告可能包含原文片段。

## 构建与复验

```sh
git clone https://github.com/GSB99650/moon_l10n.git
cd moon_l10n
```

测试环境为 Windows x64，moon 0.1.20261218、moonc v1.0.0-rc3、Node.js 24.20.0。使用 [MoonBit 工具链](https://www.moonbitlang.com/download/) 和 Node.js，项目仅依赖 MoonBit 标准库和 Node 内置模块，无需 npm install。所有命令均从项目根目录执行。Windows 若限制运行 npm.ps1，请用 npm.cmd。

```sh
moon check
npm test
node tools/load-test.mjs
```

`npm test` 分别在 Wasm GC 与 JS 目标运行同一组 41 个测试，再编译 JS、生成 dist 目录、运行命令行集成测试。只构建时运行 `npm run build`。只验证核心时运行 `moon test --target wasm-gc`。dist 为生成目录，不必提交到 Git。

合成数据测试生成 10,000 个键，每隔 100 个键交替注入一种问题，逐项核对 50 条 stale 和 50 条 placeholder 的路径。运行耗时仅供本机参考。

## 命令行

从 GitHub 克隆后请先执行 npm run build。若使用预编译包，仅需 Node.js。下列第一条命令预期返回 1，第二条预期返回 0。

```sh
node dist/cli.mjs examples/en.json examples/zh.json --previous examples/en.old.json examples/zh.old.json
node dist/cli.mjs examples/en.json examples/zh.fixed.json --previous examples/en.old.json examples/zh.old.json --strict --json
```

- 前两个参数依次为当前原文和译文。`--previous` 后依次为旧原文和旧译文。四份文件无需包含完全相同的键。
- `--json` 输出机器可读报告。`--strict` 允许 CI 在只有提醒时也拦截提交。
- 退出码 0 表示通过，1 表示有错误或严格模式下有提醒，2 表示参数、文件或 JSON 输入异常。
- 默认输入为 UTF-8 JSON 对象。拒绝重复键和非对象根。读取或解码失败时，JSON 报告的 file 字段标明 source、target、previousSource 或 previousTarget，不输出本机路径。建议将含原文的报告保留在项目内部。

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
  let r = @l10n.audit(src, dst)
  assert_true(r.errors == 1)
  assert_true(r.issues[0].path == "/greet")
}
```

- `audit(src, dst, previous=(old_src, old_dst))` 接受已经解析的 Json，返回 Report。previous 可省略。已解析值无法恢复被其他解析器丢弃的重复键。
- `check_json(src, dst)` 和 `compare_json(src, dst, old_src, old_dst)` 直接接收文本并检查输入。返回 JSON 字符串，成功包含 errors、warnings 和 issues，输入异常包含 file 和 error。
- `tokens(text)` 返回排序后的占位符列表。完整签名见 pkg.generated.mbti。模块名是本地示例命名空间，尚未发布至包注册表。

## 实现和边界

`audit.mbt` 递归遍历当前两棵树，同时沿同一路径传递旧版本节点。按对象键或数组下标对齐，整棵子树缺失或类型不匹配时只报根部一次。数组发生重排时需人工确认。数字和布尔值只比较类型。没有历史数据时不会猜测旧译文。

`tokens.mbt` 按字符扫描，识别 `{name}`、`{{name}}`、`${name}`、`{0}` 等，名称限 ASCII 字母、数字、下划线、连字符和点。具名参数按多重集合做差，允许重排但保留次数。支持简单的 %s、%d、%f、%i、%u 及带编号的 %1$s 等。无编号参数按出现位置编号，%% 作为字面百分号处理，反斜杠跳过下一个字符。每串扫描后排序，含 k 个占位符时排序需要 O(k log k) 次比较，两个已排序列表以双指针求差。

仅支持上述语法子集。复杂 ICU MessageFormat、printf 宽度与精度、嵌套表达式或混合模板需额外审查。工具不能判断语义是否正确，也不会修改输入。浏览器版本会整体读取和同步检查文件，大批量输入建议使用命令行。

## 开源说明

原创规则、示例和界面采用 [MIT](LICENSE)。标准库的许可及归属见 [LICENSE-core.txt](LICENSE-core.txt) 与 [THIRD_PARTY.md](THIRD_PARTY.md)。开发过程使用 AI 辅助编写代码、样例、测试和文档。
