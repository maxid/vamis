# Tabs：补齐余项与双站实测

> 日期：2026-12-23 · 任务：`t-mxuknwkn-5lodyy` ｜ `14｜Tabs：补齐 swipeable、耳朵 SVG、unmountOnExit 等余项`
> 基准：Amis **6.13.0**（`../amis` 文档与源码；文档站 `http://127.0.0.1:8888/zh-CN/components/tabs`）
> Vamis：`http://127.0.0.1:5173/components/tabs`
> 证据目录：`.gstack/tabs-verify-2026-12-23/`（已 gitignore，不提交）：`shots/` 64 张截图、`metrics/chrome-raw.json`、`metrics/behavior-raw.json`、`chrome-assert.mjs`、`behavior-verify.mjs`、`pnpm-test.log`、`compare-tabs*.log`

## 1. 契约核对（Amis 6.13.0 源码）

| 能力 | Amis 真实消费方式（源码） | Vamis 落点 |
|---|---|---|
| `swipeable` | `amis-ui/src/components/Tabs.tsx` `TabComponent`：`onTouchStart/Move/End/Cancel` 只挂到 `.Tabs-pane`，条件 `swipeable && mobileUI`；`onTouchMove` 记 `deltaX = clientX - startX`；`onTouchEnd` `speed = deltaX / duration`，`|speed| > 0.25` 时 `deltaX > 0` 选 `prevKey`，否则选 `nextKey`；首项 `prevKey=0`、末项 `nextKey=lastIndex` 回落自身。`mobileUI` 来自 `amis-core/src/index.tsx` `props.mobileUI = env.isMobile()`（Amis 侧 `matchMedia('(max-width: 768px)')`） | `tabs.ts` `tabsVisitedKeys` 同批；`Tabs.vue` 在 pane 上挂 `touchstart/touchmove/touchend/touchcancel`，`swipeEnabled = schema.swipeable === true && env.mobileUI === true`，同 0.25 阈值、首末项 clamp 到自身（走同一个 `onSelect`） |
| chrome 耳朵 SVG | `amis-ui Tabs.tsx renderNav`：`mode === 'chrome'` 时每个 `li.Tabs-link` 末尾渲染 `div.chrome-tab-background`：`svg.chrome-tab-background--right`（`M0,0 C0,68.483309 55.516691,124 124,124 L0,124 L0,-1 C0.00132103964,-0.667821298 0,-0.334064922 0,0 Z`）+ `svg.chrome-tab-background--left`（`M124,0 L124,125 L0,125 L0,125 C68.483309,125 124,69.483309 124,1 L123.992,0 L124,0 Z`），均 `viewBox="0 0 124 124"` | `Tabs.vue` 同一位置渲染同双 SVG / 同 path；`styles.css` `.vamis-tabs--chrome .chrome-tab-background` |
| chrome 皮肤与盒模型 | `amis-ui/scss/components/_tabs.scss` `&--chrome`：`.chrome-tab-background` `display:none; position:absolute; z-index:4; inset 0 0 auto; width/height:100%; pointer-events:none; border-radius: chrome-radius(8px) 8px 0 0`；`> svg` 8×8 `bottom:0`，right `right:-8px`、left `left:-8px`；`li:hover .chrome-tab-background { z-index:3; display:block; background-color: --Tabs--chrome-onHover-bg }` + svg fill 同色 + `::after` 隐藏；`li.is-active` display block + `--Tabs-onActive-bg` + svg fill；`--Tabs--chrome-radius-size: 8px`、`chrome-bg/onHover-bg: neutral-fill-10`、`onActive-bg: background = neutral-fill-11`；chrome **不覆写** `.Tabs-content`（保留基础 `background: --Tabs-content-bg; border: 0 1px 1px --Tabs-borderColor`） | `styles.css` 同选择器语义（`--tabs-chrome-radius` 8 / `--tabs-chrome-bg` fill-10 / `--tabs-chrome-hover` fill-10 / `--tabs-chrome-active` card=fill-11）；内容区从无边框模式组移出，恢复基础 `border 0 1px 1px` + card 底；`--tabs-chrome-right-border` 用 `colors-neutral-line-5`；auto-overflow 下 links 在 chrome 保持 `overflow: visible`；内部 button `width:auto; max-width:100%; margin-right:3px; border-radius: var(--radius) top` |
| 移动端 pane 内边距 | `amis-ui/scss/components/form/_form.scss` `@media (max-width: 767px)`：`.Tabs-pane { padding: 0 }`（覆盖 `_tabs.scss` 的 `padding: var(--gap-base)`） | `styles.css` `@media (max-width: 767px) { .vamis-tabs__pane { padding: 0 } }` |
| 单项 `unmountOnExit` / `reload` | `amis/src/renderers/Tabs.tsx`：两分支均传 `unmountOnExit={typeof tab.reload === 'boolean' ? tab.reload : typeof tab.unmountOnExit === 'boolean' ? tab.unmountOnExit : unmountOnExit}`；`Tab` 侧 `react-transition-group` `Transition` 初始 `unmountOnExit || mountOnEnter` → UNMOUNTED，`mountOnEnter=false` 且 `unmountOnExit=false` 时预挂载；组件级 `mountOnEnter` 默认 true | `tabs.ts` 新增 `tabUnmountOnExit(tab, fallback)`（同优先级）与 `tabsVisitedKeys(tabs, activeKey, keyOf, prev, { mountOnEnter, unmountOnExit, initial })`；`Tabs.vue` 用其维护 visited 集合，覆盖切换、activeKey 直达、关闭后选邻居、hash、拖拽重绑 |
| `onSelect` 字符串 | `amis/src/renderers/Tabs.tsx handleSelect`：`change` 事件未 prevented、更新地址栏与 activeKey 之后：`typeof onSelect === 'string'` → `str2AsyncFunction(onSelect, 'key', 'props')` 再 `selectFunc(key, this.props)`；函数直接调用；点当前激活项也会走 `handleSelect` 并触发 | `tabs.ts` `compileTabsOnSelect(raw, trusted)`：同 `(key, props)` 签名，按 Vamis 安全边界仅 `env.trusted === true` 编译；`Tabs.vue onSelect` 在 `change` 事件未 prevented 后执行 `fireOnSelect(key)`；`change` 事件不再对当前项提前 return，括号内 `writeValue` / visited 仅在 key 变化时更新 |

## 2. 改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/utils/tabs.ts` | `tabUnmountOnExit` / `tabsVisitedKeys` / `compileTabsOnSelect` |
| `packages/vamis/src/renderers/Tabs.vue` | `mobileUI` / `swipeEnabled` 与 pane 触摸手势；chrome 耳朵双 SVG；`mountedKeys` / `seedVisited` 接入单项卸载语义；`onSelect` 触发 `onSelect` 函数或 trusted 字符串（含当前项点击）；单测注册 |
| `packages/vamis-ui/src/styles.css` | chrome 耳朵 / hover / active / 分隔线显隐；chrome 内容区恢复边框与底色；auto-overflow links 在 chrome 不滚动；内部 button fit-content / margin / 圆角；`max-width: 767px` 去掉 pane padding |
| `packages/vamis-core/__tests__/tabs.test.ts` | +3：优先级 / visited / 字符串编译 / chrome SVG 与 CSS / 移动断点 |
| `packages/vamis-core/__tests__/style-system.test.ts` | DATA_SVG 白名单加入 `renderers/Tabs.vue`（chrome 耳朵为数据 SVG，非 chrome 图标） |
| `packages/vamis-sdk/__tests__/tabs-gaps-ui.test.ts` | 新增 8 条：chrome 双 SVG 与 path、非 chrome 不渲染、单项 unmount / reload 优先级与落盘、`mountOnEnter=false` 预挂、`onSelect` trusted 边界与当前项点击、375/移动端手势左右 / 阈值 / 首末项 clamp、父数据域重挂载保持 |
| `website/src/components/tabs.md` | 100% banner；chrome / unmountOnExit / onSelect 文案与 Amis 示例；属性表补 reload / unmountOnExit / onSelect / swipeable；「和 Amis 文档的差异」补 trusted、env.mobileUI、示例级差异 |
| `docs/design/component/layout/tabs.md` | 状态 100% 已完成；契约 / 样式 / 缺口 / 验收清单 |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | Tabs 行 95%→100% 已完成；汇总 17 已完成 / 138 进行中 / ≥80 75 / 布局 3/15 均 82%；依赖表行、最近核对 |
| `CONTEXT.md` | 组件语义汇总、最近交付一条、下一刀一条 |
| `docs/superpowers/specs/2026-10-24-sdk-compare-report.md` | `pnpm compare --page tabs`（桌面 / --mobile）自动生成 |
| 本文件 | 验证规格 |

## 3. 双站浏览器实测

**工具**：Playwright Chromium headless（`createRequire` 从 `packages/vamis-sdk` 解析）；真实打开 Amis 文档站与 Vamis 文档站 `/components/tabs` 页，等待懒加载 / 自滚动容器完成后操作**同页同示例**。

**配置矩阵**（`desktop-light` / `desktop-dark` / `mobile-light` / `mobile-dark`）：
- 桌面：viewport 1350×1000，Amis `amis-theme=cxd` / Vamis `vamis-theme=light`（或 dark）。
- 移动 375px：Amis `amis-viewMode=mobile` → `examples/mobile.html` iframe（内容宽 365×490）；Vamis `vamis-doc-viewport=mobile` → `preview-frame.html` 单例 iframe（375×812；`env.mobileUI: true`）。
- 深色：Amis `amis-theme=dark`（前缀 `dark-`）vs Vamis `vamis-theme=dark`（`html.dark`）。

### 3.1 chrome 耳朵（文档「仿 Chrome」示例）

`chrome-verify.mjs` 对每配置 × 每站采集 `initial / hover(第 2 项) / active2(点第 2 项)` 三态：root / nav / links / content / pane 与 3 个 link 的 `link / inner / ear / svgRight / svgLeft / ::after`，每元素 70+ 项计算样式与相对 root 的 rect；64 张元素 / iframe 截图落盘。`chrome-assert.mjs` 断言 8 配置 × 3 态：

| 量 | Amis | Vamis | 结论 |
|---|---|---|---|
| 桌面 light root | 764×88 | 762×88 | 高 / 纵向全等；宽 2px 为两站文档预览宿主边框差 |
| 桌面 nav / links | 高 42 / 42 | 高 42 / 42 | 等 |
| link 高 / 内层 anchor·button | 34；49.8×21 @ x30,y15 | 34；49.8×21 @ x30,y15 | 等（含 `margin-right:3px`、上圆角 4px / dark 2px） |
| active ear | 与 link 同 rect；8px 上圆角；bg `rgb(255,255,255)`（dark `rgb(7,13,20)`） | 与 link 同 rect；8px 上圆角；bg `rgb(255,255,255)`（dark `rgb(24,34,48)`） | light 等；dark 为全局色阶差（§5） |
| 左右 SVG | 8×8，y = link.bottom−8；右贴 link.right、左伸 link.x−8；active fill 同 ear 底色 | 同 | 几何 / 相对偏移全等 |
| hover（第 2 项） | ear display:block，z-index 3；bg / fill `rgb(247,248,250)`；`::after` 隐藏 | 同 | 等 |
| active2（第 2 项） | 第 2 项 ear 白底 + fill 白；其余项 separator 按 Amis 规则显隐 | 同 | 等 |
| 内容区 | 高 46，白底，1px `solid rgb(232,233,235)` 下边框；pane padding 12px | 同 | 等（修复前 Vamis 缺边框 / 底色，已改 CSS） |
| 375px | root 333×67；pane padding 0；inner 49.8×21；ear / svg 相对量同上 | root 311×64；pane padding 0；inner 49.8×21；ear / svg 相对量同上 | pane padding 已对齐（修复前 12px）；宽 22px 为 Amis 365 vs Vamis 375 iframe 宿主宽；高 3px 为全局移动字号（16/24 vs 14/21，§5） |
| 375px light hover / active 底色 | `rgb(247,248,250)` / `rgb(255,255,255)` | 同 | 等 |
| 深色任意配置 | 几何全等；ear bg / fill = nav bg（hover）或 content bg（active） | 同映射 | 色值随全局 dark token（§5） |

**本轮由实测发现并修复的差异**：
1. chrome 内容区误并入「无边框 / 透明」组 → 恢复基础 `.vamis-tabs__content` 边框 / 底色（Amis `_tabs.scss` 基础规则未被 chrome 覆写）。
2. 767px 以下 `.vamis-tabs__pane` 未去 padding → 加 `@media (max-width: 767px)` 规则（Amis `_form.scss`）。
3. `.vamis-tabs__links` 在 auto-overflow 下 `overflow-x:auto` 与 Amis chrome 的 `visible` 不同 → chrome 下覆写为 `visible`。
4. 内部 button 撑满 100% 且无 margin / 圆角 → 改 `width:auto; max-width:100%; margin:0 3px 0 0; border-radius: var(--radius) var(--radius) 0 0`，与 Amis anchor 盒模型及 computed style 对齐。

### 3.2 手势切换（文档「基本用法」，含 `swipeable: true`）

`behavior-verify.mjs` 对 4 配置 × 2 站，在 active pane 上派发真实监听路径的触摸事件（`touchstart` → 70ms → `touchmove` → 20ms → `touchend`，`clientX 250→100`，再反向，再慢速 700ms）：

| 配置 | Amis | Vamis | 结论 |
|---|---|---|---|
| desktop-light / desktop-dark | 全部状态 `Tab 1`，panes `[Content 1]` | 同 | `mobileUI=false` 不响应手势，等 |
| mobile-light / mobile-dark | 初始 Tab 1 / `[Content 1]` → 左滑 Tab 2 / `[Content 1, Content 2]` → 右滑 Tab 1 / `[Content 1, Content 2]` → 慢滑不变 Tab 1 | 完全相同 | 手势切换 / 阈值 / 相邻项 / visited 一致 |

另：`tabs-gaps-ui.test.ts` 验证首项右滑、末项左滑 clamp 到自身（对齐 Amis `prevKey=0` / `nextKey=lastIndex`）。

### 3.3 `onSelect` 字符串（文档「监听切换事件」，`onSelect: "alert(key)"`）

每配置 × 每站点 `Tab 1`、`Tab 2`、再次 `Tab 2`（当前激活项）：两站均捕获 `["tab1","tab2","tab2"]`，切换后激活标签 `Tab 2 → Tab 1 → Tab 2` 一致；未开 `env.trusted` 的 SDK 单测中字符串不执行，开 trusted 时执行（含当前项点击）。文档预览环境默认 `trusted: true`。

### 3.4 单项 `unmountOnExit` / `reload`（同一 schema 注入两站第 1 个示例）

注入 schema：`tabs` `unmountOnExit: true`，项 `Keep(reload:false)` / `Drop` / `Reload(reload:true)` / `Single(unmountOnExit:false)` / `Tail`；`Body Keep…` 为 pane 文本。逐次点击后 DOM 中挂载的 pane 序列，**Amis 与 Vamis（桌面 / 移动）完全一致**：

| 点击 | Amis / Vamis 挂载 pane |
|---|---|
| 初始 | `[Body Keep]` |
| Drop | `[Body Keep, Body Drop]` |
| Reload | `[Body Keep, Body Reload]`（Drop 被组件级卸载） |
| Single | `[Body Keep, Body Single]`（Reload 因 `reload:true` 卸载） |
| Tail | `[Body Keep, Body Single, Body Tail]`（Single 因 `unmountOnExit:false` 保留） |
| Keep | `[Body Keep, Body Single]`（Tail 被组件级卸载） |
| Drop | `[Body Keep, Body Single, Body Drop]` |

截图：`desktop-light-*-unmount-initial/final.png`、`mobile-light-*-unmount-initial/final.png`。SDK 回归另覆盖父数据域在卸载 / 重挂载后仍解析一致（`tpl` `${title}`）。

### 3.5 `pnpm compare --page tabs`（SDK 自动对照）

- 桌面：`35/2312 · pass 34 · fail 1 · p0-fail 0`；移动 `--mobile`：同。
- 唯一失败 `src-components-tabs-9`：`page/body/0:tabs.named` Amis `false` / Vamis `true`。用例来自 Vamis 文档独有的 YAML 示例（`name: "current"` 直接作用于 page 数据链，非 Form 包裹）；Vamis `getComponentByName('current')` 可寻址（SDK 能力），Amis 该页面级 Tabs 在探针根 scope 解析为 `false`。属 Amis 侧探针 / 作用域差，非 Vamis 视觉或行为缺口；报告已自动更新为 `docs/superpowers/specs/2026-10-24-sdk-compare-report.md`。

## 4. 文档 / 示例级 schema 对标

- Amis `docs/zh-CN/components/tabs.md` 共 33 个 schema 示例，Vamis `website/src/components/tabs.md` 共 35 个：Amis 33 个主路径示例均有对应（含本轮同步的「监听切换事件」：`activeKey: "tab2"`、`onSelect: "alert(key)"`、`hash: tab1/tab2`）；Vamis 额外多出「作为表单项的值」YAML（`name: current` 数据链）与「超出容器」纵横联动两个活示例。
- 主路径示例字段 / 结构 / 默认值 / 表达式逐项比对：除下列差异外一致：
  - Amis「可编辑标签名」「配置超出折叠」源码围栏为带尾随逗号的 JS 对象（非严格 JSON）；Vamis 用严格 JSON（语义相同）。
  - `deleteTab` 示例接收方 id：Amis `tabs-change-receiver`，Vamis `tabs-delete-receiver`（内部示例命名，语义同动作表）。
  - Vamis 文档属性表补 `onSelect` 行（Amis 仅在监听章节示例）。
- 新文档说明：`swipeable` 需 `env.mobileUI`、`onSelect` 字符串需 `env.trusted`、单项卸载优先级、chrome 耳朵与 `unmountOnExit` 示例。

## 5. 与 Amis 的差异表（实测 + 源码依据）

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | 深色全局色阶 | Amis dark `--colors-neutral-fill-10/11` = `#151c26` / `#070d14`，正文 `#fff` | Vamis dark = `#202b3a` / `#182230`，正文 `#f7f8fa`（既有全局重调） | `amis-ui/scss/themes/_dark-variables.scss` vs `vamis-ui/themes.css`；语义映射一致（chrome nav=fills-10，active/content=fills-11，Vamis `--card`=fill-11），不逐组件改色 |
| 2 | 375px 全局移动字号 | `@media (max-width:767px)` 下正文 16px / 24px | 全局移动字号 14px / 21px（既有 token） | Amis `_properties.scss` mobile overrides / Vamis `themes.css`；导致 Tabs root 高 67 vs 64、content 25 vs 22，宽度 / 内边距 / 耳朵几何已逐项对齐；不为单组件改全局字号 |
| 3 | 文档宿主宽度 | 桌面预览 764；移动 iframe 内容 365（root 333） | 桌面预览 762（边框 1px×2）；移动 iframe 375（root 311） | 两站文档预览壳差异（既有记录），组件内部相对盒模型一致 |
| 4 | DOM 结构与无绘制计算样式 | `ul.Tabs-links > li.Tabs-link > a` + `.chrome-tab-background` | `div.vamis-tabs__links-wrap > div.vamis-tabs__links > div.vamis-tabs__link > button` + 同耳朵 | Vamis 链接用 `div > button`、多一层 links-wrap 供 ink / 自动溢出；`position:relative`、`flexGrow:1`、button `pointer-events:none`（点击走父 div）、零宽边框 preflight 计算值等为非绘制差；渲染 rect / 内层 49.8×21 / ear / svg / 文字位置 / hover / active 全等 |
| 5 | `onSelect` 字符串安全边界 | `str2AsyncFunction` 无条件执行 | 仅 `env.trusted === true` 编译；函数值直接调用 | Vamis 安全约定（AGENTS / 运行时语义 D4）；文档预览开启，SDK 默认关；已在文档差异说明 |
| 6 | `swipeable` 移动判定 | `env.mobileUI = env.isMobile()`（`matchMedia<=768`）自动 | `env.mobileUI === true` 显式（文档移动预览传 true） | 项目约定不按 768 视口误判；两侧 375 预览实测一致；文档已说明 |
| 7 | 优化（既有） | line 激活立即换色；溢出需写 `collapseOnExceed` | line 下划线 0.3s 滑动；默认容器溢出滚 + 「更多」；`prefers-reduced-motion` 不动画 | 既有文档化优化，非本卡；不影响 chrome / 手势 / 卸载 / onSelect 对齐 |
| 8 | compare `named` 探针 | `src-components-tabs-9`（Vamis 独有 YAML 示例）`named=false` | `named=true`（Vamis scoped API 可寻址） | Amis 侧根 scope 解析差，非视觉 / 行为缺口；P0 0 |
| 9 | 文档示例 | 2 处围栏含尾随逗号；`deleteTab` 接收方 `tabs-change-receiver` | 严格 JSON；`tabs-delete-receiver`；多 2 个活示例 | 已记录于在线文档「和 Amis 文档的差异」 |

## 6. 回归与验证命令

- `pnpm typecheck` → **0**。
- 相关测试：core `tabs.test.ts` **12/12**、`style-system.test.ts` **31/31**；SDK `tabs-gaps-ui.test.ts` **8/8**、`custom-style-ui.test.ts` 12/12、`sortable-lifecycle.test.ts` 4/4。
- 全量：`@vamis/formula` **185 passed**、`@vamis/sdk` **735 passed**、`@vamis/editor` **23 passed**；`@vamis/core` **1239 passed / 1 failed**。唯一失败为既有 `spec-layout.test.ts`：HEAD `1d8b3e38` 新增的 `docs/superpowers/specs/2026-12-23-action-overlay-next-condition-verify.md` 未加入 `GLOBAL_SPECS`，与本任务改动无关（未提交无关修复）；`pnpm test` 因此退出 2。日志 `.gstack/tabs-verify-2026-12-23/pnpm-test.log`（修复 style-system 前的首次运行）与后续单跑结果。
- `pnpm sdk:build` 成功；`pnpm compare --page tabs` 桌面与 `--mobile` 均 `35/2312`，pass 34 / fail 1（P0 0，见 §3.5）。日志 `.gstack/tabs-verify-2026-12-23/compare-tabs*.log`。
- `chrome-assert.mjs`：8 配置 × 3 态断言通过；`behavior-raw.json` 行为断言（onSelect / swipe / unmount 序列）通过。

## 7. 剩余风险 / 后续

- 无未接主路径能力；可数差异为全局深色 token、全局移动字号、文档宿主宽度与既有优化。
- compare 的 `src-components-tabs-9` 是 Vamis 独有示例在 Amis 探针下的 `named` 方向差，若要清零可给 `embed-case.html` 探针补 Page scope 递归，或将该示例包入 Form；不影响功能验收。
- 既有 `spec-layout` 白名单失败需另补（本任务未动）。
