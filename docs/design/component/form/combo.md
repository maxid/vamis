# Combo 组合 · `combo` 设计

> 状态：**进行中 80%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/form/combo) · Amis：`/zh-CN/components/form/combo`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性 / 事件 / 动作表以在线文档为准。

## 0. 一页结论

Combo 当前是**主路径实现**：`multiple` 单条/多条、`mode: row` 横排、`multiLine`、min/max、`flat`、`draggable`、`perPage`、`conditions`、Tabs、`unique`、`canAccessSuperData` / `syncFields`、行 `index` / `__index`、自定义 `deleteBtn` 和 radio 互斥写回；每行应用 items 默认值，支持 Definitions 条件递归。拖拽、分页、条件、Tabs、唯一验证、父域映射、行序号作用域、自定义增删和 `addItem` / `clear` / `reset` / `setValue` 组件动作已接；`deleteApi` 与行内 `autoFill.api` / `validateApi` 已接；跨页拖拽按当前页偏移映射完整数组，行 key 用组件本地 guid（不写 `$id` 进表单值）；`lazyLoad` 已接（只包多行非 Tabs 的 NestedFormScope）；Tabs 全量挂载已接（`unique` 时所有 pane 立刻挂，否则进过的 pane 不卸）；unique 远程 source / NestedSelect 已接（resolved options 禁用 + 选项耗尽隐藏新增）。2026-12-22 补齐属性表剩余字段：`addattop`、`nullable`（清空按钮 + 空值跳过子项校验）、`subFormMode` / `subFormHorizontal`、`formClassName` / `itemClassName` / `itemsWrapperClassName` / `addButtonClassName`、`draggableTip`；条件分支新增按钮对齐 Amis `dropdown-button`；单值初始化默认 `{}`、`add` 事件新增前值并可 preventDefault、`tabsChange` preventDefault、动态 `componentId` 的 `visibility` 与 `select` id 表达式已对齐。**文档全部章节已逐章双站核完**（桌面 / 375px × 浅 / 深，差异表见 [验证规格](../../../superpowers/specs/component/form/2026-12-22-combo-dual-site-verify.md)），保持 80%。

因此本设计文档的重点不是“如何补样式”，而是**先定义 Combo 的数据域/行作用域**，再按能力分批补齐；不要按在线属性表声称已支持。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **值的顶层形态**：`multiple: false` 时 Combo 值是对象；`multiple: true` 时是对象数组。写回走 `fieldApi.setValue(name, value)`；无 name 不写。
2. **行作用域**：每行用 `NestedFormScope` 提供行数据、FormContext 和独立 `ScopedContext`；子项 `name` 是行内相对路径，不能被当成顶层表单名。`componentName` 只命中当前行，`componentId` 仍通过共享 registry 跨域查找；radio 互斥通过 `comboApplyRadio` 写回整列。行内操作打开的 dialog 必须继承发起动作的 scoped，`validateSucc` 才能继续命中当前行组件。
3. **增删语义**：`add` 追加 `comboRowScaffold`（顶层 / 条件 `scaffold`，flat 回落 `''`）；multiple 删除末行回到 `<空>` 占位；删除/新增必须走同一 persist。
4. **子 schema**：`items` / `columns` 经 `comboChildSchema` 继承 mode；不要直接拿父 schema 渲染。
5. **事件/动作**：`add` / `delete` / `dragEnd` / `tabsChange` 已接；`addItem` / `clear` / `reset` / `setValue` 动作已接。`setValue` 走组件 `setData`，其余走 `doAction`。
6. **与 Form 的关系**：Combo 是表单项，不是独立 Form；不要为多行自建第二套提交/校验；校验/错误仍由 FormItem/Form 承担。单值模式初始化时把内嵌表单默认值（空值为 `{}`）回写为表单值，对齐 Amis `handleSingleFormInit`；`nullable` 时跳过该回写与空值子项校验。
7. **包边界**：无 `<style>`、无直接 fetch；行/项/删除按钮样式走 token。

### 1.2 边界用例

- `multiple: false` 单对象 / `multiple: true` 空数组、`[{}]`、多行
- `name` 为空、父级无 Form（ValueHost/Scope）、嵌套 Form
- 行内 `name` 路径、radio 互斥、行内 select/日期等
- 新增/删除到只剩一行、删除中间行
- `mode: row` / 非 row / `multiLine`
- 子项 `visibleOn` / `hiddenOn` / `disabled` / `static`
- 值从外部 setValue/reset 后行数/行数据同步
- 移动端横向溢出、深色
- 未接能力的明确降级：无（unique 远程 source / NestedSelect 已接）；文档主路径已逐章节双站核完，余差异见验证规格（全局深色 token / 移动字号 / Button 原语 / 文档宿主边框 / Form debug JSON 树）

### 1.3 优先级

1. 值形态与行作用域（当前基座）
2. 增删/radio/多行
3. 事件与动作（必须先定 payload）
4. 拖拽/tabs/分页/唯一校验
5. 子项 api/扁平模式/样式/窄屏

## 2. 复杂度

- 等级：**XL 特重**（Amis 2154 行；Vamis 829 行）
- 依赖：`form`、`action`、`container`、`FormRow`、`NestedFormScope`、core `combo*`
- 风险：当前是基座实现；Amis 文档仍有高级能力未接，进度 79% 是真实缺口而非样式差异

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'combo'`
- Amis 渲染器：`packages/amis/src/renderers/Form/Combo.tsx`
- 在线文档：[Vamis `/components/form/combo`](/components/form/combo)

### 3.2 核心属性（目标 / 现状）

| 属性 | 语义 | 现状 |
|---|---|---|
| `multiple` | 单对象 / 对象数组 | 已接；单值模式不渲染 toolbar / 新增按钮，与 Amis renderSingle 一致 |
| `items` / `columns` | 子项 schema | 已接（comboChildSchema） |
| `mode` / `multiLine` | 横排/多行 | row 模式已接；`multiLine` 纵向布局、虚线 item 框、10px padding、多选 8px item 间距与 `noBorder` 已接 |
| `addable` / `removable` / 按钮文案 | 增删 | 默认新增/删除按钮；桌面删除 tooltip、移动端省略；单行仍保留删除；自定义 `deleteBtn` / `addBtn` 已接 |
| `draggable` / `draggableTip` | 行拖拽 | 已接 SortableJS、Handle、页内下标映射完整数组、稳定行 key 和 `dragEnd`；手柄看当前页行数 |
| `tabsMode` / `tabsStyle` | tabs 行 | 已接 shared Tabs 原语；默认标题为纯索引，Tab 内容宽、新增项位于 Tabs 列表内，支持切换、增删和 `tabsChange`；root 左右下 1px 外框对齐 Amis ComboTabs |
| `perPage` | 行分页 | 已接共享 Pagination、当前页切片、新增跳末页和页码回夹 |
| `unique` | 字段唯一校验 | 已接：提交时整列重复校验并显示 `Form.unique`；Select / NestedSelect 在 resolved options（含 `source`）上禁用其他行已选值；选项树耗尽时隐藏新增 |
| `canAccessSuperData` | 父域同名映射 | 已接：默认关闭；空集合先显示 `<空>`，新增首行后 NestedFormScope 快照父域同名值，strict mode 下后续父值变化不刷新 |
| `strictMode` / `syncFields` | 行内同步 | 已接：`strictMode:false + syncFields` 时监听父域指定字段并写回每行 |
| `index` / `__index` | 行内序号 | 已接：每行注入可读元数据，Tpl、FormItem 表达式、行事件与重排后的序号共用同一上下文；不写回 Combo 值 |
| `flat` / 扁平模式 | 扁平字段 | 已接：仅 `multiple + 单字段` 生效，内部字段名映射为 `flat`，输出标量数组；`joinValues` / `delimiter` 可输出拼接字符串 |
| `scaffold` | 新增默认行 | 已接：顶层与 `conditions[].scaffold` 共用 `comboRowScaffold`；flat 回落空串 |
| `minLength` / `maxLength` | 行数限制 | 已接：数字、纯变量表达式、运行时增删门控、`Combo.minLength` / `Combo.maxLength` 表单校验；事件 / API 联动未接 |
| `conditions` / `typeSwitchable` | 行条件分支 | 已接 `test` 匹配、按行 items、类型选择新增和行内切换；新增按钮对齐 Amis `dropdown-button`（info / sm / `closeOnClick` / `btnClassName`） |
| `deleteBtn` | 自定义删除按钮 | 已接 string / Button；Button 合并 `type: button`，按行求值 `disabledOn`，执行自定义 `onClick(e,index,props)` 后删除当前行 |
| `addBtn` | 自定义新增按钮 | 已接非 Tabs / 非条件分支对象；合并 `type: button`，保留 Button 属性，`block: true` 时 toolbar、Action 外壳与按钮本体同宽 |
| `addattop` | 新增项置顶 | 已接：新增（含条件分支 / `addItem` 动作）插到数组与行 key 最前，页码回第 1 页、Tabs 激活第 1 项 |
| `nullable` | 允许为空 | 已接单值模式：值存在时显示「清空」链接，点击写 `null` 并清错；空值跳过子项校验；`syncDefaultValue:false` 时不做单值默认回写 |
| `subFormMode` / `subFormHorizontal` | 行内表单排版 | 已接：multiLine 与 tabsMode 走 `subFormMode`（默认 `normal`），`subFormHorizontal` 经 NestedFormScope 的 FormLayout 覆盖祖先 Panel 排版 |
| `formClassName` / `itemClassName` / `itemsWrapperClassName` / `addButtonClassName` | 类名挂点 | 已接：`formClassName` 落 `.vamis-combo-item-inner`（Vamis 无内嵌 Form 元素）、`itemClassName` 落 `.vamis-combo-item`、`itemsWrapperClassName` 落 `.vamis-combo-items`、`addButtonClassName` 落默认新增按钮 / 条件 dropdown 触发钮 |
| `draggableTip` | 拖拽提示 | 已接：工具栏 `.vamis-combo-dragable-tip`，多于一条时显示；拖拽手柄 tooltip 固定 `Combo.dragDropSort`（对齐 Amis 源码） |

### 3.3 事件/动作（目标）

- 事件：`add`、`delete`、`dragEnd`、`tabsChange` 已发出并走 `runOnEvent`。
- 动作：`addItem`、`clear`、`reset`、`setValue`（multiple 可带 index）。
- `addItem` 追加指定 item；`clear` 只清目标 Combo；`reset` 优先恢复 form pristine，再回退 `resetValue`。
- `setValue` 支持整体数组替换、对象 patch、动态 index（数字 / `"1,3"` / 表达式）和表达式或条件组；目标行默认 merge，`dataMergeMode: override` 才整行替换。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`Combo.vue`](../../../../packages/vamis/src/renderers/form/Combo.vue) | 行数组、增删、radio、row 模式、persist、组件动作 API |
| [`NestedFormScope.vue`](../../../../packages/vamis/src/NestedFormScope.vue) | 行作用域、persist、radio 回调 |
| [`FormRow.vue`](../../../../packages/vamis/src/renderers/form/FormRow.vue) | row 模式子项布局 |
| ``combo.ts`` | `comboChildSchema` / `comboItemMode` / `comboApplyRadio` |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | combo 行/删除/新增按钮 token |

### 4.2 当前行为

```text
field value ──> rows：multiple ? array : [object]
rows ──add/remove/radio──> persist：
  multiple ? next : next[0] || {}
persist ──> fieldApi.setValue(name)
```

- `rows` 为空时按 Amis 显示 `<空>` 占位；新增才创建首行；每行先 `applyFormItemDefaults(items)`，避免递归条件继承父行开关。
- `multiple:false` 只编辑一个对象，不渲染非 Tabs toolbar，也不允许 `add()`；`canAdd` 同时要求 multiple、addable 和未达 maxLength。
- `multiple` 时每行都渲染默认删除按钮；只剩 1 行也保留，删除末行后回到 `<空>` 占位，和 Amis 一致。
- `multiLine: true` 时每个 item 使用 `1px dashed var(--border)`、直角、`10px` padding、card 底；`multiple` 时 items 外围负 8px、item 8px margin；`noBorder` 跳过整套 vertical box。
- `minLength` 达到时不再渲染删除按钮，`maxLength` 达到时不再渲染新增按钮；字符串值通过 `resolveValue` 从当前表单域解析。Form 提交校验把数量不足 / 超出挂到 Combo FormItem，文案使用 Amis `Combo.minLength` / `Combo.maxLength`。
- `flat: true` 只在 `multiple` 且仅一个子项时生效。子项 schema 在行内映射为 `name: flat`，持久化时取每行 `flat` 值输出 `unknown[]`；`joinValues: true` 时按 `delimiter` 输出字符串。
- `draggable` 只在非 Tabs 模式启用；当前页内 Sortable 重排后写回完整数组，并发送 `dragEnd`。
- `perPage` 只裁剪展示行，完整值仍保存在表单域；新增后跳到末页，删除后页码自动回夹。
- `conditions` 按每行 `test` 选择 items；新增时先选择条件，行内可在 `typeSwitchable !== false` 时切换条件 scaffold。
- `tabsMode` 使用共享 Tabs 原语，默认标签是 Amis 的纯索引 `1` / `2`；Tab 不拉满整行，新增入口是 links 列表内的下一项，支持 `tabsLabelTpl`、增删和 `tabsChange`。
- `tabsChange` 只由 `Tabs @update:model-value` 驱动；`TabsTrigger` 不再额外绑定 click，否则一次切换会重复派发事件和 toast。删除按钮的 `@click.stop` 仍单独保留。
- Combo Tabs 外框写在 root 的 `border-left/right/bottom`，card 模式顶边写在内部 links 列表的 `border-top`；content 保留 `12px` padding 对应 Amis `Tabs-pane`，含外框后 root 高度与 Amis 一致。
- `unique: true` 的字段由 Combo pending validator 在提交时查整列重复；Select / NestedSelect 经 ComboUnique 在 resolved options 上禁用其他行已选值（含 `source` 与树），不复制第二套 Options 状态。选项树耗尽时 `canAdd` 为 false。
- `canAccessSuperData:true` 时 NestedFormScope 对行内缺失字段回退到父域快照，因此输入能显示父值但不随后续父值变化；配置 `strictMode:false + syncFields` 后，指定字段由 Combo watch 主动写回每行。
- multiple Combo 的空数组不伪造 `[{}]` 行，而是渲染 `Combo-placeholder`，默认文案 `placeholder.empty`（中文 `<空>`）；新增后才产生第一行，删除最后一行也回到占位态。
- 每行按 Amis `formatValue()` 合并 `{ index, __index, ...row }`：`NestedFormScope.store.data` 维护同样元数据，Combo 传给 FormRow / SchemaRenderer 的 `extraData` 也带同一组值。元数据只存在于表达式作用域，不写回 form value。
- `NestedFormScope` 同时 `provideScoped(useScoped())` 与 `provideData(rowData)`。同名 `select_2` 在每行各有局部 registry；行内 `componentName` 命中本行，父级仍可被向上查找，`componentId` 不受隔离影响。OverlayHost 为每层 dialog / drawer 恢复发起动作的 scope，嵌套 InputTable 的“修改”弹框可带入当前行并在确认后回写。
- `deleteBtn` 的 string / Button 都生成内部 `type: button` schema：string 使用默认文本，Button 保留属性并包裹当前行数据；`disabledOn` 在行上下文求值，原 `onClick` 完成后走同一个 `remove()`。
- `addBtn` 对象在非 Tabs / 非条件分支时生成内部 `type: button`，默认动作固定走 `add()`；`block: true` 同时给 add-group 和 SchemaRenderer 外壳标记 `is-block`，宽度和 Amis toolbar 一致。
- 条件分支存在时新增入口渲染 `dropdown-button`（`label` / `level: info` / `size: sm` / `plus-fine` / `closeOnClick` / `buttons` 为各 condition label），菜单项点击按该 condition scaffold 新增；默认按钮 / `addItem` 不再走旧「Select + Button」。
- `nullable` 单值模式在 `!multiple && nullable && 当前值` 时渲染 `.vamis-combo-set-null`（文案 `clear`），`setNull()` 写 `null` 并清 FormItem 错误；`validateMembers()` 在 `nullable && !raw` 时跳过子项 / unique 校验。
- `add()`（默认按钮）在 `onEvent.add` 存在时先派发 `add` 事件（`value` / `[name]` 为新增前值，可 `preventDefault` 拦新增）；`addItem` 动作与条件分支 `addItemWith` 不派发 `add`，对齐 Amis。`tabsChange` 先派发、`preventDefault` 时不切 activeKey。
- 单值初始化：`onMounted` 时若 `multiple:false && !nullable && syncDefaultValue !== false`，把 `withRowDefaults(stored)` 写回表单（空值为 `{}`）；`nullable` 时跳过。
- 动态 `componentId` / `id` 表达式：`runAction` 先按数据求值 `componentId` / `componentName`，`visibility` / `usability` 的 `args.value` 也先映射；`optionsControl` 的组件名用 `filterTpl(id, data)`，`status-store` 查询同样解析 `id` / `name` 模板（`select_2_${index}`）。`condition` 参数按 Amis `CmptIgnoreMap` 保留原始表达式交给组件行匹配。
- 新增属性：`formClassName` 落 `.vamis-combo-item-inner`（对应 Amis `.Combo-form`；Vamis 无内嵌 Form 元素，差异表已记）、`itemClassName` / `itemsWrapperClassName` / `addButtonClassName` 走 `resolveClassName`；`draggableTip` 在 toolbar 输出 `.vamis-combo-dragable-tip`，拖拽手柄 tooltip 改用 `Combo.dragDropSort`。
- 删除按钮桌面使用 `data-tooltip="删除"` + `data-position="bottom"`，对齐 Amis；`mobileUI` 不渲染 hover tooltip。
- `rowNodes` 每次从 items/columns 派生；`NestedFormScope` 提供行数据与 persist。
- `handleRadioChange` 仅 multiple 时用 `comboApplyRadio` 写回整列并返回 false 阻止默认 radio 写值。
- Combo 注册 scoped API 时同时暴露真实 `name` 与 `id`；通用 `setValue` 进入 `setData`，`addItem` / `clear` / `reset` 进入 `doAction`。
- `setValue` 的 index 先从 action context 解析，再在 Combo 内按当前行匹配；condition 对每行 `{...parentData, ...row}` 求值。整体数组直接替换，对象 patch 只改命中行。

### 4.3 关键缺口设计

- **flat 余项**：基础标量数组与 joinValues 已接；后续随 conditions / 事件动作再补条件 scaffold 与值迁移策略。
- **拖拽余项**：已接。页内 Sortable 下标经 `comboDragIndexes` 映射完整数组；行 key 对齐 Amis `this.keys`，不把 `$id` 写进表单值。Amis 6.13 没有拖到下一页的 hover 行为。
- **tabs 余项**：已接。对齐 Amis Tab `mountOnEnter={!hasUnique}` / `unmountOnExit={false}`：有 `unique` 时全部 pane 立刻 `force-mount` NestedFormScope；否则按行 key 记住进过的 pane，切换后不卸。删除钮仍在 TabsTrigger 上（Amis `Tab.toolbar`）。
- **唯一校验余项**：已接。ComboUnique 作用在 resolved options：静态 Select、远程 `source`、NestedSelect 树同一套 `disableComboUniqueOptions`；`canAdd` 对齐 Amis ComboStore.addable。重复提交时行内错误仍为「当前值不唯一」，Combo FormItem 错误对齐 Amis `validateFailed`「表单验证失败」。
- **子项 api**：已接。`deleteApi` / `deleteConfirmText` 顺序是 `delete` 事件 → confirm → fetcher 成功才 persist。行内 `autoFill.api` / `validateApi` 走 NestedFormScope 自有 fetching，迟到响应在行卸载后丢弃。请求上下文 `comboRowRequestData` 摊成可枚举父域+行字段。
- **lazyLoad**：已接。`schema.lazyLoad === true && multiple && !tabsMode` 时用共享 `LazyComponent` 包 NestedFormScope；单值 / Tabs 不传，对齐 Amis `renderItems`。拖拽 / 删除 / 条件切换留在外面。
- **分页/扁平**：分页只影响展示；扁平模式改变值路径，必须先定 schema。

## 5. 样式与边界

- 默认类：`.vamis-combo`、`.vamis-combo-items`、`.vamis-combo-item`、`.vamis-combo-del`、`.vamis-combo-add`。
- Amis 横排实测：行间距 4、items 底距 8、Radio 列 42、删除 `14×30` 图标、新增 `72×32`（4×12 padding / 14px plus）。渲染器无 `<style>`。
- Amis 多行实测：item `1px dashed #e8e9eb`、`padding: 10px`、直角、白底；多选 item 间距 8。Vamis 走 `--combo-vertical-*` token。
- Amis Tabs card 实测：links 区 48 高、`6px 10px 0` padding；单个 Tab 和新增项 41 高、`10px` padding、右距 10、上圆角 4；content 为白底且不加内边距。
- 窄屏横向溢出、删除按钮位置、深色需单独看。
- 作者 className 只落 `div.vamis-node`。

## 6. 当前状态与缺口

- 已接：multiple 单/多值、items/columns、row 模式、multiLine、min/max、flat、draggable、perPage、conditions、Tabs、unique（含远程 source / NestedSelect）、canAccessSuperData / syncFields、行 index / __index、自定义 deleteBtn、四类组件事件、增删、radio 互斥、FormItem 壳、`addItem` / `clear` / `reset` / `setValue` 组件动作、通用 scaffold、行内必填校验、`deleteApi` / 行内 `autoFill.api` / `validateApi`、跨页拖拽与稳定行 key、`lazyLoad`、Tabs 全量挂载、`addattop`、`nullable`、`subFormMode` / `subFormHorizontal`、`formClassName` / `itemClassName` / `itemsWrapperClassName` / `addButtonClassName`、`draggableTip`。
- 未接：无文档主路径字段缺口；余差异为全局深色 token / 移动字号 / Button 原语 / 文档宿主边框 / Form debug JSON 树（见验证规格 §5）。
- 对照：桌面 **23/32**、移动 **23/32**（P0 0；9 条为 Amis 侧 rendered/value/toast 探针噪声，逐条分类见验证规格）。
- 进度 80%：文档全部章节已逐章双站核完（桌面 / 375px × 浅 / 深），剩余可数差异均有 Amis 源码依据。

## 7. 验收计划与完成度

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis Combo / NestedFormScope / combo 工具已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（`addItem` / `clear` / `reset` / `setValue` 已接）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（Combo 相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page combo` 桌面
- [x] `pnpm compare --page combo --mobile`
- [x] 深色 / 375px 窄屏
- [x] 双站逐章节截图 / 盒模型 / 计算样式实测（[验证规格](../../../superpowers/specs/component/form/2026-12-22-combo-dual-site-verify.md)）

### 验收重点

- 单对象/对象数组值形态
- 行作用域/路径/radio 互斥
- 删除最后一行回到 `<空>` 占位
- 行 `index` / `__index` 在 Tpl、FormItem 和重排后仍可读，且不写回值
- `deleteBtn` string / Button 的文案、样式、逐行 `disabledOn` 与自定义 `onClick` 都走行上下文
- 事件/动作缺口不要误标
- 外部 setValue/reset 同步

## 8. 后续

1. Combo 文档全部章节已逐章双站核完（80%）。余差异是全局深色 token / 移动字号 / Button 原语 / 文档宿主边框 / Form debug JSON 树，需全局任务处理。
2. 不要把 Form 推到 100%（InputTable 行内校验另刀）；Combo 若要冲 100%，先处理全局主题与 Form debug JSON 树差异。
3. 深度修改前继续补 Combo 组件级测试，不要只靠手点。

---

返回 [组件设计索引](../README.md)
