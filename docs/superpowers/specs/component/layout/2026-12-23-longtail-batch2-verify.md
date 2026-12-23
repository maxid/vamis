# 布局与功能长尾（批 2）：PaginationWrapper / DropdownButton 双站实测

> 日期：2026-12-23 · 任务：`t-mxukpf9e-fwdg8c` ｜ `26｜布局与功能长尾：App / Collapse / Divider / Flex / Portlet / AnchorNav / Breadcrumb 等`
> 基准：Amis **6.13.0**（`../amis` 源码 `43a33ee06`，文档站 `http://127.0.0.1:8888/zh-CN/components/<type>`）
> Vamis：`http://127.0.0.1:5173/components/<type>`
> 证据目录：`.gstack/longtail-verify-2026-12-23/`（gitignore）：`metrics/pagination-wrapper-verify.json`、`pagination-wrapper-actions.json`、`dropdown-verify.json`、`dropdown-extra.json`；`shots/pagination-wrapper-*`、`shots/dropdown-*`；脚本 `verify-pagination-wrapper.mjs` / `verify-dropdown.mjs` / `verify-dropdown-extra.mjs`。

## 1. PaginationWrapper（65% → 80%）

**Amis 依据**：`amis-core/src/store/pagination.ts`（`PaginationStore`: `inputItems` / `locals` / `lastPage` / `switchTo`）、`amis/src/renderers/PaginationWrapper.tsx`。
- `inputItems` 取 `resolveVariable(inputName || 'items', data)` 非数组回落 `[]`；
- `locals = { currentPage, lastPage, [outputName || 'items']: inputItems.slice(skip, skip+perPage) }`；
- `lastPage = Math.ceil(length / perPage)`；
- `switchTo(page, perPage?)` 只写 `page`、`perPage`，**不自动夹取** `page`；`perPage` 变化不重置 page。
- 渲染：`position: top`（默认）pager 在前、`bottom` 在后、`none` 不渲染；`body` 为空显示「请配置内容」；pager 通过 `render('pager', { type: 'pagination' }, { activePage, lastPage, mode, ellipsisPageGap, onPageChange, perPage, className: 'PaginationWrapper-pager' })` 生成；`.PaginationWrapper-pager` text-align right，`:first-child` margin-bottom 8px。

**改动**：
- `packages/vamis/src/renderers/layout/PaginationWrapper.vue`：删除旧 `watch(lastPage, page > value → page = value)` 的自动夹取，使数据缩短后 page 保持、切片可空（对齐 `switchTo`）。
- 新增 `packages/vamis-sdk/__tests__/pagination-wrapper-ui.test.ts` 3 条：`inputName→outputName` 切片 / `currentPage` / `lastPage` 与翻页；数据缩短不夹取（page 3 保持、lastPage 2、slice 空）；`position` top/bottom/none 与 `maxButtons` / `showPageInput` 透传。

**双站实测**（4 配置 × 文档页 2 个示例，Amis 文档 1 个主示例；Vamis 另保留静态数据 / 分页位置示例）：
- 主示例 schema 与 Amis 6.13.0 文档逐字段一致：`service(api:/api/mock2/crud/table)` → `pagination-wrapper(inputName/outputName=rows, perPage=2)` → `table(title: 分页表格, source: ${rows}, columns: engine/version)`。
- 两站都渲染 2 行表格（`Engine` / `Version` 表头）与分页器，首屏 `activePage=1`；点击第 2 页后：Amis 行 `Trident5.5 / Trident6`、active=2；Vamis 行 `Webkit522 / Presto2.1`、active=2（数据来自各站 mock，行文本不同）；两次 activePage 与翻页行为一致。
- 盒模型：Vamis wrapper `[data-vamis-pagination-wrapper]` 762×198（dark 同）vs Amis 764×204；差 6px 来自调用 Pagination 原语根盒（Amis `ul.Pagination` 224×33 inline-block / margin-bottom -8；Vamis `div[data-vamis-pagination]` 762×24 含 block 根）+ 表格下游原语高度差（Vamis Table 既有 2 行 126 vs Amis 169），不属 wrapper 逻辑；`[data-vamis-pagination-wrapper-pager]` 已有与 Amis 相同 `text-align:right` + first-child 8px margin-bottom。移动文档壳：Vamis 内容 311 vs Amis 365→333。
- `position` / 空 body：Vamis 静态示例与 SDK 测试覆盖；Amis 文档无对应示例记录为 Vamis 额外示例。

**差异表**：

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | page 数据缩短 | 不夹取（`switchTo` 直接写 page；slice 可空） | 已去掉旧 clamp，SDK 回归确认 | 修复（本卡唯一逻辑改动） |
| 2 | `perPage` 变化 | 不重置 page | 同 | 确认 |
| 3 | `showPageInput` / `maxButtons` | 文档属性表列出；`PaginationWrapper.tsx` 未透传给内嵌 Pagination | 透传（按文档，增强） | 明细 record；不删已有能力 |
| 4 | `themeCss` | 全局 | 走全局任务 | 不重复做 |
| 5 | 各站 mock `/api/mock2/crud/table` 数据 | 57 条 | 1710 条且另带 items | 仅数据差，不改 schema；布局/翻页实测各自通过；同数据注入时组件结构一致 |
| 6 | 分页器 / Table 下游原语 | 33 高 pager / 2 行表 169 高 | 24 高 block 根 / 2 行表 126 高 | Pagination / Table 既有原语差（各自任务），wrapper 只包 pager/table；不影响翻页 |

**D10 `loadDataOnce` 现状确认**：Vamis CRUD 已实现（`packages/vamis/src/renderers/CRUD.vue`：711/726 初始化 `allItems`、984/986 导出按全量、1246 `loadDataOnceFetchOnFilter`、1286 前端筛选分支、`loadDataOnce` 一次性全量拉取 + 前端过滤/排序/分页），并已在 SDK/compare 用例覆盖（`crud-load-data-once.json`）。不是 PaginationWrapper 缺口，本卡未改 CRUD。设计文档 D10 行保持既有（`syncLocation` / `quickEdit` 等亦已接），无新增代码。

## 2. DropdownButton（88% → 90%）

**Amis 依据**：
- `amis/src/renderers/DropDownButton.tsx`：`renderOuter()` 无容器时直接返回 `RootClose → ul.DropDown-menu-root`；带 `popOverContainer` 时 `<Overlay>` 不传 `transition`；菜单打开/关闭无 `react-transition-group` 过渡。
- `amis-ui/scss/components/_dropdown.scss`：仅 `.DropDown-caret > svg { transition: transform var(--animation-duration) ease }`、`&.is-opened .DropDown-caret svg { transform: rotate(270deg) }`；`.DropDown-menu-root` 无 animation/transition。
- 实测（`.gstack/longtail-verify-2026-12-23/metrics/dropdown-verify.json`）：两站打开基本用法菜单，Amis `.cxd-DropDown-menu-root` 与 Vamis `.vamis-dropdown-menu` 均 `animationName: none`、`transitionProperty: all`、`transitionDuration: 0s`；caret svg 均 `matrix(0,-1,1,0,0,0)`、`transition: transform 0.2s`；点击关闭后 `menuPresent: false`。

**结论**：任务子项「菜单进出动画」在 Amis 6.13.0 无对应能力；按验收基准「行为与可见 UI 以 Amis 同功能为准」，Vamis 不新增非 Amis 动画，保持瞬时显示/关闭 + 相同 caret 旋转过渡；已将 TODO / 设计文档 / 网站差异节更正，不虚标「缺」。

**改动**：
- `packages/vamis-ui/src/styles.css`：
  - `.vamis-caret--dropdown { margin-left: var(--gap-xs) }`（Vamis Button 自带 4px column-gap，4+4=8 对齐 Amis `--DropDown-caret-marginLeft`/m-r-xs；按钮宽度 104→100）；
  - `[data-vamis-dropdown-button] > button { padding-top/bottom: var(--gap-xs) }`（补 4px 上下 padding，对齐 Amis Button padding 4×12）；
  - `[data-vamis-dropdown-button] > button > i[class*='fa'] { width: auto; height: auto }`（Font Awesome 字形自然宽；`fa-ellipsis-v` 3.5×14，避免 `size-4` 16×16 把 rightIcon 按钮拉宽 11.5px）。
- 文档示例全部对齐 Amis 6.13.0：基本用法 / 分组展示模式 / 关闭下拉菜单 / 触发方式 / 设置图标 / 只显示图标 / 设置右侧图标 / mouseenter / mouseleave（9 个代码块逐字段同 schema；包含 page 包裹、`type: button`、`level: link` + `fa-ellipsis-h` + tooltip、分组含 `visible:false` 与 divider）。
- 设计文档 / 网站差异节 / TODO 同步（88%→90%）。

**实测（4 配置；desktop / mobile × light / dark）**：

| 检查项 | Amis | Vamis | 结果 |
|---|---|---|---|
| 基本用法按钮 | 100×32（desktop），padding 4/12，圆角 4，字号 14/400 | 100×32（同 padding/gap），色调同 | 等 |
| 菜单盒（打开） | `[0,36,160,106]`，minWidth 160，padding 4 0，bg #fff，border 1px rgb(242,243,245)，radius 4px，shadow `0 1px 3px rgba(0,0,0,.1), 0 1px 2px rgba(0,0,0,.06)` | 同 box / minWidth / padding / bg / border / radius / shadow | 等（light） |
| 菜单项 | li 158×32，padding 0 10，line-height 32，字号 14，禁用 rgb(180,182,186)，正常 rgb(21,27,38) | 同 | 等（light） |
| caret | 旋转 matrix(0,-1,1,0,0,0)；transition transform 0.2s | 同 | 等 |
| 菜单动画 | animationName none / 0s | animationName none / 0s | 等（核实无动画） |
| hover / 分组 / 只显示图标 / 图标 / 右侧图标 / 鼠标事件 | 7 个示例按钮 / 图标盒对比；`fa-home` 左图标、`fa-ellipsis-v` 右图标、`fa-ellipsis-h` icon-only、`fa-user` 分组图标 | 按钮外宽 120.75 vs 119.75（左图标 fa-home）、90.5 vs 89.5（右图标 fa-ellipsis-v）、41.25 vs 40.25（icon-only 补 4px m-r-xs 后） | 1px 内对齐；右图标 11.5px 差与 icon-only 5px 差已修 |
| 深色 | 菜单 `#070d14` / 边 `#303640` / 字 `#f7f8fa` / 禁用 `#b4b6ba` | 菜单 `#182230` / 边 `#334155` / 字 `#f7f8fa` / 禁用 `#788595` | 全局 dark token 色阶差（`--select-menu-bg/border`、`--dropdown-item-disabled`），结构一致 |
| 移动 | 文档 iframe 365，字号 16（Amis 移动字阶） | iframe 375（内容 311），字号 14（Vamis 全局移动字阶） | 全局移动字号 / 文档壳差，菜单盒 160×106 与项高 32 等几何一致 |
| 菜单关闭 | 点按钮/外部关闭，`menuPresent: false` | 同 | 等 |

**差异表**：

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | 菜单进出动画 | 无（源码 + 实测 animationName none） | 无（保持） | 更正原 TODO 子项；不新增非 Amis 动画 |
| 2 | 右图标 / 左图标盒 | `.fa` 字形自然宽（fa-ellipsis-v 3.5×14，fa-home 17.5×14 带 m-r-xs） | 本次改用自然宽；仍为 flex gap 4px 平台 | 按钮宽度差 ≤1px；仅布局机制不同 |
| 3 | 深色菜单 / 禁用色 | #070d14 / #303640 / #b4b6ba | #182230 / #334155 / #788595 | 全局 dark 色阶差 |
| 4 | 移动字号 | 16/24 | 14/21 | 全局移动字阶（Tabs/Panel 同源） |
| 5 | `themeCss` / tooltip 深色 | 全局 | `VamisTooltipLayer` + 全局 token；themeCss 全局任务 | 不重复做 |
| 6 | 文档结构 | 9 个 schema | 9 个逐字段一致 + 动作表（暂无）与差异节 | 示例对齐；Vamis 额外动作表/差异节 |

## 3. 本批改动文件与验证

- 代码：`packages/vamis/src/renderers/layout/PaginationWrapper.vue`、`packages/vamis-ui/src/styles.css`
- 测试：新增 `packages/vamis-sdk/__tests__/pagination-wrapper-ui.test.ts`（3 条）
- 文档：`website/src/components/{pagination-wrapper,dropdown-button}.md`、`docs/design/component/layout/pagination-wrapper.md`、`docs/design/component/functional/dropdown-button.md`、TODO / CONTEXT
- 本文件
- `pnpm typecheck` **0**；相关 SDK 新增 3 条通过；`pnpm test` 2243（2242 过，1 条既有 spec-layout 白名单失败非本任务）。
- `pnpm sdk:build` 通过；`pnpm compare --page dropdown-button` 桌面 / 移动 **8/8**（P0 0）；`pnpm compare --page pagination-wrapper` 桌面 / 移动 **3/3**（P0 0）；日志 `.gstack/longtail-verify-2026-12-23/compare/`。
