# CRUD matchFunc / quickSave / 工具栏关键字双站核验规格（2026-12-22）

> 任务：`t-mxuknk6u-5kxc3u` · `08｜CRUD：补齐 JS 函数 matchFunc、quickSave API 与 table headerToolbar 关键字`
> 结论：CRUD **73% → 80%**（≥80 组件 72 → 73）；仅改 CRUD / core 纯函数 / 共享样式 / 文档，不做列拖拽排序，不把 CRUD 改成 Table 模式。
> 对照基准：Amis 6.13.0（`../amis` / `../amis-r` 均 `43a33ee06`），Vamis `http://127.0.0.1:5173`，Amis 文档 `http://127.0.0.1:8888`。真实浏览器证据、截图与服务端日志位于 `.gstack/crud-verify-2026-12-22/`（已 gitignore，不入库）；原始 JSON 为 `site-raw.json`，比对报告为 `site-compare-report.json`。

## 1. Amis 6.13.0 契约依据

- `matchFunc(items, itemsRaw, options)` 返回**数组**。Amis 文档签名 `): boolean` 为笔误；源码 `packages/amis/src/renderers/CRUD.tsx` 与 `examples/components/CRUD/MatchFunc.jsx` 均按数组消费。
  - `options`：`query`、`columns`、`matchSorter`。Amis `store/crud.ts` 类型声明了 `matchSorter`，但 6.13.0 `applyFilters` 未实际注入（import 未使用）；Vamis 按文档声明提供 keys / threshold / rankings 兼容子集（`packages/vamis-core/src/utils/crud.ts`）。
  - Amis `CRUD.search()` 用 `str2function` 无条件编译函数字符串；Vamis 仅在 `env.trusted === true` 时编译，未受信任字符串不执行并回退默认列过滤（安全边界，写入差异表）。
  - `filterOnAllColumns: loadDataOnceFetchOnFilter === false` 以 Amis 源码为准（文档“默认所有字段模糊匹配”与源码冲突）。
- `quickSaveApi`（批量）：默认 POST；请求体含 `rows`、`rowsDiff`（深差异，保留 `id` / `primaryField`）、`indexes`、`rowsOrigin`、`ids`（首行有 primaryField 时拼）、`unModifiedItems`。成功派发 `quickSaveSucc`（`preventDefault` 可阻止刷新），默认重拉列表，支持 `reload` 目标与 `none`；失败派发 `quickSaveFail`，保留未提交状态。
- `quickSaveItemApi`（单条即时保存）：`saveImmediately: true` 配 `quickSaveItemApi`，或 `saveImmediately: { api }`；请求体含 `item` / `modified` / `origin` 并平铺当前行。成功派发 `quickSaveItemSucc` 并刷新；失败派发 `quickSaveItemFail`，`resetOnFailed: true` 回滚。
  - Amis `handleSave` 中 `messages.saveFailed/saveSuccess` 传反（bug）；Vamis 取文档 `messages.quickSaveSuccess/quickSaveFailed`，兼容 `saveSuccess/saveFailed`、API `messages`、响应 `msg`。
- `headerToolbar`：Amis `defaultProps.headerToolbar = ['bulkActions']`（文档写 `['bulkActions','pagination']` 是旧文案）；`footerToolbar` 默认 `['statistics','pagination']`。
  - 关键字：`bulkActions`、`pagination`、`statistics`、`switch-per-page`、`load-more`、`filter-toggler`、`export-csv`、`export-excel` / `export-excel-template`、`reload`、`columns-toggler`；`drag-toggler` 依赖列拖拽排序，本轮按用户要求不实现、不渲染。
  - CRUD filter 默认 Form `mode: inline`、`wrapWithPanel: true`（Panel「筛选」标题 + actions），Vamis 原先强制 `wrapWithPanel:false` 导致 actions 不显示；本轮已改。

## 2. 实现文件

- `packages/vamis-core/src/utils/crud.ts`（新增并在 `src/index.ts` 导出）：`crudMatchSorter` / `compileCrudMatchFunc` / `compileCrudMatchFuncResult` / `crudApplyColumnFilters` / `crudApplyFilters` / `crudRowDiff` / `crudQuickSaveData` / `crudQuickSaveItemData` / `crudRowsToCsv`。
- `packages/vamis/src/renderers/CRUD.vue`：`QuickEditHost` 接入、`quickSaveApi` / `quickSaveItemApi`、未提交栏、`saveImmediately`、刷新目标与事件；`matchFunc` + `matchSorter` + 回退；`headerToolbar` / `footerToolbar` 关键字渲染、`CrudPerPageSelect`、导出 CSV、reload、load-more、filter-toggler；手写表头列宽/对齐；空值占位 `-`；checkbox 24×21 外盒对齐。
- `packages/vamis/src/renderers/data/CrudPerPageSelect.vue`（新增）：switch-per-page Select，桌面数值、移动 `N 条/页`。
- `packages/vamis/src/renderers/QuickEditHost.vue`：表格单元格内浮层以 `td` 为锚点（Amis Field--quickEditable 本身即 td），gap 0，弹层与单元格左/上边对齐。
- `packages/vamis-ui/src/styles.css`：CRUD toolbar / filter Panel 高度、表头 heading 字体与按钮垂直对齐、未保存栏、modified 行、quickEdit 控件宽度（桌面 200 / 移动取消地板）、CSV 导出按钮、分页文案等。
- `packages/vamis-core/src/locale.ts`：CRUD / Table 新文案（中英）。
- `playground/src/mock/crud-load-data-once.json`、`playground/src/mock/extras.ts`：57 行 loadDataOnce fixture（浏览器市场数据）与 mock 路由。
- `website/src/components/crud.md`：matchFunc 契约/示例、quickEdit quickSave 说明、工具栏关键字与差异；`docs/design/component/display/crud.md` 同步 80% 边界。
- 配对验证脚本（不入库）：`.gstack/crud-verify-2026-12-22/site-verify.mjs`、`site-compare.mjs`。

## 3. 测试与静态门禁

- `pnpm --filter @vamis/core test`：core **1145 passed / 123 files**（新增 `__tests__/crud.test.ts` 7 条：matchSorter / trusted 与 untrusted / args / 列过滤 / payload 与深 diff / CSV）。
- `pnpm --filter @vamis/sdk exec vitest run __tests__/crud-api-ui.test.ts`：**9 passed**（matchFunc trusted / untrusted / matchSorter；无 name filter 回落 crudTarget；quickSaveApi 成功与失败（payload、toast、事件、刷新/保留）；saveImmediately 成功与失败 resetOnFailed；headerToolbar 关键字 statistics / bulkActions / switch-per-page / reload / pagination / filter-toggler / 显式 `[]` 隐藏 / load-more 追加）。
- `pnpm typecheck`：**0 errors**。
- 全量 `pnpm test`：**1951 passed**（formula 185 + core 1145 + editor 8 + sdk 613）；`style.test` 已通过（`.vamis-form-panel` 兼容 `margin: 0` 写法）。
- 对照批次：`pnpm sdk:build` 成功（exit 0）；`pnpm compare --page crud`（桌面）**72/93 pass / 21 fail / p0-fail 0**；`pnpm compare --page crud --mobile`（移动）**72/93 pass / 21 fail / p0-fail 0**（旧基线 63/92；对照报告已刷新）。本轮双站实测另见 §4，不互相替代。

## 4. 双站真实浏览器核验

两站脚本打开真实页面，注入同一 schema（Amis 文档 Playground Monaco 编辑器 / Vamis 文档编辑 Schema），同一 mock fixture `/api/mock2/crud/loadDataOnce`、同一 1710 行 `/api/mock2/sample`。对 `matchFunc` 采用 Amis 官方示例页 `http://127.0.0.1:8888/examples/crud/match-func` 与 Vamis 文档 `matchFunc` 活示例（因 Amis 文档 `crud.md` 只在文档中链接示例页，无内嵌 Playground）。

| 配置 | 场景 | Amis 页面 | Vamis 页面 | 状态 | 结果 |
|------|------|-----------|------------|------|------|
| desktop-light / desktop-dark | toolbar | `/zh-CN/components/crud` 首示例 + 注入 schema | `/components/crud` 首示例 + 注入 schema | initial / filter-toggled | 8 个工具栏节点数、顺序、文字一致；filter 178、head 94、行 44 全等；active filter 按钮边框/文字 `--colors-brand-4` 对齐 |
| desktop-light / desktop-dark | quickedit | 同上注入 | 同上注入 | initial / popover / modified / afterSubmit | 未修改行 55；inline select 200×32；heading 44.38 两边全等；light heading `rgb(242,243,245)/rgb(36,104,242)` 全等；modified 行底色 `rgb(232,240,254)` 全等；Vamis 不弹 Amis 的 quickSaveItemApi alert |
| mobile-light / mobile-dark | toolbar | Amis 文档移动预览（`amis-viewMode=mobile`） | Vamis 预览 `iframe.doc-play__mobile-frame` | initial / filter-toggled | filter 高 216 全等；8 个节点齐全；`switch-per-page` 显示 `10 条/页`；工具栏换行由宿主宽度差 22px 引起（333 vs 311） |
| mobile-light / mobile-dark | quickedit | 同上移动预览 | 同上移动预览 | initial / popover / modified / afterSubmit | 取消移动端 200px 地板后表宽不再溢出；行高 70 vs 71、inline select 高 32 一致；标题栏因 311px 更窄换行（宿主宽度差） |
| desktop-light / desktop-dark | matchfunc | `examples/crud/match-func` 首个 CRUD | Vamis 文档 matchFunc 活示例 | initial / filtered（status=true + 查询） | 首屏 5 行与过滤后 29 条数据一致（Amis 首屏也显示 5 行、1/12；Vamis 1/12 同）；状态列是/否、日期 `2023-10-27 08:00:00` 一致；debug JSON 与列头图标差异见 §5 |
| mobile-light / mobile-dark | matchfunc | Amis 示例页 375px 直开 | Vamis 文档移动预览 | initial / filtered | 首次过滤 5 行 → 29 条，第 1 页数据一致；宿主宽度 343 vs 311，filter debug 高度差异见 §5 |

关键实测值（`site-raw.json`，initial 或 modified）：

| 配置 | 站点 | 场景 | 根宽×高 | filter 高 | 表头栏高 | 工具栏节点 | 行 0 高 |
|------|------|------|---------|-----------|----------|------------|---------|
| desktop-light | Amis / Vamis | toolbar | 764×822 / 762×821 | 178 / 178 | 94 / 94 | 8 / 8 | 44 / 44 |
| desktop-light | Amis / Vamis | quickedit | 764×594 / 762×593 | - | - | - | 55 / 55 |
| desktop-dark | Amis / Vamis | quickedit | 764×594 / 762×593 | - | - | - | 55 / 55 |
| mobile-light | Amis / Vamis | toolbar | 333×1175 / 311×1237 | 216 / 216 | 114 / 134 | 8 / 8 | 76 / 77 |
| mobile-light | Amis / Vamis | quickedit | 333×743 / 311×774 | - | - | - | 70 / 71 |
| desktop-light | Amis / Vamis | matchfunc | 1146×635 / 762×616 | 266 / 233 | 54 / 54 | 0* / 1* | 41 / 44 |
| mobile-light | Amis / Vamis | matchfunc | 343×861 / 311×889 | 318 / 274 | 54 / 44 | 0* / 1* | 76 / 86 |

\* Amis 把 columns-toggler 直接渲染在 Table 的 actions 槽（`headButtons`），Vamis 把它作为 toolbar 的一个 `columns-toggler` 节点；两者按钮都是 58×30、可视位置相同（DOM 嵌套差）。

截图证据（每场景 2 站 × initial / 操作态）：`shots/{config}-{site}-{scenario}-{state}.png`；如 `desktop-light-vamis-toolbar-initial.png`、`desktop-light-amis-quickedit-modified.png`、`mobile-dark-vamis-matchfunc-filtered.png`。

## 5. 与 Amis 的差异表（实测 + 源码依据）

| # | 差异 | Amis 6.13.0 依据 | Vamis / 处理 |
|---|------|------------------|--------------|
| 1 | 非 immediate 单条快速编辑点确认 | Amis `Table.handleQuickChange` 调 `CRUD.handleSave`；该路径进入单条 else 分支仍要求 `quickSaveItemApi`，6.13.0 对只用 `quickSaveApi` 的表格 alert `CRUD quickSaveItemApi is required!` | Vamis 按文档非 immediate 模式只标记 modified 并显示未提交栏，不 alert；`saveImmediately` 才走 `quickSaveItemApi`。验证脚本对 Amis 该 alert 点确认后比较 modified 状态并记录 |
| 2 | Amis 本地 8888 mock POST 保存失败 | Amis 本地 `/api/mock2/sample/bulkUpdate` 返回 404 `保存失败，数据可能已被删除`（curl 同样）；无法在 Amis 站点浏览器完成保存成功/刷新状态 | Vamis 5173 mock POST 成功并刷新；成功/失败/事件/回滚由 9 条 SDK 测试 mock fetcher 覆盖；afterSubmit 差异归入环境限制 |
| 3 | `matchFunc` JS 字符串信任边界 | Amis `CRUD.search()` 用 `str2function` 无条件编译 | Vamis 仅 `env.trusted===true` 编译；未信任不执行并回退默认列过滤；文档已写 |
| 4 | `matchSorter` | Amis 6.13 `CRUDStore` 类型有声明、`applyFilters` 实际未注入（`store/crud.ts` import 未使用） | Vamis 按文档契约实现兼容子集（keys / threshold / rankings 常用词），纯函数测试覆盖 |
| 5 | matchFunc 返回类型 / 文档默认 | Amis 文档签名 `boolean` 为笔误；实际源码与 MatchFunc 示例返回数组；`filterOnAllColumns = loadDataOnceFetchOnFilter === false` | Vamis 按数组消费，过滤全列按源码实现；不照抄文档矛盾 |
| 6 | `messages` 键 | Amis `handleSave` 把 `saveFailed/saveSuccess` 传反 | Vamis 用 `quickSaveSuccess/quickSaveFailed`，兼容 `saveSuccess/saveFailed`、API messages、响应 msg |
| 7 | `headerToolbar` 默认 | Amis `defaultProps.headerToolbar=['bulkActions']`；文档 `['bulkActions','pagination']` 是旧文案 | Vamis 跟源码默认；两站首屏工具栏节点数一致 |
| 8 | 示例级：debug JSON / 列头交互 / 第二示例 | Amis MatchFunc 示例 filter `debug:true`；`version` 带 `searchable`、`status` 带 `filterable`；页面还有第二个 service+source CRUD | Vamis 活示例保留 `debug:true`、主 API CRUD 及相同的 `version.searchable` / `status.filterable` schema 配置，但 debug JSON 输出格式/数据（Form debug + Json 8/9）不同（Amis `{1 item "page":1}` vs Vamis `{0 items}`/`{1 item "status":true}`）；手写 CRUD 列头尚未渲染 searchable/filterable 图标弹层（配置已保留、行为属既有列能力缺口）；第二个 service 变体未复制；示例 matchFunc 对非法时间输入做数值保护 |
| 9 | 深色全局 token | Amis dark：heading 底 `rgb(48,54,64)`、heading 字 `rgb(22,119,255)`、modified 行底 `rgb(232,240,254)`（未覆盖 Table-onModified 色） | Vamis 按自己的全局 dark 色阶 / `--table-unsaved-heading-bg: var(--colors-neutral-fill-9)` 与 `--table-modified-bg` oklch 混色：heading 底 `rgb(51,65,85)`、字 `rgb(36,104,242)`、modified 行 `oklch(...)`；既有全局主题差异，不改组件；light 三色全等 |
| 10 | 深色分页折叠 | Amis 深色场景两站同 schema 实测分页画 3 个页码（宽 359） | Vamis CRUD 沿用既有 `maxButtons: 9` 画 7 个页码（宽 487）；Pagination 既有差异（InputTable/CRUD 早已记录 cxd maxButtons 9） |
| 11 | 宿主预览宽 / 换行 | 桌面预览 788 边框：内容 764；Amis 移动 iframe 内容 365→根 333；matchfunc 示例页桌面 1146、375 直开 343 | Vamis 桌面 762；移动 iframe 375→根 311；docs 内 live 示例 762、移动 311。由两站预览壳 padding 决定（Panel 验证规格已列同一差异）；导致移动 toolbar 换行、标题换行、列宽 ±若干 px，不据此改组件 |
| 12 | 表单 / 日期渲染器既有行高 | matchfunc row 0 高 41（日期列单元格内容 18px 行高） | Vamis row 0 高 44（date 字段 `vamis-node` 块盒高 21）；QuickEdit 的 heading / inline select / 行高与 Amis 全等（55/200×32/44.38） |
| 13 | 组件原语与主题皮肤 | Amis Button 默认 padding/box-shadow/border-radius、field--quickEditable 按钮（14×14 透明）、popover 边框色、选择复选框 24×21、选择列 sticky `zIndex:20`、Table auto 列宽 | Vamis 用 shadcn 原语 + token；已补 CRUD checkbox 24×21 外盒、QuickEdit 铅笔 14×14、heading 44.38、popover 320×106（Amis 107）与 td 锚点/边框色 `rgb(232,233,235)`（Amis `#f2f3f5`）；Button heading 宽 50/50 vs Amis 51/49；列宽 auto 分配 ±7px。均属既有 Button / 边框 / 原语差异 |
| 14 | Amis 的 `matchFunc` 时间示例 | Amis MatchFunc.jsx 直接 `Number` 比较 query，未防非法字符 | Vamis 示例对有限数判断后再比较；仅非法输入行为不同，正常日期过滤数据一致 |
| 15 | 列拖拽 / autoGenerateFilter / 卡片与列表工具栏 | Amis 支持 `drag-toggler`、`autoGenerateFilter`、cards/list headerToolbar 通用关键字 | 不在本轮范围：`drag-toggler` 不渲染并单列 backlog；`autoGenerateFilter` 仍缺；cards 保留 Cards-toolbar 注入，list 未扩展新关键字；Table renderer 自身仍无 quickSaveApi（本卡只改 CRUD） |

## 6. 差异处置与剩余风险

- 已修并复核：filter 默认 Panel / 高度（桌面对齐 178，移动 216）、head/footer 工具栏默认与关键字节点数、switch-per-page（桌面与移动文案/宽度）、filter-toggler active 样式、未提交栏显示/隐藏与文案、heading 字体 14 / 按钮垂直对齐（44.38 全等）、modified 行底色（light）、inline quickEdit 200×32 / 移动取消 200px 地板、QuickEdit 弹层 td 锚点与 gap 0、空值 `-` 占位、checkbox 24×21 外盒、深色 heading 底 token 改回 `neutral-fill-9`、导出 CSV 按钮。
- 仍剩余的可数缺口：`autoGenerateFilter`；列拖拽排序（`drag-toggler`，backlog）；列头 `searchable` / `filterable` 弹层与图标；cards/list 工具栏关键字扩展；Table renderer 自身 `quickSaveApi`；matchFunc 仅支持受信任 JS 函数；Amis 深色 mock POST 限制无法在双站浏览器复现保存成功（用 SDK 单测与 Amis 源码补齐）。
- 对照批次 `pnpm compare --page crud` 桌面 / 移动均 **72/93 pass（P0 0）**，余 21 条为对照目录既有失败基线（含 Amis 渲染/探针噪声），不虚拟「全量通过」；本卡以逐项双站实测、9 条 SDK UI 测试、7 条 core 纯函数测试为准。

## 7. 证据文件

- `.gstack/crud-verify-2026-12-22/site-raw.json`（24 次浏览器采集：4 配置 × 2 站 × toolbar/quickedit + 4 配置 × 2 站 × native matchfunc；`failures: []`）
- `.gstack/crud-verify-2026-12-22/site-verify.out`、`.gstack/crud-verify-2026-12-22/site-verify.mjs`（复跑：`node .gstack/crud-verify-2026-12-22/site-verify.mjs`）
- `.gstack/crud-verify-2026-12-22/site-compare.out`、`site-compare.mjs`、`site-compare-report.json`（差异分类报告；`UNEXPLAINED` 含移动宿主换行 / 列宽 / debug 文本等原始桶，未解释项集中为上方 #9–#13 与 Amis 本地 mock 状态）
- `.gstack/crud-verify-2026-12-22/shots/`（每配置 × 场景 × 站点 × 状态截图；包含 `debug-vamis-reload-btn.png` 等临时证据）
