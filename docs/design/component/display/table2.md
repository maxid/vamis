# Table2 表格 · `table2` 设计

> 状态：**进行中 86%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/table2) · Amis：`/zh-CN/components/table2`
> 盘点日期：2026-11-18；2026-12-24 收口到与 Amis 文档 77 个示例逐项对齐。

## 0. 一页结论

Table2 已从「轻量表格」升级为对齐 Amis 6.13.0 `renderers/Table2` + `amis-ui Table` 的完整表格渲染器：选择与树级联、展开行、树形行、多级表头、固定表头/列、拖拽、总结栏、列宽调整、列显示、列排序/筛选/搜索、copyable/popOver/badge/remark/itemActions、quickEdit 批量/即时保存、事件与组件动作均已接通。实现复用 `@maxid-open/vamis-core` 的 `utils/table.ts` + `utils/table2.ts` 与 `TableCellBody` / `TableHeadSearch` / `TableHeadFilter` / `ColumnToggler` / `BadgeHost` / `CopyableHost` / `QuickEditHost`，不另起一套单元格与浮层。

## 1. 边界与优先级

### 1.1 P0 不可破坏边界

1. **数据来源**：`table2Source(schema, data, items)`；`source` 默认 `${items}`；无数据空态；不直接读 props 数组。
2. **行身份**：`table2RowTree` / `table2RowId` 由 `keyField`/`primaryField`/index 派生；选择、树、展开、拖拽、quickEdit 共用同一行身份。
3. **选择**：`rowSelection` checkbox/radio、`selectedRowKeys`/`selectedRowKeysExpr` 受控 + `disableOn` + `maxKeepItemSelectionLength` + 自定义 `selections` 菜单；树形多选父级级联选中/取消后代并呈半选；有 CRUD host 时写 host，否则本地状态。`selectAll` / `clearAll` / `select` / `expand` / `setData` 由注册的 `tableApi` 提供。
4. **列显示**：优先复用 CRUD2 注入的 toggle；本地默认 `columnsTogglable: 'auto'` 按**顶层列数** > 5 判定（对齐 Amis `TableStore2.getToggable`），支持 `{icon}` 自定义图标与 `columnToggled` 事件。
5. **展开/树互斥**：有 `expandable` 时走展开行（左/右/无按钮、`expandableOn`、`expandedRowKeys(Expr)`、自定义内容、展开行类名）；无 `expandable` 时数据 `children`（`childrenColumnName`）走树形行 + `indentSize`。
6. **表头/固定**：`table2ColumnsModel` 生成任意层级表头（rowSpan/colSpan/first-last leaf）；`fixed` 继承；`scroll.x` 自动表格宽度、`scroll.y`/`sticky` 粘性 thead/tfoot；固定列以 sticky 偏移（实测列宽）吸左右，带左右阴影。
7. **总结栏**：`headSummary` / `footSummary` 支持一维/二维、`colSpan`、`fixed` 与内置勾选/展开列宽度吸收；`text` schema 按显示文本渲染。
8. **渲染边界**：`table2CellIsRenderer` 的列走 `TableCellBody`，纯文本走占位/文本；`title`/`footer` 可以是字符串模板或 SchemaNode；`itemBadge` / `remark` / `itemActions` 复用既有 Host；`className` 静态落表头 wrapper / 单元格内层，`classNameExpr` 按行求值；作者 `className` 仍只落 `div.vamis-node`。
9. **包边界**：无 `<style>`、无直接 fetch；皮肤全部在 `@maxid-open/vamis-ui` 的 `styles.css` `.vamis-table2` 规则；`Cell` 密度继续吃 `--table-*` token。

### 1.2 边界用例

- 空 source / 空数组 / null 行 / 非对象行 / `loading` 布尔与 schema
- `rowSelection` checkbox/radio、`selectedRowKeysExpr`、`disableOn`、maxKeep 禁用行、自定义菜单、树级联与后代选中
- 行点击与内部按钮/复选框/quickEdit 冒泡；`rowClick` 选择
- `rowSpanExpr` / `colSpanExpr` 行列合并；分组表头下关闭合并
- `expandable` 四种 position、展开动作（`args.value` / `args.expandedRowsExpr`，含可选链回退），树形行 indent
- `scroll.x` 流式列 / 指定宽列、`scroll.y` 头体滚动、`sticky` 粘性头、总结栏固定列
- 列宽拖动（固定 width 列不可拖）、列显示切换（auto 阈值 / icon）、`columnToggled`
- `sorter`/`sortable` 升→降→取消、`filters`/`filterable.options` 筛选、`searchable` 搜索、`columnSort/Filter/Search` 事件可 preventDefault
- 拖拽排序（SortableJS，同层/嵌套同层）、提交/放弃、`orderChange`
- quickEdit 弹层/内联/多字段、`quickSaveApi` 批量、`quickSaveItemApi`/`saveImmediately.api` 即时保存、失败保留修改、`quickSaveSubmitted`、`quickSaveFailed`
- `itemBadge`、`remark`、`copyable`、`popOver`、`itemActions`、`showBadge`
- CRUD2 host 选择/列切换注入；独立使用；卸载清理 Sortable / ResizeObserver / scroll 监听 / scoped API
- 深色、375px、空态、loading

### 1.3 优先级

1. 数据/行身份/选择/树/展开
2. 列模型/分组/固定列/固定头/列宽
3. 排序/筛选/搜索/拖拽/总结栏
4. quickEdit / 行操作 / 周边展示
5. 样式、深色、窄屏、文档与双站证据

## 2. 复杂度

- 等级：**XL 特重**（Amis `Table2/index.tsx` 2352 行）
- 依赖：`action`、`badge`、`checkbox`、`mapping`、`popOver`、`tpl`、`property`（依赖渲染器）、SortableJS
- 风险：与 Table/CRUD 的职责重叠；`scroll.x` 延迟量宽与 `scroll.y` 三表结构的 DOM 差异；Property 等依赖组件

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'table2'`
- Amis 渲染器：`packages/amis/src/renderers/Table2/index.tsx` + `amis-ui/src/components/table/*`
- 在线文档：Vamis `/components/table2`（77 示例与 Amis 逐项对应）

### 3.2 核心属性（摘要）

| 属性 | 语义 | 现状 |
|---|---|---|
| `source` / `items` / `columns` / `title` / `footer` | 数据与列/头尾 | 已接 |
| `rowSelection` / `selectedRowKeys(Expr)` / `disableOn` / `maxKeepItemSelectionLength` / `selections` / `rowClick` | 选择 | 已接（`itemCheckableOn` 未接） |
| `expandable` / 展开动作 | 展开行 | 已接 |
| `childrenColumnName` / `keyField` / `indentSize` | 树形行 | 已接 |
| `rowSpanExpr` / `colSpanExpr` | 合并 | 已接 |
| `scroll.x/y` / `sticky` / `fixed` | 固定头/列 | 已接（宽度分配差异见差异表） |
| `headSummary` / `footSummary` | 总结栏 | 已接 |
| `draggable` / `itemDraggableOn` | 同层拖拽 | 已接 |
| `resizable` / `columnsTogglable` | 列宽/列显示 | 已接（persistKey 未接） |
| `sorter`/`sortable`/`filters`/`filterable`/`searchable` | 查询 | 本地已接（`filterable.source` 远程未接） |
| `copyable` / `popOver` / `popOverEnableOn` / `remark` / `itemBadge` / `itemActions` | 单元格与行周边 | 已接 |
| `quickEdit` / `quickSaveApi` / `quickSaveItemApi` / `messages` / `reload` | 快速编辑 | 已接 |
| 事件：selectedChange / columnSort / columnFilter / columnSearch / columnToggled / orderChange / rowClick / rowDbClick / rowMouseEnter / rowMouseLeave / quickSaveSubmitted / quickSaveFailed | 事件 | 已接 |
| 动作：select / selectAll / clearAll / setValue / expand | 组件动作 | 已接 |
| `autoFillHeight` / `lazyRenderAfter` / `checkOnItemClick` / `prefixRow`/`affixRow` / `themeCss` | 高级项 | 未接，列入差异表 |

### 3.3 事件/动作

- `dispatch()` 走 `runOnEvent`，事件载荷合并当前表上下文；`columnSort/Filter/Search/rowClick` 支持 `preventDefault` 阻断后续本地状态。
- `tableApi` 注册到 `scoped`：`getData()` 返回 items/rows/selectedItems/unSelectedItems；`doAction` 解析 `args` 数据映射并处理 select/selectAll/clearAll/expand/initDrag/submitQuickEdit；`setData(values, replace, index, condition)` 支持整表 / 指定行 / 条件行更新，并清空未提交态。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`packages/vamis/src/renderers/data/Table2.vue`](../../../../packages/vamis/src/renderers/data/Table2.vue) | 列模型/可见性、行树/展开、选择/菜单、固定列量宽、查询、拖拽、总结栏、quickEdit、动作与事件 |
| [`packages/vamis-core/src/utils/table2.ts`](../../../../packages/vamis-core/src/utils/table2.ts) | source/keyField/列模型（分组、fixed 继承、首末叶）/行树/级联选择键/初始选中/展开 keys/行类名/筛选选项/列宽/可排序/可拖宽 等纯函数 |
| [`packages/vamis/src/renderers/data/crudHost.ts`](../../../../packages/vamis/src/renderers/data/crudHost.ts) | `useCrudHost` / `useInjectedColumnToggle` / `useColumnToggle`；`colKey` 兼容任意 schema 列对象 |
| [`packages/vamis/src/renderers/table/TableCellBody.vue`](../../../../packages/vamis/src/renderers/table/TableCellBody.vue) | 单元格内容：列 type 渲染器、纯文本/占位、popOver、copyable、quickEdit |
| [`packages/vamis/src/renderers/table/TableHeadSearch.vue`](../../../../packages/vamis/src/renderers/table/TableHeadSearch.vue)、`TableHeadFilter.vue` | 列搜索/筛选浮层 |
| [`packages/vamis/src/renderers/data/ColumnToggler.vue`](../../../../packages/vamis/src/renderers/data/ColumnToggler.vue) | 列显示菜单（含 `{icon}` 自定义图标） |
| [`packages/vamis-ui/src/styles.css`](../../../../packages/vamis-ui/src/styles.css) | `.vamis-table2*` 皮肤（对齐 Amis `_table2.scss` + amis-ui Table，复用 `--table-*` token 与 `.is-sticky` 骨架） |

### 4.2 数据管线

```text
source/items ──table2Source──> sourceRows（localRows 承载编辑/拖拽后的副本）
      ├─ search/filter ──filterTreeRows（递归保留树）──> viewRows
      ├─ sort ──sortTreeRows / tableSortRows ──────────> viewRows
      └─ perPage/page ─────────────────────────────────> pagedRows
                             │
                             └─ table2RowTree ── visibleNodes（树按 expandedKeys 展开）
selection: 本地 localSelectedKeys 或 CrudHost.selectedItems（setSelectedItems 回写）
expandable: expandedKeys（String(key) 宽松比较），full tree 展开内容按 rowIndex 宽表列渲染
```

- `localRows` 在 quickEdit / 拖拽时承载副本；propRows 变化时清空本地副本/透视状态并重置顺序基线与展开。
- 拖拽排序用 SortableJS（`handle: .vamis-table2-drag-cell`），`onEnd` 按元素子节点还原 DOM（避免 v-if 注释节点下标错位）再更新树；`movedRows` 相对顺序基线计算，提交派发 `orderChange` 后成为新基线；放弃恢复快照。
- quickEdit：每次修改用 `setByPathCopy` 更新行、用 `pristine` Map 记录首改；提交调用 `crudQuickSaveData`，即时保存调用 `crudQuickSaveItemData` / `requestApi`；成功派发 `quickSaveSubmitted` 并按 `schema.reload` 重载，失败保留修改；整表与单列 `saveImmediately` 行为按 Amis `renderHeading` 分支。
- 固定列/粘性头：列模型输出 `allFixed`；`measure()` 读取 colgroup / thead 行高；`scroll.y` 首次量宽时临时隐藏 thead/tfoot/headSummary 以按表体自然宽度锁定列（对齐 Amis 表头/表体分离测量）；`scroll.x` 保留 auto 布局，配置宽列按 Amis `ColGroup` 只写 width、非固定列才写 minWidth。

### 4.3 样式约定

- 根 `vamis-table2 vamis-table-wrap is-{size} is-bordered...`；数据槽沿用 `[data-slot=table-cell/table-head]`，写 `--table2-cell-py: 10px` 等默认档位（小/大尺寸只改 padding，高度由 Amis 基线 40px + 内容/边框撑开）。
- 勾选/展开/拖拽列无固定 width 约束，由 `<col width=40px>` 与内容自然撑开（与 Amis 46/48/40 对应）；勾选包 24×21 盒（Amis Checkbox label 盒），表头/数据行高 42/62/40。
- 表头：每行首格 padding-left 12、末叶 `vamis-table2-cell-last` padding-right 12；分组末格非最后叶保持右 padding 10 + 右分隔线。
- 深色完全复用全局 `.dark` token（差异见验证规格）。

## 5. 验证与当前状态

- 2026-12-24：`pnpm typecheck` **0**；core `table2.test.ts` 20 条（新增列模型/分组/选择级联/树/展开/筛选/列宽等 9 条并更新渲染器钉点）；SDK `table2-ui.test.ts` 14 条（选择菜单/树级联/展开动作/树缩进/分组固定总结/合并/查询事件/列显示/quickEdit 批量与即时/失败重试/拖拽列与 setData/行事件与周边展示）。
- 真实浏览器双站证据（Playwright Chromium）：桌面 1440×900 浅色 22 个代表示例（截图 + 盒模型/计算样式 JSON + diff 汇总）；桌面深色 16 个；375×812 移动浅色 11 个；证据目录 `.gstack/table2-verify-2026-12-24/`，详见 [验证规格](../../../../docs/superpowers/specs/component/display/2026-12-24-table2-completion-verify.md)。
- 余项：Property 依赖组件形态、`scroll.y` 行选择时头表独立量宽差、`scroll.x` 流式列宽微小比例差、全局深色 token / `bg-success` 色阶差异、未接高级 props（见规格差异表）；因此保持「进行中 86%」，不标 100%。

## 6. 后续

1. 与 Table 收口共享 `TableStore` 级列模型/量宽，消除 `scroll.x` 与 `scroll.y` 的列宽分配差；`itemCheckableOn` / `checkOnItemClick` / `autoFillHeight` / `lazyRenderAfter` / `persistKey` / `filterable.source` 逐项补齐。
2. Property 组件按 Amis 紧贴表格形态重写（基本用法 / 固定列示例的依赖项），再跑整页 77 示例对照。
3. 深色主题 token 与 Amis cxd 深色色阶统一后复采深色差异。

---
返回 [组件设计索引](../README.md)
