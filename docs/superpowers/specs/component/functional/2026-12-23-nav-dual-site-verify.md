# Nav：overflow / collapsed / searchable / draggable / itemActions / float / panel 双站实测

> 日期：2026-12-23 · 任务：`t-mxukonl3-ewjg4r` ｜ `25｜Nav：补齐 overflow、collapsed、searchable、draggable、itemActions 与 float/panel`
> 基准：Amis **6.13.0**（`../amis` 源码与文档；Amis 文档站 `http://127.0.0.1:8888/zh-CN/components/nav`）
> Vamis：`http://127.0.0.1:5173/components/nav`
> 证据目录：`.gstack/nav-verify-2026-12-23/`（gitignore，不提交）：`shots/final-desktop-*`、`shots/final-*`（交互态）、`shots/mobile-*`、`metrics/layout-*.json`、`metrics/interactions.json`、`metrics/final-asserts.json`、`pnpm-test-final.log`、`compare-nav*.log`

## 1. 契约核对（Amis 6.13.0 源码）

| 能力 | Amis 真实消费方式（源码） | Vamis 落点 |
|---|---|---|
| 横向 `overflow: popup` | `amis/src/renderers/Nav.tsx normalizeNavigations` 处理项内 overflow；`render()` 把 `overflow.label/indicator/className/popoverClassName/maxVisibleCount/wrapperComponent/style/suffix/itemWidth` 传给 `Menu` → rc-overflow；`amis-ui/src/components/menu/index.tsx` 渲染 `overflowedIndicator`、`maxCount` | `Nav.vue` `overflowCfg` / `rootTag` / `menuStyle` / `overflowSuffix` / `measureOverflow`（实际宽度 + ResizeObserver + `navOverflowVisibleCount`）；`overflowIndicator` / `overflowLabel` / `overflowClassName` / `overflowPopoverClassName` 消费 |
| `overflow.mode: swipe` | `Nav.tsx renderMenuDom`：`!stacked && overflow.enable && overflow.mode === 'swipe'` 包 `HorizontalScroll` 且 `disabledOverflow=true`；`HorizontalScroll.tsx` 箭头按 `clientWidth` 滚、竖轮转横滚、`max-width: calc(100% - 64px)` | `Nav.vue` `swipeEnabled` / `swipeOverflow` / `scrollSwipe` / `onSwipeWheel` / `updateSwipeArrows`；CSS `.vamis-nav__scroll*` |
| `links[x].overflow` 项收纳 | `Nav.tsx normalizeNavigations` `stacked && mode !== 'float' && link.overflow.enable`，`maxCount = maxVisibleCount || 2`；index===maxCount 替换为 indicator 行并标 `expandMore`，> maxCount `hidden`；`expandLink` 给祖先置 `expanded` 后一次展开 | `NavItem.vue` `overflowInfo`（默认 2、`maxCount < children.length` 才收）、`overflow-row` 渲染、`ctx.onExpandOverflow` → `overflowExpanded[parent.id]` |
| `collapsed` / `collapsed` 事件 | `Nav.tsx` state `collapsed` 初始化 `props.collapsed || false`；componentDidUpdate 同步 props 并在 state 变化时 `dispatchEvent('collapsed', data + {collapsed})`；`Menu` 置 rc-menu mode vertical，一级只显示 icon 或 `label.slice(0,1)`、隐藏 arrow/badge；`Menu/SubMenu` `TooltipWrapper` 悬浮显示 label / 子菜单 | `Nav.vue` `collapsedLocal` + `watch(collapsedLocal)` 派事件（挂载不派发）；`NavItem` `collapsedTop`（一级）只渲染图标/首字，隐藏箭头/badge/extra，hover 打开 `NavPanel`/子菜单浮层，悬浮标签气泡；`collapse` 动作 `args.value` 或缺省取反 |
| `searchable` / `searchConfig` | `Nav.tsx handleSearch`：`matchFunc` 字符串 `str2function('link','keyword')`；默认 `matchSorter([link], keyword, keys label/title/key, CONTAINS) || children.length`；filter 命中 push `{...link, unfolded:true}`，无结果回退原 links；`renderSearchBox`：`mini ?? false`、`enhance ?? false`、`clearable ?? true`、`searchImediately`、`placeholder`；`SearchBox` 默认 `searchImediately=true`（250ms 防抖） | `nav.ts compileNavMatchFunc`（仅 `env.trusted` 编译字符串，函数直接调用）/ `navDefaultMatch` / `navFilterLinks`；`Nav.vue` `filteredLinks.length ? filtered : raw`；搜索框 DOM/CSS 按 `_search-box.scss` 的 160×32、21px 输入、34×31 按钮、14px 图标 |
| `draggable` / `dragOnSameLevel` / `saveOrderApi` | `Nav.tsx handleDragStart/handleDragOver/updateDropIndicator/handleDragEnd/dragUpdate`：拖 dragBar（仅 stacked inline 非折叠）；top/bottom/self；`dragOnSameLevel` 限同父菜单；drop 后 `saveOrder(strip __*)`：`env.fetcher(saveOrderApi, createObject(data,{data:links}), {method:'post'})` 后 `reload()`；无 API 且无 `onOrderChange` 时 `env.alert('NAV saveOrderApi is required!')` | `Nav.vue` drag 文档级捕获事件、`dropIndicator`（top/left/width/height/opacity）、`navMoveLink` 纯函数（不修改原树，子树/同级非法返回克隆）、POST `requestApi(..., {defaultMethod:'post'})` 后 `reload()`，无 API alert；`NavItem` `dragBar` 仅 stacked inline 非折叠可见 |
| `itemActions` / `itemBadge` / `badge` | `Nav.tsx normalizeNavigations` `extra: itemActions ? render('inline', itemActions, {data: createObject(data, link), ...}) : null`；`MenuItem/SubMenu` 外侧 `item-extra`；`<Badge badge={badge && !isCollapsedNode ? {...badge, className: badgeClassName} : null} data={createObject(defaultData, link)}>` | `NavItem` `itemActions`（SchemaRenderer `:extra-data="itemData"`，`linkData` = 父数据 + link schema + label/to/value/active/unfolded/disabled/children）与 `BadgeHost`（`{badge: itemBadge}`）；collapsed 一级隐藏 badge |
| `mode: float` / `panel` | `Menu/index.tsx` `rcMode`: stacked float/panel → `vertical-left`，`disableOpen=true`；`renderMenuContent` 子树 `mode==='panel' ? <PanelMenu {...item}/> : renderMenuContent(...)`；`PanelMenu.tsx`：有第三级 → `panel-group` 每子项 min-width 120/padding 12、header border-bottom #e8e8e8 margin-bottom 10，无第三级 → `panel-list`；`_menu.scss` popup bg Layout-light-backgroundColor/border Form-select-outer-borderColor/radius2/三层阴影 | `Nav.vue mode` 保留 panel/float（即使 stacked:false）；`NavItem` 所有 float/panel/横向/折叠/浮层内子菜单统一 `VamisOverlay` 浮层；`NavPanel.vue` 两级结构（group/list）与 CSS `.vamis-nav__panel-*`；popup min-width `max(162, triggerWidth)`（对应 rc-menu 宽） |
| URL active / `activeOn` | `Nav.tsx normalizeConfig isActive`：disabled 不亮；显式 `active` 优先（mount 时），`activeOn` 对 data/location 取或；否则 `link.to` 命中 `env.isCurrentUrl(filter(to), link)`；`depth === level` 时 `findTree(children, child.to 命中)`；`normalizeLink` 补 `?`/`#` 与相对路径；`isCurrentUrl` query 子集匹配 | `nav.ts normalizeNavLink` / `navIsCurrentUrl`（pathname + query 子集）；`mapLink` 记录 `urlActive`、`active` 优先级、`level` 边界用 raw descendants 的 `rawHasUrlTarget`；`activeOn` 对 data 与 location (`pathname/search/hash/...`) 二次求值；`deepActive` 展开父链 |
| `disabledTip` | `Menu/MenuItem.tsx` `TooltipWrapper tooltip={disabled ? disabledTip : showToolTip ? label : ''}`；`_menu.scss` `.Nav-Menu-item-tooltip` font-size Layout-tooltip-fontSize / border / 三层阴影 | `NavItem` `tipText`（disabled → disabledTip；折叠一级 → label）+ `VamisTooltipLayer`（`vamis-nav__tooltip` 覆盖 12px / 8×12 / 18 行高；无 popup 时展示）；`title` 仍为 label |
| `label` Schema / `expandIcon` | `Nav.tsx` `label` 非 string → `render('inline', link.label)`；`expandIcon` 字符串或 Schema；`expandPosition: after` → `expandBefore=false`；图标为 URL 用 img，否则 class；`Nav-Menu-inline.expand-before` `flex-direction: row-reverse` | `nav.ts` `labelSchema`；`NavItem` `labelNodes` SchemaRenderer；`expandIcon` Schema / Vamis chrome 字形（`NavGlyph`）/ `IconMark`；`arrowAfter` 规则；inline 前 / 横向与垂直 after 行尾 / 5px/10px 间距 |
| `Nav` 根样式 | `_nav.scss` `.Nav` position relative / cursor pointer / background Layout-light-backgroundColor / font-size 14 / line-height 40（horizontal 50）/ min-height 10；`.Nav--searchable` flex；`_menu.scss` horizontal `border:none`；item/link padding 0 16；hover = item-active 文字主色 | `styles.css` `.vamis-nav`（`--page-main-bg` 同 Page 底、line-height 40/50、position relative）；`--nav-*` 局部 token；`background-color: var(--page-main-bg)`；hover 文字 `--primary` 无底色；horizontal 去底边 |

## 2. 改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/utils/nav.ts` | `navNormalizeLink` / `navIsCurrentUrl` / URL·activeOn·level 边界 active、`path/parentId/urlActive/labelSchema`、`compileNavMatchFunc` / `navDefaultMatch` / `navFilterLinks`、`navOverflowVisibleCount`、`navMoveLink` |
| `packages/vamis/src/renderers/Nav.vue` | 数据源/搜索/是否可搜索、overflow 测量（popup/swipe）、浮层 open/chain 管理器、draggable/saveOrderApi、事件/动作（含 collapsed/collapse）、`updateItems` valueField、`NavContext` provide |
| `packages/vamis/src/renderers/nav/NavItem.vue` | 递归项渲染、inline/popup 分支、项收纳行、arrow/icon/extra/badge、disabledTip/折叠气泡、拖拽 handle、浮层 min-width |
| `packages/vamis/src/renderers/nav/NavPanel.vue` | panel 浮层（group/list 两级） |
| `packages/vamis/src/renderers/nav/NavGlyph.vue` / `context.ts` | Vamis chrome 图标映射 / 递归共享契约 |
| `packages/vamis-ui/src/styles.css` | Nav 全量 token 化样式：菜单/项/hover/active、arrow 方向与位置、searchbox、popup/panel、tooltip、drag、swipe、collapsed、badge/extra 适配 |
| `packages/vamis-ui/src/helpers-width.css` | `.w-md` / `w-40` 160/240px 及布局槽位 `.vamis-node.w-*` 覆盖（Amis `w-md` 240 / `w-40` 160） |
| `packages/vamis-core/__tests__/nav.test.ts` | 12→25 条：URL active/activeOn/level 后代、search 默认/过滤/trusted、visibleCount、moveLink 非法/移动 |
| `packages/vamis-sdk/__tests__/nav-ui.test.ts` | 5→12 条：overflow 项收纳展开、collapsed/collapse 事件、search matchFunc、itemBadge/itemActions、disabledTip、URL active、panel 浮层 |
| `packages/vamis-sdk/__tests__/type-alias-registration-ui.test.ts` | navigation 别名测试按新浮层行为断言子项 |
| `website/src/components/nav.md` | 95% banner；基本/多层级/横排示例对齐 Amis 字段（URL 差异记录）；补响应式收纳 3 例、项收纳、搜索/折叠/悬浮/面板/更多操作文案与属性表；差异表 |
| `docs/design/component/functional/nav.md` | 65%→95% 进度；契约/架构/样式/缺口/验收清单/后续 |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | nav 65%→95%、≥80 75→76、依赖行 95、浮层回归表 `nav` 已核、最近核对 nav 段 |
| `docs/superpowers/specs/2026-10-24-sdk-compare-report.md` | `pnpm compare --page nav` 桌面 / 移动自动报告（23/23，P0 0） |
| `CONTEXT.md` | 最近交付 / 后续计划各一条 |
| 本文件 | 验证规格、差异表与证据索引 |

## 3. 双站浏览器实测

工具：Playwright Chromium headless（`createRequire` 从 `packages/vamis-sdk` 解析）。真实打开 Amis 文档站 `http://127.0.0.1:8888/zh-CN/components/nav` 与 Vamis 文档站 `http://127.0.0.1:5173/components/nav`；同一示例索引 / 同 schema / 同数据 / 同交互状态。

配置矩阵：
- `desktop-light`：1350×1000；Amis `amis-theme=cxd`，Vamis `vamis-theme=light`。
- `desktop-dark`：1350×1000；Amis `amis-theme=dark`（`dark-` 前缀），Vamis `vamis-theme=dark`（`html.dark`）。
- `mobile-light` / `mobile-dark`：文档移动视图（Amis `amis-viewMode=mobile` → 365×490 iframe `mobile-frame`；Vamis `vamis-doc-viewport=mobile` → 375×812 单例 `doc-play__mobile-frame`）。

采集脚本（均在 `.gstack/nav-verify-2026-12-23/`）：
- `compare-layout.mjs` / `compare-layout.mjs --dark`：桌面 14 个代表例（0,1,2,3,4,5,6,9,10,11,12,13,14,19）逐例提取 nav/menu/item/label/arrow/icon/extra/badge/search 的 boundingBox 与计算样式，输出 `metrics/layout-{light,dark}.json` 与 diff 文本。
- `final-shots-desktop.mjs`：双站桌面浅/深 14 例逐例 `Preview` 截图（56 张）。
- `metrics-mobile.mjs [--dark]`：双站移动 9 例（0,2,3,5,6,9,11,13,19）iframe 截图 + `layout-mobile-{light,dark}.json`。
- `final-interactions.mjs` / `compare-interactions.mjs`：桌面 light 8 态 + dark 2 态（panel hover、float 嵌套、collapsed、overflow 嵌套 + Nav11、disabledTip、search 2-1、swipe 滚动后、项收纳展开）双站截图与 `metrics/interactions.json`。
- `final-asserts.mjs`：行为级断言（overflow 宽度变化 / maxVisibleCount、项收纳点击、搜索过滤 + clear、panel/float/collapsed popup 尺寸、swipe 箭头 + wheel、drag/saveOrderApi、URL active）→ `metrics/final-asserts.json`。

## 4. 实测结果

### 4.1 布局 / 盒模型 / 计算样式（桌面浅色）

以下坐标均为相对 Nav 根的 CSS px（已扣 host preview 边缘差）：

| 项 | Amis 6.13.0 | Vamis | 结论 |
|---|---|---|---|
| 基本竖排（#1） | nav 240×160，item 240×40，icon 起始 x16（fa 12.25 + mr 8 → label x36.25），label 14/-/400 | 同 240×160 / 240×40；icon x16 12.25，label x36.25，14/400 | 文本起点 / 宽度 / 行高一致；icon 包装盒差见差异表 |
| 横排（#3） | item Nav1 宽 88.56、其余 68.31；带子项 87.31（label 36.31 + 5 + arrow 9 + 5 + padding 32） | 逐项同宽 88.56 / 68.31 / 87.31 | 宽逐项一致；行高 51.38→50 见差异表 |
| 折叠（#14） | 菜单 60 宽，图标行 40 高，首字行 41 高；icon x23 14×16；首字 16px/600，容器 60 | 菜单 60 宽；图标 x23 14×16；首字 16px/500，容器 60；行高固定 40 | 宽度/中心一致；1px 行高与字重 500 见差异表 |
| 折叠浮层 | 162×82；bg #fff，border 1px #f2f3f5，radius 2，三层阴影；项 40 高 | 162×82；同色/边/圆角/阴影；项 40 高 | 等（Amis 内 link 按内容宽，Vamis link 铺满，但文本 x 相对 popup +17 一致） |
| 横向 float 浮层（#11） | 200×82；弹出层宽=触发项行宽 200 | 200×82（`min-width: max(162, triggerWidth)`） | 等 |
| 横向 overflow 浮层（#4） | 162×82；items 行高 40 | 162×82；items 行高 40 | 等 |
| panel 浮层（#12） | popup 282×157，wrapper 280×155 padding 12，groupItem 120×131，header 120×41 + 1px 底边 + margin 10，panel item 行高 40，两列 gap 16 | 282×157 / 280×155 / 120×131 / header 120×41 / item 40 / gap 16 | 逐项一致（修复 header `--fill-8` 未定义 → `colors-neutral-fill-8` 后由 156→157） |
| 搜索框（#20） | 160×32；input x9 y5.5 116×21；btn 34×31 padding 5×10；svg 14×14 @ x135 | 160×32；input x9 y5.5 116×21；btn 34×31；svg 14×14 @ x135 | 一致（搜索图标 y 9 vs 8.5 0.5px 行盒舍入） |
| disabledTip 气泡（#15） | 86×36，12px，body padding 8×12，border 1px #f2f3f5，radius 4 | 86×36，12px，8×12，同 border/radius；阴影 1px 扩散差 | 尺寸/颜色/字号一致；阴影见差异表 |
| hover 项（#1 Nav2） | label rgb(36,104,242)，row/link bg transparent | 同 | 一致（已移除旧 fill-9 底色） |
| swipe 箭头（#6） | 16×50，左右 margin 16，初始 left 带 `--disabled` 但 SVG 仍深色、cursor pointer；右箭头可点滚动 | 16×50，margin 16，SVG 12×12，颜色深色/cursor pointer；点击滚动 678px，再点回 0；wheel 生效 | 视觉一致（对齐 Amis `--disabled` 仅 iconfont 规则） |
| 拖拽条 / 操作区（#10） | dragBar 14×40 @ x0，色 #84878c（hidden→hover 显示）；itemActions cloud 17.5 + ellipsis 12.25，内容起 x114.25/131.75，整体右缘 x144.25（li padding 16） | dragBar 14×40 @ x0，色 #84878c；cloud 17.5 + ellipsis 12.25，内容起 x114.25/131.75，右缘 x144.25（extra padding 16） | 内容起止 / 尺寸 / 颜色一致；包装盒宽度差见差异表 |
| 角标（#1 ribbon） | 红/绿色带像素 bbox x12..32 y53..73 / y93..113（相对 preview，含 host 1px） | x13..33 y53..73 / y93..113（host +1px） | 可见色带逐像素同尺寸/位置；Badge wrapper 盒不同见差异表 |
| 深色 | nav bg rgb(7,13,20)，主色 rgb(22,119,255)，border rgb(92,96,102) | nav bg rgb(18,26,37)，primary rgb(36,104,242)，border rgb(70,83,106) | 均为全局深色 token 差（与 Tabs 等同源）；无硬编码浅色残留 |
| 375px 移动 | Amis iframe 365×490 → Nav 内容宽 333；Vamis 375×812 → 311 | 文档示例结构一致；响应式收纳按可用宽少显示 1 项（例 #4 为 Nav1-3+… vs Amis Nav1-4+…） | 全局移动 Page 内宽差（16 vs 32 padding）导致；见差异表 |

### 4.2 行为级断言（`metrics/final-asserts.json`）

| 场景 | 结果 |
|---|---|
| 横向 overflow 桌面 1350 | 可见 `Nav 1..Nav 10` + 收纳按钮（11 行）；viewport→900 后 6 项 + 收纳（`Nav 1..Nav 6` + …），ResizeObserver 重算 |
| `maxVisibleCount: 5` + `overflowLabel: 更多` | 可见 `Nav 1..Nav 5` + `更多`（6 项），双击箭头图标来自 `overflowIndicator` |
| 纵向项 overflow | 初始 `Nav 2-1 / Nav 2-2 / …`，点击 overflow 行 → `Nav 2-3 / 2-4 / 2-5` 全展开，overflow 行消失 |
| `searchable` + `matchFunc` | 输入 `2-1`（250ms 防抖）→ `Nav 2 / Nav 2-1 / Nav 2-1-1`（整棵命中保留）；点 clear → 恢复 `Nav 1..Nav 5` |
| panel / float / collapsed 浮层 | panel 282×157；float 200×82；collapsed 162×82，文本 `Nav 2-1 Nav 2-2` |
| swipe | 初始 scrollLeft 0；右箭头 → 678；左箭头 → 0；wheel deltaY 120 → 120 |
| 拖拽 | Nav3 dragstart 携带 data `3`；dragover Nav1 top 生成 drop indicator `top:0 left:16 width:144 height:2`；drop 后顺序 `Nav 3 / Nav 1 / Nav 2`；POST `http://127.0.0.1:5173/api/options/nav` body `data` 顺序 `Nav 3 / Nav 1 / Nav 2`；reload 后回源 `Nav 1 / Nav 2 / Nav 3` |
| URL active | 打开 `/components/nav?to=h2`，横排例 2 的 `Nav 2` 自动 is-active |
| 浮层 hover / focus / 关闭 | `compare-interactions.mjs` / `final-interactions.mjs`：panel hover 正常关/开；嵌套 float、overflow→Nav11 浮层、collapsed 子菜单、disabledTip（86×36）、搜索 2-1、swipe 截图均落盘 |

## 5. 自动化与对照

- `pnpm typecheck`：**0**。
- 测试（最终）：formula **185**、core **1257 项（1256 通过、1 既有失败）**、editor **23**、sdk **746** 全通过；合计 **2211 项 / 2210 通过**。唯一失败为既有 `spec-layout.test.ts` `GLOBAL_SPECS` 白名单：HEAD `fd92cb79` 新增 `docs/superpowers/specs/2026-12-23-amis-upstream-3-commits-eval.md` 未登记（与本任务无关；本任务相关 nav core 25 / SDK nav 12 / alias 4 / style / package-boundary 全过）。日志 `core-test-final.log` / `sdk-test-final.log`（formula / editor 见 `pnpm-test-final.log` 前半）。
- `pnpm sdk:build` 通过；`pnpm compare --page nav`（桌面）与 `--mobile`：**21/23 通过、P0 0**，组件 findings 仅余 2 条失败（4 个 prop）：`src-components-nav-17` / `src-components-nav-22` 均为 Amis 侧 `rendered:false` 探针（#18 loaded / #23 updateItems/reset，Amis 文档页按钮未渲染），非 Vamis 差异；日志 `compare-nav-final.log` / `compare-nav-mobile-final.log`。
- 守卫：`package-boundary.test.ts` / `style-system.test.ts` 通过（新增 `NavGlyph.vue` 不落入 chrome-icon 命名守卫；collapsed 字重改 `--fontWeightMd` 无裸 600）。

## 6. 差异表（含 Amis 源码依据）

1. **横排行高 51.375 vs 50**：Amis `_menu.scss` `.Nav-Menu-horizontal` 用 inline-block + `line-height:50px` 行盒撑出 1.375px；Vamis 用 flex 行高 50。横向项宽 / 左右位置 / 文字 x 逐项相等；文字视觉中心差 1.38px。保留 50（既有 Vamis 设计口径）。
2. **文本 label 盒高**：Vamis link 用 flex + `line-height` 40/50（对齐 Amis link 行高计算值），label 作为 flex item 高度=40/50；Amis label 为 inline span 高 16/19。文字起点 x 与中心一致；仅不可见盒高差。
3. **折叠首字行高 41 vs 40 & 字重 600 vs 500**：Amis inline span 16px 在 40px line-height 下撑出 41px 行；Vamis 固定 40。Vamis 标尺只允许 400/500/700，取 `--fontWeightMd`(500)；Amis `.Nav-Menu-item-label-collapsed` 为 600。视觉差异 < 1px 高度与轻微字重。
4. **preview host 边框**：Amis `Playgroud-preview` 无 1px 边框（内容宽 788），Vamis `doc-play__preview` 1px border（宽 786 → nav 762 vs 764）；所有坐标差 1px 是 host 不从组件。
5. **移动内宽**：Vamis 375 iframe 但 Page body 左右 padding 全局更宽 → nav 内容 311 vs Amis 333；响应式收纳按实际宽度少显示 1 项（#4 / #11）。属全局移动布局差（Tabs 验证同源），非 Nav 规则。
6. **深色色值**：Vamis dark tokens（`--page-main-bg` #121a25 / `--colors-neutral-fill-9` #465366 / `--primary` #2468f2）与 Amis dark（#070d14 / #5c6066 / #1677ff）不同；结构与透明度一致，无浅色硬编码。遵循全局主题 token，不在 Nav 单改。
7. **DOM/包装盒**：Amis 每项外包 `ul.Nav-Menu-item-tooltip-wrap`、Badge 盖在内层 `x16 w208 overflow:hidden`，Vamis 递归 `li > item-wrap`、Badge 包整项 `x0 w240` 但 ribbon 裁剪盒 21.97 与 Amis 一致；`item-extra` 盒宽含 padding（Vamis 45.75 vs 29.75）但图标内容 x 114.25/131.75 与右缘 144.25 一致。均不影响像素可见结果（角标红/绿 bbox 已逐像素核）。
8. **icon wrapper 盒**：Amis `.Nav-Menu-item-icon` 把 `mr-2` 放内部（盒宽 = 字形 + 8，20.25/14），Vamis margin 在 wrapper 外（12.25+8）；label 起始 x 完全一致。
9. **tooltip 阴影**：Amis 阴影 `0 4px 6px` spread 0/…；Vamis 全局 `--tooltip-shadow` 为 `0 4px 6px 1px`（1px spread），其余 border/radius/padding/字号/盒 86×36 一致。属全局共享 tooltip token。
10. **hidden item DOM**：Amis rc-overflow 保留被收纳项在 DOM（离线 count 12/9）；Vamis 只渲染可见项（11/4）；可见结果（10+… / 4+…）一致，仅 probe 计数差。
11. **远程 source value 不自动 jump**：Amis `afterLoad` `env.jumpTo(filter(response.value))`；Vamis 不跳（文档预览不整页刷新），既有约定。
12. **父项点击**：Amis `SubMenu` title 的 `to` 在部分路径触发 jump；Vamis 父项只展开/收起/开浮层；文档已有差异记录。
13. **未消费字段**：`overflow.itemWidth`（Amis 仅透传 rc-overflow，文档示例未用）、`themeColor`（Amis Nav schema 未在文档属性表公开；Vamis 走宿主主题 token）、`overflow.style` 只作用于列表（Amis `insertStyle` 额外注入 popup；Vamis 用 `popupClassName` 透传）、`themeCss` 归全局任务。
14. **对照 2 条失败**：`src-components-nav-17`（Nav #18 loaded）与 `src-components-nav-22`（Nav #23 updateItems/reset）为 Amis 侧 `rendered:false` 探针噪声（Amis 文档页该示例未渲染 / 按钮未定位），Vamis 侧真实渲染且与源码行为一致。

## 7. 证据索引

- 桌面截图（浅/深 × 双站 × 14 例）：`.gstack/nav-verify-2026-12-23/shots/final-desktop-{light,dark}-{amis,vamis}-ex-{0,1,2,3,4,5,6,9,10,11,12,13,14,19}.png`（56 张）
- 交互态截图（panel / float 嵌套 / collapsed / overflow 嵌套 / disabledTip / search / swipe / 项收纳 / 暗色 panel+tooltip）：`shots/final-{light,dark}-{amis,vamis}-*.png`（20 张）
- 移动截图（浅/深 × 双站 × 9 例）：`shots/mobile-{light,dark}-{amis,vamis}-ex-*.png`（36 张）
- 计算样式 / 布局：`metrics/layout-{light,dark}.json`、`metrics/layout-{light,dark}-diff.txt`、`metrics/layout-mobile-{light,dark}.json`、`metrics/interactions.json`
- 行为断言：`metrics/final-asserts.json`（运行 `final-asserts.mjs` 生成）
- 日志：`sdk-build-final.log`、`compare-nav-final.log`、`compare-nav-mobile-final.log`、`pnpm-test-final.log`

## 8. 剩余风险 / 后续

- Nav 95%：`themeCss` / wrapperCustomStyle 走全局共享 CustomStyle 任务；`themeColor`、`overflow.itemWidth` 与 popup 的 `style` 注入未消费（见差异 13）。
- 横排 1.375px 行盒差、折叠 1px 行高、字重 600→500 属已知且登记于差异表；若后续全局允许 600 或统一行盒，可再收口。
- 移动 375 内宽差源于全局 Page padding；未改 Nav 去抵消。
- 对照失败仅 Amis 探针噪声，无 P0；若 Amis 恢复示例渲染可再复跑 `pnpm compare --page nav`。
