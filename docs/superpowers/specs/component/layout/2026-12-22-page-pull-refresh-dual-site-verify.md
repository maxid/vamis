# Page 移动端 pullRefresh：契约核对与双站实测

> 日期：2026-12-22 · 任务：`12｜Page：补齐移动端 pullRefresh`（`t-mxuknwjv-0u1zlx`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/page`）
> Vamis：`http://127.0.0.1:5173/components/page`
> 证据目录（不入库）：`.gstack/page-pullrefresh-verify-2026-12-22/`

## 1. 契约核对（Amis Page + PullRefresh 源码）

对照 `../amis/packages/amis/src/renderers/Page.tsx`、`packages/amis-ui/src/components/PullRefresh.tsx`、`packages/amis-ui/src/hooks/use-touch.ts`、`use-on-screen.ts`、`packages/amis-ui/scss/components/_pull-refresh.scss`、`_page.scss` 与 `../amis/docs/zh-CN/components/page.md`。

| 契约点 | Amis 6.13.0 行为（源码） | Vamis 落点 |
|---|---|---|
| 开关 / 默认 | `Page.defaultProps.pullRefresh = { disabled: true }`；`mobileUI && pullRefresh && !pullRefresh.disabled` 才把 `pageContent` 包进 `PullRefresh`；桌面/默认禁用不渲染包裹层 | `resolvePullRefreshConfig` / `pullRefreshEnabled`（core）；`Page.vue` 按 `mobileUI`（schema `mobileUI` > `env.mobileUI`；`useMobileUI:false` 关闭）条件包 `PullRefresh`，禁用用功能组件透传 slot 不增 DOM |
| DOM 结构 | `.Page > .PullRefresh > .PullRefresh-wrap > (.PullRefresh-header + .Page-content)`；`direction: 'up'` 时 footer 在内容后；Page 根 `.Page--withSidebar > .PullRefresh { width:0; flex-grow:1 }` | `.vamis-page > .vamis-pull-refresh > .vamis-pull-refresh__wrap > (.vamis-pull-refresh__header + .vamis-page__content)`；同 `.vamis-page--with-sidebar > .vamis-pull-refresh` 规则 |
| 手势阈值 / ease | `useTouch`：10px 才定方向，方向首次确定后本次手势锁定；`ease`：≤28 原值、28–56 半衰、>56 四分之一衰，`Math.round`；touchstart 时 `offsetY===0` 才重新取起点 | `pullRefreshDirection` / `pullRefreshEase` 纯函数；`PullRefresh.vue` 按同一事件顺序（start / move / end / cancel）与 stopPropagation |
| 状态机 | `setStatus(distance, loading?)`：loading 优先；0→normal；`abs(distance) < 28`→pulling；否则 loosing；方向向下 `deltaY>0`，向上 `deltaY<0` 取负 distance | `pullRefreshStatus`；Vue 直接更新 `offsetY` + `status`，`transform: translate3d(0, offsetY, 0)`，向下方向额外 `touch-action: none` |
| 释放 | `status === 'loosing'` 时：`loadingDuration` 真→`setStatus(28, true)` 否则 `setStatus(0)`，且**总是**调用 `onRefresh`；非 loosing 归零不刷新 | 同逻辑；`emit('refresh')` 调 `Page.handleRefresh()` |
| 文案 | `refreshText.x = contentText?.x ?? __('pullRefresh.x')`；Page schema 顶层 `pullingText`/`loosingText` 被透传但 6.13.0 `PullRefresh` 不读；`getStatusText` 顺序：`props.loading`→loadingText、`completed`→completedText、否则 `statusText` | `pullRefreshTexts` 只读 `contentText`；`pullRefreshDisplayText` 同顺序；zh-CN/en-US 文案进 core locale |
| loading / Spinner / success | 仅 `props.loading` 为真且 `showIcon` 时显示 `<Spinner size="sm" icon={iconType} className="PullRefresh-spinner">`（`iconType` 默认 `loading-outline`）；`props.loading` 由 `true → false` 时 `loadSuccess()`：`successDuration` 假→归零，真→`status='success'` 后延时归零；Page 自身 `reload()` 的 loading 是 Page body 的 `Spinner overlay` | `showIcon && loading` 显示 `VamisIcon loading-outline`（同 SVG 字形）+ 自转动画；`successDuration`/`loadingDuration`/`completed`/`direction`/`showIcon`/`showText`/`iconType`/`color` 透传；Page 请求期间沿用既有 `.vamis-page__body .vamis-spinner--overlay` |
| reload / 事件 | `handleRefresh`：`await dispatchEvent('pullRefresh', data)`，若 `prevented` 返回，否则 `this.reload()`；`reload()` 重新请求 `initApi` 并显示 Page loading overlay | `handleRefresh`：`runOnEvent(schema,'pullRefresh', eventCtx(viewData,'pullRefresh'))`，`event.prevented` 返回，否则 `await reload()`；`preventDefault: true` 动作或 `event.preventDefault()` 可取消 |
| 样式 | `_pull-refresh.scss`：header 绝对定位/padding `gap-xs`/min-height+line-height `gap-lg`/`#999`/`translateY(-100%)`/overflow hidden；footer 居中 `#999`、`mb 12px`、`fontSizeMd`；Spinner 16×16、2s 线性旋转、Spinner 蓝默认 `colors-link-5`、作者 `color` 同步到文字与 Spinner | `styles.css` 新增 `.vamis-pull-refresh*` 配 `--pull-refresh-content-color: #999999`（themes.css）、`--gap-*`/`--fontSizeMd`/`--spinner-size-sm`/`--primary` token；`:style` 只放 runtime transform/touchAction 与作者 color |
| 可见性守卫 | `useOnScreen(loadingRef)` 的 `IntersectionObserver` 监听 header 是否在视口；`!completed && needRefresh && !disabled && status not loading/success` 才可手势 | Vamis 保留 IntersectionObserver 守卫，观察 `.vamis-pull-refresh` 根节点（见 §5 差异 #1），无 IO 环境（单测）回退为 true |

## 2. 实现改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/utils/pull-refresh.ts`（新） | 配置归一、enabled 判定、ease、status、方向锁、文案/显示文案纯函数 |
| `packages/vamis-core/src/index.ts` | 导出 `utils/pull-refresh` |
| `packages/vamis-core/src/locale.ts` | zh-CN / en-US 六条 `pullRefresh.*` 文案 |
| `packages/vamis-core/src/schema-type-catalogs.ts` | Page `pullRefresh` 事件补全说明 |
| `packages/vamis/src/renderers/PullRefresh.vue`（新） | 触摸手势、状态 / offset、文案、Spinner、loadingDuration / successDuration、可见性守卫、清理 |
| `packages/vamis/src/renderers/Page.vue` | `mobileUI`、pullRefresh 配置 / 启用判定、`handleRefresh` 事件→reload、条件包 PullRefresh 不改变禁用 DOM |
| `packages/vamis-ui/src/styles.css` | `.vamis-pull-refresh*` 盒模型 / header / footer / Spinner / 旋转 keyframes 与 with-sidebar 规则 |
| `packages/vamis-ui/src/themes.css` | `--pull-refresh-content-color: #999999`（Amis `_pull-refresh.scss` 固定字面量） |
| `packages/vamis-core/__tests__/pull-refresh.test.ts`（新） | 7 条：配置 / ease 边界 / 状态 / 方向锁 / 文案 / 顶层字段忽略 / 显示优先级 |
| `packages/vamis-sdk/__tests__/page-pull-refresh-ui.test.ts`（新） | 10 条：桌面/禁用/无配置/useMobileUI 不包壳、移动结构、方向 up、手势文案位移与阈值重置、横向锁 + contentText、pullRefresh 事件 + reload + overlay + 数据更新、preventDefault、loading Spinner/color/success 过渡、completed、IntersectionObserver 守卫 |
| `website/src/components/page.md` | 100% 已完成 banner；下拉刷新四段活示例（基本、Amis 顶层文案、contentText、事件）与属性/事件表、差异节 |
| `docs/design/component/layout/page.md` | 状态 / 契约 / 架构 / 样式 / 缺口 / 验收清单同步 100% |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | `page` 行 100% 已完成、布局/合计汇总、最近核对 |
| `docs/superpowers/specs/2026-10-20-amis-sync-status.md` | 语义进度 15 已完成 / 140 进行中 / ≥80 73 |
| `CONTEXT.md` | 进度行、最近交付、下一刀 |
| 本文件 | 契约核对与双站实测记录 |

## 3. 回归与对照命令

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿：formula 185 + core 1159 + editor 8 + sdk 651 = **2003**（验证时工作树含并行 WIP；本任务新增 core 7 + SDK 10 = 17，仅本任务基线为 1951+17=1968）。日志 `.gstack/page-pullrefresh-verify-2026-12-22/pnpm-test.log`。
- `pnpm sdk:build` 成功（日志 `sdk-build.log`）；`pnpm compare --page page`：桌面 **20/20**、pass 20、fail 0、p0-fail 0；`--mobile` 同样 **20/20**（P0 0）；日志 `compare-page.log` / `compare-page-mobile.log`。

## 4. 真实双站浏览器核对

**工具**：Playwright Chromium headless，`hasTouch: true`；CDP `Input.dispatchTouchEvent` 真实触摸序列。Amis 文档站 `http://127.0.0.1:8888/zh-CN/components/page` vs Vamis 文档站 `http://127.0.0.1:5173/components/page`。

**站点状态**：
- 桌面：1350×1000；Amis `amis-viewMode=pc`，Vamis `vamis-doc-viewport=desktop`。浅色 Amis `amis-theme=cxd` / Vamis `vamis-theme=light`；深色 `dark` / `dark`。
- 移动：两站各自文档移动预览——Amis `iframe.mobile-frame`（375×500，实际内容 365 宽）；Vamis 共享 `iframe.doc-play__mobile-frame`（375×812，`.vamis-preview-page` 16px padding，内容 343 宽）。Amis 额外注入 `#root { margin-top:100px }` 让 header 进入视口（满足 Amis 原生可见性守卫）；Vamis 同步在 `.vamis-preview-page` 加 100px 顶距，保持同状态同顶距后做手势。

**原生文档示例**
- 桌面：`native-desktop-{light,dark}-{amis,vamis}-heading.png`；两侧 `.Playgroud-preview` / `.doc-play__preview` 中均无 PullRefresh 包裹层（计数均 0），示例仅显示「当前时间是：…」。
- 移动：Amis 第 6/7 个 `.Playgroud--mini` 对应两段下拉刷新示例，Vamis 第 8/9 个 `.doc-play` 对应同两段 schema；截图 `native-mobile-{light,dark}-{amis,vamis}-{6,7,8,9}.png`。两站显示与文案差异见 §5（Amis 文档移动 iframe 未加载 zh-CN 语料）。

**同页注入同 schema（postMessage 到 iframe）**：32 次运行 = 浅 / 深 × 2 站 × 8 场景（rest / pulling / loosing / loading-spinner / up / prevent-default / reload-pending / reload-done）。`rest` 用 `contentText.normalText = '下拉刷新'` 以消除 Amis 文档语料差异；`pulling=20px`、`loosing=48px`（60px 输入经 ease 后）、`loadingDuration:5000 + loading:true` 释放停在 28px；`direction:up` 上拉 80px → -48px；`preventDefault:true` 阻止 reload；`reload` 场景用延迟路由截 `initApi` 观察 pending overlay 后放行。

**结果（`run-site-raw.json` / `shots/mobile-*`）**
- `pulling` / `loosing`：wrap `transform` 两站均 `translate3d(0px, 20px, 0px)` / `translate3d(0px, 48px, 0px)`；header 文本「继续下拉」/「可以释放了」，header 相对 y 均 -8 / 20，高 28；浅 / 深一致。
- `loading-spinner`：wrap 两站均 `translate3d(0px, 28px, 0px)`；header 文本「加载中...」；Spinner 根 16×16；svg `color`/`fill` 均 `rgb(36, 104, 242)`（浅 / 深一致），文本容器颜色均 `rgb(153, 153, 153)`。
- `up`：footer 文本「释放加载」，wrap 位移两站均 -48px。
- `prevent-default`：两站 `requestsDelta = 0`，wrap 归零，数据未变。
- `reload-pending`：两站均 `requestsDelta = 1` 且 Page body overlay 出现（Amis `.cxd-Page-body .cxd-Spinner` / Vamis `.vamis-page__body .vamis-spinner--overlay`）；`reload-done` overlay 撤下，Vamis 数据时间刷新；浅 / 深一致。
- 视觉截图：`mobile-{light,dark}-{amis,vamis}-{rest,pulling,loosing,loading-spinner,up,prevent-default,reload-pending,reload-done}.png`，逐对查看文字、Spinner、背景、位置一致（宿主 padding / 全局字号差异见 §5）。
- `success` 补充（`success-raw.json` / `shots/mobile-light-{amis,vamis}-success.png`）：`loadingDuration` 进入 28px loading 后切 `loading:false`，两站均先显示「加载成功」保持 28px，`successDuration` 到点后回到 normalText 且 offset 归零。Vamis 用临时本地 harness（已删，不进仓）在 375 视口挂 `VamisRoot`；Amis 用 postMessage 同 schema 更新。

**盒模型 / 计算样式实测要点**
- header：`position:absolute; left:0; width:100%; transform:translateY(-100%); padding:4px 0; min-height:20px; line-height:20px; height:28px; text-align:center; overflow:hidden; color:rgb(153,153,153)`，两站一致（不含宽度宿主差）。
- footer：高 21px、居中、#999、`margin-bottom:12px`；与本方 root 相对 y 差 3px 来自内容区高度（全局字号差，见 §5 #3）。
- wrap：`position:relative; height:100%`；内联 `transform: translate3d(0, {offset}px, 0)`，down 带 `touch-action:none`。
- 与 Amis 不一致的项全部归入 §5，无未解释项；移动端宿主宽 365 vs 343、内容高 56 vs 53 均为全局/宿主差。

## 5. 与 Amis 的差异表（实测 + 源码依据）

| # | 项 | Amis 6.13.0 实测 / 源码 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | 可见性守卫观察对象 | `PullRefresh.useOnScreen(loadingRef)` 观察 `translateY(-100%)` 的 header；Page 在视口顶部时 header 盒 y=-28..0，`isIntersecting=false`，手势无法开始（注入前已实测 drag 无位移） | 保留 IntersectionObserver 与 `completed/disabled/status` 同条件，但观察 `.vamis-pull-refresh` 根节点，正常顶部 Page 可下拉 | Amis `amis-ui/src/components/PullRefresh.tsx` L120 `useOnScreen(loadingRef)` + `use-on-screen.ts` + `_pull-refresh.scss` header `transform: translateY(-100%)`。属于 Amis 6.13.0 组件缺陷修复；让 Page 顶部可见即可开始。两站各加 100px 顶距后逐状态位移 / 文本完全一致 |
| 2 | 文档站移动 iframe 文案 | `examples/mobile.jsx` 只 `import 'amis-ui/lib/locale/en-US'`，core 默认 locale 为 `zh-CN` 且未加载 zh-CN 语料 → `translate()` 回退成 key，原生示例显示 `pullRefresh.normalText` 等原文；且 `PullRefresh` 只读 `contentText`，文档第二示例顶层 `pullingText`/`loosingText` 被忽略 | core 内置 zh-CN + en-US 六条文案；默认 `normalText` 为空、pulling/loosing 显示中文（英文 locale 英文）；同样忽略顶层 `pullingText`/`loosingText`，另给 `contentText` 活示例 | Amis `examples/mobile.jsx` L12、`packages/amis-core/src/locale.tsx` `makeTranslator`、`PullRefresh.tsx` L77-84。宿主语料差 + 源码 quirk，已在 Vamis 文档差异节与活示例注明 |
| 3 | 375px 根字号 / 行高 | Amis 移动 media `--fontSizeBase:16px; --lineHeightBase:24px`；PullRefresh 文案 16px、loading 态 header 含 Spinner 高 28px、内容 line-height 24 → 内容高 56 / 89 | Vamis `.vamis-root` 14px / 1.5；文案 14px；loading 态含 Spinner 的 header 盒高 29px（inline-flex baseline + 14px 字体度量），内容高 53 / 86；footer 两站均 14px/21px | Amis `_properties.scss` + Vamis `.vamis-root` 既有全局移动字号 token 差。不改单组件；文档 / 规格记录。同内容 `contentText.normalText` 非空时静态 header 两站均 28px |
| 4 | 深色 Page / 画布色阶 | Amis dark Page 背景 `rgb(7,13,20)` / 页边线 `rgb(247,248,250)` 等；header/footer 仍 `rgb(153,153,153)` | Vamis dark `--page-main-bg` `rgb(18,26,37)` / `--border` `rgb(70,83,106)`；header/footer 仍 `#999999`；Spinner svg 仍 `rgb(36,104,242)` | Vamis `themes.css` 既有深色全局 token；PullRefresh 自身色与 Spinner 两站一致 |
| 5 | 宿主预览宽度 / 顶部留白 | Amis 移动 iframe 内容宽 365、Page 顶 y=0（实测手势时加 100 顶距）；文档桌面预览宽 788 | Vamis 移动预览 iframe 375、`.vamis-preview-page` 16px padding → 内容宽 343、Page 顶 y=16（手势时顶距 116）；桌面预览同 788 类宿主 | 两站文档预览壳差异（此前 Panel / Drawer 规格已记）；组件 root 相对盒模型除 #3 外一致 |
| 6 | Page body 定位 / preflight | Amis `.Page-body` `position: static; top: auto`；Tailwind preflight 无 `border-style: solid` 默认 | Vamis `.vamis-page__body { position:relative; top? }`（承载 overlay），Tailwind preflight `border-*-style: solid; border-color: var(--border)` 于 0 宽边框 | 既有全局样式体系（Vamis 组件 CSS 与 Tailwind preflight）；0 宽边框不产生可见像素，overlay 需定位；此前多组件验证规格已记录 |
| 7 | Amis 拖动渲染节奏 | Amis `PullRefresh` 在 `onTouchMove` 中 `touch.move(event)` 后读取的是本次 render 闭包的 `touch.deltaY`，而 `updateState({})` 是异步批处理，因此 offset / 文案比实际触摸滞后一个已送达的 touchmove 事件（实测按 20/40/80 步进时位移为 0/20/34） | Vamis refs 直接读最新 delta，同样输入步进得到 20/34/48 即时位移 | Amis `PullRefresh.tsx` L157-181 + `use-touch.ts`；手势阈值、ease 公式、方向锁、松手判定逻辑相同；按同一「最终到达位移」状态（重复末点）对齐后两站位移 / 文案逐像素一致。选即时反馈，不在 Vamis 复刻 stale closure 滞后 |
| 8 | 文档 mock 数据时间 | `/api/mock2/page/initData` Amis 固定 `2017-10-13` | Vamis mock 返回当前 `YYYY-MM-DD HH:mm:ss` | 既有 mock 差异（CONTEXT 已记 `page/initData 带时分秒`），reload 后数据变化两站各自更新；不影响布局 / 样式 |
| 9 | 初始化后重载期间请求次数观测 | `reload-done` 场景 Amis 计数 3（另 2 个来自其他 iframe 懒加载的 `initData`），Vamis 1 | 由页面计数器按 URL 汇总，其它 iframe 噪声 | `reload-pending` 两站增量均 1，overlay 显隐一致；数据刷新路径一致 |
| 10 | 深色 Spinner / 全局主题 token | Amis dark `--colors-link-5` 仍 #2468f2；Vamis `--primary` alias brand-5，实测 dark 预览下 Spinner svg 仍 `rgb(36,104,242)` | 一致 | 无需处理；若切其它主题包按 Vamis 全局 token 走 |

## 6. 复跑方式

```bash
# 需先起 Amis 文档站 8888（../amis npm start / vite）与 Vamis 5173（pnpm dev）
pnpm sdk:build
pnpm typecheck
pnpm test
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page page
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" pnpm compare --page page --mobile
node .gstack/page-pullrefresh-verify-2026-12-22/site-verify.mjs injected
node .gstack/page-pullrefresh-verify-2026-12-22/site-verify.mjs native
```
