# ConditionBuilder 远程字段 / 模式 / 非内嵌 / showIf 双站验证规格

> 日期：2026-12-29 · 类型：`condition-builder`
> 基准：Amis **6.13.0**（`../amis`）
> Vamis：`http://127.0.0.1:5173/components/form/condition-builder`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/condition-builder`
> 证据目录：`.gstack/condition-builder-verify-2026-12-29/`（`report.json` + 双站截图，gitignored）

## 1. 覆盖范围

按 Amis 6.13.0 文档章节与源码补齐：

| 能力 | Amis 依据 | Vamis 落点 |
|---|---|---|
| 字段远程 `source`（API / `data.fields \|\| data` 适配、纯变量 `${var}`、loading 禁用、URL 插值变化重拉） | `ConditionBuilder.tsx`（`withRemoteConfig({ adaptor: data => data.fields \|\| data })`）；`WithRemoteConfig.tsx`（`syncConfig` / `loadConfig` / `store.fetching`） | `ConditionBuilder.vue`：`sourcePlan` 计算 `fields` / `api` / `none`，`requestApi` 加载，`sourceLoading` 并入禁用态；纯变量用 `resolveValue` 直出；`isEffectiveApi` + `filterTpl` 跟踪插值变化；失败写 `env.onDiagnostic` 保留静态 fields |
| 字段级 `select.source` 动态选项（选择字段后拉取 `data.options \|\| data.items \|\| data`） | `condition-builder/Value.tsx`（`SelectWithRemoteOptions source`） | `condition/Value.vue`：选择字段后按 source 拉取远程选项，`options`/`options.items` 兼容；静态 `options` 保持；失败 diagnosis |
| `builderMode: simple` + `showANDOR` | `condition-builder/Group.tsx`：`builderMode === 'simple' && showANDOR === false` 隐藏工具栏；simple 隐藏「添加条件组」；`CBGroup-placeholder simple` | `ConditionGroup.vue`：`showToolbar = !simple \|\| showANDOR === true`；`addGroup` 在 simple 隐藏；simple 根/占位/行/按钮区类与间距 |
| `selectMode: list / tree / chained` | `condition-builder/Field.tsx`（`DropDownSelection mode=tree` / `ChainedDropdownSelection`）；`ChainedDropdownSelection.tsx` 逐级栈 | `condition/ConditionFieldPicker.vue`：list 复用原 `ConditionPicker`；tree 分组展开/收起、可搜索、层级缩进；chained 按 `modelValue` 计算路径并逐级渲染下拉，选叶后写 `left.field`；浮层统一 `vamis-overlay--popover` 抬到模态层级 |
| `showIf` + `formulaForIf` | `condition-builder/GroupOrItem.tsx`（`FormulaPicker ... header="设置条件"`，写 `value.if`；TooltipWrapper 文案） | `condition/ConditionIfValue.vue` + `ConditionFormulaDialog.vue`：规则级 `if` 按钮（`if` 图标、active 态、tooltip）、弹窗标题「设置条件」、变量插入/语法校验；`normalizeConditionValue` 保留 `if` / `disabled` |
| `uniqueFields` | `condition-builder/index.tsx`：`mapTree(finalFields, ...)` 已用字段置 `disabled: true` | `ConditionBuilder.vue` `conditionUsedFields(value)`（core 新纯函数）+ 字段选项 disabled；当前已用字段不可再选，改选其他字段后释放 |
| 非内嵌模式 `embed: false` | `condition-builder/index.tsx`：`PickerContainer` + `ResultBox`（`highlightValue` 显示「已配置」、清空、`pickerIcon`、`title`） | `ConditionBuilder.vue`：`vamis-cb-result` 触发框（占位取 `placeholder ?? placeholder.noData`、已配置徽标、清除、`SchemaRenderer` 渲染 `pickerIcon`）、Modal 800px 草稿隔离（确认写值 / 取消丢弃 / 关闭钮 / 取消确认底栏）；弹层内字段下拉不被 modal 外部点击吞掉，`@pointer-down-outside` 在 `[data-vamis-overlay-layer]` 内时放行 |
| 折叠 / 拖拽 / 搜索 / 公式（既有） | `Group.tsx` / `QueryBuilder` | 保持并回归：折叠逐层展开、拖拽排序、`searchable`、`formula` textarea 弹窗 |

共享浮层修正：`VamisOverlay` Teleport 到 `body` 在模态打开时会继承 Reka `Dialog` 给 `body` 的 `pointer-events: none`，且默认 `--z-dropdown: 1000` 低于模态 `--z-modal: 1400`。`styles.css` 给 `.vamis-overlay` 显式 `pointer-events: auto`，条件选择器浮层加 `vamis-overlay--popover`（1400，DOM 顺序在模态之后）。

## 2. 自动化回归

- 新增 `packages/vamis-sdk/__tests__/condition-builder-modes-ui.test.ts` **9/9**：远程 source + 插值 + loading、纯变量 source、simple/showANDOR、tree 展开/搜索/选叶、chained 逐级选叶与默认操作符、showIf 变量写入与 `if` 保留、uniqueFields 禁用与释放、非内嵌草稿确认/取消/清空、字段级 select 远程选项。
- 新增 `packages/vamis-core/__tests__/form-extra.test.ts` 1 条：`if` / `disabled` 保留与 `conditionUsedFields`。
- 既有回归：`condition-builder-collapse-ui.test.ts`（4）、`b-builder-runtime-i18n.test.ts`（3）、`heavy-input-batch-ui.test.ts`（22）全部通过；`pnpm typecheck` **0**；分包全量回归 formula **185** / core **1581** / pro **182** / editor **1327** / SDK **1630** 全过（`contract:plan:check` 通过，计划同步新增 Vue 文件扫描数）。
- 核心实现：`packages/vamis-core/src/form-extra.ts`（`ConditionRule.if` / `disabled`、`ConditionGroup.disabled`、`conditionUsedFields`）、`locale.ts`（`Condition.if_title` / `Condition.if_tooltip` zh/en）、`packages/vamis/src/renderers/form/ConditionBuilder.vue`、`condition/ConditionGroup.vue`、`ConditionFieldPicker.vue`、`ConditionValue.vue`、`ConditionIfValue.vue`、`ConditionFormulaDialog.vue`、`ConditionFormulaValue.vue`、`ConditionPicker.vue`、`packages/vamis-ui/src/styles.css`。

## 3. 双站实测（桌面 1350×1000 浅色，Amis 8888 vs Vamis 5173）

脚本：`.gstack/condition-builder-verify-2026-12-29/report.json`（两站 `errors: []`，0 pageerror）；截图同名 `{site}-*.png`。

| 场景（文档示例序号） | Amis 结果 | Vamis 结果 | 结论 |
|---|---|---|---|
| 简易模式（15） | 无工具栏、无「添加条件组」、占位 simple | 无工具栏、无「添加条件组」、占位 `is-simple` | 一致 |
| 简易 + showANDOR（16） | 出现且/或工具栏、仍无添加条件组 | 同 | 一致 |
| 字段选项远程拉取（10） | 添加条件后字段菜单为接口返回 7 个字段/分组 | 同（`文本/数字/布尔/选项/动态选项/日期…`） | 一致 |
| 字段选项类型 list（11） | 列表下拉可选字段 | 同 | 一致 |
| 字段选项类型 tree（12） | 分组节点展开后选 `file A` | `树形结构 → Folder A → file A` 展开/搜索/选择，选中后显示「等于」 | 一致 |
| 字段选项类型 chained（13） | 选「链式结构」后逐级生成下一级下拉 | 选「链式结构」出现第二级，选 `Folder A` 出现第三级，选 `file A` 后值 `left.field=file_A`、默认操作符「等于」 | 一致 |
| chained 使用 source（14） | 远程字段 `日期` 分组可展开下级 | 远程字段加载后选 `日期` 出现下级（日期1/时间2/日期时间3） | 一致 |
| 非内嵌模式（17） | `ResultBox` 占位「暂无数据」、`pickerIcon` 触发、Modal 标题「条件组合设置」、simple 弹窗体、取消/确认 | 同样式触发框 + 800px Modal；草稿确认写值（显示「已配置」）、取消保留旧值、清除回占位 | 一致（浮层控件皮肤为 Vamis 原生） |
| 开启条件设置（20） | 规则行 `if` 图标按钮，点击打开公式编辑器弹窗「设置条件」 | `.vamis-cb-if` 按钮（`title` 提示、active 态），弹窗标题「设置条件」、变量列表、确认后写 `children[0].if` 并在后续编辑保留 | 一致（编辑器实现为 textarea，非 CodeMirror） |
| 基本用法动态选项字段 | 选「动态选项」后值下拉加载接口选项 | 值下拉出现 `Option A…`（`fields[].source`） | 一致 |
| uniqueFields / 远程 source / loading 禁用 | 源码语义（`withRemoteConfig` / `findTree`） | SDK 单测逐项断言（选项 disabled、加载中禁用、纯变量 source） | 一致 |

## 4. 与 Amis 的差异 / 仍未接

1. 日期/时间/日期时间值控件仍是原生 `<input type=date|time|datetime-local>`（沿用既有差异），未换成 Amis `DatePicker` 弹层；显示随浏览器 locale。
2. 公式值编辑器与 `formulaForIf` 仍是 textarea 弹窗（变量按钮、语法校验、确认/取消）；不是 Amis CodeMirror / FuncList 面板。
3. **未接**：`type: 'custom'` 字段的 `field.value` 自定义值组件与操作符 `values` 多组件右侧值（文档「自定义」章节）；`formula.inputSettings` 输入控件配置；`funcs` / `config` 自定义类型/函数列表（属性表未列，源码接口有）。
4. 字段选择树/级联、非内嵌 Modal 的控件皮肤沿用 Vamis 原生控件与 token，不是 Amis 原语像素级；tree 搜索由 Vamis 简易过滤承担（子串匹配，不引 match-sorter）。
5. `showIf` 配置输入按 Vamis 公式弹窗校验语法，不渲染 Amis 的 CodeMirror 公式高亮。
6. `fieldClassName` 在 Amis 6.13 `Field.tsx` 中声明但未消费，Vamis 不伪造行为。

## 5. 结论与进度

- ConditionBuilder 进度 **60% → 75%**：文档主路径新增 source / selectMode / simple / 非内嵌 / showIf / uniqueFields / 动态选项全部可用并通过单测与双站实测；因「自定义字段值组件 / inputSettings / 编辑器非 CodeMirror」等可数缺口，**保持 < 80%**，不虚标。
- `themeCss` / `wrapperCustomStyle` 仍归共享皮肤管道，不纳入本批。
