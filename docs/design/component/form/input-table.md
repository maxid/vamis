# InputTable 表格输入 · `input-table` 设计

> 状态：**进行中 79%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/form/input-table) · Amis：`/zh-CN/components/form/input-table`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性 / 事件 / 动作表以在线文档为准。

## 0. 一页结论

InputTable 当前是**可交互的行内编辑表格**：用 UI Table 手画列、NestedFormScope 行数据 / Form / Scoped 作用域、增删改行；`addable` 逐行 plus，`removable` 逐行 minus，`editable` 逐行铅笔；已有显式 `operation` 列时与自定义按钮合并。普通无 `type` 列按 Amis `columnToQuickEdit()` 补 `input-text`，`quickEdit:false` 与确认态其它行走 `plain`（Amis TableCell 默认 PlainField）。`needConfirm` 默认对新增和已有行都走 check / close 草稿，确认才 persist。`addApi` / `updateApi` / `deleteApi` 失败不写表单。行内校验、min/max、列 unique、稳定行 key 已接。公开动作 `add` / `addItem` / `deleteItem` / `clear` / `reset` / `initDrag` / `cancelDrag` 已接。`perPage` 分页与扁平拖拽已接。内层套 `.vamis-table-wrap`：默认列宽拖拽、`copyable` / `showIndex` / 前端过滤排序、`childrenAddable` / 嵌套兄弟拖拽、行事件 `rowClick` 家族、Table `deferApi` 子行懒加载已接。Combo 单元格走 Combo / FormItem 自己的盒模型吃满剩余列宽，内层输入保留 `--form-item-gap`，不给表格另写一套 Combo CSS。不把 Combo `lazyLoad` 接到 InputTable。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **值形态**：字段值是对象数组；无 name 不写；空数组用 `[{}]` 占位；增删/编辑都走同一 persist。
2. **行作用域**：每行 `NestedFormScope` 提供行数据；列子项 `name` 是行内字段；表单路径/校验不能把行内字段写到顶层。
3. **列 schema**：`columns` / `items` 只取列定义，`label: false` 用于单元格；无 `type` 时按 `quickEdit` 推断 `input-text` / `plain`，显式 `operation` 保留并承载行级按钮。
4. **校验**：行内 required/validations 走 InputTable pending，不把列字段收成顶层 FormItem；`minLength` / `maxLength` 不进 `parseValidations`（会变成字符长度，且抢在 `Table.editing` 前面）。
5. **公开事件与公开动作**：`addApi/updateApi/deleteApi` 与 `add` / `edit` / `delete` / `change` / `orderChange` 及 Confirm/Success/Fail 已接；`doAction` 已接 `add` / `addItem` / `deleteItem` / `clear` / `reset` / `initDrag` / `cancelDrag`（以及按 `valueField` + `payload` 的 `remove`/`delete`）。仍注册 `getData/setData` scoped API。
6. **包边界**：无 `<style>`、无直接 fetch；表格/按钮样式走 `@vamis/ui` token。

### 1.2 边界用例

- 空值 / 空数组 / `[{}]` / 多行
- 无 name、路径 name、嵌套 Form
- 列 input-text/select/number/checkbox 等；列 disabled/static
- 增行/删行到只剩一行
- 行内校验失败
- 父级值外部 setValue/reset 后行同步
- 非对象行、重复主键（当前无主键概念）
- 窄屏横向滚动/深色
- 行事件 / 子行 API 已接：`rowClick` 家族 + Table `deferApi`。Combo `lazyLoad` 不是 InputTable 字段

### 1.3 优先级

1. 值/行作用域/增删
2. 行内校验
3. 子 api/确认模式
4. 分页/过滤/排序/拖拽/树
5. 事件/动作/样式

## 2. 复杂度

- 等级：**XL 特重**（Amis 2412 行；Vamis 392 行）
- 依赖：`form`、`table`、`action`、`input-text`、`select`、`checkbox`
- 风险：当前只有基座；Amis 文档大量能力未接

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'input-table'`
- Amis 渲染器：`packages/amis/src/renderers/Form/InputTable.tsx`
- 在线文档：[Vamis `/components/form/input-table`](/components/form/input-table)

### 3.2 核心属性（目标/现状）

| 属性 | 语义 | 现状 |
|---|---|---|
| `columns` / `items` | 列 | 已接基础 |
| `name` / `value` | 字段值 | 已接（对象数组） |
| `addable` / `removable` | 增删 | `addable` 逐行 plus + `Table.addRow` tooltip，`removable` 逐行 minus + `Table.deleteRow` tooltip；`addBtnLabel` / `addBtnIcon` / `deleteBtnLabel` / `deleteBtnIcon` 与 copy/edit 同一套：`false` 藏图标、有 Label 画文字。字符串表达式按行求值，操作列按能力显隐，底栏新增由 `addable` 控制 |
| `needConfirm` | 编辑确认 | 新增和已有行都走 check / close 草稿；确认态其它行无 type 走 plain；`needConfirm: false` 才即时写值 |
| `quickEdit` | 展现 / 编辑分离 | 无 `type` 且 `quickEdit:false` 走静态值；其余无 `type` 默认 `input-text`；对象配置可覆盖生成单元格 schema |
| `addApi` / `updateApi` / `deleteApi` | 行级 API | 已接：事件可 prevent → confirm → fetcher 成功才 persist，失败 notify `saveFailed` / `deleteFailed` |
| `perPage` / 分页 | 分页 | 已接：只 slice 顶层 tree，再 flatten 当前页；新增跳 `ceil((index+1)/perPage)`；pending 禁用分页器 |
| `filter` / 排序 | 前端过滤排序 | 已接：表头 searchable CONTAINS / filterable / sortable，再 slice 分页 |
| `draggable` | 行拖拽 | 已接扁平路径：toggler + HTML5 换位 + 提交 persist；当前页 splice 进完整数组。嵌套不画 toggler，首列手柄只换兄弟 |
| `resizable` | 表头列宽拖拽 | 已接：默认 true；序号列也有 resizer + `--table-index-w` 50px；拖过的 col 写 width+min-width，保持 auto，不切 `table-layout:fixed` |
| `tree` / `childrenColumnName` | 树 | `children` 行树、首列缩进、逐级展开 / 收起、表头全展开、`childrenAddable` 已接；`defer: true` + `deferApi` 子行懒加载已接 |
| `showIndex` / `showFooter` | 序号/底栏 | `showIndex` 已接（原始 path 1-based）；底栏新增仍由 addable / footerAddBtn 控制 |
| `minLength` / `maxLength` | 行数限制 | 已接：表达式从当前表单域解析；0 视为不限制；达到 max 隐藏新增、达到 min 隐藏删除；Form 校验文案走 `Combo.minLength` / `Combo.maxLength` |
| 列 `unique` | 列值唯一 | 已接：空值也参与比较，文案 `InputTable.uniqueError` |
| `copyable` / 复制行 | 复制 | 已接：不依赖 addable；`copyData` 默认 `{&: $$}`；插在源行后 |

### 3.3 事件/动作

目标事件：`add`、`addConfirm`、`addSuccess`、`addFail`、`edit*`、`delete*`、`change`、`orderChange`、`rowClick` 等；目标动作：`addItem`、`deleteItem`、`setValue`、`clear`、`reset`、`initDrag`、`cancelDrag`。

行级 `add` / `edit` / `delete` / `change` / `orderChange` 及 `*Confirm` / `*Success` / `*Fail` 已接，payload 含 `index` / `indexPath` / `item` / `value`，支持 preventDefault。`rowClick` / `rowDbClick` / `rowMouseEnter` / `rowMouseLeave` 已接，payload 对齐 Table（`item` / `index` / `indexPath`，`rowClick` 另带 `rowItem`）；点控件不派 `rowClick`。公开动作 `add`（按钮 `target` + `actionType: add`，`addable === false` 才拦）/ `addItem` / `deleteItem` / `clear` / `reset` / `initDrag` / `cancelDrag` 已接。`deleteItem.condition` 按行求值，不走 `actionData` 映射。已注册 `getData/setData(values, replace, index)` 与 `doAction` scoped API。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`InputTable.vue`](../../../../packages/vamis/src/renderers/form/InputTable.vue) | 行数组/增删/表格渲染/行作用域 |
| [`NestedFormScope.vue`](../../../../packages/vamis/src/NestedFormScope.vue) | 行作用域/persist |
| [`input-table.ts`](../../../../packages/vamis-core/src/utils/input-table.ts) | 行 key 树、min/max 解析、单元格 schema、行内校验 / unique、公开动作 splice / 条件删除、分页 slice、当前页 reorder splice、childrenAddable / 兄弟序、行事件 payload / deferApi |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | 表格/按钮 token |

### 4.2 状态

```text
field value ──> rows：array 或 [{}]
rows ──add/addAfter/remove/persistCurrent──> fieldApi.setValue(name, next)
每行 NestedFormScope(row) → SchemaRenderer(cellSchema)
```

- 行 Vue key 用 `inputTableEnsureTreeKeys` guid 树，增删按路径 splice；不把 `$id` 写进表单值。展开仍用 index `path`。
- 单元格 schema 按 Amis `columnToQuickEdit()` 推断：普通无 `type` 列补 `input-text`，`quickEdit:false` / 确认态其它行走 `plain`（空值 `-`），显式 form-item 保留原 renderer；所有列 `label:false`。
- 显式 `operation` 列与行级新增 / 删除按钮合并，顺序为行级按钮在前、自定义操作按钮在后；不再生成第二个操作列。
- InputTable 注册 `name` / `id` / `getData` / `setData` / `doAction` scoped API；`setData` 支持指定行 merge，对话框 overlay 继承发起动作的 row scope。
- `needConfirm !== false` 时增改走本地 pending 草稿，确认才 persist；`needConfirm: false` 才即时写值。addable 空表是 desk-empty + `<空>`，不要假一行。

### 4.3 关键缺口设计

- **行身份**：guid 树已接，给 Vue key / 后续子 api、拖拽复用；不要改回 `:key="row.path"`。
- **needConfirm**：新增和已有行草稿已接；确认前要等 InputText 的 async change 落地。
- **子 api**：行级 add/update/delete 已接（失败不 persist）；与表单整体提交分开。
- **分页/过滤/排序/拖拽/树**：分页已接（顶层 slice + 共享 Pagination）；扁平拖拽复用 Table HTML5 chrome，不要套 SortableJS；列宽拖拽走表头 `col-resizer`（内层 `.vamis-table-wrap`）；`copyable` / `showIndex` / 前端过滤排序已接。
- **事件/动作**：行级事件与 `add` / `addItem` / `deleteItem` / `clear` / `reset` / `initDrag` / `cancelDrag` / `orderChange` 已接。

## 5. 样式与边界

- 当前使用 UI Table 基础网格；无专属 input-table 皮肤类。
- 增删按钮/表格 token；无 `<style>`。
- 窄屏横向滚动、深色、空态需专项。
- 作者 className 只落节点。

## 6. 当前状态与缺口

- 已接：行内编辑、增删改行、FormItem 壳、行数据 / Form / Scoped 作用域、基础列；单元格 `radio` 整列互斥；`addable` / `removable` / `editable` 操作列按能力显隐；`needConfirm` 新增和已有行草稿；`addApi` / `updateApi` / `deleteApi` 与行级事件；行内校验、min/max、列 unique、稳定行 key；公开动作 `add` / `addItem` / `deleteItem` / `clear` / `reset` / `initDrag` / `cancelDrag`；`perPage` 分页；扁平 `draggable`；表头列宽拖拽、`copyable` / `showIndex` / 前端过滤排序、`childrenAddable` / 嵌套兄弟拖拽；`rowClick` / `rowDbClick` / `rowMouseEnter` / `rowMouseLeave`；Table `deferApi` 子行懒加载。
- 未接：文档未整页逐章节双站核完（本刀已核「配置按钮为文字」）；Amis InputTable 不消费 Combo `lazyLoad`，不计缺口。自定义 `BtnIcon` 字符串（非 false）未接到 `VamisIcon name`。
- 对照：本轮重跑 `input-table` 桌面 / 移动见 TODO。

## 7. 验收计划与完成度

### 验收清单（文档核对：6 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis InputTable / NestedFormScope 已定位
- [x] 复杂度、依赖、集成面已盘点
- [ ] schema 属性 / 默认值逐项核对
- [x] 行级 add/edit/delete/change 事件与 `addItem` / `deleteItem` / `clear` / `reset` 动作已接
- [ ] 边界用例逐项核对
- [ ] 组件页活示例运行、无 console error
- [x] `pnpm test`（InputTable 相关，全量 1539 通过）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page input-table` 桌面（8/48，P0 0）
- [x] `pnpm compare --page input-table --mobile`（8/48，P0 0）
- [ ] 深色 / 375px 窄屏

### 验收重点

- 值/行作用域/增删
- 行内校验
- 空数组占位与外部 setValue
- 未接能力不要误标

## 8. 后续

1. 继续逐章节双站核 InputTable 剩余示例（可编辑内容 / 分页 / 过滤 / 拖拽 / 树 / 父级数据 / 校验 / extraName）；未核完不进 80%。不主动做 CRUD。
2. 不把 Combo `lazyLoad` 接到 InputTable。

---

返回 [组件设计索引](../README.md)
