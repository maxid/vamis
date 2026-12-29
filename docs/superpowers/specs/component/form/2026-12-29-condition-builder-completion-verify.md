# ConditionBuilder 自定义值组件 / inputSettings 与 80% 收口验证规格

> 日期：2026-12-29 · 类型：`condition-builder`（接续 [2026-12-29 source/modes 验证规格](./2026-12-29-condition-builder-source-modes-verify.md)）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/ConditionBuilder.tsx`、`amis-ui/condition-builder/{Item,Value,Field,Expression}.tsx`、`amis-ui/formula/{Picker,Input}.tsx`、文档 `condition-builder.md`）
> Vamis：`http://127.0.0.1:5173/components/form/condition-builder`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/condition-builder`
> 证据目录：`.gstack/condition-builder-completion-verify-2026-12-29/`（`report.json` / `amis-extra.json` / `custom/` / `compare-*.log` + 双站截图，gitignored）

## 1. 本批实现

### 1.1 `type: 'custom'` 字段自定义值组件
- 新增 `condition/ConditionCustomValue.vue`：用 `provideQuickEditDraft` 建立隔离表单草稿域（单键 `__cb_custom_value`），以 `SchemaRenderer` 渲染字段 `value` SchemaNode（强制 `name: __cb_custom_value` / `label:false` / `inputOnly:true` / `changeImmediately:true`），控件写值回传规则 `right`；外部 `modelValue` 变化回填草稿。
- `ConditionValue.vue`：`fieldType === 'custom'` 分支支持两种 Amis 形态：
  1. 单值：渲染 `field.value`（如 `input-color`），`value ?? field.defaultValue` 作为初值；默认 `#ff0000` 可见并可写回。
  2. 操作符 `values` 数组：渲染多个自定义 SchemaNode（含 `tpl` 分隔符如 `~`），右侧值为对象 `{[schema.name]: value}`，改一个子项保留其它键（对齐 Amis `handleRightSubChange`）。
- `ConditionGroup.vue`：`operatorsOf` 对无 `operators` 的 custom 字段不回落文本操作符（返回空 → 隐藏操作符与值）；`onFieldChange` 对 custom 无 `defaultOp` 时不伪造 `equal`；规则仅在 `child.op` 存在时渲染值控件；`flatFields` 纳入带 `type`+`name` 的树形分组节点（`Folder A`），使 tree 选择可命中字段与原字段类型操作符。
- `ConditionFieldPicker.vue`：树形模式区分「纯分组标题」（点击展开/收起）与「可选中分组节点」（独立 caret 展开 + 标签点击选字段，对齐 Amis TreeSelection 的 `option2value: name`），`findFieldNode` 可显示选中分组节点 label。

### 1.2 `formula.inputSettings` 类型化输入
- `ConditionFormulaValue.vue`：支持 `formula.inputSettings`（并兼容顶层 `schema.inputSettings` / 字段级 `inputSettings`，`formula.inputSettings` 优先）：
  - `text`：原文本输入；`number`：`input[type=number]` + `step/min/max(minimum/maximum)` + `precision` 写回舍入；
  - `boolean`：选项选择（`trueLabel` / `falseLabel`，默认新增 core 词条 `FormulaInput.True` / `FormulaInput.False` 真/假 ↔ True/False），写回布尔；
  - `select`：单选用 `ConditionPicker`、多选用多选 `<select>`；支持 `options`、`labelField`、`valueField`、`multiple`，默认 `joinValues` 输出分隔字符串（`delimiter` 默认 `,`），`joinValues:false` 输出数组；
  - `date` / `time` / `datetime`：原生输入并写回 Amis 形态字符串（`YYYY-MM-DD` / `HH:mm` / `YYYY-MM-DD HH:mm`）；
  - 混合/表达式值：值为 `${...}` 表达式时回退文本输入（对齐 Amis `FormulaInput.isExpr`）；
  - `defaultValue` 在值为空时作为初始值；公式编辑按钮与共享 `ConditionFormulaDialog`（变量/校验）保持不变。
- `ConditionValue.vue` / `ConditionGroup.vue` / `ConditionBuilder.vue`：把顶层 `inputSettings` 逐层传给 `ConditionFormulaValue`（内嵌与非内嵌 Modal 共用）。
- `ConditionBuilder.meta.ts`：`inputSettings` 非属性说明更新为运行时已消费；`locale.ts` 增 `FormulaInput.True/False` zh/en。

## 2. 自动化回归

- 新增 `packages/vamis-sdk/__tests__/condition-builder-custom-formula-ui.test.ts` **6/6**：
  1. `field.value: input-color` 渲染 + `#ff0000` 初值 + 输入 `#00ff00` 写回 `right` + 操作符菜单自定义 label；
  2. 操作符 `values` 三个 SchemaNode（input-text / tpl `~` / input-text）对象值渲染与单键写回保留另一键；
  3. 无 operators 的 custom 字段隐藏操作符/值控件；
  4. `inputSettings: {type:'number', min/max/step/precision:1}` 数字输入 7.26 → 7.3；
  5. boolean 标签（真值/假值）选择写回 false、select multiple 选项 `a,b`、date 原生输入写回；
  6. `${...}` 表达式回退文本输入。
- `condition-builder-modes-ui.test.ts` 新增 1 条树形可选分组节点测试（`Folder A` name+type 可选、`树形结构` type tree 仅展开）；该文件 **10/10**、`condition-builder-modes-ui`/`custom-formula` 合计 16/16。
- 既有 condition 相关：`condition-builder-collapse-ui` 4、`b-builder-runtime-contract` 7、`b-builder-runtime-i18n` 3、`heavy-input-batch-ui` 22 全过；core `form-extra` 10/10。
- `pnpm typecheck` **0**；`contract:plan:check`、`git diff --check` 通过。

## 3. 文档逐章双站核对（桌面 1350×1000 浅色）

`report.json` 记录 21 个文档示例两站计数（groups/items/toolbars/addGroup/resultBox/custom/formula/ifBtn），`amis-extra.json` 记录 Amis 弹层确认；两站 `pageErrors: []`。

| 章节 / 示例（序号） | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法（0） | 1 组占位、工具栏、添加条件/条件组 | 同（id 补齐、空组占位） | 一致 |
| 支持字段类型 text/number/date/datetime/time/select（1–7） | 添加条件后字段操作符按类型过滤，原生/Select 控件 | 同；date/time/datetime 为 Vamis 原生 input（既有差异）；动态 `select.source` 选项加载见前规格 | 一致（控件原语差异） |
| 自定义字段 `value`（8） | 选字段后显示 `ColorPicker` 输入 `#ff0000` | 同，`ConditionCustomValue` + `input-color` 输入 `#ff0000`；改色写回规则 right | 一致（截图 `custom/amis-example-8.png` / `vamis-example-8.png`） |
| 自定义字段 operators.values（9） | 选 `属于` 后 2 个 input-text + `~`，右侧对象 `{color1,color2}` | 同布局与值绑定；输入一项保留另一项（单测） | 一致（截图 `custom/*-example-9.png`；输入宽度略宽，见差异） |
| 字段选项远程拉取（10） | 接口返回字段菜单 `文本/数字/布尔/选项/动态选项/日期/时间/日期时间` | 同（含分组展开） | 一致 |
| 字段选项类型 list（11） | 列表下拉可选 | 同 | 一致 |
| 字段选项类型 tree（12） | 树形展开 `树形结构 → Folder A → file A`；`Folder A` 自身带 `type:number` 可选中 | 修复后可展开 caret / 点击 `Folder A` 标签选中为字段并显示默认操作符（`file A` 选叶路径保留） | 一致 |
| chained fields（13） | 选链式结构逐级出现下一级下拉 | 逐级 2→3 级选到 `file A`，值 `file_A`、默认操作符「等于」 | 一致 |
| chained source（14） | 远程字段 `日期` 分组可选下级 | 远程字段加载后逐级选下级 | 一致 |
| 简易模式（15/16） | 无工具栏 / 无添加条件组；`showANDOR:true` 显示工具栏 | 同 | 一致 |
| 非内嵌模式（17） | `ResultBox` 占位「暂无数据」+ 800px Modal 标题「条件组合设置」+ simple 弹窗体 + 取消/确认 | 同（`hasDialog:1`，`title:条件组合设置`，确认写值/取消丢弃/清空已有测试覆盖） | 一致 |
| 拖拽控制（18） | `draggable:false` 隐藏拖拽柄 | 同；默认 true 同组拖拽（既有回归） | 一致 |
| 配合公式编辑器（19） | 选字段后出现 `FormulaPicker`，点击打开公式编辑器（函数列表/CodeMirror） | 出现 `.vamis-condition-formula-input`，弹窗标题「公式编辑器」+ 变量列表/校验/确认；实现为 textarea（既有差异） | 功能一致（编辑器实现差异） |
| 开启条件设置（20） | 规则行 `if` 按钮点击打开公式编辑器，弹窗标题「公式编辑器」，内部 header「设置条件」 | `.vamis-cb-if` 点击打开「设置条件」弹窗（变量/校验），写 `rule.if` 并保留 | 功能一致（弹窗外层标题差异已记录） |
| 属性表（含 `source` / `selectMode` / `showIf` / `formulaForIf` / `uniqueFields` / `inputSettings`） | 文档属性 17 项 | 全部消费；`inputSettings` 支持 text/number/boolean/select/date/time/datetime 与相关字段（`funcs` / `config` 不在文档属性表，属源码扩展接口未消费） | 一致（可数差异见 §5） |

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面**：两站 0 pageerror；21 个示例中抽查 0/8/9/17/19/20 渲染计数一致（占位/工具栏、custom 1 控件、非内嵌 resultBox 1、ifBtn 1），截图 `dark/amis/*` 与 `dark/vamis/*`；颜色 token 走各自主题（非本组件差）。
- **375 移动**：向两站首个示例注入同一组合 Schema（基本 + 自定义 color + 简易 + 非内嵌）。两站 `groups:3, items:1, resultBox:1, custom:1`，`simple` 计数因选择器口径不同（Amis 1 / Vamis 3：Vamis simple class 同时加在 group/row/placeholder），`width/scrollWidth`：Amis 365/377（横向溢出 12px，手机框内滚动），Vamis 375/375（无横向溢出）；0 pageerror，截图 `amis-mobile-combined.png` / `vamis-mobile-combined.png`。
- **SDK 对照（批次档）**：`pnpm sdk:build` 后：
  - `pnpm compare --page condition-builder` → **21/21 · pass 21 · fail 0 · p0-fail 0**（`compare-desktop.log`）
  - `pnpm compare --page condition-builder --mobile` → **21/21 · pass 21 · fail 0 · p0-fail 0**（`compare-mobile.log`）
  - 注意 `docs/superpowers/specs/2026-10-24-sdk-compare-report.md` 为每次对照自动覆盖的生成报告（本次末次为移动 21/21）。

## 5. 与 Amis 的差异 / 残余（可数）

1. **日期/时间/日期时间值控件**：仍为原生 `<input type=date|time|datetime-local>`（非 Amis DatePicker 弹层/滚轮）；`inputSettings` 的 `format` / `inputFormat` / `timeFormat` 不回显自定义格式（跟随原生格式）；显示随浏览器 locale。
2. **公式编辑器/公式弹窗**：textarea 弹窗（变量按钮、语法校验、确认/取消）+ 共享 `ConditionFormulaDialog`；非 Amis CodeMirror/FuncList/CodeMirror 高亮。`showIf` 弹窗标题 Vamis 用「设置条件」，Amis 最外层为「公式编辑器」（内部 header 设置条件）。
3. **未接源码扩展接口**：`funcs`（自定义函数集合）与 `config`（自定义类型操作符配置）不在 Amis 文档属性表；`uniqueFields` 已接；`tooltip` / `formula` 组合的 `inputSettings.source` 动态选项未接（文档 InputSettings 接口未列 source）。
4. **自定义值组件宽度**：`operators.values` 多个 SchemaNode 时 Vamis `ConditionCustomValue` 容器按 `flex:1` 吃满整行，Amis 单控件保持较窄内宽（截图中 InputText 宽 ~120 vs Amis ~85）；功能/值/事件一致。
5. **主题/宿主差**：文档宿主宽 2px（738 vs 736 / 764 vs 762）、深色 token 颜色；`themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道；`source` 加载中无单独 Spinner overlay（控件禁用）。
6. **移动**：Vamis 375 预览 Page 16px 内边距使控件区略窄，但组合 Schema 无横向溢出；Amis 手机 frame 365 宽下组合表单因 `units` 出现 12px 横向滚动。

## 6. 结论与进度

- `condition-builder` **75% → 80%**：文档属性表与全部章节已实现并桌面逐章双站核对；`type: custom`（单值 + operators.values 多组件）、`formula.inputSettings` 类型化输入、树形可选分组节点补齐；桌面/移动 SDK 对照 **21/21** 双通过；自动化回归新增 7 条全过。剩余仅编辑器实现（CodeMirror）、原生日期实现、布局宽度与全局 token / 非文档扩展接口，属可数差异，不宣称 100%。
