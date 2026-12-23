# Table2 补齐与双站验收规格

> 日期：2026-12-24 · 任务：`t-mxukpw0q-ttkfir`（31｜Table2：补齐展开行、树、固定列、表头分组、拖拽、总结栏与 quickEdit）
> 基准：Amis **6.13.0**（`../amis`）`packages/amis/src/renderers/Table2/index.tsx`、`packages/amis-ui/src/components/table/*`、`docs/zh-CN/components/table2.md`（77 个示例）
> Vamis：`http://127.0.0.1:5173/components/table2`；Amis：`http://127.0.0.1:8888/zh-CN/components/table2`

## 1. 实现契约与落点

| 能力 | Vamis 落点 | 对齐依据 |
|---|---|---|
| 列模型 / 分组 / 任意层级表头 | `packages/vamis-core/src/utils/table2.ts` `table2ColumnsModel` + `Table2.vue` headRows | Amis `Table2.buildColumns` + amis-ui `util.getBuildColumns` |
| 选择（受控/表达式/disableOn/maxKeep/树级联/菜单/全选） | core `table2InitialSelectedKeys` / `table2ToggleRowKeys` / `table2CheckboxDisabled` / `table2SelectableKeys` + `Table2.vue` | `Table2.buildRowSelection` / `handleSelected`、amis-ui `Table.getSelectedRowKeys` |
| 展开行（left/right/none、expandableOn、expandedRowKeysExpr、行类名、expand 动作） | core `table2RowExpandable` / `table2InitialExpandedKeys` / `table2ExpandableBody` / `table2ExpandPosition` / `table2ExpandedRowClassName` + `Table2.vue` | `Table2.buildExpandable` / `rowExpandable` / `handleAction('expand')`、amis-ui `Row` expanded row |
| 树形行（childrenColumnName/keyField/indentSize、级联） | core `table2RowTree` / `table2FlattenRowTree` / `table2DescendantKeys` + Table2 根/首列缩进 + `TableIndent` 类 | amis-ui `Table.renderBody/renderRow`、`Row.getExpandedIcons` |
| 表头固定 / 固定列 / sticky | `Table2.vue` `measure()` / `stickyAt` / 宽锁 + `.is-sticky` token | `Table2.renderTable` / `amis-ui Table.renderScrollTableHeader/Body`、`ColGroup` |
| 总结栏（单/多行、colSpan、fixed） | core `tableSummaryRows` + `Table2.vue buildSummaryRows/summarySticky/summarySchema` | `Table2.buildSummary`、amis-ui `SummaryRow` |
| 拖拽排序（同层 / 嵌套同层） | `Table2.vue` SortableJS 在拖拽列、同 parent key 判定、顺序快照/放弃/orderChange | `amis-ui Table.initDragging`、`TableStore2.exchange` |
| 列宽调整 / 列显示 | `Table2.vue` resizer + `ColumnToggler`（含 `{icon}`）+ `useColumnToggle` / `useInjectedColumnToggle` | `Table2.renderActions` / `amis-ui Head` resizable、amis-ui `ColumnToggler` |
| 排序/筛选/搜索 | core `table2ColumnSortable` / `table2ColumnFilters` + `tableSortRows` / `tableRowPasses` + `TableHeadSearch/Filter` | `Table2.handleSort/Filter/Search`、amis-ui `HeadCellSort/Filter/Search` |
| 单元格/行周边 | `TableCellBody`（copyable/popOver/quickEdit）、`BadgeHost`（`itemBadge` 包成 `{badge:{...}}` 与 `vamis-table__badge`）、`remark` schema、`itemActions` Host | `Table2.renderCellSchema/renderActions`、amis-ui HOC |
| quickEdit | `Table2.vue` `onQuickEdit/changeRow/saveImmediate/submitQuickEdit/discardQuickEdit` + `crudQuickSaveData/ItemData` | `Table2.handleQuickChange/handleQuickSave/renderHeading`、`TableStore2` |
| 事件 / 组件动作 | `Table2.vue dispatch()`；`tableApi.doAction`（含 `dataMapping(action.args, actionData)`）、`setData/getData` | `Table2.handle*` + `TableRenderer.setData` |

### 1.1 器件复用

- 未新增平行单元格组件：单元格统一 `TableCellBody.vue`（已是 Table/Table2 共用）→ `CopyableHost` / `QuickEditHost` / `PopOverHost`。
- 表头搜索/筛选复用 `TableHeadSearch.vue` / `TableHeadFilter.vue`；列显示复用 `ColumnToggler.vue`；行角标复用 `BadgeHost.vue`；浮层复用 `VamisOverlay.vue`；动作走 `runOnEvent` / `requestApi` / `crudQuickSave*`。
- 仅扩 `crudHost.ts` 的 `colKey` 参数为 `Record<string, any>`（Table2 列 schema 是宽松记录），没有更改 CRUD 逻辑。
- CSS 只落 `packages/vamis-ui/src/styles.css` 的 `.vamis-table2*` 规则；复用既有 `.vamis-table-wrap` / `.is-sticky` / `--table-*` token，无 `<style>`、无直接 fetch、无 `cxd-` 类名。

## 2. 文档与示例对齐

- `website/src/components/table2.md` 以 Amis 6.13.0 `docs/zh-CN/components/table2.md` 为真源改写为 77 个 schema 示例（含新章节：已选择-表达式、最大/默认/小尺寸三例、完整筛选/排序、固定列/固定头+列、多级表头、总结栏多行、列宽调整、列显示 + 自定义图标、加载、树形多选/单选/缩进、列搜索/粘性头、可复制/弹出框/行角标/表头提示/快速编辑各变体、事件表、动作表、setValue 两例）。
- 品牌 / 路径转换：`/api/sample` 与外网 `amis-mock` → `/api/mock2/sample`；`setValue` 示例数据 `engine: vamis`；`action-button` 链到 `/components/action`；其余字段、结构、默认值、表达式、事件/动作配置与 Amis 一致。
- 修复 Amis 文档原本文中 5 段非法 JSON（`fixed: 'left'`、尾逗号、JS 对象字面量）为合法 JSON，以便 Vamis 活示例可解析运行（语义不变；`quickSaveSubmitted` 示例的 `onEvent.quickSaveSubmitted` 归位）。
- 活示例扫描：Vamis 文档页 77 个 `doc-play`、全部按需挂载表格 0 console/page error；Amis 文档页 77 个 `Playgroud`（76 个 `.Table-render-wrapper`，1 个为纯按钮动作示例）可作为逐例基准。
- 文末「与 Amis 的差异」与设计文档 `docs/design/component/display/table2.md` 同步。

## 3. 回归与门禁

| 项 | 结果 |
|---|---|
| `pnpm typecheck` | **0** |
| `pnpm --filter @vamis/core exec vitest run __tests__/table2.test.ts` | **20/20**（新增列模型 3 层级/fixed 继承/可见性、树/级联/禁用/maxKeep、展开/类名/动作表达式、行/列样式 helper、渲染器钉点更新） |
| `pnpm --filter @vamis/sdk exec vitest run __tests__/table2-ui.test.ts` | **14/14**（选择表达式/禁用/maxKeep/菜单/树级联；展开默认/表达式/右按钮/expand 动作/树 indent；多级表头+固定列+头/尾总结+scroll.y；合并单元格；排序/筛选/搜索事件；列显示自定义 icon/columnToggled；quickEdit 批量提交载荷/放弃；即时 quickSaveItemApi/saveImmediately.api/失败重试；拖拽列存在/selectAll/clearAll/select/setData；行事件/className/classNameExpr/角标/remark/行操作） |
| `pnpm test` / 分包全量 | formula **185/185**；core **1296/1297**（唯一失败 `spec-layout` 为既有根 spec 白名单基线，非本任务）；editor **23/23**；sdk **875/877**（仅既有 `i18n`、`input-table-highlight` 两条基线失败）；新增/更新后本任务相关全绿 |

## 4. 真实浏览器双站证据

方法：Playwright Chromium（`PLAYWRIGHT_BROWSERS_PATH=$HOME/Library/Caches/ms-playwright`）；同一文档顺序（77 示例），两端均拦截 `/api/**` 的 sample 接口返回同一份固定 10 行数据（engine/browser/version/platform/grade/badgeText，确保同数据同状态）；文档预览容器统一宽 852px（桌面）。采集工具与原始产物在本地 `.gstack/table2-verify-2026-12-24/`（不提交 git）。

- **桌面浅色 1440×900**：22 个代表示例（索引 1 选择、4 selectedRowKeysExpr、9 边框、10 展开默认、12 右侧展开+总结、17 固定表头、18 固定列、20 分组、22 拖拽、24 头条总结、26 尾条总结、28 调整列宽、33/34 树/嵌套多选、37 列搜索、38 粘性头、39/40/41 大/默认/小尺寸、42 可复制、43 弹出框、47 行角标、48 表头提示、49 快速编辑、58 行操作）。双站截图 `desktop-light/[amis|vamis]-<idx>.png` 与结构/计算样式 JSON `desktop-light/[amis|vamis]-<idx>.json`；汇总 `desktop-light-summary.txt`。
  - 浅色零差异（diff=0）：索引 1、4、9、12、17、20、22、37、38、39、40、41、42、43、49、58；索引 33/34/47/48 仅“Vamis 根含工具栏（42px）、Amis 根 `.Table2` 不含（基准取 Amis wrapper 则等高）”这一 DOM 外壳度量差；索引 10 仅展开行 `bg-success` 色值随全局色阶差。
  - 差异项：18/24/26/28 的流式列宽（见 §5 差异表）；26 因 `scroll.y` + 尾部总结根高 3px（bordered 外框/头体分表边界，已在差异表说明）。
- **桌面深色 1440×900**：16 个代表（1、10、12、17、20、22、33、38、39、41、42、43、47、48、49、58）；`desktop-dark/` 双站截图与 JSON、`desktop-dark-summary.txt`。结构、padding、行高、字号、对齐、固定/粘性行为与浅色一致；颜色差异均为全站深色主题 token（Amis cxd 深色：正文 `rgb(255,255,255)`、表头底 `rgb(21,28,38)`、`bg-success` 行 `rgb(0,64,191)`；Vamis `.dark`：正文 `rgb(247,248,250)`、表头底 `rgb(32,43,58)`、`bg-success` 走 Vamis 色阶）。
- **移动 375×812 浅色**：`mobile-metrics.mjs` 以文档顶栏 localStorage `amis-viewMode=mobile` / `vamis-doc-viewport=mobile` 打开移动预览 iframe（Amis `iframe.mobile-frame`、Vamis `iframe.doc-play__mobile-frame`）；11 个代表（1、10、12、18、20、24、33、39、41、49、58）；`mobile-light/[amis|vamis]-<idx>.png/.json` 与 `mobile-light-summary.txt`。Amis 移动页窄 365px（文档 iframe 内文档流宽/滚动条差）、Vamis iframe 375px 内宽（文档壳 padding 16 vs 32px）；固定内容例（1/39/41/49/58）根高、行高、字号、表头/数据格 padding、选中框/空态/图标等实测一致或 ≤1px；流式例 10/12/20/24 因可用宽度差 10–22px 产生换行/高度差，已在差异表按文档移动壳宽度差记录；10/12 的展开行、总结行、右侧展开列两侧均出现且 colSpan 正确。
- **交互实测（浏览器）**：两站同数据下按章节交互——展开行（含右侧/无按钮 expand 动作与 `expandedRowsExpr`、`data.record?.id` 可选链兼容）、树展开（缩进 15/30px、多选父级勾选后代）、行/列合并（rowSpan 2/colSpan 3）、固定列/固定头横纵滚动（sticky 左 0/100 与右 0、表头 sticky 0/行高 62）、总结栏（头部 2/5列跨、尾部固定左列 sticky）、列选择菜单（全选/反选/清空/奇偶）、maxKeep 后禁用其余项、列显示菜单（顶层 6 列、自定义 `fa-user` 图标）、列宽拖拽（190→250）、拖拽排序（1↔2，未提交栏 2 行，提交清栏）、排序/筛选/搜索（本地重排/过滤 + columnSort/Filter/Search 事件）、行悬浮操作（编辑弹窗）、复制（写入剪贴板）、角标/提示/弹出框、quickEdit 批量（PUT bulkUpdate 载荷 rows/rowsDiff/indexes/rowsOrigin/ids/unModifiedItems；成功后清栏）、quickEdit 即时保存（PUT `/api/mock2/sample/5`）与 `saveImmediately.api` 分支、quickSaveSubmitted 示例、selectAll/clearAll/select/setValue 动作（更新列表记录→2 行、清空→空态、setData index/condition）。全部 0 console page error。

## 5. 差异表（均带 Amis 源码依据或明确未接项）

| # | 现象 / 度量 | Amis 6.13.0 源码依据 | 判定 / 处理 |
|---|---|---|---|
| 1 | `type: property` 列单元格高度/布局：Amis 紧凑 property 表（示例 19 行高 127），Vamis 既有 `Property` 为卡片/网格（行高 246） | `Table2.renderCellSchema` → `cell-field` → `packages/amis/src/renderers/Property.tsx` / `amis-ui Property`；Vamis `renderers/rest/Property.vue` | 依赖组件既有差异，非 Table2；本任务未改 Property，保留并列为后续 |
| 2 | `scroll.y` + `rowSelection` 表头勾选列宽：Amis 头表 40.28 vs Vamis 46（表体两侧一致 46），头总结首格列界 158.28 vs 163.16 | `amis-ui Table.renderScrollTableHeader/renderScrollTableBody` 将头/体分表，`ColGroup.syncTableWidth` 各自按表宽测量；Vamis 单表共享列宽 | 记入「与 Amis 的差异」；非行为 bug |
| 3 | `scroll.x` 流式水列分配：示例 18 列宽 [296.17,141.56,136.53,224.95] vs [299.63,144.03,138.63,217.72]（合计 1000）；示例 28 同约 2px；示例 26 尾总结（bordered + scroll.y/x）+2~? px（列宽差 9–60px 由分表/锁宽流程差放大） | `amis-ui Table.syncTableWidth / ColGroup.tsx` 异步 `--Table-column-i-width` 锁表；Vamis 单一 `<table>` auto 布局 + 仅 scroll.y 锁宽 | 有源码依据，记入差异；指定宽度列 / 非流式例一致 |
| 4 | `bg-success` 展开行/行类色：浅 Amis 背景 `rgb(40,167,69)`/文字 `rgb(180,231,192)` vs Vamis `rgb(48,191,19)`/正文色；深 Amis `rgb(0,64,191)` vs Vamis Vamis 色阶 | Amis `_table2.scss` `.bg-success { color-variant($success,…) }` 用 cxd `$success`；Vamis `.bg-success` 走 `--success`/品牌色阶 | 全局色阶差，记入差异 |
| 5 | 深色全站色值：正文/表头底/标题底等不同（§4） | Amis cxd dark variables (`_cxd-variables.scss` / `.dark` `$ns` 深色) vs Vamis `themes.css` `.dark` token | 全局深色主题差，记入差异（浅色 0 diff） |
| 6 | 根节点度量：Vamis `.vamis-table2` 含工具栏（标题/工具栏/表都在内），Amis `.Table-render-wrapper` 才含工具栏、`.Table2` 不含；比较时 Amis `.Table2` 高度少 42px（工具栏） | Amis `Table2.renderActions` + `amis-ui Table` 的 wrapper 分层；Vamis DOM 合并（样式等价验证 wrapper 高度一致） | DOM 结构差，视觉等价；记入差异 |
| 7 | 未接高级 props：`itemCheckableOn`、`checkOnItemClick`、`autoFillHeight`、`lazyRenderAfter`、`persistKey`、`filterable.source` 远程选项、`prefixRow`/`affixRow`、`footerClassName`/`toolbarClassName`、`themeCss`/`wrapperCustomStyle` | Amis `Table2/index.tsx` Props 表与 `buildRowSelection`/`renderAction`；文档属性表 | 明确未接，保持 86% 不进 100%；已写入组件页差异 |
| 8 | `sticky` 无 `scroll.y` 也粘性 | Amis 无 scroll 场景不渲染 `Table-header` 粘性 holder；Vamis 单表让 `thead` sticky | Vamis 增强，记入差异；不与 Amis 断语义 |
| 9 | 移动端文档壳：Amis iframe innerWidth 365（mobile.html 文档流/滚动条）、Vamis 375；壳 padding 16 vs 32；流式列宽/换行高度差 | 页面各自文档壳 CSS（非 Table2 `.Table2` 源码）；Amis `examples/mobile.html` iframe 宽 375 但内容 viewport 365 | 文档壳差，记入差异；组件内部固定 padding/行高/字号实测一致 |

## 6. 证据索引

- 工具：`.gstack/table2-verify-2026-12-24/dual-metrics.mjs`（桌面浅 / 深，含 DARK 开关）、`mobile-metrics.mjs`
- 桌面浅：`desktop-light-summary.txt` + `desktop-light/[amis|vamis]-<idx>.{png,json}`（22×2 张截图）
- 桌面深：`desktop-dark-summary.txt` + `desktop-dark/[amis|vamis]-<idx>.{png,json}`（16×2 张截图）
- 移动浅：`mobile-light-summary.txt` + `mobile-light/[amis|vamis]-<idx>.{png,json}`（11×2 张截图）
- 回归：`packages/vamis-core/__tests__/table2.test.ts`、`packages/vamis-sdk/__tests__/table2-ui.test.ts`；`pnpm typecheck` 0。
