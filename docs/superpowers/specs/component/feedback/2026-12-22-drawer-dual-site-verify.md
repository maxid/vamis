# Drawer：多级错位递减与 cxd 像素级双站核验

> 日期：2026-12-22 · 任务：`07｜Drawer：多级错位递减与 cxd 像素级收口`（`t-mxuknk6i-e7a9b8`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/drawer`）
> Vamis：`http://127.0.0.1:5173/components/drawer`
> 临时证据（已 gitignore，不入库）：`.gstack/drawer-verify-2026-12-22/`

## 1. 契约核对（源码 + SCSS）

对照：
- `../amis/packages/amis/src/renderers/Drawer.tsx`：`defaultProps.position = 'right'`、`showCloseButton` / `overlay` 默认 `true`、`closeOnEsc` / `closeOnOutside` 默认 `false`、`confirm` 默认 `true`、`resizable` 默认 `false`、`buildActions`（默认 `actionType: 'close'` + `confirm`）、`getDrawerStyle`（width 仅 left/right、height 仅 top/bottom）、`handleAction` / `handleSelfClose` / `handleDrawerConfirm` 的 confirm/cancel 派发、`close: true` / `close: name`、`themeCss` 挂点。
- `../amis/packages/amis-ui/src/components/Drawer.tsx`：`Drawer.defaultProps.size = 'md'`（组件 prop 为 `undefined` 时生效；显式 `size: ''` 不吃默认值）；关闭按钮 `<a class="Drawer-close"><Icon icon="close" iconContent="Drawer-close" /></a>`（无 `data-tooltip`）；`getDrawerStyle` 内联宽高；`resizable` 渲染 `.Drawer-resizeCtrl`。
- `../amis/packages/amis-ui/src/components/ModalManager.ts`：`current()` 返回当前挂载的浮层总数，`Modal--Nth` 按打开顺序挂在根上。
- `../amis/packages/amis-ui/scss/components/_drawer.scss`：内容盒、遮罩 0.6、header/footer/body 盒模型、四向边框/阴影/关闭钮偏移、`min-width/height: 120px`、`media-breakpoint-up(sm)`（= `min-width: 576px`）尺寸档，以及 `@for $i from 2 through 6` 每层 `calc(size - (i - 1) * 20px)` 的宽/高递减。
- `../amis/packages/amis-ui/scss/_components.scss`：`--drawer-header-height`、`--drawer-header-fontSize: 14px`、`--drawer-header-fontWeight: 500`、`--drawer-content-padding*: 24px`、`--drawer-size-*`、`--drawer-size-xl-width: 90%`、`--Drawer-header-padding: 16px 24px`、`--Drawer-footer-padding: 12px`、`--Drawer-overlay-bg: rgba(0,0,0,0.6)`、`--Drawer-bg: var(--background)` 等。
- `../amis/packages/amis-ui/scss/components/_button.scss` 与 `_drawer.scss`：footer 按钮默认 `margin-left: 4px`、左右抽屉 right 按钮 `margin-left: 16px; margin-right: 4px`、left 抽屉 `margin-left: 16px`（无右距）；top/bottom 走默认 4px。
- `../amis/docs/zh-CN/components/drawer.md` 20 个 `schema` 示例章节。

| 契约 | Amis 6.13.0 行为 / 计算值 | Vamis 落点 |
|---|---|---|
| 默认尺寸 | 未写 `size` → `Drawer--md`，桌面 500×1000；显式 `size: ''` → 无 size class，`--Drawer-widthBase` 400×1000 | `drawerSize({}) = 'md'`；`drawerSize({ size: '' }) = ''`；CSS 基准 400，`md` 档 500 |
| 尺寸档 / 媒体查询 | xs 200 / sm 300 / md 500 / lg 800 / xl 90%，仅 ≥576px；<576px 四向宽高 100% | 同断点 `@media (min-width: 576px)`；base `width/height: 100%` |
| 自定义宽高 | `width` 仅 left/right、`height` 仅 top/bottom 写内联 style，不写 max | `overlayFrameStyle(..., 'drawer')` 只输出对应方向的内联宽/高；无 `maxWidth/maxHeight` |
| 多级错位 | 全部打开层同时挂在 DOM；第二层起每层宽/高 −20px（2–6 层）；`Modal--Nth` 计数含 Dialog/Drawer | `overlay.state.drawers` 全部 `v-for` 渲染，`level = 打开时 dialogs.length + drawers.length + 1`；CSS `[data-vamis-drawer-level="2..6"]` ditto；每层独立 `data` / `scoped` / 遮罩 |
| header | padding `16px 24px`，1px `line-10` 底边，高 54；title 14/500/21 | `.vamis-drawer-panel [data-slot='sheet-header']` 与 `.vamis-drawer-title` 同值 |
| body | padding `0 24px 24px`，`::before` 高 24，`flex: 1 1 0%`，header 下 54 起、高 889（桌面 default） | `.vamis-drawer-body` 同值；`::before` 24px |
| footer | padding 12，1px `line-10` 顶边，高 57（12+32+1+12）；按钮「取消」「确认」54×32，右抽屉 x 1206/1280、左 x 363/433、上/下 x 1226/1284（桌面 1350） | side 特定 button margin；rects 全等（见 §5） |
| 遮罩 | `rgba(0, 0, 0, 0.6)`，`overlay: false` 不渲染；z 层级在内容下 | `SheetOverlay` + `overlayClass="vamis-drawer-overlay"` 背景 `rgba(0, 0, 0, 0.6)`；`overlay: false` 不渲染 |
| 关闭钮 | 12×16，右/下抽屉 top/right 16，左/上/下 top/right 12；SVG 12×12；无 Tooltip | 自定义 `DialogClose`（`vamis-drawer-close`），`VamisIcon name="close"`，无 `data-tooltip`；位置同值 |
| 边框/阴影/圆角 | 左/右抽屉 `border-right/left: 1px solid line-9`；上/下 `border-bottom/top`；圆角 0；四向 10px 阴影；min 120px | 同值；CSS token `--drawer-*` |
| 关闭语义 | X/Esc/外点/取消动作派发 `cancel`；确认动作派发 `confirm`；`preventDefault` 阻止关闭；`closeOnEsc` / `closeOnOutside` 默认 false | `OverlayHost` / `run.ts` 统一派发抽屉自身 `onEvent`，顶层限定 Esc/外点；已接 |
| 动作后关闭 | `close: true` 关当前顶层，`close: "<name>"` 关指定外层及上层；`actions: []` / 单按钮 / 自定义 | `closeAfterAction` 按栈顶 key 选择 dialog/drawer；`closeById` 按 `id/name`；`overlayFooterActions` 已接 |
| `resizable` | 渲染 `.Drawer-resizeCtrl`（右抽屉 12×24 @ x845,y500）并可拖拽改宽高 | **未接**：不渲染手柄、不可拖拽；文档明确未支持 |
| 表单 body | `type: form` → `mode: horizontal`、`wrapWithPanel: false`、`submitText: undefined` | `overlayEmbedForm` 已接；抽屉内 form 的 `confirm` 自动提交 / `close: false` 仍未接（文档注明） |

### 1.1 本次实现要点

1. **默认 size 与旧文档纠偏**：`drawerSize` 缺省返回 `'md'`（Amis UI `defaultProps.size`），显式 `''`/未知值落 `''`（400px 基准）。原实现及文档把空值/缺省一律写成 400px，和 Amis 6.13 实测（未写 size 的「基本用法」为 500px）不符。默认 md、显式 `''` 400 均用单测 + 双站浏览器实测锁定。
2. **内联尺寸收窄**：`overlayFrameStyle(schema, 'drawer')` 只输出 `width`（left/right）或 `height`（top/bottom），不再写 `maxWidth/maxHeight`，也不再输出 size 对应的内联尺寸；尺寸档、响应式断点、多级递减交由 CSS 变量 + `data-vamis-drawer-*`。
3. **全部层按栈渲染**：`OverlayHost` 由单 `<Sheet>` 改为 `v-for="layer in drawerLayers"`；每层独立 `OverlayScope`、`Sheet`、`SheetContent`、`RowValueHost`、标题/主体/底栏 `layer.data`；`onOverlayFieldChange(layer.key, ...)` 写回本层。`overlay.ts` 为每帧记录 `level`。
4. **多级递减 CSS**：内容根加 `vamis-drawer-panel`、`data-vamis-drawer-side/size/level`；`≥576px` 时按 `data-vamis-drawer-level` 2–6 每级 `calc(size - 20px)` 递减宽/高；`<576px` 铺满视口；同时收口 header/title/body/footer/close/overlay、四向定位边框阴影与 side 特定底栏按钮间距。
5. **关闭钮**：`SheetContent` 不再用默认带 Tooltip 的关闭钮；Drawer 自行渲染 `DialogClose.vamis-drawer-close`（12×16、`VamisIcon close`，无 `data-tooltip`、`outline: none` 去掉自动聚焦下的浏览器蓝色焦点环），与 Amis Drawer 源码一致。`SheetContent` 新增可选 `overlayClass` 透传，供遮罩收口，不影响 Sheet 其他用法。
6. **事件与动作**：`run.ts` 新增 `topOverlay()` 对齐 Amis ModalManager 栈顶判断；`confirm`/`cancel`/`close` 在抽屉上派发自身事件（可 `preventDefault`）；`closeAfterAction` / 顶层判定兼容 Dialog 与 Drawer 混合栈；`OverlayHost` 的 X、Esc、外点关闭也派发 `cancel` 并受 `closeOnEsc` / `closeOnOutside` 约束。
7. **文档与进度**：`website/src/components/drawer.md` 更新 95% banner、默认/显式空 size、方向/尺寸/多级/动作后关闭（`close: true` / 命名关闭）/`actions`（空/单按钮）/resizable 未接/表单边界，并补差异节；`docs/design/component/feedback/drawer.md` 与 TODO / CONTEXT 同步。原「关闭按钮 hover 出关闭提示」不实（Amis 6.13 Drawer 无该 Tooltip），已删并改为实测说明。

## 2. 实现改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/utils/drawer.ts` | `drawerSize` 缺省默认 `md`；新增 `drawerHasHeader`（title truthy/对象判断） |
| `packages/vamis-core/src/utils/dialog.ts` | `overlayFrameStyle` Drawer 分支只输出对应方向显式宽/高，去掉 size 内联与 max 限制 |
| `packages/vamis-core/src/overlay.ts` | `OverlayLayerState` / frame 新增 `level`；`openDialog`/`openDrawer` 记录打开时总层序号 |
| `packages/vamis-core/src/actions/run.ts` | `topOverlay` 栈顶判定；抽屉 confirm/cancel 事件；顶层确认/取消防护；`closeAfterAction` 顶层兼容 |
| `packages/vamis/src/OverlayHost.vue` | 抽屉全层 `v-for` 渲染；`data-vamis-drawer-*`；自定义关闭钮；逐层 data/scoped/change；Esc/外点/X 派发 cancel；移除旧单层逻辑 |
| `packages/vamis-ui/src/ui/sheet/SheetContent.vue` | 新增可选 `overlayClass` 透传给 `SheetOverlay` |
| `packages/vamis-ui/src/styles.css` | `--drawer-*` token（`:root`）+ Drawer cxd 全量规则（默认 md 500/空 400、四向、≥576 档位与 2–6 层每层 −20px、header/title/body/footer/close/overlay、按钮 side 间距） |
| `packages/vamis-core/__tests__/drawer.test.ts` | 更新 size 缺省 md/显式空、drawerSizeClass、`drawerHasHeader`、`overlayFrameStyle` 方向边界 |
| `packages/vamis-core/__tests__/overlay.test.ts` | 断言嵌套抽屉 `level`；OverlayHost 源码挂点更新为 layer key 重挂 |
| `packages/vamis-sdk/__tests__/drawer-ui.test.ts` | 新增 9 条 UI 回归：多层渲染/数据恢复、data 属性/尺寸方向、无 resizable 手柄、关闭钮/遮罩/底栏/actions、X 无 tooltip、ajax `close: true`、name 关外层、confirm/cancel 事件与 preventDefault |
| `website/src/components/drawer.md` | 主路径章节补齐与纠偏、动作后关闭/配置按钮/ resizable 未接说明、属性/事件/动作表与差异节 |
| `docs/design/component/feedback/drawer.md` | 95% 状态、契约/样式/当前状态/验收/后续同步 |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | drawer 88%→95%，深色浮层行改已核，全量顺序行同步，附双站核验摘要（保留并行 WIP 的其它行改动） |
| `docs/superpowers/specs/component/feedback/2026-12-22-drawer-dual-site-verify.md` | 本验证规格 |

> 说明：本工作树同时存在其它任务（Form/FormItem/Combo）的未提交 WIP 改动；本任务只提交上表文件/hunk。为跑 `pnpm typecheck` 在本工作树顺手修了 `Form.vue` 的并行 WIP 一行类型错误（未纳入本任务提交）。

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿：当前工作树 **1986**（formula 185 + core 1152 + editor 8 + sdk 641）；本任务新增/相关：core `drawer.test.ts` 3、`overlay.test.ts` 13、`actions.test.ts` 55；SDK `drawer-ui.test.ts` 9 全过。日志 `.gstack/drawer-verify-2026-12-22/pnpm-test.log`。
- 浏览器行为脚本：`node .gstack/drawer-verify-2026-12-22/behavior-verify.mjs` → **10/10 PASS**（ajax 默认不关/`close:true` 关、`close:name`、confirm/cancel 事件、X→cancel、preventDefault、Esc、外点、overlay:false 外点、form body 默认横排/无面板/无多余提交、showCloseButton:false）。证据 `behavior-report.json`。
- 文档活示例：`node .gstack/drawer-verify-2026-12-22/docs-live-check.mjs` → 20 个 `doc-play` 全部非 loading、`FAILURES []`、`PAGEERRORS 0`；实点方向/尺寸/`close:true`/命名关闭/`actions:[]`/单按钮/confirm/cancel 事件。证据 `docs-live-report.json`。
- 未重跑批处理 `pnpm compare --page drawer`（本任务验收强制项是双站浏览器实测，已完成；且工作树存在并行任务 WIP，避免污染共享 compare 报告）。

## 4. 浏览器双站对比（强制证据）

**工具**：Playwright Chromium headless。

**站点**：Amis 文档站 `http://127.0.0.1:8888/zh-CN/components/drawer` vs Vamis 文档站 `http://127.0.0.1:5173/components/drawer`。
**配置（2×2×2=8 会话）**：
- 桌面 `desktop`：viewport 1350×1000；
- 移动 `mobile`：viewport 375×812（Vamis 为避免共享 iframe 注入限制，固定 `vamis-doc-viewport=desktop` 后 `page.setViewportSize(375,812)`；Amis 在 375 视口下以 `amis-viewMode=pc` 真实渲染后同样缩到 375×812；两边抽屉都是 fixed 覆盖完整 375×812 视口）；
- 浅色：Amis `amis-theme=cxd` / Vamis `vamis-theme=light`；
- 深色：Amis `amis-theme=dark`（class 前缀 `dark-`）/ Vamis `vamis-theme=dark`（`html.dark` + `vamis-theme=dark` 的 CSS 变量）。

**场景（每会话 20 项，同页/同数据/同状态）**：
1. `native-basic`：两站文档原生「基本用法」示例（`弹出`）。
2. 同页注入综合 schema（`verify-final.mjs` 的 `DRAWER_SCHEMA`）到两站首个 playground 后：`default`（默认 500/375）、`empty-size`（显式 `size: ''`）、`left`、`top`、`bottom`、`size-xs`、`size-sm`、`size-lg`、`size-xl`、`custom-width`（width 300）、`custom-height`（bottom height 240）、`width-percent`（50%）、`no-overlay`、`resizable`、`actions-empty`、`actions-one`、`nested-right`（3 层：多级抽屉→开二级→开三级）、`nested-top`（3 层：竖向多级→再顶一层→再顶两层）、`no-close-button`（最后打开、显式关闭钮隐藏）。
3. 采集：每个角色（`content` / `header` / `title` / `body` / `bodyBefore` / `footer` / `close` / `closeSvg` / `overlay` / `buttons` / `resize`）的 bounding box（绝对坐标）、56 项计算样式（盒模型、间距、边框、圆角、字体、颜色、缩进、阴影、字号/字重/行高、flex、溢出、层叠、transition、transform 等）；每层逐一采集（nested 3 层全采）。截图 **152 张**（`shots/<mode>-<theme>-<site>-<scenario>.png`），含全部 8 组配置 × 19 个截图场景。
4. 结果（`.gstack/drawer-verify-2026-12-22/site-compare-report.json` / `site-compare.out`）：`8 sessions`，`rawFailures []`，**1,790 / 1,790 断言通过，failed 0**，比较 **65,192** 个计算样式属性，**UNEXPLAINED = 0**。预期等价分类计数：`zero-width-border-computed 5192`、`button-primitive-skin 1980`、`close-button-flex-centering 1044`、`header-footer-flex-equivalence 828`、`dark-global-token 784`、`wrapperless-panel-equivalence 720`、`mobile-global-font-token 476`、`overlay-implementation-detail 232`、`body-flex-min-height-equivalence 120`、`button-focus-visible-skin 8`（全部有源码依据，见 §5）。

**关键实测数值（Amis = Vamis，除注明）**：

| 场景 | content rect (x,y,w,h) 桌面 / 375 | header / title / body / footer 高 | close rect | 说明 |
|---|---|---|---|---|
| 默认（未写 size） | 桌面 `850,0,500,1000`；375 `0,0,375,812` | `54/21/889/57`（桌面）；`54/21/701/57`（375） | 桌面 `1322,16,12,16`；375 `347,16,12,16` | 默认 md 500，Vamis 旧实现 400 → 已对齐 |
| 显式 `size: ''` | 桌面 `950,0,400,1000`；375 铺满 `0,0,375,812` | 同上 | `1322,16` / `347,16` | 400px 基准 |
| 左 / 顶 / 底 | 左 `0,0,500,1000`；顶 `0,0,1350,500`；底 `0,500,1350,500` | 同上 | 左 `475,12`；顶 `1326,12`；底 `1326,513`（桌面） | 四向边框/阴影/偏移一致 |
| xs / sm / lg / xl | 桌面 `200/300/800/1215` 宽，x 对齐；375 均 `0,0,375,812` | 同上 | 同 | `xl=90%`；<576 全铺满 |
| 自定义 width/height | `width 300` → x=1050 w=300；`bottom height 240` → y=760 h=240；`width 50%` → 桌面 675、375 187.5 | 同上 | 同 | width 只左右、height 只上下；内联不加 max |
| 嵌套右（3 层） | 桌面宽 **500 / 480 / 460**，x **850 / 870 / 890**；375 均宽 375 | 同上 | 各层同规则 | 逐层 −20px 与 Amis `Modal--Nth` 一致；3 overlay |
| 嵌套顶（3 层） | 桌面高 **500 / 480 / 460**，y 0；375 均高 812 | 同上 | 各层 top/right 12 | 竖向递减一致；3 overlay |
| overlay | 不显示时 `overlayCount 0`；默认 `rgba(0,0,0,0.6)` | — | — | `overlay:false` 两站都 0 |
| footer 按钮 | 右抽屉桌面 x 1206/1280；左 x 363/433；顶/底 x 1226/1284；375 右 x 255/329；按钮 54×32 | — | — | 两站 rect 全等；Vamis 仅 Button 内部 padding/skin 差 |
| 关闭钮 SVG | 桌面 `1322,18,12,12`；375 `347,18,12,12` | — | — | y=18 与 Amis 相等（`VamisIcon close` + flex 定位） |
| body `::before` | `24px` 两站各配置 | — | — | 内容起点 54+24=78 |
| actions `[]` / 单按钮 | 无 footer / 只 1 个 `OK` 按钮 | — | — | 两站一致 |
| `resizable:true` | Amis 有 `.Drawer-resizeCtrl` 12×24 @845,500；Vamis 无 | — | — | 已文档化的已知未接差异，UI 测试明确断言 Vamis 不渲染假手柄 |

**截图证据**：
- 桌面浅色：`.gstack/drawer-verify-2026-12-22/shots/desktop-light-{amis,vamis}-*.png`（如 `default`、`left`、`top`、`bottom`、`nested-right-3`、`native-basic`）
- 桌面深色：`.gstack/.../shots/desktop-dark-{amis,vamis}-*.png`
- 375 浅 / 深：`.gstack/.../shots/mobile-{light,dark}-{amis,vamis}-*.png`
- 截图在等待 720ms（Amis `Transition timeout=500ms` 的 entered 与 Vamis 200ms 动画/首帧 Spinner 消失后）采集，避免 Amis `Drawer-body` 首帧 Spinner 占位误判；首轮 320ms 截图见 Amis spinner，已重采覆盖。

## 5. 与 Amis 的差异表（实测，均有源码依据）

| # | 项 | Amis 6.13.0 计算值 / 行为 | Vamis | 源码依据 / 归属 | 处理 |
|---|---|---|---|---|---|
| 1 | 默认 `size` 文档口径 | 未写 `size` 的「基本用法」/注入示例实际渲染 `Drawer--md` 500px；显式 `size: ''` 才 400px | 改后同 Amis（缺省 md 500，显式空串 400）；旧 Vamis 为缺省 400 | Amis `amis-ui/src/components/Drawer.tsx defaultProps.size='md'` + `_drawer.scss --Drawer-widthBase`；Vamis `drawerSize`/`_drawer` CSS | 已修；属性表/验证规格注明 |
| 2 | 深色全局面板 / 边线色阶 | 内容与 header 底 `rgb(7,13,20)`（`#070d14`）；左/右边线 `rgb(48,54,64)`（`#303640`）；header/footer 分隔线 `rgb(21,28,38)`（`#151c26`）；文字 `rgb(247,248,250)` | 内容/header 底 `rgb(24,34,48)`（`#182230`）；左右边线 `rgb(51,65,85)`（`#334155`）；header/footer 分隔线 `rgb(32,43,58)`（`#202b3a`）；文字 `rgb(247,248,250)` | Amis dark-variables：`fill-11 #070d14` / `line-9 #303640` / `line-10 #151c26`；Vamis `themes.css` dark 档 `fill-11 #182230` / `line-9 #334155` / `line-10 #202b3a`，`styles.css --drawer-bg: var(--card)` / `--drawer-border-color: line-9` / header/footer line-10 | 不改；既有全局深色主题策略差（与 Panel/Cards 同口径），列入验证差异，Dark 对比归类 `dark-global-token` |
| 3 | 375px 全局根字号 / 行高 | Drawer 内容层继承移动端 `16px / 24px`（body/header/footer 计算字号 16/24）；title 仍为 `14/500/21`，close 14，按钮 14 | 根 / header / body / footer 为 `14px / 21px`；title `14/500/21`、close 14、按钮 14 | Amis `_properties.scss` 移动 `--fontSizeBase: 16px; --lineHeightBase: 24px`；Vamis `.vamis-root` / `:root --fontSizeBase: 14px` / `--lineHeightBase: 1.5` 既有移动 typography token；组件盒模型未依赖它（header 54/footer 57/body 高全等） | 不改；记录为 `mobile-global-font-token`，非 Drawer CSS 缺口 |
| 4 | Button 原语皮肤 | `display:flex`；padding `4px 12px`；`min-width/height:auto`；`gap:normal`；`box-shadow: 0 0 0 0 transparent`；transition `color .2s ease-in-out…`；`vertical-align:middle` | `display:inline-flex`；padding `0 12px`；`min-width/height:0px`；`gap:4px`；`box-shadow:none`；transition `.15s cubic-bezier`；`vertical-align:baseline`；按钮 rect 54×32、字重/文字色/主次色一致 | Amis `_button.scss` / Button 原语 vs Vamis `buttonVariants`（既有全局组件差，非 Drawer） | 不改；记录 `button-primitive-skin`；Drawer 底栏 rect/间距已对齐 |
| 5 | Button focus-visible 皮肤 | `showCloseButton:false` 抽屉自动聚焦首个按钮时，取消按钮边框仍 `rgb(232,233,235)` | 同场景取消按钮 `focus-visible` 边框 `rgb(36,104,242)`（ring/brand-5），`gap`/`padding` 同 #4 | Vamis `buttonVariants` 基类 `focus-visible:border-ring` + `--ring: var(--colors-brand-5)`；Amis `_button.scss` focus 规则不同 | 不改；记录 `button-focus-visible-skin`（全局 Button 原语） |
| 6 | 零宽边框 / 控件边框计算值 | Tailwind 未参与：`border-style:none`，零宽边颜色常为 currentColor | Tailwind preflight 令所有元素 `border-style:solid; border-color:var(--border)`，宽 0 不绘制（如 header 左右、body 四周、overlay 四周） | Vamis 全局 Tailwind preflight vs Amis `_normalize.scss`；两边可绘制边宽/颜色（1px line-9/line-10）完全相等 | 不改；记录 `zero-width-border-computed`（仅不可见计算值） |
| 7 | 无根包裹层结构等价 | `.Drawer` fixed 全屏根 + `.Drawer-content` absolute（z2）；header `display:block`（computed flex-direction row）；content gap normal；body `min-height:auto`；overlay z1；close `<a>` block + inline svg | `[data-vamis-overlay='drawer']` 即 fixed 面板（z1400）；header/footer gap 0；body `min-h-0`（min-height 0px）；overlay z1400；close `<button>` flex + block svg | 无根包裹的 Vamis 浮层实现；所有可见 rect、可见边线、阴影、字体、颜色、层叠顺序实测相等（`wrapperless-panel-equivalence` 等分类） | 不改；记录等价项；截图/矩形/可见样式零差 |
| 8 | 关闭字形来源与焦点环 | 运行时 `<a class="Drawer-close"><div class="Drawer-close icon"><svg icon-close polygon>`；12×12，currentColor；无 `data-tooltip`；`<a>` 不可聚焦所以无焦点环 | `<button class="vamis-drawer-close" aria-label="关闭">` + `VamisIcon name="close"`（`icons/close.svg` path `m13.5...`）；12×12，currentColor；无 `data-tooltip`；`outline: none`（reka 打开时自动聚焦关闭钮，避免浏览器默认 1px 蓝色 outline） | Amis `_components.scss --drawer-header-icon-icon` / `Drawer.tsx Icon icon="close" iconContent="Drawer-close"`；Vamis `vamis-icons.ts` `icons/close.svg`。坐标为 (1322,18)/(347,18)，两站截图字形一致；焦点环在 `quick-outline-fixed.png` 复核为 `none` | 已修（outline none）；记录图标字形路径来源；无 Tooltip 已对齐 |
| 9 | `resizable` | `resizable:true` 渲染 `.Drawer-resizeCtrl` 12×24 @ x845 y500（右抽屉桌面）并可拖拽改宽高 | **未接**：无手柄、不可拖拽；文档明确标注 | Amis `Drawer.tsx renderResizeCtrl` / `_drawer.scss`；Vamis 未实现，列入 TODO 缺口 | 不伪造；`drawer-ui.test.ts` 断言无手柄；文档不提供拖拽活示例；保留 95% |
| 10 | `themeCss` / `wrapperCustomStyle` / `className` 区域类 | Amis `Drawer.tsx` 通过 `setThemeClassName` / `CustomStyle` 支持 `drawerClassName` 等 8 个挂点及 `themeCss` | 浮层 Drawer 不经过 `SchemaRenderer` 皮肤管道，未接 `themeCss` / `wrapperCustomStyle` / `className` / `headerClassName` / `bodyClassName` / `footerClassName` | Vamis `OverlayHost` 直接消费 schema、未调 `useCustomStyle`；Drawer 属性表未列这些字段，`themeCss` 为全局共享管道（9 个受管组件）范围 | 如实列为缺口，不声称支持；本次只做 cxd 像素对齐与深浅色主题 token 实测 |
| 11 | 抽屉内表单确认 / `close:false` | `confirm` 动作会尝试由子表单处理提交与校验；`close:false` 表单保存后保持抽屉 | `confirm` 动作仅派发 `confirm` 事件并关闭当前层；body form 默认横排、无面板、无默认提交，不自动校验提交；`close:false` 未接 | Amis `Drawer.tsx tryChildrenToHandle` / `DrawerAction`；Vamis `run.ts` / `overlayEmbedForm`；设计文档明确未接项 | 如实写入文档与验证；不把表单提交写成支持 |
| 12 | 多级宽度递减 | 2–6 层每层 −20px；第 1 层按 size 档或空串 baseline；`Modal--Nth` 按当前打开总层（含 Dialog） | 同公式；仅作用于 `data-vamis-drawer-level` 2..6，≥576px；每层 `level` 在打开时记录（含 Dialog 混合栈） | Amis `_drawer.scss` `@for $i from 2 through 6` + `ModalManager.current()`；Vamis `overlay.ts level` + `styles.css` calc | 已修；桌面右 [500,480,460]、上 [500,480,460]，375 铺满 [375,375,375]/[812,812,812] 双站全等 |

## 6. 剩余缺口 / 后续

- **resizable 未接**：无 `.Drawer-resizeCtrl` 手柄与拖拽逻辑；按 Amis 需补 `resizeMouseDown/bindResize/removeResize` 等价交互、maxWH(min 120px) 与 `onDragging` 禁用态。
- **抽屉内 form 确认提交**：`confirm` 只派发事件并关层，不提交 form API；`close:false` 表单保持未接。
- **浮层 Drawer 皮肤扩展**：`className` / `headerClassName` / `bodyClassName` / `footerClassName` / `themeCss` / `wrapperCustomStyle` 未接（`OverlayHost` 非 SchemaRenderer 皮肤管道）。
- **全局主题差**：深色 `fill-11/line-9/line-10` 色阶、375px 根字号/行高、Button 原语/focus-visible 皮肤属于全局 token / 原语差，已在 §5 记录，不在 Drawer 单组件内私改。
- 因此 Drawer 进度为 **95%**，不标 100%。

## 7. 复跑方式

```bash
# 前置：Amis 文档站 8888（../amis 或 ../amis-r）与 Vamis 5173（pnpm dev）已启动
pnpm typecheck
pnpm --filter @vamis/core exec vitest run __tests__/drawer.test.ts __tests__/overlay.test.ts __tests__/actions.test.ts
pnpm --filter @vamis/sdk exec vitest run __tests__/drawer-ui.test.ts
pnpm test
node .gstack/drawer-verify-2026-12-22/verify-final.mjs   # 8 会话双站采集，写 site-raw.json + shots/152
node .gstack/drawer-verify-2026-12-22/site-compare.mjs   # 1790 断言 + 分类，写 site-compare-report.json
node .gstack/drawer-verify-2026-12-22/behavior-verify.mjs
node .gstack/drawer-verify-2026-12-22/docs-live-check.mjs
```

证据文件（均 `.gstack/drawer-verify-2026-12-22/`，不入库）：`verify-final.out`、`site-raw.json`、`site-compare-report.json`、`site-compare.out`、`shots/`（152 PNG）、`behavior-report.json`、`behavior-verify.out`、`docs-live-report.json`、`docs-live-check.out`、`pnpm-test.log`。
