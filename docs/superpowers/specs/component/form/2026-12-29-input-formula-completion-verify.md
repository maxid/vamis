# InputFormula 三栏编辑器 / 函数文档 / 变量模式 80% 收口验证规格

> 日期：2026-12-29 · 类型：`input-formula`（含 core `getFunctionsDoc` 再导出、`isFormValueExpr` 默认值解转义；接续 [2026-12-23 重型输入批](./2026-12-23-heavy-input-todo-verify.md) 的 65% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/InputFormula.tsx`、`amis-ui/src/components/formula/{Picker,Editor,VariableList,FuncList,CodeEditor}.tsx`、`amis-ui/scss/components/_formula.scss`、文档 `input-formula.md`）
> Vamis：`http://127.0.0.1:5173/components/form/input-formula`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/input-formula`
> 证据目录：`.gstack/input-formula-completion-verify-2026-12-29/`（`desktop-report.json` / `mobile-report.json` / `dark-report.json` / 双站截图 / compare 日志，gitignored）

## 1. 本批实现

### 1.1 拆出三栏公式编辑组件
- `InputFormula.vue` 重写：触发控件（button / input-button / input-group）、`value2EditorValue`（mixedMode 剥外层 `${}`、非字符串 JSON 序列化）、`confirmEditor`（草稿语法校验 → mixedMode 转换 → `writeValue` change/prevented → 关闭）、`validateControl`；桌面 `Dialog`（`.vamis-input-formula-dialog` 1100×604）与移动 `VamisPopUp` 580 容器；内置函数文档加载 + 自定义 functions 合并（同名组自定义项优先、按 name 去重、新组追加）。
- 新增 `input-formula/FormulaEditor.vue`：设置区 450 高三栏（左 190 / 中 528×452 / 右 332×452）、头部 30（header 标题 + 源码模式/运行开关，视觉顺序与 Amis 一致：源码模式在左、运行在右）、textarea 编辑区（等宽 14/21）、插入光标控制（函数 `name()` 光标入括号内；模板模式自动包 `${}`）、运行面板 200（上下文 JSON textarea + 结果/错误，`tryEvalFormula` / `filterTpl`）、`sourceMode` 状态切换。
- 新增 `input-formula/FormulaVariableList.vue`：`variableMode` list（分组标题 padding 4×12 / 行高 32 padding 0 10 + 嵌套缩进 24+14×(d-1) / tag 24 高）/ tree（行 24 高、expanded 10×10 箭头默认 rotate(90deg)/展开 -90deg、缩进 16/层、展开全部开关、搜索）/ tabs（30 高页签、12px 主色下划线、pane 内搜索 + 列表）；搜索按 label/value/tag 过滤且父命中保留全部子节点；树默认折叠。
- 新增 `input-formula/FormulaFunctionList.vue`：使用 `@maxid-open/vamis-core` 再导出的 `getFunctionsDoc()` 全量内置函数文档 8 组（逻辑/数学/文本/日期/数组/编码/其他/对象操作），组标题 28 高 bold 12 折叠（默认首组展开，用户选择后保持、搜索过滤），条目 24 高 padding-inline 30，hover 显示函数文档面板（示例/说明，hover 时主区 50%、文档 188×225 y359 与 Amis 一致）。
- `InputFormula.meta.ts` / `InputFormula.locale.ts`：新增 7 个文档属性 `header` / `variableMode`（list/tabs/tree 选项）/ `icon` / `btnSize`（xs/sm/md/lg）/ `borderMode`（full/half/none）/ `variableClassName` / `functionClassName` 与中英文词条；从 NON_PROPERTY 移除对应说明；`selfVariableName` / `inputSettings` / `clearable` 保留未接说明。
- `styles.css`：新增 `.vamis-input-formula-*` 弹层/三栏/函数/变量/运行面板/移动 Popup 与 `.vamis-formula-picker*` borderMode/active/icon/toggler 规则；保留旧 `.vamis-formula-editor*` 供 ConditionBuilder 公式弹窗使用。
- core：`formula.ts` 再导出 `getFunctionsDoc`；`form-item.ts` `isFormValueExpr` 对所有含 `${` 字符串走 `resolveValue`，使 `\${...}` 表单默认值按 Amis 语义解转义为字面 `${...}`（修复模板/混合示例初值残留反斜杠）；`expr.ts` 之前批次已补裸 `data.xxx` 表达式入口。

### 1.2 对照探针（SDK compare）
- `packages/vamis-sdk/embed-case.html`：`findNodeEl` 对 `input-formula` 增加 FormItem 外壳 `[data-amis-name]` / `[data-name]` 定位；`readNodeValue` 对 `input-formula` 优先读取 `.CodeMirror` 实例 `getValue()` 或原生 input 值，无编辑器时回退表单域/解转义后 schemaValue（Amis CodeMirror 懒加载块在对照页可能未挂载；文档/运行时实测已解转义）。

## 2. 自动化回归

- 新增 `packages/vamis-sdk/__tests__/input-formula-enhancements-ui.test.ts` **4/4**：
  1. 桌面三栏（button 模式无 icon、自定义 title/header、functionClassName/variableClassName、内置 8 组 + 自定义「自定义函数」、点击数学函数 SUM 插入 `SUM()`、tree 默认折叠含 2 根节点、展开全部后含「文章名 文本」、点击叶子插入 `SUM(name)` 并确认写值）；
  2. list/tabs 变量模式：tabs 无面板头、2 页签、切「流程字段」显示「联系电话」、搜索过滤、list 模式分组标题与行 + tag；
  3. button 图标 `fa fa-list`/active、源码模式开关 class、运行面板开关 + 上下文 `{"a":2,"b":3}` + `a + b` 结果 `5`、`SUM(` 校验错误保持弹窗、确认写 `a + 10`；input-group `borderMode:half`/readonly/placeholder、input-button `borderMode:none`/默认占位「请输入」；
  4. 移动 `mobileUI`：无 Dialog、`.vamis-input-formula-popup` 高 580 + 取消/确认顶栏、改稿 `a + 2` 确认写值、关闭后重开校验错误保持、改 `b + 3` 取消不改值。
- 新增 core `form-item.test.ts` 1 条：`\${SUM(1, 2)}` / `my name is \${name}` 表单默认值解转义为字面 `${...}`；既有 `formula.test.ts` 32 条继续通过。
- 更新既有测试：`input-formula-contract-runtime.test.ts`（panel header 顺序 函数/变量、新 textarea/varlist/funclist 选择器、运行开关 + 上下文 JSON、去掉 CodeMirror 时代 textarea placeholder 断言）、`heavy-input-batch-ui.test.ts`（新选择器）；其余 21 条全过。
- **SDK 全量**：`pnpm --filter @maxid-open/vamis-sdk test` → **272 文件 1670 测试全过**；`pnpm typecheck` **0**；`pnpm contract:plan` / `pnpm contract:plan:check` 通过（属性 4849 / 样式 54 / 事件 671）；`editor-i18n-guard`、`git diff --check` 通过。

## 3. 桌面 7 个文档示例双站逐章（1350×1000 浅色）

`desktop-report.json` 记录两站初始触发控件几何/值/调试值、弹层几何/标题/头部/函数组/函数条目/变量面板/tabs/树标签/编辑文本、展开/页签/插入/确认结果；两站 `pageErrors: []`、`count: 7`。

| 章节 / 示例（序号） | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法（0，list + 分组变量） | 触发 738×32，触发器文本标签映射 `SUM(1 , 人员对象.ID)`，调试值 `formula: "SUM(1 , user.id)"`；弹层 **1100×604 @ x125 y60**，三栏 left 190×452 @x150 / center 528×452 @x340 / right 332×452 @x868；函数组 8 组（首组 IF/AND/OR/XOR/IFS）；右侧变量头「变量」、搜索 330×42、分组/行文本一致、tag 40×24 x1149 y240；编辑器文本 `SUM(1 , 人员对象.ID)` | 触发 736×32（宿主 2px），输入值 `SUM(1 , user.id)`（原始表达式，无标签映射）；弹层 **1100×604**，三栏 190/528/332×452 全等；函数 8 组与条目一致；变量头/搜索/分组/行/tag **x1149 y240** 一致；编辑文本 `SUM(1 , user.id)` | 几何/数据一致；触发器/编辑文本差见 §5 |
| 展示模式 button（1，`variableMode:tree`） | 触发按钮 738×32 `公式编辑`（无 icon、is-active）；弹层同上；右侧头「变量 展开全部」+ 开关，树初始视觉折叠；函数组/条目一致 | 按钮 736×32 `公式编辑`（无 icon、is-active、边框/文字 brand-4）；弹层/头/开关一致；树默认折叠 | 一致（2px 宿主宽） |
| 展示模式 input-group（2，tree） | 触发根 738×32 边框/圆角 4/背景白，toggler x1049 14×21 icon 18.2；弹层/树同上，编辑文本 `SUM(1 , 2)` | 触发根 736×32、toggler 14×21 居中、icon 18.2；弹层/树一致，输入值 `SUM(1 , 2)` | 一致（2px 宿主宽） |
| 变量展示模式 tree（3，空值） | 触发占位「请输入」；弹层树默认折叠 2 根组；点「展开全部」→ 14 个标签含 `表单名文本/作者文本/售价数字/出版时间时间/版本号数字/出版社文本/流程字段/联系电话/地址…`；点「文章名」→ 编辑区 `文章名`，确认后调试 `formula:"name"` | 树默认折叠 2 根组；展开全部后 10 个可见标签序列与 Amis 一致；点「文章名」→ 编辑区 `name`（插入 value），确认后调试 `formula:"name"` | 一致（展示标签映射差异见 §5） |
| 变量展示模式 tabs（4，`evalMode:false`） | 触发占位「请输入」；右侧无面板头，tabs 页签「表单字段 / 流程字段」；首 tab 行 `文章名 文本 / 作者 文本 / 售价 数字 / 出版时间 时间…`；切第二 tab 显示 `联系电话 / 地址`；点击联系电话 → 编辑区 `${联系电话}`，确认后 `formula:"${telphone}"` | tabs 2 页签，首 tab 行/tag 位置一致；切第二 tab `联系电话 / 地址`；点击联系电话 → 编辑区 `${telphone}`，确认后 `formula:"${telphone}"` | 一致（展示标签映射差异见 §5） |
| 模板模式（5，`evalMode:false`） | 触发显示 `my name is ${文章名}`，调试 `formula:"my name is ${name}"`；编辑器文本同映射；确认后保持 `my name is ${name}` | 触发输入值 `my name is ${name}`，调试一致；编辑器 `my name is ${name}`；确认后保持 | 值一致（标签映射差异） |
| 混合模式（6，`mixedMode:true`） | 触发 `${SUM(1, 2)}`，调试 `value:"${SUM(1, 2)}"`；弹层头部「混合模式 运行 源码模式」；编辑器 `SUM(1, 2)`；确认保持 `${SUM(1, 2)}` | 输入 `${SUM(1, 2)}`，调试一致；弹层头部「混合模式 源码模式 运行」视觉顺序一致；编辑器 `SUM(1, 2)`；确认保持 `${SUM(1, 2)}` | 一致（core 默认值解转义后） |

函数文档 hover（示例 0）：切数学函数并 hover `SUM` → 两站文档面板 **x151 y359 188×225**，文本 `SUM SUM(num1, num2, ...numN) or SUM([num1, num2, ...numN]) 求和，如果只有一个参数且是数组，则计算这个数组内的值。` 一致，左栏 190×452 一致（`sumHover`）。

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面（示例 0）**：两站 0 pageerror；弹层 **1100×604 @ x125 y60**、编辑器 1050×450 @ x150 y133、文字 `rgb(247,248,250)` 一致；背景走 Vamis 深色 token：modal `rgb(24,34,48)` vs Amis `rgb(7,13,20)`，头部背景 `rgb(32,43,58)` vs Amis `rgb(21,28,38)`，面板/编辑器背景同为不透明卡片色。
- **375 移动基础流程（示例 0）**：
  - 两站 PopUp **375×580 @ y232**，顶部工具栏 60px（取消左/确认右，链接色），弹出动画/遮罩正常，`errors: []`。
  - 编辑器 341×450 @ x17 y301（Amis y303，2px）；Vamis 工作区固定 1050 宽（左 190 / 中 528 / 右 332）在 inner `scrollWidth 1082 / clientWidth 373` 内横向滚动，编辑区可操作；Amis 6.13 移动端把左右面板压至 178px、中栏宽 0（见 §5）。
  - 单测覆盖移动 PopUp 580 打开/校验错误/确认写值/重开改稿取消丢弃。
- **SDK 对照（批次档）**：`pnpm sdk:build` 后
  - `pnpm compare --page input-formula` → **7/7 · pass 7 · fail 0 · p0-fail 0**
  - `pnpm compare --page input-formula --mobile` → **7/7 · pass 7 · fail 0 · p0-fail 0**
  - 注：`docs/superpowers/specs/2026-10-24-sdk-compare-report.md` 为每次对照自动覆盖的生成报告（末次为 input-formula 移动 7/7）。

## 5. 与 Amis 的差异 / 残余（可数）

1. **CodeMirror vs 原生 textarea/input**：Vamis 编辑区与触发输入为原生 textarea/input，无 CodeMirror 的语法高亮、行号、变量/函数 token 标记与自动标签映射；Amis 触发器/编辑器把 `user.id` 显示为 `人员对象.ID`、`${name}` 显示为 `${文章名}`，Vamis 显示原始表达式；底层模型值、校验、确认转换、change/prevented 一致（示例 3/4 插入后确认值逐项相等）。
2. **移动端编辑区布局**：Vamis PopUp 内保持桌面三栏宽度（190/528/332，总宽 1050，横向滚动，编辑区可用）；Amis 6.13.0 移动端左右面板被压至 178px、中栏宽 0（编辑器不可见）。PopUp 尺寸（375×580 y232）、工具栏 60、外框一致。
3. **函数文档面板**：标题/示例/说明与 Amis 一致（188×225 y359），未实现参数表 hover 表格（`params` 表格 tooltip）。
4. **源码模式开关**：开关渲染与状态切换一致；因未实现 autoMark，切换只改变状态/样式（`is-source`），不改变表达式文本渲染。
5. **移动 PopUp 内编辑器 y**：Vamis y301 vs Amis y303（2px）。
6. **深色 token**：modal/头部背景走 Vamis 深色变量（`rgb(24,34,48)` / `rgb(32,43,58)` vs `rgb(7,13,20)` / `rgb(21,28,38)`），文字一致。
7. **非文档/扩展**：`selfVariableName` / `inputSettings` / `clearable` 未接（meta NON_PROPERTY 说明）；`themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道未接；host mouse click/enter/leave 仍由外层节点派发。

## 6. 结论与进度

- `input-formula` **65% → 80%**：7 个文档示例/事件/动作桌面双站逐章一致（三栏弹层 1100×604、190/528/332×452、内置 8 组函数 + 自定义合并 + hover 文档 188×225、变量 list/tree/tabs + 搜索、tree 展开全部、tabs 搜索、插入确认 `name` / `${telphone}`、模板/混合确认值一致）；移动 PopUp 375×580 y232、工具栏 60、编辑器 341×450 + 草稿确认/取消/校验覆盖；SDK compare 桌面/移动 **7/7**；新增 4 条 SDK + 1 条 core 回归，SDK 全量 272 文件 1670 测试通过，typecheck 0。剩余为可数差异（CodeMirror/移动折叠布局/文档参数表/源码 autoMark/2px/深色 token/未接扩展）。
- 同步：TODO `input-formula` 65→80；全表 ≥80 **145→146**、数据输入 ≥80 **65→66**；全表均值 **86.0%→86.1%**（86.06）、数据输入均值 85.39→85.60（表内 86%）。
