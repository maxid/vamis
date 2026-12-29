# InputFormula 公式编辑器 · `input-formula` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/input-formula) · Amis：`/zh-CN/components/form/input-formula`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

InputFormula 对齐 Amis 6.13.0 `InputFormula.tsx` + `amis-ui formula/Picker` / `FormulaEditor`：独立输入控件（`inputMode` button / input-button / input-group） + 桌面三栏编辑弹层（Dialog 1100×604：左函数面板 190、中编辑区 528 含头部 30 + 编辑器 + 运行面板、右变量面板 332；设置区 450），函数列表使用 `@maxid-open/vamis-formula` 的 `getFunctionsDoc` 内置 8 组（逻辑/数学/文本/日期/数组/编码/其他/对象操作）折叠 / 搜索 / 自定义 `functions` 合并去重 + 悬停文档面板；变量面板 `variableMode` list（分组标签 + 32 行 + tag）/ tree（默认折叠 + 展开全部 + 逐节点展开）/ tabs（页签 + 搜索） + 搜索过滤；`header`/`title`/`label`、`btnSize`/`level`/`icon`、`borderMode`、`variableClassName`/`functionClassName`、`evalMode`/`mixedMode`、`allowInput`、运行开关与上下文 JSON 结果面板、源码模式开关、语法校验 + prevented 语义；移动 `env.mobileUI` 切 `VamisPopUp` 580（取消/确认工具栏，编辑区 341×450，三栏 1050 横向滚动）。桌面 7 个文档示例双站逐章一致、移动几何/交互覆盖、SDK compare 桌面/移动 **7/7**，TODO **80%**；剩余为可数差异（§6）。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **独立渲染器**：`input-formula` 是独立 canonical（`InputFormula.vue`），不与 `formula` 计算引擎合并；桌面 Dialog、移动 PopUp，不读 `formula` / `condition` / `initSet` / `autoSet`。
2. **值/校验语义**：`evalMode` 默认 true（裸表达式）；false 为模板模式（`${}` 内才是表达式）；`mixedMode` true 时值为 `${表达式}` 或普通文本。确认前用 `parse(text,{evalMode: mixedMode ? true : evalMode})` 校验草稿；错误在底部显示 `FormulaEditor.invalidData` 并保持弹层打开不派 change。存值校验 `validateControl` 用 `evalMode: mixedMode ? false : evalMode`。
3. **change / prevented**：外层输入直改或弹窗确认写值前派 `change`（payload `{...data, value, [name]: value}`，context 无 nativeEvent）；`preventDefault` 阻写 store（现有确认路径弹窗仍同步乐观关闭，meta/词条如实描述）。外层输入 `allowInput === false` 时 readonly 且不发值。
4. **弹层草稿**：编辑区修改只写草稿；确认校验通过后按混合模式转换写值；取消/关闭不改值；`disabled` / `readOnly` 阻断打开与编辑。
5. **变量/函数插入**：变量插入 `value`（模板模式 `evalMode` 且非 mixed 时自动包 `${value}`）；函数插入 `name()` 且光标落在括号内（模板模式包 `${name()}`）；空 value 的组节点仅展开/折叠不插入。
6. **包边界**：无 `<style>`（样式归 `vamis-ui/styles.css`）、无直接 fetch、无组件级 CSS 注入（`themeCss`/`wrapperCustomStyle` 生命归全局管道）；业务 `label`/`title`/`header`/变量 label 不翻译，界面文案走 `env.translate` + 词包。

### 1.2 边界用例

- 空值 / 模板文本 / 混合表达式 / 非法语法（`SUM(`）/ 外部值更新 / disabled / allowInput:false
- 变量 `variables` 为数组 / `${varList}` 表达式 / 嵌套 children / tag / 长文本 / 空 value 分组
- `variableMode` list/tree/tabs 切换、搜索过滤（含父节点命中保留子节点）、tree 展开全部与逐节点展开
- `functions` 为空（全量内置函数文档）/ 自定义 groups 合并去重 / ${fnList} 表达式 / 搜索过滤 / 悬停文档
- 运行面板开关、上下文 JSON 编辑、合法/非法表达式结果
- change prevented、confirm 后关闭、取消/遮罩/mask 不改值；移动 PopUp 取消/确认/校验错误
- borderMode full/half/none、btnSize/level/icon、variableClassName/functionClassName；深色/窄屏/RTL

### 1.3 优先级

1. 三栏编辑布局与函数/变量面板模式（完成）
2. 插入/运行/混合/模板/校验/事件语义（完成）
3. 弹出层几何对齐与移动 PopUp（完成）
4. 移动端编辑体验与 CodeMirror 细节（差异记录）

## 2. 复杂度

- 等级：**L 重**（Amis `InputFormula.tsx` 257 行 + `amis-ui formula/{Picker,Editor,VariableList,FuncList,CodeEditor}.tsx` 2500+ 行；Vamis `InputFormula.vue` ~450 行 + `input-formula/{FormulaEditor,FormulaVariableList,FormulaFunctionList}.vue` ~700 行 + styles.css ~400 行）
- 依赖：`FormItem`、`Input`、`Button`、`Dialog`/`DialogContent`、`VamisPopUp`、`VamisSwitch`、`VamisIcon`、`@maxid-open/vamis-core`（`parse`/`tryEvalFormula`/`filterTpl`/`getFunctionsDoc`/`overlayIsMobile`/事件运行器）、`@maxid-open/vamis-formula`（内置函数文档）
- 风险：函数文档动态 import 异步加载与默认展开组；变量树折叠/展开状态与过滤重建；移动端三栏布局；CodeMirror 自动标记/高亮难以在原生 textarea 复刻

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'input-formula'`
- Amis 渲染器：`packages/amis/src/renderers/Form/InputFormula.tsx` → `amis-ui formula/Picker.tsx` / `Editor.tsx` / `VariableList.tsx` / `FuncList.tsx`
- 在线文档：[Vamis `/components/form/input-formula`](/components/form/input-formula)

### 3.2 核心属性（目标/现状）

| 属性 | 语义 | 现状 |
|---|---|---|
| `value` / `evalMode` / `mixedMode` | 值、表达式/模板模式、混合模式 | 已接（core 表单默认值解转义 `\${...}`） |
| `inputMode` | button / input-button / input-group | 已接（button 无 icon 默认图标对齐 Amis、active 品牌色 brand-4；input-group 14×21 toggler） |
| `allowInput` | 外层输入可编辑 | 已接（false readonly 且不写值） |
| `variables` | 变量列表 / `${}` 表达式 | 已接（分组 children、tag、`${}` 解析） |
| `variableMode` | list（默认）/ tabs / tree | 已接（分组标签/页签/树折叠+展开全部+搜索） |
| `functions` | 函数列表 / `${}` 表达式 | 已接（内置 `getFunctionsDoc` 8 组 + 自定义合并去重 + 搜索 + hover 文档） |
| `header` / `title` | 编辑器顶部标题 / 弹窗标题 | 已接（header 否则 label 否则默认；title 否则 FormulaEditor.title） |
| `icon` | 按钮/触发图标（如 `fa fa-list`） | 已接（button 仅配置时显示，input-button/input-group 默认 function） |
| `btnSize` / `level` / `btnLabel` | 按钮尺寸/级别/文案 | 已接（`sizeToButtonSize`/`levelToVariant`/默认词包） |
| `borderMode` | full / half / none | 已接（根/输入类名 + 边框色 token） |
| `variableClassName` / `functionClassName` | 变量/函数面板类名 | 已接（落到面板根节点） |
| `placeholder` | 输入占位 | 已接（缺省 `placeholder.enter` 请输入） |
| `selfVariableName` / `inputSettings` / `clearable` | 防自绑定 / 类型化输入 / 可清除 | 未接（meta NON_PROPERTY 说明；文档属性表未列） |

### 3.3 事件/动作

- 事件：`change`（外层输入或弹窗校验通过写值前派发；payload `{...data, value, [name]: value}`，context 无 nativeEvent；`preventDefault` 阻写 store）；宿主 click/mouseenter/mouseleave 由外层 `.vamis-node` 派发。无自定义动作。
- scoped API：`getValue` / `getData` / `validateControl`（存值语法校验，返回 true 或错误文案）；不注册 doAction。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`InputFormula.vue`](../../../../packages/vamis/src/renderers/form/InputFormula.vue) | 外层触发控件（button/input/input-group）、`value2EditorValue`、`confirmEditor` 校验与 mixedMode 转换、`change`/prevented、`validateControl`、桌面 Dialog 1100×604 与移动 Popup 容器、functions 内置加载与自定义合并 |
| [`input-formula/FormulaEditor.vue`](../../../../packages/vamis/src/renderers/form/input-formula/FormulaEditor.vue) | 三栏 layout props/emit、header 标题 + 源码模式/运行开关、textarea 编辑与插入光标控制、运行上下文 JSON + 结果计算、左右面板组合 |
| [`input-formula/FormulaFunctionList.vue`](../../../../packages/vamis/src/renderers/form/input-formula/FormulaFunctionList.vue) | 左函数面板：折叠组（首组默认展开，用户选择后保持）、搜索过滤、点击插入、悬停文档面板（示例/说明） |
| [`input-formula/FormulaVariableList.vue`](../../../../packages/vamis/src/renderers/form/input-formula/FormulaVariableList.vue) | 右变量面板：list 分组/行/tag、tree 折叠/展开全部/缩进、tabs 页签、搜索过滤与节点选中 emit |
| [`InputFormula.meta.ts`](../../../../packages/vamis/src/renderers/form/InputFormula.meta.ts) / [`InputFormula.locale.ts`](../../../../packages/vamis/src/renderers/form/InputFormula.locale.ts) | 契约属性（含 header/variableMode/icon/btnSize/borderMode/classNames）+ zh/en 词条 + NON_PROPERTY 说明 |
| [`formula.ts`](../../../../packages/vamis-core/src/formula.ts) / [`expr.ts`](../../../../packages/vamis-core/src/expr.ts) / [`form-item.ts`](../../../../packages/vamis-core/src/utils/form-item.ts) | core 再导出 `getFunctionsDoc`；`evalExpression` 裸 `data.xxx` 兼容；`isFormValueExpr` 解转义 `\${...}` 表单默认值 |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | `.vamis-formula-picker*` 触发控件；`.vamis-input-formula-*` 弹层/三栏/函数/变量/运行面板/移动 Popup 样式（旧 `.vamis-formula-editor*` 保留给 ConditionFormulaDialog） |

### 4.2 状态/数据流

```text
schema.variables / functions（数组 / ${expr}）→ 标准化 FormulaVariableNode / FormulaFunctionGroup
functions = getFunctionsDoc() 内置 8 组 + schema.functions 自定义（同组名自定义项优先、按名去重、新组追加）
trigger 点击 → openEditor：draft = value2EditorValue(value)（mixedMode 剥外层 ${}；非字符串 JSON.stringify）
弹层三栏：
  FormulaFunctionList → select(name) → 插入 `name()`（模板模式 `${name()}`）
  FormulaVariableList → select(item) → 插入 value（模板模式 `${value}`）
  FormulaEditor textarea/运行面板/源码模式；运行上下文 JSON.parse 后 tryEvalFormula/filterTpl
确认 → validateText(draft)（解析失败显示错误不改值）→ mixedMode 包裹/剥离转换 → writeValue（change 可 prevented）→ 关闭
取消/关闭 → 不写值；移动 PopUp cancel/confirm/mask 复用同一草稿
```

- 函数文档加载：模块级缓存 `builtInFunctionDocs`，首次 setup 异步加载；加载后默认激活首组；用户点击组后 `activeGroupPicked` 保持选择。
- 变量树展开状态：`expandAll` 开关 + `expanded` path 映射；搜索过滤按 label/value/tag 匹配并保留命中父节点全部子节点。
- 弹层根：桌面 `.vamis-input-formula-dialog`（DialogContent padding 24 0 / header 22 / body 0 24 / footer 24 / 底部 72 宽按钮）；移动 `.vamis-input-formula-popup`（VamisPopUp 580、60px 工具栏、编辑区 341×450）。

## 5. 样式与边界

- 桌面弹层：`width:1100px; max-width:calc(100vw - 40px); padding:24px 0`；header 22 高、标题 14px bold 左对齐；body 0 24；footer 0 24、margin-top 24、按钮 72 宽。
- 编辑器：`.vamis-input-formula-editor` margin-top 10；settings 高 450、三栏 flex；左 190 边框圆角左 4 / 中 flex 1 max-width 530 上下边框 / 右 332 圆角右 4；面板高 452（与 Amis 实测一致）。面板头 30 高填充 fill-10、font 14 weight 500；搜索行 padding 8、输入框高 26 圆角 4、占位 `placeholder.enter`；列表 padding-top 4。
- 函数列表：组标题 28 高 bold 12 + 旋转箭头；条目 24 高 padding-inline 30；hover 高亮 fill-10；有文档时主区占 50%（226）、文档区余下高度（hover 文档 188×225 y359 对齐）。
- 变量列表：list 分组标题 padding 4 12 灰字；item 行高 32 padding 0 10（嵌套 depth>0 左 24+14*(d-1)）；tag 24 高 padding 0 8 fill-10；tree 行 24 高、箭头 10×10 默认 rotate(90deg)/展开 -90deg、缩进 16/层、搜索/展开工具栏；tabs 高 30 padding-left 10、tab 12px 主色下划线、pane 内搜索 + 列表。
- 中栏：头部 30 高 fill-10；源码模式在右运行在左（DOM 顺序对应视觉：源码模式 x673 / 运行 x785，与 Amis 一致）；textarea 等宽 14/21、填充；运行面板 200 高（上边框、上下文/结果各半、头部 30、错误色 danger）；源码模式仅切换状态与样式（无 autoMark）。
- 触发控件：`.vamis-formula-picker` flex；input-button 输入 flex + 44 按钮；input-group 高度 32、边框/圆角/背景、右 padding 10、toggler 14×21 + icon scale1.3；button 全宽、active class 使用 `--colors-brand-4`；borderMode 根/input 类名透明上左右/全透明。
- 移动 Popup：`.vamis-input-formula-popup` 高 580、bar 60；inner padding-inline 16、overflow-x auto；`.vamis-input-formula-editor` 固定宽 1050（190/528/332 横向滚动，编辑区可用；Amis 移动把面板压至 178、中栏宽 0）。

## 6. 当前状态与缺口

- 已接：文档属性表全部有效项（title/header/evalMode/variables/variableMode/functions/inputMode/icon/btnLabel/level/allowInput/btnSize/borderMode/placeholder/variableClassName/functionClassName）+ change + validateControl；三栏编辑弹层、内置全量函数文档/搜索/自定义合并、函数文档 hover、变量 list/tree/tabs + 搜索、运行/源码开关面板、移动 Popup。
- 已核：桌面 7 个文档示例双站逐章一致（弹层 1100×604、三栏 190/528/332×452、搜索 330×42、tag x1149 y240；函数组 8 组 + 自定义；hover 文档 188×225 y359；tree 展开全部；tabs 切换；示例 3 插入确认 `name`；示例 4 模板模式插入确认 `${telphone}`；模板/混合确认值一致）；深色 0 error；移动 PopUp 375×580 y232、工具栏 60、编辑器 341×450、三栏横向滚动 1082、草稿确认/取消/校验错误；SDK compare 桌面 **7/7**、移动 **7/7**；新增 `input-formula-enhancements-ui.test.ts` 4 条 + core form-item 1 条；既有 contract 2 + heavy 22 全过；SDK 全量 **272 文件 1670 测试**通过；`pnpm typecheck` 0；`pnpm contract:plan` / `:check` 通过（属性 4849）。
- 可数差异：① 编辑区/触发器原生 textarea/input 非 CodeMirror（无语法高亮、行号、变量标签自动映射；触发器显示原始表达式 `user.id`/`name`，Amis 显示 `人员对象.ID`/`文章名`；值/校验/计算一致）；② 移动端编辑区保持桌面宽度横向滚动（Amis 移动面板压至 178，中栏宽 0）；③ 函数文档面板无参数表 hover 表格；④ 运行/源码开关状态：源码模式仅切状态/样式（无 autoMark）；⑤ 移动 PopUp 内编辑器 y 301 vs 303（2px）；⑥ 深色 token（modal `rgb(24,34,48)` vs `rgb(7,13,20)`、头部 `rgb(32,43,58)` vs `rgb(21,28,38)`）；⑦ `themeCss`/`wrapperCustomStyle` 未接；`selfVariableName`/`inputSettings`/`clearable` 未接（meta 说明）；⑧ button 模式 active 颜色用 Vamis `--colors-brand-4`（#144bcc，与 Amis cxd active 一致）。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-input-formula-completion-verify.md)。

## 7. 验收计划与完成度

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（7 个文档示例）
- [x] Vamis InputFormula / FormulaEditor / VariableList / FunctionList / FormulaPicker 对应实现已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（含变量模式/函数文档/按钮/边框/类名/运行上下文）
- [x] 事件 / 动作逐项核对（change/prevented/validateControl）
- [x] 边界用例逐项核对（模板/混合/树/tabs/搜索/插入/校验/移动 PopUp）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（新增 SDK 4 + core 1 + 既有 contract/heavy）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page input-formula` 桌面 7/7
- [x] `pnpm compare --page input-formula --mobile` 移动 7/7
- [x] 深色 / 375px 窄屏

### 验收重点

- 三栏弹层几何 + 函数 8 组/自定义合并/搜索/文档 hover + 变量 list/tree/tabs + 搜索
- 插入语义（模板模式 `${}`、函数括号内光标）与确认/取消/校验/mixedMode 转换
- 运行/源码开关面板、按钮/边框/类名属性、移动 PopUp

## 8. 后续

1. 保持 80%；如后续引入 CodeMirror/复用 Monaco 可补语法高亮、变量标签自动映射与行号；移动端可评估分栏 tabs/切换面板方案替代横向滚动（并记录与 Amis 移动差异）。
2. 函数文档参数表 tooltip、`inputSettings` 类型化输入、`selfVariableName` 防循环、`clearable` 可按需补；深色 token / themeCss 归全局演进。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：状态 30%→65%。独立 `InputFormula.vue` 渲染器：`input-button`/`button`/`input-group`、`allowInput`、`btnLabel`/`level`/`title`、`evalMode`/`mixedMode`、变量/函数列表插入、语法校验、运行预览、`validateControl`，见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-heavy-input-todo-verify.md)。
> 2026-12-29 收口批：65%→80%（Amis 三栏编辑弹层 1100×604 几何、内置函数文档 8 组/搜索/自定义合并/hover 文档、变量 list/tree/tabs+搜索、插入语义、header/btnSize/icon/borderMode/classNames 契约、运行/源码面板、移动 PopUp 580、core 默认值解转义、compare 探针，见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-input-formula-completion-verify.md)）。
