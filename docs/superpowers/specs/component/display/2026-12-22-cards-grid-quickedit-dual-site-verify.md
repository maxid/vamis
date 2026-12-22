# Cards 栅格 / 快速编辑提交与 Card QuickEdit 盒模型：双站核验与收口

> 日期：2026-12-22 · 任务：`06｜Card / Cards：补齐 submitQuickEdit、itemClassName 与 media.isLive`（`t-mxuknk66-bxz5wm`）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/cards`）
> Vamis：`http://127.0.0.1:5173/components/cards`
> 前置：全局 `themeCss` / `wrapperCustomStyle` 管道任务 `t-mxukn6u2-hrcc48`（in_review，提交 `d7217708`）

## 1. 契约核对（Amis 源码 + 文档）

对照 `../amis/packages/amis/src/renderers/Card.tsx`、`Cards.tsx`、`Form/Video.tsx`、`../amis/packages/amis-ui/scss/components/_card.scss`、`_cards.scss`、`layout/_grid.scss`、`form/_form.scss` 与 `../amis/docs/zh-CN/components/card(s).md`。

| 契约 | Amis 6.13.0 源码行为 | Vamis 落点 |
|---|---|---|
| `itemClassName` 默认 | `Cards.tsx defaultProps.itemClassName = 'Grid-col--xs12 Grid-col--sm6 Grid-col--md4 Grid-col--lg3'`；`itemFinalClassName` 直接作为卡片项 `className` | `cardsItemClassName(schema)`（`vamis-core/src/utils/card.ts`）返回同名字符串；`Cards.vue` 落到 `.vamis-cards-item` |
| `itemClassName` 自定义 / 动态 | 非空 `itemClassName` 原样输出；源码不解析对象/表达式 | 字符串原样输出；对象/数组 ClassName 保留按行 `resolveClassName`（Vamis 增量扩展，已记差异） |
| `columnsCount` 覆盖 | 非瀑布流：只输出 `Grid-col--sm{Math.round(12 / columnsCount)}`，覆盖 `itemClassName`；<576 无 xs 类时由块布局堆叠、`max-width` 生效 | `cardsItemClassName` 相同公式；`Cards.vue` 在 `columnsCount > 0` 时忽略作者类 |
| 瀑布流列数 | `masonryLayout && columnsCount` → `Grid-col--xs/sm/md/lg{round(12 / columnsCount)}`；`masonryClassName` 再把 `Grid-col--(xs\|sm\|md\|lg)N` 映射为 `Cards--masonry{Break}N`（`.Cards--masonry` 基础样式 + `_cards.scss` 6 档列数：1/2/3/4/6/12 → 12/6/4/3/2/1 列） | `cardsMasonryClassName` 映射为 `vamis-cards--masonry-xsN…`；`Cards.vue` 用 `is-masonry` + 映射类；`styles.css` 按同 breakpoint（xs / ≥576 / ≥768 / ≥992）给 `column-count` |
| 网格盒子 | `.Grid`：≥576 `display:flex; flex:1; flex-wrap:wrap; margin:0 -8px`；`.Grid-col--*`：`flex:0 0 N/12; max-width:N/12; padding:0 8px; min-height:1px`；卡片项 `display:flex`（`.Cards-body > div`）；`.Card` `margin-bottom:12px` | CSS 以 `.vamis-cards` / `.vamis-cards-item` 重写同名类选择器（`.vamis-cards > .Grid-col--*`），在 `@layer` 外；非瀑布流 body `flex` + 负边距 + 项 8px padding |
| 瀑布流盒子 | `.Cards--masonry`：`display:block; column-gap:0; column-fill:initial`；`> div`：`display:inline-block; width:100%; max-width:unset; float:none; break-inside:avoid`；保留 `.Grid` 的 `-8px` 外边距与 `Grid-col` 8px padding | `.vamis-cards.is-masonry` 同规则；项不设 `margin-bottom`，由 `.vamis-card` 的 12px 底边距形成行/列间 12px 间距 |
| Card 字段布局 | `.Card-fieldValue`：`flex-basis:0; flex-grow:2; min-width:0; overflow:hidden`；`.Form-static` 上下 padding 5.5px；Card 内 `.Form-item` 默认 `margin-bottom:24px`（quickEdit 按钮为其后 sibling）；≤767px Card 内 `.Form-item` padding 上下 0、`::after` 底线隐藏，`.Form-static` padding 0 且 `min-height:0` | `.vamis-card-fieldValue` flex-grow 2；`.vamis-card-fieldValue .vamis-form-static` 加 `--form-label-padding-top` 上下 padding；`.vamis-card-fieldValue .vamis-field-quick-edit-btn` `margin-top: calc(var(--form-item-gap) + 4px)`；≤767px 卡内 FormItem/Static 原始 padding 0、`::after` 隐藏、`min-height:0`、按钮 `margin-top:7px` |
| `submitQuickEdit` | `Cards.tsx doAction` case → `handleSave()`：要求 `onSave` 存在且 `store.modifiedItems` 非空，拼接 `items` / `diff`（`difference(item.data, item.pristine, ['id', primaryField])`）/ `itemIndexes` / `unModifiedItems` / `origins` 调 `onSave`。独立 Cards 无 `onSave` 时为空操作 | `Cards.vue` `submitQuickEdit()`：无 `localRows` 或无修改直接 return；按修改行生成 `rows`（data）、`rowsDiff`、`rowsOrigin`、`indexes`、`unModifiedItems`，派发 `quickEditSubmit`；`preventDefault` 时保留，否则以当前行重打 origin 清空未提交态；标题栏「提交」按钮同路径 |
| `quickEditSubmit` 事件 | Amis 无此事件；内部走 `onSave` | Vamis 事件名与 payload 沿用 Table 的 `quickEditSubmit` 约定，字段对应 Amis `handleSave` 的 `onSave` 参数；这是 Vamis 替换 `onSave` 的显式差异（见 §5） |
| `media.isLive` | `Card.renderMedia` 对 `type: 'video'` 渲染 `render(type: 'video', {autoPlay, poster, src, isLive})`；`Video.tsx` 对 `.flv` 走 `mpegts.js`，HLS 走 `hls.js`，依赖在 `../amis/packages/amis/package.json`（`hls.js ^1.1.3` / `mpegts.js ^1.6.10`） | Vamis `Card.vue` 直接输出原生 `<video>`，只消费 `url` / `poster` / `autoPlay`；依赖中无 `hls.js`/`mpegts.js`，`Video.vue` 也是原生 `<video>`。不伪造 `isLive`，在 `card.md` 属性表与差异节写明依赖与阻塞，待 `video` 渲染器接直播栈后再按 Amis 转交 |

### 1.1 本次实现要点

- `Cards.vue`：`itemClass` 改为调用 `cardsItemClassName`（`columnsCount` / 默认 / 字符串走纯函数，动态 ClassName 保留按行解析）；`masonryClass` 生成瀑布流列数类，移除旧 `colsStyle` / `is-count`；`doAction` 增加 `submitQuickEdit`；`modifiedRows` 记录改行 index 并供 `saveModified` / 提交共用。
- `card.ts`：新增 `CARDS_DEFAULT_ITEM_CLASS`、`cardsItemClassName`、`cardsMasonryClassName`。
- `styles.css`：替换旧 CSS Grid 12px gap 实现为 Amis 对齐的 flex `.Grid` + `Grid-col--*` 分栏 + 瀑布流 column-count 类；补齐 Card 字段 Static / QuickEdit 盒模型与 ≤767px 规则；去掉 `.vamis-cards-item` 额外 `min-width:0` 以对齐 Amis 计算值。
- `PreviewFrame.vue`：给 `VamisRoot` 加 `schemaKey`，每次 docs 共享移动预览收到新 schema 重挂载；修复切换示例时 Page 数据域沿用上一条 schema、导致新活示例数据不刷新（仅文档壳，不动运行时核心）。

## 2. 实现改动文件

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/utils/card.ts` | 新增 `CARDS_DEFAULT_ITEM_CLASS` / `cardsItemClassName` / `cardsMasonryClassName` |
| `packages/vamis/src/renderers/Cards.vue` | `itemClassName` 走纯函数与瀑布流映射类；`submitQuickEdit` + `quickEditSubmit` 事件（rows/rowsDiff/rowsOrigin/indexes/unModifiedItems，可阻止）；标题栏提交按钮共用 |
| `packages/vamis-ui/src/styles.css` | Cards flex 栅格 + `Grid-col--*` 响应式分栏 + 瀑布流 column-count 映射；Card 字段 Static/QuickEdit 桌面与 ≤767px 盒模型 |
| `playground/src/views/PreviewFrame.vue` | docs 共享移动预览按 schema 更新重挂 `VamisRoot`（`schemaKey`） |
| `packages/vamis-core/__tests__/cards.test.ts` | +2 条：`cardsItemClassName` 默认/自定义/columnsCount/瀑布流；`cardsMasonryClassName` 映射；同步 docs/实现字符串断言 |
| `packages/vamis-sdk/__tests__/cards-ui.test.ts` | 新增 4 条：默认/自定义/`columnsCount`/瀑布流 DOM 类；QuickEdit 交互→未保存条→提交事件 payload→清空；`submitQuickEdit` preventDefault / 无修改 no-op |
| `website/src/components/cards.md` | 补「自定义栅格」「快速编辑与提交」「用 itemClassName 控制瀑布流列数」活示例；属性/事件/动作表；差异节 |
| `website/src/components/card.md` | `media.isLive` 依赖与 `themeCss` 非字段说明、多媒体段落补充、属性表标记 |
| `docs/design/component/display/cards.md` | 状态/契约/事件/动作/文件/样式/验收/后续同步 |
| `docs/design/component/display/card.md` | `media.isLive` 依赖与 Card 字段 QuickEdit 盒模型说明 |
| `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` | `card` / `cards` 两行现状与缺口同步（保持 80%） |
| `CONTEXT.md` | 最近交付一条 + 测试计数 / 对照目录 / 下一刀 |
| `docs/superpowers/specs/2026-10-24-sdk-compare-report.md` | `pnpm compare --page cards` 桌面 / 移动自动回写 |
| `docs/superpowers/specs/component/display/2026-12-22-cards-grid-quickedit-dual-site-verify.md` | 本验证规格 |

## 3. 回归与命令

- `pnpm typecheck` = **0**。
- `pnpm test` 全绿：**1936** 条（formula 185 + core **1139** + editor 8 + sdk **604**；Cards 新增 core 2 / SDK 4）；日志 `.gstack/cards-verify-2026-12-22/pnpm-test.log`。
- `pnpm sdk:build` 成功；`compare-cases.js` 重新收割 **2277** cases（新增 3 个 Cards 活示例）。
- `pnpm compare --page cards`：**6/13，fail 7，P0 0**（日志 `.gstack/cards-verify-2026-12-22/compare-cards.log`）；`pnpm compare --page cards --mobile`：**6/13，fail 7，P0 0**（`compare-cards-mobile.log`）。失败项 `src-components-cards-3`、`-7`…`-12` 均为 Amis 侧 `rendered:false` / `value:''` 的探针噪声（quick-edit 与 service 驱动的动作示例，真实浏览器两边渲染一致，见 §4）；#6 的 `fontSize/lineHeight` 旧噪声已不出现。
- 文档 `pnpm compare` 的「6/13」已写入 TODO / CONTEXT / 设计文档。
- 双站最终数据断言（`site-compare.mjs` → `site-compare-report.json`）：**3308 / 3308 通过、0 失败**；12 条 `notes` 全部归入 §5 已记录的宿主宽度 / 全局移动字体 / Button 原语 / 原生瀑布流示例适配项。

## 4. 真实双站浏览器核对（强制证据）

**工具**：Playwright Chromium headless。
- 站点：Amis 文档站 `http://127.0.0.1:8888/zh-CN/components/cards` vs Vamis 文档站 `http://127.0.0.1:5173/components/cards`。
- 桌面：viewport 1350×1000。移动：各站自带移动预览——Amis `amis-viewMode=mobile` 的 `iframe.mobile-frame`（375×500），Vamis `vamis-doc-viewport=mobile` 的共享 `iframe.doc-play__mobile-frame`（375×812）；两站移动 iframe 内均为真实 Cards 示例页。
- 主题：Amis `amis-theme=dark`（`dark-` 前缀）/ `cxd`（浅色）；Vamis `vamis-theme=dark`（`html.dark`）/ `light`。
- 同页同 schema 场景（6 组 × 4 配置 × 2 站 = **48** 次初始采集 + quick-edit 的 modified / submitted 状态）：
  1. `basic`：两站文档原生基本用法（同数据 5 行，同状态）。
  2. `crud`：两站文档原生 CRUD `mode: cards` 批量操作（同数据/同状态）。
  3. `masonry`：两站文档原生瀑布流（Amis `columnsCount: 3`，Vamis 用当前文档的 image 表达式版本；原生示例两站内容/schema 已按 Vamis 文档适配，见差异表；布局引擎另由 `masonry-grid` 同 schema 证明）。
  4. `masonry-grid`：Vamis 新活示例「用 itemClassName 控制瀑布流列数」注入 Amis 同一示例（`itemClassName: Grid-col--xs12 Grid-col--sm6 Grid-col--md4`，5 行不同长度文字）。
  5. `custom-grid`：Vamis 新活示例「自定义栅格」注入 Amis（`Grid-col--xs6 Grid-col--sm4 Grid-col--md3`，4 行同数据）。
  6. `quick-edit`：Vamis 新活示例「快速编辑与提交」注入 Amis（3 行、Browser quickEdit + Grade select quickEdit + `onEvent.quickEditSubmit` toast），再执行 quick-edit 编辑 → 标题栏出现未保存条（modified）→ 点「提交」（submitted）。
- 采集：每个场景采集 Cards 根 / body / 前 8 个 item / 卡片的 bounding box 与 50 项计算样式（盒模型、间距、flex / grid、column-count、边框、圆角、背景、字体、行高、溢出、阴影等）；证据：`.gstack/cards-verify-2026-12-22/site-raw.json`、`metrics/`（8 份逐会话 JSON）、`site-verify.out`、`shots/`（每个场景 desktop/mobile × light/dark × 2 站截图，quick-edit 额外 popover / modified / submitted 截图）。验证脚本：`site-verify.mjs`。

**结果（`.gstack/cards-verify-2026-12-22/site-raw.json` / `analyze.out` / `style-diff.out` / `site-compare.out` / `site-compare-report.json`）**：
- **零失败**：8 次页面会话全部完成，`failures: []`；`site-compare.mjs` 3308/3308 断言通过（同 schema 场景逐项比对计数、body/item/card 盒模型与计算样式、结构高度、quick-edit 状态）。
- 桌面 light / dark：
  - 基本用法：根高 **342 = 342**，body `display:flex; margin:0 -8px`，项高 **171 = 171**，卡片 **179×159 vs 178.5×159**（差 0.5px = 预览宿主 764 vs 762 的 2px 宽度差）；项 padding `0 8px`、flex-basis/max-width `25%/25%` 全等。
  - CRUD cards：根高 **311 = 311**，body 高 203、项高 203、卡片高 191 全等，4 列；无 gap 属性（`normal`），垂直 12px 来自 `.vamis-card`/`.cxd-Card` 的 `margin-bottom` 相等。
  - 自定义栅格：根高 **104 = 104**，4 项 4 列、项宽 195 vs 194.5、卡片高 92；`Grid-col--xs6 sm4 md3` 在桌面（≥992，md3）落 4 列，两边一致。
  - 瀑布流 itemClassName（同 schema 5 张卡）：根高 **292 = 292**，`column-count:3`、`column-gap:0`、body 仍 `-8px` 外边距；项宽 260 vs 259.33、卡片 244×92 vs 243.33×92，全部布局一致；瀑布流 itemClassName 映射类 `vamis-cards--masonry-xs12/sm6/md4` 对应 Amis `Cards--masonryXs12/Sm6/Md4`。
  - QuickEdit 初始：卡片 **179×246 vs 178.5×246**，两字段高度 **98 / 77** 全等，QuickEdit 按钮相对字段 top **81 / 60px** 全等；body 高 258 全等。modified：卡片 **225** 高全等、body 高 **237** 全等、未保存条文字与按钮可见；标题栏高度 Amis **29.42** vs Vamis **31**（Button xs 原语差，见 §5），root 高 274.42 vs 276。submitted：Vamis 清空未保存态（root 237、heading 无）；Amis 独立使用无 `onSave` 保持未保存态（root 274.42、heading 29.42）—— 源码行为差异见 §5。
- 移动 375px（站内移动预览 iframe）：
  - 宿主宽度：Amis 333 / Vamis 311（两站官方移动预览壳 padding 不同，既有宿主差异；非组件）；Vamis `basic` 根高 750 vs Amis 795、`crud` 866 vs 926 等来自 Amis 移动端根字号 16/行高 24 vs Vamis 14/21（既有全局移动排版差异）。
  - 结构：两者 `<576` body 均 `display:block; margin:0`，默认 `Grid-col--xs12` 项 `flex-basis/max-width:100%`、padding `0 8px`；`custom-grid` 的 `xs6` 在两边都是 `max-width:50%` 的堆叠块（不是 flex 两列）——Amis 移动 `<576` `.Grid` 非 flex 的原始行为，Vamis 一致复现。
  - 瀑布流 itemClassName：两边 `column-count:1`（xs12），项 `inline-block; width:100%; max-width:none`，`column-gap:0`；卡片高度 107 vs 104（移动字号差）。
  - QuickEdit：卡片高 **161 = 161**、项高 **173 = 173**、字段 **45/45** 两边全等（移动卡内 FormItem padding 0 / Static 无 padding / min-height 0 与按钮 7px 上距均对上）；quick-edit 按钮、边框、字段间距一致。modified：body 高 **519 = 519**；标题栏 Amis 57.05 vs Vamis 52（移动字体换行 + Button xs 原语差），body 起点 81.05 vs 60。
  - 深色：两边均成功切到 dark 主题（Vamis `html.dark`、Amis `dark-` 前缀）；相同深色规则下几何与浅色一致；颜色差见 §5 全局主题。
- QuickEdit 交互：桌面 / 移动、浅 / 深 8 组均能点开 QuickEdit 弹层、填写并确认、出现未保存条；提交后 Vamis 发 `quickEditSubmit` 并清空，Amis 独立示例不变（与 §1 源码一致）；截图为 `*-quick-edit-popover*.png`、`*-quick-edit-modified.png`、`*-quick-edit-submitted.png`。

## 5. 与 Amis 的差异表（均有源码依据）

| # | 项 | Amis 6.13.0 计算值 / 行为 | Vamis | 源码依据 / 归属 | 处理 |
|---|---|---|---|---|---|
| 1 | 预览宿主宽度（桌面） | 根宽 **764**、body 780；卡片 179 | 根宽 **762**、body 778；卡片 178.5 | 两站文档预览容器 1px 边框（既有宿主壳），非组件 | 不改；按相对/比例对齐，0.5px 级差仅此来源 |
| 2 | 预览宿主宽度（移动 iframe） | 内容根宽 **333**（mobile.html Page padding） | 内容根宽 **311**（preview-frame Page padding 16×2） | 两站官方移动预览壳（既有 Page 移动 padding 差异）；组件根均宽 100% | 不改；记录 |
| 3 | 移动端全局字体 | 根 **16px / 24px**（Amis `@media (max-width:767px)` 字号 token） | 根 **14px / 21px** | Amis cxd 移动 token vs Vamis 既有 `--fontSizeBase` / `--lineHeightBase`；影响 basic/crud/masonry/custom-grid 的换行后高度（如 basic 795 vs 750） | 不改；记录 |
| 4 | 零宽边框计算值 | `border-*-style: none`、颜色为当前文字色 | Tailwind preflight 令所有元素 `border-style: solid; border-color: var(--border)`（宽度 0，不绘制） | Tailwind preflight vs Amis normalize；两边 border width 均 0 | 不改；记录 |
| 5 | 深色全局 token | 卡片底 `rgb(7,13,20)`、边线 `rgb(92,96,102)`；modified 底 `rgb(92,96,102)`、边 `rgb(22,119,255)`；未保存条底 `rgb(232,240,254)` / 字 `rgb(66,133,244)`（dark heading 另由 Amis dark heading 规则） | 卡片底 `rgb(24,34,48)`、边线 `rgb(70,83,106)`；modified 底 `rgb(70,83,106)`、边 `rgb(36,104,242)`；未保存条用 dark token（oklch … / `--cards-unsaved-heading-bg`） | Amis `themes/_dark-variables.scss` + `_components.scss`；Vamis `themes.css` dark 档 + `styles.css` `--card-bg/border` 等既有全局暗色策略（同 Panel 验证 #1–#3） | 不改；全局深色任务处理 |
| 6 | Button xs 原语 | `.Button--xs` 高 **20.09**（padding 1px 6px、font 14 / line 16.1、图标 14 + margin-right 5px） | `.vamis-field` xs 按钮高 **22**（font 12 / line 18、padding 0 4px、图标 12、gap 4px） | Amis `_button.scss` vs Vamis shadcn Button variants（既有组件差，非 Cards） | 不改；QuickEdit 未保存条桌面高 29.42 vs 31（差 1.58px）、移动 57.05 vs 52 部分来自该原语 + 移动字体；记录 |
| 7 | 移动端 QuickEdit 按钮行 | Amis Card 内按钮在 FormItem 后，行高由 font 16/24 与 `vertical-align:text-bottom` 定；按钮 top 距字段顶 28px（字段 45 高） | Vamis 用 `margin-top:7px` 在 14/21 字号下得到 28px 顶距与 45px 高（数值实测相等） | Amis `_card.scss @media(max-width:767px)` + `_form.scss`；Vamis `.vamis-card-fieldValue .vamis-field-quick-edit-btn` 补齐 | 不改；记录实现配平 |
| 8 | `submitQuickEdit` 独立使用 | `handleSave()` 检查 `if (!onSave || !store.modifiedItems.length) return`；独立 Cards 无 onSave → 空操作；CRUD 注入 onSave 后执行保存 | 无修改 no-op；有修改派发可阻止的 `quickEditSubmit`（rows/rowsDiff/rowsOrigin/indexes/unModifiedItems），未阻止即清空 origin 标记 | Amis `Cards.tsx handleSave` / `CRUD.tsx handleSave`；Vamis 以事件替代内部 `onSave`，与 Table 的 `quickEditSubmit` 约定一致 | 记录为 Vamis 显式契约；文档差异节 & 事件表已写明；回归覆盖 preventDefault / no-op |
| 9 | `itemClassName` 动态对象 | `itemFinalClassName` 按字符串处理；对象不能按行解析 | 字符串走纯函数；对象/数组 ClassName 仍按行 `resolveClassName` | Amis `Cards.tsx render()`；Vamis 既有 ClassName 语义（向后兼容） | 记录为 Vamis 扩展；文档说明静态字符串与 `columnsCount` 优先级同 Amis |
| 10 | 原生瀑布流示例高度 | Amis 文档示例图卡高约 270+16，根 689（示例用 `Card` 内 image 默认） | Vamis 文档瀑布流示例按既有适配用 `thumbMode` 表达式图卡，根 757 | 两站示例 schema/图片渲染差异（Vamis 文档自 2026-11 已适配；本次未改该示例） | 记录；布局引擎由同 schema `masonry-grid` 场景证明（根高 292=292、列数/宽度全等） |
| 11 | `media.isLive` | Card → `video` 渲染器 → `mpegts.js` / `hls.js` 直播播放（`Video.tsx FlvSource/HlsSource`；Amis package 依赖 `hls.js` / `mpegts.js`） | 未接；Card 原生 `<video>`，依赖中无这两个库 | Amis `Card.tsx renderMedia`、`Video.tsx`、`../amis/packages/amis/package.json`；Vamis `Card.vue` / `Video.vue` / `package.json` | **阻塞项**：文档（card.md 属性表/差异节）与设计文档已写明依赖；待 `video` 渲染器接直播栈后落地，不假实现 |
| 12 | `.vamis-node` 包装层 | Amis 无额外包装，`Grid-col` 直接包 `.Card` | Vamis 在 `.vamis-cards-item` 与 `.vamis-card` 之间多一层 `.vamis-node`（框架统一） | Vamis `SchemaRenderer.vue` 包装层架构 | 不改；外层 item 尺寸对齐后内层 `.vamis-node` `width:100%; flex:1` 不改变可见卡片盒；`inner` 高度含卡片 margin 是包装层现象，已记录 |

## 6. 剩余缺口 / 后续

- **Card 阻塞**：`media.isLive` 需要 `video` 渲染器接入 `mpegts.js`（FLV）/ `hls.js`（HLS）直播播放栈；当前 Card 与 Video 均只输出原生 `<video>`，因此 Card 保持 **80%**，`media.isLive` 未冒充已接。
- **Cards 剩余 schema 字段**：`affixHeader` / `affixFooter` / `itemCheckableOn` / `itemDraggableOn` 仍缺；`themeCss` / `wrapperCustomStyle` 已接。本次补齐 `submitQuickEdit` 与 `itemClassName` 并双站核后，Cards 仍保持 **80%**（TODO / 设计文档注明余项；先把 4 个字段补齐再考虑 90%）。
- Card 字段 QuickEdit 盒模型在 Cards 文档活示例中完成双站核；Card 单卡其他字段的既有样式像素差（如部分 input 控件）不在本卡范围，未新增回归。
- 文档壳修复 `PreviewFrame.vue`（`schemaKey`）行为已通过移动真机验证，无单独单测（playground 无测试套件）；`pnpm typecheck` 覆盖。

## 7. 复跑方式

```bash
# 需先起 Amis 文档站 8888 与 Vamis 文档站 5173
pnpm typecheck
pnpm test
pnpm sdk:build
pnpm compare --page cards
pnpm compare --page cards --mobile
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" \
  node .gstack/cards-verify-2026-12-22/site-verify.mjs
node .gstack/cards-verify-2026-12-22/analyze.mjs
node .gstack/cards-verify-2026-12-22/style-diff.mjs
node .gstack/cards-verify-2026-12-22/site-compare.mjs
```
