# 译文复核指南

源语言的登录按钮从 “Log in” 改成 “Sign in”，中文一直叫“登录”。两版措辞可以共用同一条译文。产品的试用期从 7 天改成 30 天，中文仍然写着 7 天，则需要改译。两种情形都会触发 `stale`。MoonL10n 让译者判断是否沿用原译文，并在下一次检查时核对这次判断的适用范围。

## 在网页中操作

1. 从仓库根目录运行 `npm run build`，双击 `dist/MoonL10n.html`。已有离线 HTML 的用户可直接打开。
2. 点击“复核示例”。检查结果中有一条 `/auth/action` 提醒。点击“复核”，对照上版原文、当前原文和当前译文。
3. 若确认译文仍适用，写明理由，例如“登录按钮指向同一操作，产品术语保持不变”。点击“确认保留译文”。待复核数量应从 1 降到 0，已确认从 0 升到 1。
4. 选择“导出复核记录”保存 `moonl10n-reviews.json`。若需取消，在“查看或撤销复核记录”区域点击“撤销确认”。也可以用“导入复核记录”恢复导出的文件。
5. 把当前英文改成 `Continue`，中文保持不变。旧记录移入“未匹配”，并重新出现待复核提醒。若改为“继续”，译文已随原文改变，旧记录仍然不匹配，此时不会产生新的 `stale`。
6. 在“问题示例”中核对试用期。遇到事实变化时，返回编辑，把中文改为 30 天并下载译文副本。

![复核提示框显示新旧两版的英文、当前译文和保留理由](review.png)

**数据范围**　记录按文件保存在本地。页面刷新后不会恢复，导入新文件会替换当前记录。关闭版本对照时暂不应用记录，重新打开后会重新匹配。导出报告含全部检查结果，只有“导出复核记录”的文件可以传给 `--reviews`。报告和记录都可能含原文、译文或内部理由，分享前请检查。

## 在命令行复验

下列命令均从仓库根目录执行。示例调用了同一个中文文件作为前后两版的译文，表示中文确实没有改动。

### 第一步，检查未经复核的文案

```sh
moon run --target wasm cmd/check -- examples/review/en.json examples/review/zh.json --previous examples/review/en.old.json examples/review/zh.json --strict
```

预期有 0 个错误、1 个提醒，严格模式退出码为 1。

### 第二步，使用已有记录

```sh
moon run --target wasm cmd/check -- examples/review/en.json examples/review/zh.json --previous examples/review/en.old.json examples/review/zh.json --reviews examples/review/decisions.json --strict
```

预期 `issues` 为空、`applied` 有 1 条、`unused` 为空，退出码为 0。把最后的复核文件换成自己从网页导出的记录，即可验证网页与命令行的兼容性。

### 第三步，在构建产物上重复检查

```sh
node dist/cli.mjs examples/review/en.json examples/review/zh.json --previous examples/review/en.old.json examples/review/zh.json --reviews examples/review/decisions.json --strict --json
```

## 记录格式和约束

见[完整样例](../examples/review/decisions.json)。根对象包含数值 `version`（当前为 1）和数组 `records`。每条记录只接受下列五个字符串字段。

| 字段 | 意义 |
| --- | --- |
| `path` | 指向当前字段的 JSON Pointer，使用完整路径，数组从 0 开始 |
| `before` | 该路径的上一版原文 |
| `after` | 该路径的当前原文，必须不同于上一版原文 |
| `translation` | 前后两版相同的译文 |
| `reason` | 保留译文的非空理由 |

- 只匹配已判定为 `stale` 的条目。路径、两版原文和译文逐字比较，不忽略大小写或空格，不支持通配符。匹配成功的条目移入 `applied`，不会再计入提醒。
- 未匹配的记录保留在 `unused`，不会单独导致构建失败。即便完全匹配，也无法跳过缺字段、空译文、类型错误、占位符不一致或额外字段提醒。
- 同一文件中每个路径最多有一条记录。重复键、重复路径、未知字段、格式错误、空理由或不支持的版本会导致输入错误，退出码为 2。导入无效文件会保留原有记录。
- 每个项目、语言和版本对分别保存记录。工具按内容匹配，不验证复核人身份，也不检查语言代码。建议通过仓库评审流程核实理由，避免混用不同产品的记录。
