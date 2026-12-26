# CRUD 增删改查 · `crud` 设计

> 状态：**进行中 80%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/crud) · Amis：`/zh-CN/components/crud`
> 盘点日期：2026-11-18。本文是**研发设计文档**；属性 / 事件 / 动作全表以在线文档为准。

## 0. 一页结论

CRUD 是“查询 + 列表 + 分页 + 行操作 + 批量操作 + 弹层表单”的胶水组件，Amis 的 CRUD 底层就是 Table / Cards + Query 表单。当前 Vamis 的 CRUD **自己画 Table 的 DOM**，只覆盖主路径，和 Table / Table2 的列能力没有共享。

因此研发 CRUD 时先分清三种工作：

1. **壳与数据管线**：api / query / pagination / loadDataOnce / syncLocation / 批量上下文；
2. **列表能力**：排序、筛选、快速编辑、列显隐、拖拽、嵌套——理想上复用 Table，现实中目前是轻量实现；
3. **行/弹层/动作**：详情、编辑、删除、bulkActions、卡片模式。

> **架构债**：CRUD 不应继续扩自己的手写 `<table>` 单元格；下一刀应先评估“CRUD 套 Table renderer”，否则列能力会继续分叉。本文按现状写边界，不按 Amis 的理想架构假装已完成。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **分页/查询语义**：`store.query` 是唯一查询源；翻页/改 perPage/筛选都走 `reload`；远程模式 query 里必须有 `page/perPage/orderBy/orderDir`，`sanitizeQuery` 不得把 page/perPage 再塞进额外参数。
2. **loadDataOnce**：首次拉全量（page=1, perPage=999999），之后翻页/筛选/排序**本地**处理；`allItems` 只存原始全量，不能把筛选后的列表覆盖回去。
3. **选择跨页**：默认 `keepItemSelectionOnPageChange !== true` 时翻页/刷新清空 `selectedItems`；批量动作只对当前 `selectedItems` 生效，`primaryField` 缺失时不要瞎猜 id。
4. **同步地址栏**：独立 CRUD（不在 App 页内）在 `syncLocation: true` 时用 `window.history.replaceState` 写外层 `window.location.search`（`syncFromLocation`/`syncToLocation` 仍只读写 `page`、`perPage`），Amis 单页语义不变。在 App hash 路由（`#/orders?…`）中，外层 `location.search` 属于宿主（如 `?lang=en`），CRUD 自写外层 search 会与导航所有者冲突：**Pro-01a 已落地 `AppRouteOwner` 桥接收口**——`CRUD.vue` 检测到 `useAppRouteOwner()` 存在时，忽略自身 `syncLocation` 开关（即使 schema 写了 `syncLocation: true` 也不碰 `window.location.search`），改由 App 桥接在首次 `reload` 前还原白名单 `page`/`perPage`/`filter` 声明字段（非法页码回退 1、`perPage` 限 `perPageAvailable`、首次请求只发一次），分页/筛选变化通过桥接以 `replace` 写回 `#path?query`（只写白名单键、筛选回第 1 页、不触发二次请求或重拉 Schema）；`vamis-pro` 生成的 CRUD 也显式写 `syncLocation: false`（[Pro 规范 §4.4](../../../superpowers/specs/2026-12-26-vamis-pro-design.md)、[App 设计](../functional/app.md)）。多列表独立分页键与滚动恢复仍未接。
5. **弹层 reload 边界**：行操作弹层提交后 `reload` 目标是列表；不要把弹层表单数据写回当前行之外的作用域。
6. **网络边界**：只走 `requestApi(env)`；错误提示走 `env.notify`；组件内不直接 fetch。
7. **包边界/样式**：渲染器无 `<style>`；CRUD/toolbar/统计/操作列走 `--crud-*` token；深色只换 token。
8. **Picker 复用**：`pickerMode` 自动选择；默认 Picker 用 `mode: list`，单选 radio、多选 Checkbox；`value` + `primaryField` 回填已有选中项，普通 Picker 无 `bulkActions` 时不画“已选 N”。
9. **已选栏**：多选且 `keepItemSelectionOnPageChange` 时，选中项通过独立 `Crud-selection` 区显示；标签可单项移除，末尾“清空”只清 CRUD 选择，确认后由 Picker 写回。
10. **行树**：`mode: table` 的 `children` 行树复用 core `tableBuildRows / tableFlattenRows`；默认折叠，只展开当前分支；多选父节点级联子节点，`expandConfig` 控制默认展开。

### 1.2 边界用例

- `api` 缺失、`source`/本地 items、返回空列表、返回错误结构
- 远程分页 / `loadDataOnce` / `perPage` 切换 / 排序后分页
- 独立 `syncLocation: true` 时外层 search 的 `page/perPage` 读写（当前不恢复筛选字段）；App/宿主组合下自写 `syncLocation` 关闭后的导航所有者白名单查询与 `lang` 隔离（目标 `NAV-01`）
- `children` 行树：默认折叠、单分支展开、父/子级联选择、跨页保留、`expandConfig`
- 批量选择：跨页、`keepItemSelectionOnPageChange`、无 `primaryField`、空选择
- `bulkActions` 默认启用、`selectable: true` 但无 bulk、`checkOnItemClick`
- 行操作 dialog / drawer 的 `reload` 目标、关闭回写、嵌套 CRUD
- `mode: cards` 的 headerToolbar 注入与 `source: $items`
- `matchFunc` 在 `env.trusted` 开关下的 JS 函数 / 表达式 / 默认列过滤回退，`options.matchSorter`
- `quickSaveApi` 批量保存与 `quickSaveItemApi` 即时保存：未提交栏、失败回滚、刷新目标、事件取消
- `headerToolbar` / `footerToolbar` 内置关键字：bulkActions、statistics、pagination、switch-per-page、load-more、filter-toggler、export-csv、export-excel、reload、columns-toggler
- quickEdit（文本/select/textarea/number）、放弃、未保存提示
- 移动端分页/工具栏、深色、空态

### 1.3 优先级

1. 查询/分页/选择/URL 同步的语义
2. 列表能力与 Table 复用评估（架构债）
3. 行操作/弹层/批量动作
4. 样式/移动/深色

## 2. 复杂度

- 等级：**XL 特重**（Amis 3359 行；Vamis 692 行）
- 依赖：`action`、`cards`、`dialog`、`drawer`、`form`、`mapping`、`pagination`、`service`、`spinner`、`table`、`tpl`
- 当前实现是**轻量 CRUD**：列表、分页、查询、行操作、批量、cards、quickEdit 主路径；不是完整 Table 列能力
- 施工粒度：**1 个切片**；不要与 Table 深化混刀

## 3. Amis 契约

### 3.1 入口与文档

- 入口：`type: 'crud'`
- Amis 渲染器：`packages/amis/src/renderers/CRUD.tsx`
- 在线文档：[Vamis `/components/crud`](/components/crud) / Amis `/zh-CN/components/crud`

### 3.2 核心属性（摘要）

| 属性 | 语义 | 实现要求 |
|---|---|---|
| `api` / `source` | 列表数据 | `api` 走 requestApi；无 api 时用本地 items；解析 `items/rows/data` 结构。注意：列表「成功」依赖 `requestApi` 的 `result.ok`（当前默认归一化不先查 HTTP 状态、不读顶层 `code`），受保护列表在身份分区与失效落地前禁用数字 `cache`；宿主 `{code,msg,data}` 服务须显式经 `env.fetcher` 声明成功码与字段映射，校验 `items` 数组与 `total` 非负整数，错误响应不得当空列表（见 [API 类型](../../types/api.md)、[Pro §5.1](../../../superpowers/specs/2026-12-26-vamis-pro-design.md)） |
| `loadDataOnce` | 一次拉全量后本地分页/筛选/排序 | 不能每次筛选都重拉；`matchFunc` 支持表达式与 `env.trusted` 下的 JS 函数字符串，另有 `options.matchSorter` 兼容子集；未受信任字符串回退默认列过滤。AI/Pro 生成物不得依赖 `matchFunc` JS 脚本（AI §6.1 / Pro §2） |
| `syncLocation` | 查询/分页参数同步 URL | **Amis 6.13 默认 `true`、同步完整筛选 query + page/perPage**（读写 `location.search`，经 `env.updateLocation` 写 `?` 查询串）；**Vamis 现状默认 `false`**（须显式 `syncLocation: true`），只读写外层 `location.search` 的 `page`/`perPage`（不恢复筛选字段）；App/宿主路由场景按 §1 第 4 条交由导航所有者接管（详见 §3.3 末 Amis 核对） |
| `perPage` / `page` | 分页 | 远程/本地都按同一 store.page/perPage |
| `filter` / `autoGenerateFilter` | 查询表单 | 提交走 reload(query)，不要直接改 items |
| `headerToolbar` / `footerToolbar` | 工具栏 | table 模式支持内置关键字（bulkActions、statistics、pagination、switch-per-page、load-more、filter-toggler、export-csv、export-excel、reload、columns-toggler）与自定义 schema；cards 模式注入 Cards-toolbar；`drag-toggler` 依赖列拖拽排序，未接不渲染 |
| `bulkActions` | 批量操作 | 默认启用 selectable；数据 `ids/items/rows/selectedItems` |
| `itemActions` / `columns` | 行操作/列 | 当前 columns 只覆盖基础列；复杂列能力待复用 Table |
| `primaryField` | 选中/批量主键 | 默认 id；缺主键不要用索引冒充 |
| `keepItemSelectionOnPageChange` | 翻页保留选择 | 默认 false |
| `matchFunc` | 本地过滤函数 | 签名 `(items, itemsRaw, options) => array`；`options.query` / `columns` / `matchSorter`；表达式字符串与 `env.trusted === true` 时的 JS 函数字符串，函数体异常回退默认列过滤 |
| `mode` / `card` | table/list/cards | cards 走 Cards 子件；table 目前手写 |
| `alwaysShowPagination` | 分页常显 | 与 lastPage > 1 规则一致 |
| `quickEdit`（列） | 单元格编辑 | 共享 `QuickEditHost`（inline / popOver / body），文本/数字/select/textarea 等；`quickEditEnabledOn`；`quickSaveApi` 批量保存与 `saveImmediately` + `quickSaveItemApi` 即时保存；未提交栏、提交/放弃、失败回滚与刷新目标 |
| `copyable`（列） | 单元格复制 | 共享 `CopyableHost`（与 Amis `HocCopyable` 一致：`Field--copyable` 等价壳 + 常显复制按钮、默认 `${name | raw}`、`content` / `tooltip` 模板、`Copyable.tip`）；与 `quickEdit` 同格时 CopyableHost 在外、QuickEditHost 在内：Amis DOM 顺序是内容 → 编辑铅笔 → 复制按钮（`td` class 顺序 `Field--copyable Field--quickEditable`） |

### 3.3 事件与事件契约来源

CRUD 事件存在**三处口径不一致的现状缺口**（已核代码，直接违反 CC「单一真源」与 AI §1.1/§3 要求，CC-06 / AI-01 待收口）：

1. **运行时真实派发**（`CRUD.vue`）：已确认直接 `runOnEvent` 派发 `quickSaveItemSucc` / `quickSaveItemFail`（单行即时保存）与 `quickSaveSucc` / `quickSaveFail`（批量快速保存），支持 `preventDefault` 取消默认刷新；另派发 `rowClick`、`columnToggled`。`CRUD.vue` **从不派发 `quickEditSuccess`**。
2. **编辑器右侧事件面板**：`crud` 事件尚未迁入组件契约（CC-06），仍读 `event-actions.ts` 的手写 `CRUD_EVENTS`（`TYPE_EVENTS` 中 `crud` 与 `crud2` 共用，含 `selectedChange`、`orderChange`、`columnToggled`、`rowClick` 与 `quickSave*` 四项，共 8 项）和普通中文 label。需注意 `CRUD.vue` 另定义了 `CARDS_CRUD_EVENTS = ['selected', 'selectedChange', 'rowClick', 'orderChange']`（`CRUD.vue:486`）：在 **`mode: cards`** 下会把这四个 `onEvent` 键透传给内层 Cards 渲染；但这只覆盖 cards 模式子件透传，**CRUD 手写 table 壳自身并未通过 `runOnEvent` 派发 `selectedChange`/`orderChange`**，因此面板在 table 模式下可勾这两项也不代表点击会按该事件契约触发。
3. **YAML/JSON 智能补全与悬停目录**：core 的 `schema-completions.ts`（`schemaCompletionsAt` / `resolveSchemaFieldDoc`）经 `catalogFor` 读 `schema-type-catalogs.ts` 的静态 `TYPE_CATALOGS`，其中 `crud.events` 只列了 `quickEditSuccess`（AI §1.1 点名的漂移）。它与右侧面板清单、运行时真实派发都不一致，**不能作为事件存在或可执行性的真源**。

目标契约（CC-06 / AI §3、§6，未实现）：

- `crud` 事件契约随组件同置并经 `resolveEditorEvents` / 共享契约解析供编辑器面板、补全目录、校验器与 AI 工具**共同派生**；补全目录、文档与工具描述都只是契约派生物，宿主显式 `[]` 不能被通用回退重新填充。
- `eventName`、`onEvent` 键、`dataSchema` 字段名不翻译；`dataSchema` 只描述真实事件上下文并翻译标题（当前 `crud` 尚无契约 `dataSchema`）。
- AI 校验遇到目标构建未声明的事件（如 `onEvent.quickEditSuccess`）返回稳定错误码 `UNKNOWN_EVENT`、指向作者态文档的 JSON Pointer（如 `/spec/body/0/onEvent/quickEditSuccess`）与基于真实契约的建议（`quickSaveItemSucc` / `quickSaveSucc`）；**单行与批量事件有歧义时询问用户，不按字符串相似度自动替换**（候选建议不等于自动替换授权，AI §6）。

#### Amis 6.13.0 源码级事件与 `syncLocation` 核对（`../amis` commit `43a33ee06`）

**结论：`quickEditSuccess` 在整个 Amis 仓（`packages/` 与 `docs/`）零命中，既不在 Amis 运行时派发、不在官方文档事件表，也不在 Amis 官方编辑器插件事件元数据里。** 因此它与 Amis 无关，属于 Vamis 补全目录的孤立漂移项：修复方向是**从补全目录移除/替换并改由契约派生**，**绝不**为了迁就补全目录在 Vamis 运行时新造 `quickEditSuccess`（代码改动仍需单独授权实施）。

Amis 事件真实来源分三层（迁移 `crud` 事件契约 CC-06 时必须按这三层核对，不能照抄任何单一清单）：

1. **`CRUD.tsx` 直接派发的 8 个事件**（均在 `packages/amis/src/renderers/CRUD.tsx`）：
   - `fetchInited`（1561 行，首次请求完成）与 **`research`**（1576 行，非首次重新加载或查询重置完成后；两者 payload 均含 `responseData`/`responseStatus`/`responseMsg`，支持 `prevented` 返回拦截默认数据设置）。注意 `research` 未在文档 17 项事件表单列，但**在 Amis 官方编辑器事件元数据中明确存在**（`packages/amis-editor/src/plugin/CRUD.tsx:130-158` 定义 `eventName: 'research'`、`eventLabel: '重新加载'` 及 `dataSchema`）。
   - `quickSaveSucc`（1805）、`quickSaveFail`（1822）、`quickSaveItemSucc`（1851）、`quickSaveItemFail`（1870）与 `saveOrderSucc`（1998）、`saveOrderFail`（2013）。`quickSaveSucc`/`quickSaveItemSucc` 在 `event.prevented` 时跳过默认 reload（1811–1818、1858–1864）；`quickSaveItemSucc` 数据含 `item`/`modified`/`origin`/`result`（1836–1855），`quickSaveItemFail` 另支持 `resetOnFailed` 回滚（1867）。
2. **内层控件事件接管与转发 `INNER_EVENTS`（11 项）**：`CRUD.tsx:578-590,694-696` 定义 `INNER_EVENTS`（`selectedChange`、`columnSort`、`columnFilter`、`columnSearch`、`columnToggled`、`orderChange`、`rowClick`、`rowDbClick`、`rowMouseEnter`、`rowMouseLeave`、`selected`），用 `filterOnEvent` 只放行这些键给内层列表/卡片处理；外层 `CRUD.dispatchEvent`（2289–2305）对 `selectedChange` 额外附加 `unSelectedItems` 等字段（2297–2304）。因此 `selectedChange`/`orderChange` 在 Amis 确实有效，但依赖内层 Table/Cards 真实触发——Vamis 当前手写轻量 CRUD 壳未完整转发（§3.3 第 2 点），CC-06 时应先决定补齐真实派发还是暂不从契约宣称支持。
3. **官方文档口径**：`docs/zh-CN/components/crud.md:4528-4547` 事件表列 17 项（含 `fetchInited`、两组 quickSave、`saveOrder*`、`selectedChange`、列交互、`rowClick` 家族等），未单列 `research` 与 `selected`——**官方文档表、官方编辑器插件 `events`、运行时源码三者本身就不完全重合**，Vamis 契约 `crud.events` 应按「Vamis 运行时真实派发且与 Amis 同名语义一致」逐项核对后再声明。

**`syncLocation` 的 Amis 源码机制**（解释为什么它属于导航位置问题而非 CRUD 私事）：

- 默认值：**`true`**（`CRUD.tsx:328-331` 注释「是否将过滤条件的参数同步到地址栏,默认为true」、`:660` `defaultProps.syncLocation = true`）。**Vamis 现状默认关闭（`!== true` 即不写）**，这是 Vamis 与 Amis 的既有默认值差异（调整默认值会影响内嵌 Picker/多 CRUD 页面现有行为，需单独评估，本刀不改运行时）。
- 恢复与写入：挂载时从 `props.location`（缺省回退 `window.location.search`）经 `parseQuery` 恢复**整个查询对象**进 `store.updateQuery`（`CRUD.tsx:740-753`），并在 `props.location.search` 变化时重算（836–845）；搜索/筛选/分页时（`CRUD.tsx:1270-1289`、`packages/amis-core/src/store/crud.ts:167-220` `updateQuery`）把 `query` 合并并回第 1 页规则交给 store，经 `updater` 生成 `` `?${qsstringify(query)}` `` 调 `env.updateLocation`（`CRUD.tsx:1224-1226,1284-1286`）。所以 **Amis 的 `syncLocation` 天然会写外层 `?query`（包含筛选项），在 hash 路由 App 下同样会与 App 抢地址栏**——Pro §4.4 要求「接入统一导航协议时禁用 CRUD 自写 `syncLocation`、由导航所有者同步白名单 query」与 Amis 的真实实现机制完全对得上。

> 实现刀应优先决定：继续手写并补事件，还是把列表切到 Table renderer 后复用 Table 的事件/动作。后者的长期成本更低。

### 3.4 动作

- 已暴露：`reload`（scoped API）；`select` / `selectAll` / `clearAll` / `initDrag` / `cancelDrag` / `submitQuickEdit` / `toggleExpanded` / `setExpanded` 目前**没有完整 CRUD 实现**（Amis 转 Table 动作）。
- `setValue` 更新列表：Amis 支持 `items/rows + count/total`；Vamis 当前未完整接。
- 行操作 dialog/drawer 的 `reload` 由弹层 schema 控制，不要和 CRUD 根 reload 混。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`CRUD.vue`](../../../../packages/vamis/src/renderers/CRUD.vue) | store、query、reload、pagination、filter、toolbar、bulk、dialog、cards/list/table、pickerMode、quickEdit |
| [`crudHost.ts`](../../../../packages/vamis/src/renderers/data/crudHost.ts) | CrudHostKey、bulk schema、列表响应解析、primary id |
| [`RowValueHost.vue`](../../../../packages/vamis/src/renderers/data/RowValueHost.vue) | 行内表单项值宿主 |
| [`Pagination.vue`](../../../../packages/vamis/src/renderers/Pagination.vue)、`Cards.vue`、`Spinner.vue` | 分页 / 卡片模式 / loading |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | `--crud-*`、toolbar、统计、操作按钮 |

### 4.2 数据管线

```text
schema.api ──requestApi──> parseListPayload
      │                         │
      ├─ store.items/total <────┘
      ├─ store.query (page/perPage/filters/order)
      ├─ loadDataOnce: allItems → paginateLocal → store.items
      └─ syncLocation: URL page/perPage/query

store.items ──> list / 手写 table / Cards
      ├─ selectedItems (bulk scope)
      └─ dialog schema / itemActions
```

- `onMounted`：`syncFromLocation` → 有 api `reload`，无 api `seedLocalItems`。
- `reload(extra)`：合并 query；query 变化时 page=1；requestApi → parseListPayload；翻页清选择（除非 keep）。
- `pickerMode`：`value + primaryField` 只在值签名变化时 seed 一次选中行；翻页请求完成不得用当前页重新覆盖已选项，否则跨页标签会从完整 option 退化为 id / value。
- `loadDataOnce`：首次全量，后续 `paginateLocal` 做字段 contains（`loadDataOnceFetchOnFilter: false` 时全列）、`matchFunc`（表达式 / trusted JS 函数 / `options.matchSorter` 子集）与本地排序；函数异常或未受信任 JS 回退默认列过滤。
- `syncToLocation` 只在 `syncLocation === true` 时写 URL。

### 4.3 行操作与弹层

- operation 列的每个 button 都重新进入 `SchemaRenderer`，并按 Amis `OperationField` 的规则补 `type: button` / `size: sm`；`visibleOn` / `hiddenOn` / `disabledOn` 在这一层统一生效。
- button 的 `actionType` 走共享 `runAction`，不再由 CRUD 手写 toast / dialog / ajax 分支；操作列 AJAX 默认 reload 到内部 `crudTarget`（schema name / id / store id），显式 `reload: none` 才关闭自动刷新。
- 手写 table / list 行点击先派发 `rowClick`（带 row/item/index/indexPath），`prevented` 时不执行 `itemAction` / 勾选；`itemAction` 走 core `runHostAction`（native 事件、行数据、overlay/form/scope/loading），控件点击不触发行动作。无 `itemAction` / `rowClick` 时保留同步选择快路径，picker 的点击-确认不受异步调度影响。
- `mode: cards` 把 `selected` / `selectedChange` / `rowClick` / `orderChange` 透传给 Cards；Card 自己的 `itemAction` 走共享宿主，点击优先级 href → itemAction → 勾选 → rowClick（对齐 Amis）。
- 行内 button 的 `onEvent` 先于 CRUD 操作；`itemAction` / `clickAction` / `doAction` 等旁路也由 `runAction` / `runOnEvent` 入口的可见性闸门兜底，避免隐藏动作被程序调用。Amis 6.13 的这四个组件本身没有 `clickAction` 字段（仅 Chart / Image / GridNav / SparkLine），不新增字段。
- quickSave / quickSaveItem 的成功 / 失败提示统一用 core `resolveActionMessage` / `notifyActionMessage`：`api.messages[kind]` → `action.messages[kind]` → `payload.msg` →（成功）`payload.defaultMsg` → CRUD 级 `messages` / 翻译兜底；不再手写 `api.messages.success || payload.msg` 分支。ajax 动作的反馈 / feedback 也走同一解析。
- 弹层表单关闭后不能把 row 数据写到错误数据域；当前 `RowValueHost` 负责行内值。

## 5. 样式与边界

- 默认类：`.vamis-crud`、`.vamis-crud-body/content/filter/op/statistics/toolbar/toolbar-item`。
- toolbar 高度走 `--crud-toolbar-h`（紧凑 30 / 舒适 36）；分页、统计、操作列不要写死 px。
- 深色只用 token；空态、loading、禁用按钮、批量条在深色下要单独看。
- 渲染器无 `<style>`；作者 className 不替代默认皮肤。

## 6. 当前状态与缺口

- 已对齐主路径：api + sample 列、查询、分页、行详情/删除、bulk、cards 模式、loadDataOnce、syncLocation、quickEdit（共享 QuickEditHost + 批量/即时保存）、列 `copyable`（共享 CopyableHost）、matchFunc（表达式 + trusted JS 函数 + matchSorter）、table 模式工具栏关键字、operation 列与共享 Action 宿主对齐、手写 table/list 行 `rowClick` + `itemAction` 走共享宿主、quickSave / ajax 消息解析共享。2026-12-22 双站核验与差异见 [CRUD verify spec](../../../superpowers/specs/component/display/2026-12-22-crud-match-quicksave-toolbar-verify.md) 与 [Host/值管线 verify spec](../../../superpowers/specs/component/display/2026-12-22-table-crud-hosts-pipe-verify.md)；仍缺 `autoGenerateFilter`、列拖拽排序、列头 searchable/filterable 交互与 Table renderer 自身的 quickSaveApi；CRUD 的 `itemActions` 悬浮行操作与 CRUD 套 Table 架构债另列。
- Picker 依赖切片：`pickerMode` 自动选择；`mode: list` 对齐 Amis `List + ListItem`（右缩 15px、行高 42.5、选中 `brand-10/brand-4`）；`multiple:false` 使用 radio 单选并支持整行点击；scoped `getData()` 暴露 selectedItems / selectedIds / items / page / perPage；`value + primaryField` 回填已有值；无 API 本地 source 进入本地分页并支持 keep selection；选中计数只在存在 bulkActions 时显示。
- Picker 多选栏：`pickerMode + multiple + keepItemSelectionOnPageChange` 时渲染 `已选N条：`、可删除标签和“清空”；普通 list 顶部已选计数仍只属于 bulkActions。
- `strictMode`：主键身份比较统一走严格 `===`；默认非严格模式允许 `1` 与 `"1"` 等价。seed、单选替换、多选移除与全选共用该比较器。
- `footerToolbar`：支持 `statistics` 关键字、`pagination` schema 与其它 SchemaRenderer 节点；自定义 pagination 会补当前 page / perPage / total / lastPage，并保留作者 `layout` 与 `showPageInput`。右栏 `max-width:100%`，Pagination 根 `white-space:normal`，窄弹框内按 Amis 自动分成 perPage / pager / go 行。
- `children` 行树：手写 Table 壳不再把子行拍平；`mode: table` 按 core 行树算法渲染缩进、展开钮和 `expandConfig`，选择走同一 `selectedItems`，Picker 的 `pickerSchema.mode: table` 因而不需要另造树协议。
- `columns-toggler`：CRUD 提供注入式列显隐状态，`headerToolbar` 的 `columns-toggler` / `column-toggler` 可切换普通列；未写 `columnsTogglable` 时按 Amis Table 的 auto 规则在超过 5 列时注入，显式 `false` 关闭。列拖拽排序尚未接入。
- `mode: cards` 的 Picker 选择：Cards 复用 `useCrudHost().setSelectedItems`，CRUD setter 更新 `selectedItems` 后统一回调 Picker；embed 模式不再需要 Cards 私有序列化。
- 对照记录：桌面 **63/92** / 移动 **63/92**（2026-11-25，P0 0；其余既有失败见对照报告，本刀未扩大处理）。
- 缺：
  - **列表能力分叉**：排序/筛选/拖拽/嵌套/行事件没有 Table 完整；长期应 CRUD 套 Table。
  - **事件契约与动作**：`crud` 事件仍由编辑器手写 `CRUD_EVENTS` 与静态补全目录分别维护（未迁组件契约，且补全目录 `quickEditSuccess` 非真实派发事件，见 §3.3）；`selectedChange`/`orderChange`/`saveOrder*` 等选择/拖拽排序事件未完整落地；CRUD `select`/`submitQuickEdit` 等 Table 系公开动作未完整实现（见 §3.4）。
  - **快速保存覆盖范围**：CRUD 已接 `quickSaveApi`（批量）与 `quickSaveItemApi`（即时保存）及对应 `quickSaveSucc`/`quickSaveItemSucc` 事件；未接的是 **Table renderer 自身的 `quickSaveApi`** 与 `saveOrder*` 拖拽排序保存（见 §3.3、§3.4）。
  - **matchFunc 边界**：表达式与 `env.trusted === true` 下的 JS 函数字符串已支持（§3.2）；AI/Pro 生成的 Schema 不依赖 trusted JS，仅用声明式表达式与白名单筛选。
  - headerToolbar 关键字、复杂列配置、移动端深色逐章。

## 7. 验收计划与完成度

### 验收清单（文档核对：4 / 13）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 文件 / CrudHost / 子件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] `columns-toggler` 显式节点 / `columnsTogglable` auto 与列显隐回写
- [ ] schema 属性 / 默认值逐项核对
- [ ] 事件 / 动作逐项核对（当前明确不完整）
- [ ] 边界用例逐项核对
- [ ] 组件页活示例运行、无控制台 error
- [x] `pnpm test`（CRUD 相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page crud` 桌面
- [x] `pnpm compare --page crud --mobile`
- [ ] 深色 / 375px 窄屏

### 验收重点

- `loadDataOnce` 的本地筛选/排序与远程分页不串
- 选择跨页、`primaryField`、bulk 数据
- Picker 打开回填、无变更确认、普通 list 无 bulk 计数
- 独立 `syncLocation` 只写外层 `page/perPage` 且不循环、不污染历史；App/宿主组合下自写 `syncLocation` 被禁用且不污染宿主 `?lang=…`
- 弹层提交后的 reload 目标；行操作 ajax 默认 reload 列表与 `reload: none` 边界
- 事件三处来源（运行时派发 / 编辑器面板 / 补全目录）差异如实披露，不把 `quickEditSuccess` 当真实事件
- cards 模式与 table 模式不是两套数据源

### 规格对齐目标验收（CC-06 / AI-01 / Pro-01，未实现前保持 `[ ]`）

- [ ] **CC-06 `crud` 事件契约迁移**：`crud` 事件在组件契约中声明稳定 `eventName` 与双语 `labelKey`/`dataSchema`，`resolveEditorEvents`（Manager 与 `eventsForType`）从契约派生；editor `CRUD_EVENTS` 与补全目录中的重复/漂移清单清理（补全目录的 `quickEditSuccess` 已证实非 Amis 事件，移除且不在运行时新造）。契约项逐项核对 Amis 三层口径：Amis 直接派发 8 项（`fetchInited`、`research`、`quickSaveSucc`/`quickSaveFail`、`quickSaveItemSucc`/`quickSaveItemFail`、`saveOrderSucc`/`saveOrderFail`）+ `INNER_EVENTS` 转发项（`selectedChange`/`orderChange`/`rowClick` 家族等）——只把 Vamis 运行时真实派发且语义一致的事件放进 `crud` 契约（未补齐 `research`、`saveOrder*` 或内层转发前不提前声明），事件 payload/`dataSchema` 按 Amis 实际字段与 Vamis 实现核对，宿主显式 `[]` 清空事件列表且不回落 legacy，语言切换不改 `onEvent` 键与 Schema。
- [ ] **AI-01 补全/校验与契约同源**：`schema-completions.ts` / `catalogFor` 的事件与字段视图在目标构建下由契约解析派生（宿主 `[]` 不被回填）；对 `crud` 提交 `onEvent.quickEditSuccess` 产出 `UNKNOWN_EVENT`（`severity: 'error'`、作者态 JSON Pointer 如 `/spec/body/0/onEvent/quickEditSuccess`、建议来自真实契约），单行/批量语义不明时给 `needsInput` 询问而非按相似度自动替换。
- [ ] **Pro `NAV-01`（CRUD 侧）**：由导航所有者统一同步 `#/orders?status=pending&page=2` 白名单查询（CRUD `syncLocation` 自写关闭）；首屏先还原再请求且请求次数为 1，`lang` 不进业务请求；筛选变化回第 1 页并 `replace`、返回详情恢复原页码与筛选；`page` 非正数回退 1、`perPage` 限于声明选项。
- [ ] **Pro `API-01` / `ACL-01`（列表响应与缓存）**：列表接口回放正常列表、合法空数组（仅它显示空态）、未映射业务码、`total` 非非负整数、`500 HTML`、`401` 空体与 `403`——非 2xx、解析失败、错误业务码均进错误态而非空列表；受保护列表未启用模块级 `apiCache` 或已做身份分区与撤权失效，切换身份请求同 URL 不复用旧响应。
- [x] **Pro `WRITE-01` / 字段映射门禁（Pro-01c 已落地）**：`status` 字段筛选用枚举原值 `select`（标签来自业务词包，未知枚举显示原值不自动选首项），`approve` 等状态转换只走显式声明权限与确认的操作入口、不能用普通字段编辑/`quickEdit` 绕开；提交只含白名单可写字段且主键来自当前行（不取页面同名 `id`），提交中防连点重复请求，超时/结果未知不自动重放，失败保留行状态与输入，成功后只刷新所属列表且保留筛选（当前页变空且非第一页时回退一页）；未声明权限或操作时生成/执行直接拒绝（Pro §5/§5.1/§5.2/§7.1）。证据：`packages/vamis-pro/__tests__/order-write.test.ts`（纯编译契约与 Mock 网关）、`packages/vamis-sdk/__tests__/pro-order-center-write-ui.test.ts`（SDK `vamis.embed` 与 Vue `VamisRoot` 双入口 18 项全过）、真实 Chromium 20/20。实现要点：`compileResourcePage` v1 显式放行 `actions` 白名单（仅 `approve`）与宿主 `operations.approve` 绑定；确认弹层为 `dialog` + `form`（`mode: normal`、`wrapWithPanel: false`），主键经 URL 路径参数绑定当前行，body 仅 `version`/`reason`；`Form` 保留同步单飞防重守卫、弹层在途按钮禁用；审核成功经 `onEvent.submitSucc` 发**不带 `data`** 的标准 `reload` 动作刷新目标列表（不改 `Form.reload`/`target` 传 `store.data` 与 `CRUD.reload(extra)` 合并任意查询参数的通用语义，不污染筛选也不重置当前页码）；`CRUD` 远程重拉仅在返回页为空且当前页超出服务端 `total` 算出的最大页码时直接收敛到 `lastPage`（最多补拉 1 次，不逐页循环试探）。复核后已还原 S4 曾引入的 `sanitizeQuery` 白名单过滤与 `Form` reload 字段裁剪，并在 `crud-api-ui.test.ts` 补通用传参回归用例（未上调 CRUD Amis 百分比 80%）。

## 8. 后续

1. **先做架构决策**：CRUD 列表复用 Table renderer（推荐），还是继续手写并补事件/动作；决策前不要再扩列能力（AI/Pro 模板按 §4.3 / Pro §5.2 约束也不得依赖尚未完成的 CRUD / Table 重构）。
2. 若复用 Table：先抽 `resolveTableSource` / 行操作 / bulk 适配层，保留现有 store.query/reload，并补齐 `selectedChange`/`orderChange`/`saveOrder*` 等真实派发后再声明。
3. 事件契约与补全对齐按 CC-06 / AI-01 推进：以真实派发与组件契约消除 `CRUD_EVENTS` 与 `TYPE_CATALOGS` 的 `quickEditSuccess` 漂移，并核对在线文档事件表不误导；Table renderer 自身 `quickSaveApi` 另行补齐。
4. 企业 URL 查询同步已由 App/导航所有者在 Pro-01a 统一收口（App 页内经 `AppRouteOwner` 桥接读写白名单查询、禁用 CRUD 自写外层 `syncLocation`；独立 CRUD 保持原 `syncLocation` 语义），后续再做移动/深色/嵌套 CRUD 的专项对照。

---

返回 [组件设计索引](../README.md)
