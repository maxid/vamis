# CRUD 复用 Table 分步方案

> 日期：2026-12-23 · 来源：`t-mxuko98n-a2hkbg` · 状态：**方案已定，分阶段落地；本卡只登记 backlog，不半途改 CRUD DOM**。

## 0. 现状与目标

Amis `CRUD.tsx` 的 table 模式最终把列表交给 `Table` renderer（`type: mode || 'table'`）。Vamis 的 `CRUD.vue` 目前虽然已经使用 `@vamis/ui` 的 `Table` / `TableHead` / `TableBody` / `TableRow` / `TableCell` 原语，但表头、行树、选择列、operation 列、CopyableHost / QuickEditHost / RowValueHost 与 PopOverHost 仍在 CRUD 内手写拼装；因此：

- CRUD 的列能力与 Table renderer 分叉：排序、列头搜索 / 过滤、固定列、合并、Footable、虚拟窗口、`itemActions` 等无法直接共享。
- 单元格盒模型与首末列 16px 等仍没有完全跟 Table 走。
- 现有 store / query / reload / loadDataOnce / syncLocation / pickerMode / quickSave 是 CRUD 的 P0 资产，迁移时不能推倒。

目标：让 CRUD 的 table 模式最终把「列 + 行 + 选择 + 行事件 + 行操作」交给 `Table` renderer；CRUD 只保留查询表单、工具栏、分页、弹层、批量动作与数据管线。

## 1. 不可破坏边界

1. `store.query` 仍是唯一查询源；翻页 / perPage / 筛选都走 `reload`；远程 query 保留 page/perPage/orderBy/orderDir。
2. `loadDataOnce` 首次全量，后续本地筛选 / 排序 / 分页；`allItems` 不被筛选结果覆盖。
3. 选择跨页语义：默认翻页清空 `selectedItems`；`keepItemSelectionOnPageChange` 才保留；`primaryField` 缺失不猜 id；`pickerMode` 的 `value + primaryField` 回填不能退化。
4. `syncLocation` 仍只在 true 时写 URL，并只恢复 page/perPage/查询字段。
5. 行事件：`rowClick` 可 `preventDefault` 拦住 `itemAction` / 勾选；`itemAction` 走共享 `runHostAction`；operation 按钮仍走 `SchemaRenderer` 与 `runAction`。
6. `quickEdit` 的 `QuickEditHost` / `CopyableHost` / `RowValueHost` / `PopOverHost` 语义不能丢；`quickSaveApi`、`quickSaveItemApi`、未提交栏、失败回滚与事件取消保持。
7. `mode: cards` / `mode: list` 不走本方案的 Table 分支；cards/list 的现有行为不回归。
8. 包边界：CRUD 继续只读 `schema/data/env`，不直接 fetch；渲染器无 `<style>`；表格默认皮肤只在 `@vamis/ui` 的 `styles.css`。

## 2. 分步改造

### Phase 0（本卡）：审计与计划

- 记录现状、边界、风险与验证矩阵；登记 backlog `t_fccc16f940ec49c7`。
- 不改 CRUD 行为，不移动手写 table DOM。

### Phase 1（可独立落地，先做纯函数）：抽取 `crudToTableSchema` 适配器

- 在 `@vamis/core` 新增纯函数（建议 `utils/crud-table.ts`）：
  - `crudTableColumns(columns)`：过滤 / 规范化列，operation 列与普通列分开描述；
  - `crudTableSource(storeItems, selectedItems, primaryField)`：输出 Table 可消费的 `items` + 选中值 / 选中行描述；
  - `crudTableToolbar` / `crudTableRowTree` 仅输出 schema 片段，不碰 DOM。
- 先只写单测，不接入 CRUD 运行路径；保证 `pnpm typecheck` 0。
- 这一步可独立 review，风险为零（死代码 + 测试），但为 Phase 2 建立契约。

### Phase 2：Table 模式只读子集接入（opt-in）

- 用一个内部开关 / 测试专用入口（不新增 Amis schema 字段）把 `mode: table` 的「基础列 + 行数据 + 选择列」切到 `Table` renderer。
- CRUD 继续拥有 store 与 reload；`Table` 只拿 `items`、`columns`、`selectable`、`multiple`、`selected` 等 props，并通过事件把 `selectedChange` / `rowClick` 回给 CRUD。
- 不接 operation 列、quickEdit、copyable、rowTree、columns-toggler、headerToolbar 等复杂项，先验证基础列与选择。
- 验收：桌面 / 375px、浅 / 深色同页同数据对比 CRUD 页基本用法；`pnpm compare --page crud` 不退化；SDK 回归覆盖选择 / 分页 / pickerMode。

### Phase 3：列能力与行操作迁移

- operation 列改为 Table 列 schema；行内按钮仍走 `SchemaRenderer` / 共享 Action 宿主。
- 把 `CopyableHost` / `QuickEditHost` / `RowValueHost` / `PopOverHost` 的 CRUD 私有拼装改为 Table 的列渲染能力；需要补 Table 的列级 `copyable` / `quickEdit` 适配，不在 CRUD 复制第二套。
- 行树、`expandConfig`、父 / 子级联选择、`childrenAddable` 等改由 Table 行树承载；CRUD 只提供数据与事件。
- 对齐 `itemActions` / `itemAction` / `rowClick` / `orderChange` / `quickEditSubmit` 等事件顺序与 `preventDefault`。

### Phase 4：工具栏与盒模型收口

- `headerToolbar` / `footerToolbar` 的内置关键字逐步迁到 Table 工具栏或共享适配层；`columns-toggler`、`export-csv` / `export-excel`、`pagination` 保持同一实现。
- 对齐单元格 padding、首末列 16、表头 44 / 移动 43、行高 40 / 移动、边框与深色 token；删掉 CRUD 手写 table 分支与只为它存在的 CSS。
- 最后再评估是否把 `quickSaveApi` 提升到 Table renderer；在此之前 CRUD 继续拥有 quickSave 管线。

## 3. 风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| 事件双派发 / 顺序变化 | `rowClick`、`itemAction`、`selectedChange`、`orderChange` 触发两次或顺序错 | Phase 2 先只接基础选择，事件表逐项对照 Amis `CRUD.tsx` / `Table`；每次迁移只接一个事件并补 SDK 回归 |
| 选择模型分叉 | pickerMode、跨页保留、父 / 子级联选择、`selectedItems` 退化 | 把 CRUD `selectedItems` 作为唯一真源，Table 只发事件 / 消费受控值；不引入第二份 store |
| 行身份 / 行树 | 排序 / 筛选 / 展开后行对象被重建，选择与 quickEdit 丢失 | 复用 core `tableBuildRows` / `tableFlattenRows` 与 Table 的 WeakMap 行身份；CRUD 只传稳定数据 |
| quickEdit / copyable 宿主重复 | 两份 Host、DOM 顺序与盒模型分叉 | Phase 3 才迁；先让 Table 的列渲染支持同一 Host，不在 CRUD 新写第二套 |
| loadDataOnce / 远程分页 | Table 本地分页与 CRUD store 分页重复 | Phase 2 明确 Table 只消费已分页的当前页 items；分页仍归 CRUD，`loadDataOnce` 逻辑不动 |
| 工具栏 / columns-toggler | 两套列状态 | 继续用 `useColumnToggle` / `provideColumnToggle`，工具栏迁移时先接一个关键字并回归列显隐 |
| 样式回归 | 行高、padding、首末列 16、深色 | 每个 Phase 跑双站浏览器盒模型采集；只把 `styles.css` 当默认皮肤唯一来源 |
| 大爆炸重写 | 回归面过大，难回滚 | 每 Phase 独立提交 / 独立验证；opt-in 开关只用于过渡，完成后删除；cards/list 不动 |

## 4. 验证矩阵

每个 Phase 至少：

- `pnpm typecheck` 0
- `pnpm test`（相关 core + SDK；全量在收口前）
- `package-boundary.test.ts`（渲染器无 `<style>` / 无直接 fetch / 包依赖）
- SDK UI 回归：基础列、选择、分页、pickerMode、rowClick / itemAction、quickEdit、quickSave、rowTree、columns-toggler
- 浏览器双站：同页、同 schema、同数据、同状态；桌面 + 375px；浅 / 深色
- 盒模型 / 计算样式采集：root、表头、首末单元格、行高、padding、border、选中 / 修改态、空态
- `pnpm compare --page crud` 桌面 / 移动不退化（注意既有 21 条失败基线）
- 录屏或截图 + 差异表；差异必须有 Amis 源码依据，未清项不得把 CRUD 标成 80%+/100%

## 5. 回滚

- Phase 1 纯函数无运行路径，可直接 revert。
- Phase 2 起的 opt-in 开关保留旧手写路径作为回退；若双站或 SDK 回归不通过，关闭开关并保留旧路径。
- 每个 Phase 单独本地 commit（收口时），不把未通过验证的 Phase 混进同一提交。

## 6. 本卡结论

- 本卡不改 CRUD 运行时代码，不半途大改。
- 已登记 backlog：`t_fccc16f940ec49c7`（Phase 1 纯适配器与回归基线）。
- 后续若用户点名，从 Phase 1 开始；未点名不执行。
