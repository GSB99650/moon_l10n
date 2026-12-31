# 架构与边界

## 两条调用路径

- 旧版调用沿用 `audit`、`check_json`、`compare_json` 和 `review_json`。audit.mbt 按原文树遍历，跳过已经诊断的子树。catalog.mbt 复制原文并惰性缓存键序与参数。review.mbt 按路径及三份文本精确确认复核，未命中的记录不消除提醒。
- 新流程从 `diff_json` 读取[版本清单](../examples/release.json)。changes.mbt 用转义的 JSON Pointer 建路径索引，用两版各自的唯一文案索引生成移动候选。排序后处理，避免删除项和新增项做笛卡尔积。release.mbt 做四方比对、复核、任务归类和策略检查。diagnostic.mbt 生成诊断，export.mbt 生成 HTML、CSV 和任务清单。独立 SDK 调用可用 `diff_catalogs` 比较原文树。
- 公开符号见 [mbti](../pkg.generated.mbti)。内部的 Reader、ReviewIndex、策略解析、缓存与路径索引不对外承诺。Wasm 命令行以 MoonBit 读取文件，Node 与网页通过 JS bridge 调用同一核心。网页另行维护 UTF-16 位置索引、文件读取竞态和撤销栈。plan.mbt 检查原始字符串范围并计算安全候选，应用时校验报告对象、工作区版本和原始译文，局部拼接后重检。

## 清单与结果 v1

清单必须包含对象 source 和 1 到 32 个 locales。每项含唯一 locale、对象 target，可加 previousTarget 和 reviews。previousTarget 需要 previousSource，复核需要两份历史及 [v1 决策记录](review.md)。新语种可以没有历史。字符串按路径分到 complete、pending、review 或 invalid 四组，分母为当前原文字符串数。缺整棵子树只报一次错误，任务逐条列出。数字与布尔值不是翻译任务。完成仅表示通过所选规则。

changes 中 added、removed、type、changed、parameters 是事件，一处可触发多项。数组按索引对齐。candidates 只接受两版中均唯一、文案非空且内容相同的增删路径，90/100 表示规则强度，未经概率校准，不能自动套用译文。tasks 包含语种、路径、原文、当前译文及待办状态。诊断含 file、path、code、severity、position、reason、suggestion。file 为清单内的语种标识或 source。ICU 的位置为消息内从 0 开始的 Unicode 标量偏移，其他检查定位到字段，位置记 0。JSON 输入错误沿用 file/error。

policy.critical 是不得缺失、空译或错型的指针数组。noNewPlaceholders 按同语种历史路径识别新增参数错误，无历史时视为新增。maxStale 是每种语言允许的未复核数上限。blocked 汇总策略结果；任何错误本身也令 CLI 失败。策略不覆盖既有错误。HTML 和 CSV 导出时对用户文本转义，CSV 对可能启动公式的单元格加单引号。报告和进度文件可能包含业务文案，请在可信环境中保存。

## 消息语法和资源范围

- auto 检查原有花括号与 printf 子集。数字后短转换紧跟英文字母时启用百分数启发式。明确需要相邻转换时选 printf。named 仅识别原有具名语法，plain 关闭变量检查，仍检查空白、类型和历史。
- icu 需显式选择。icu.mbt 的递归下降解析器保留文本区间、参数、分支和复数井号。支持简单参数、无样式 number/date/time、select、plural、selectordinal、嵌套、other、可选单引号转义和双单引号。标识符允许 ASCII 字母数字、下划线、横线和常用汉字区间。精确选择器支持无前导零的非负整数至 999999999。每条消息上限 65536 个 UTF-16 单元、512 参数、16 层、单个参数 64 分支。每条消息优先返回首处语法或结构问题。重复同名同型控制器按出现次序配对。
- select 和精确值保持一致。以[复数类别表](https://www.unicode.org/cldr/charts/latest/supplemental/language_plural_rules.html)为参考，诊断按目标语言筛选可省略的类别。中文、日文、韩文、泰文和越南文仅需 other，英文基数与序数分开处理。新增可用类别对照原文 other。其余映射见 diagnostic.mbt，未知配置保守保留原类别。不计算完整 CLDR 数值规则，不支持 offset、样式骨架、富文本标签语义、MF2 或模板混写。
- 文本入口限制每份 16 Mi UTF-16 单元、256 层、50 万节点、单路径 8192 单元、累计路径 32 Mi 单元。清单上限包含外壳，展开后原文节点数乘语种数不超过 50 万，路径与原文字符串合计乘语种数不超过 32 Mi 单元。文件 CLI 单文件 32 MiB、合计 64 MiB。批量 JSON 接口另限目标文本合计 32 Mi 单元与 20 万条问题。已经解析的 SDK 输入要求调用者提供无环、合理大小的树。网页同步计算，大项目建议用 CLI 分批。

## 发布与可复核性

本地命名空间 moonl10n/moon_l10n 保持兼容。注册表要求所有者为 GSB99650。用 Python 3 运行 `python tools/stage.py prepare NEW_DIR`，从 HEAD 导出非隐藏文件，仅将 moon.mod、moon.pkg 和生成接口中的模块前缀改为 GSB99650。这个目录应使用短路径，避免 Windows 解包校验路径过长。

在新目录运行 `moon check --deny-warn`、`moon test` 和 `moon publish --dry-run`，在仓库运行 `python tools/stage.py verify PACKAGE.zip`。核对同一 SHA 的双平台 CI 成功后才进行实际发布。在全新工程安装指定版本，运行 README 中的 SDK 测试，并在仓库用 verify 比对安装目录。已存在的公开标签保留原提交。在补发相同版本时，须验证后续提交只更新文档，记录打包提交，并核对已发行的 HTML 及命令行文件。


## 0.8 离线工作台

web/import.js 在对话框内暂存 File 对象。每份文件经过 UTF-8 解码、MoonBit 格式校验及清单级检查，完成后再一次性切换项目。web/project.js 保留共享原文和按语种隔离的原始文本、历史、复核及撤销记录。工作台在打开概览时通过 diff_json 取得字符串状态与诊断，筛选时复用结果。切换语言只切换目标和对应的复核记录。

highlight.mbt 计算 Unicode 标量上的最小连续替换区间，数字变化扩展到整段十进制数字。它不计算完整字素簇或多段最短编辑序列。页面使用文本节点显示结果。export.mbt 的 task_csv 复用公式保护和 CSV 引号处理。CSV 包含待翻译、待复核和格式异常的原文字符串，文件级和结构性问题要看完整报告。
