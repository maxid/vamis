# 布局与功能长尾（批 1）：Divider / Collapse / Flex envOverwrite / AnchorNav 双站实测

> 日期：2026-12-23 · 任务：`t-mxukpf9e-fwdg8c` ｜ `26｜布局与功能长尾：App / Collapse / Divider / Flex / Portlet / AnchorNav / Breadcrumb 等`
> 基准：Amis **6.13.0**（`../amis` 源码，`43a33ee06`；文档站 `http://127.0.0.1:8888/zh-CN/components/<type>`）
> Vamis：`http://127.0.0.1:5173/components/<type>`
> 证据目录：`.gstack/longtail-verify-2026-12-23/`（已 gitignore，不提交）：
> `metrics/divider-verify.json`、`collapse-verify.json`、`collapse-interactions.json`、`flex-verify.json`、`anchor-verify.json`、`anchor-actions.json`；`shots/` 下 4 配置 × 双站截图；脚本 `verify-divider.mjs` / `verify-collapse.mjs` / `verify-flex.mjs` / `verify-anchor.mjs` / `verify-anchor-actions.mjs`。

## 0. 范围与结论

本批处理 4 个布局/功能长尾组件：

| 组件 | 改动前 | 改动后 | 主要交付 |
|---|---|---|---|
| `collapse` / `collapse-group` | 70% | **85%** | `mountOnEnter` / `unmountOnExit`、0.2s 高度过渡、FieldSet 皮肤与表达式、cxd 盒子（header/content/arrow/圆角/悬停/禁用/移动 `is-mobile` + hairline） |
| `divider` | 65% | **80%** | 窄屏 `scaleY(0.5)`；线型/间距/标题三位置/颜色/旋转逐项双站核；未使用边 `border-style:none` 收口 |
| `flex` | 80% | **90%** | 共享内核整树 `envOverwrite`（`applySchemaEnv`），根 `VamisRoot` / Service `schemaApi` 接入；Flex 移动端回归 |
| `anchor-nav` | 55% | **85%** | IntersectionObserver 滚动自动高亮（300ms 点击保护）、初始 active 定位、按 Amis 重写 DOM/CSS（140px sticky 侧栏、横向 sticky 下划线、子项 16px 缩进、section 展平与 `data-id`） |

所有组件在桌面 1350×1000 / 移动文档预览（Amis 365、Vamis 375）× 浅 / 深 4 配置下双站截图与盒模型/计算样式采集；均无 pageerror。`pnpm typecheck` 0；新增/更新 SDK UI 回归见 §6。

## 1. Divider

**Amis 依据**：`packages/amis/src/renderers/Divider.tsx`、`amis-ui/scss/components/_divider.scss`（`--Divider-*` token 在 `_components.scss` 2615–2629，值 cxd 12/0/0、14/400、16、5%、1px `#e8e9eb`）；移动端 `@media (max-width: 767px) { .Divider { transform: scaleY(0.5) } }`。

**改动**：
- `packages/vamis-ui/src/styles.css`：`[data-vamis-divider]` 媒体查询 `<=767px` 加 `transform: scaleY(0.5)`（位于无媒体规则之后；行内 rotate 仍优先，与 Amis 内联 `style.transform` 覆盖 CSS 一致）；水平/垂直根用 `border: none` + 单边 border，使未使用边 computed `border-*-style: none` 与 Amis 相同。

**实测（4 配置，Amis ↔ Vamis）**：

| 配置 | 示例 | 结果 |
|---|---|---|
| desktop-light | 基本 / 实线虚线 / 标题三位置（left/center/right，3 个） | 高度 2、margin 12px 0、线宽 1px、线色 rgb(232,233,235)、标题 14/400/line-height 14 / margin 0 16、transform none、未使用边 none 全等；仅宿主宽 764 vs 762（文档 preview 边框 1px） |
| desktop-dark | 同上 | 几何/字号/线型全等；线色 Amis rgb(92,96,102) vs Vamis rgb(70,83,106)（全局 `--colors-neutral-line-8` 深色色阶差，见差异表） |
| mobile-light | 3 个 Amis 示例 | 根 `transform: matrix(1,0,0,0.5,0,0)`；普通线盒高 1（2×0.5）、带标题根 14→7（文字同步压扁，与 Amis 一致）；线色 / 标题位置（左右 flex-basis 5%、居中、字体）全等；示例 2 三个标题相对左右余量一致，Vamis 宽度小 22px 使 center/right 像素坐标随宽度缩放 |
| mobile-dark | 同上 | 仅线色为全局深色差 |
| Vamis 额外示例 | 垂直（direction: vertical）/ 颜色 + 旋转 | 垂直 Amis 源码与属性表对应（文档无示例）：高 30、border-left 1px、margin 12px 0、窄屏 scaleY→盒高 15；rotate 8 内联 transform 覆盖窄屏 scaleY（同 Amis 内联优先），颜色 `#2468f2` 走 border-color → 实际线色 rgb(36,104,242) |

**差异表**：

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | 深色边框色 | `#5c6066` | `#46536a` | 全局 dark `--colors-neutral-line-8` 色阶（与 Tabs/Panel 同源），不单组件改 |
| 2 | 未使用边 border-style | `none` | 初始为 preflight `solid`（0 宽）；本次已改 `border:none` 后 computed 同 `none` | `_divider.scss` 只设单边 border；Vamis 已对齐 |
| 3 | 文档示例数 | 3 个（无垂直/颜色旋转示例） | 额外保留垂直、颜色旋转 2 个活示例 | Amis `Divider.tsx` / 属性表有 `direction` / `color` / `rotate`；记录为 Vamis 示例增强 |
| 4 | `themeCss` | 共享管道 | 已接共享 CustomStyle（2026-12-20），本批不重复 | 全局任务 |

## 2. Collapse / CollapseGroup

**Amis 依据**：`packages/amis/src/renderers/Collapse.tsx` / `CollapseGroup.tsx`、`amis-ui/src/components/Collapse.tsx` / `CollapseGroup.tsx`、`amis-ui/scss/components/_collapse.scss` / `_collapse-group.scss` / `form/_form.scss`（`.Form .Collapse`）。

**改动**：
- `packages/vamis-core/src/utils/collapse.ts`：新增 `collapseBodyMounted(open, mountOnEnter, unmountOnExit, hasOpened, leaving)` 与 `collapseFieldSetEnabled(raw, data)`。
- `packages/vamis/src/renderers/Collapse.vue`：`mountOnEnter` / `unmountOnExit`（`hasOpened` + `leaving` 状态机）；0.2s 高度过渡（与 Amis Transition 300ms 状态机 + CSS `--animation-duration` 对齐；非布局环境跳过）；`enableFieldSetStyle` 表达式；`.vamis-form` DOM 祖先检测（Thermal Teleport 不影响）；加 `is-mobile` 标记与 class。
- `packages/vamis/src/renderers/CollapseGroup.vue`：`collapseFieldSetEnabled`、`is-mobile`、`icon-position-right` 类。
- `packages/vamis-ui/src/styles.css`：重写 Collapse / collapse-group 基础样式（含 FieldSet、组首尾圆角、hover、disabled、is-mobile、<=767 hairline/margin-bottom 16、箭头对齐与自定义图标旋转），删除旧的近似工具类和 `data-fieldset` 样式。
- 测试：`packages/vamis-core/__tests__/collapse.test.ts` +6 条（`collapseBodyMounted` / `collapseFieldSetEnabled`）；新增 `packages/vamis-sdk/__tests__/collapse-gaps-ui.test.ts` 4 条（mountOnEnter 延迟挂载并保留、默认挂载 + unmountOnExit 销毁、FieldSet 表达式开关、Form 外基础皮肤）；`renderer-api-actions-ui.test.ts` 断言从 `style.display` 改为 `.vamis-collapse__wrapper.is-collapsed`。

**布局 / 计算样式（桌面 1350×1000 浅色，相对 root）**：

| 量 | Amis | Vamis | 结论 |
|---|---|---|---|
| group | 透明无边框、overflow visible、display block；高 213（3 面板） | 同 213；x/宽差 2px 为 host 宽 762 vs 764 | 等（去掉了旧 border + divide-y + 6px 圆角） |
| collapse 首面板 | 764×104，border 1px 上左 右 / 下 0，radius 4 4 0 0，bg transparent，line-height 20 | 762×104 同 border/radius/bg | 等（host 宽差） |
| header | 高 53，padding 16，bg rgb(247,248,250)，14/400/21，radius 4 4 0 0，cursor pointer | 高 53，padding 16，bg rgb(247,248,250)，14/400/21，radius 4 4 0 0 | 等（flex vs block 无可见像素差，见差异 2） |
| content wrapper / content | content 762×50，padding 16，font 12/18，bg rgb(255,255,255)；wrapper height 50、transition `height 0.2s` | 760×50 / padding 16 / 12/18 / bg #fff；wrapper height 50，transition height 0.2s | 等 |
| arrow | wrap 16×16 margin-right 8；glyph svg 10×10 色 rgb(132,135,140)；展开旋转 90°（容器 `.Collapse-arrow`） | wrap 16×16 margin-right 8；glyph 10×10 同色；展开旋转 90°（svg） | 中心/尺寸/色等；亚像素 x 20.5 vs 20（inline-flex baseline 取整） |
| 首/尾/单面板圆角 | 首 4 4 0 0 / 尾 0 0 4 4 / 激活尾 header 0 / 单 4 | 逐项同 | 等（本次修正尾激活 header 与单子项覆盖顺序） |
| 悬停 | header bg rgb(242,243,245)，字色 rgb(21,27,38) | 同 | 等 |
| 禁用（示例 5） | header 字 rgb(184,186,191)、bg rgb(247,248,250)、cursor not-allowed，点击不切换 | 同 | 等 |
| 自定义图标（示例 2） | `<i>` 16×14（margin-right 4），展开 rotate 90°、色 rgb(21,27,38)；图标中心 x 25、y 27 | wrapper 16×16、margin-right 4，`.vamis-node` rotate 90°、色同；中心 x 25、y 27.5 | 0.5px 中心差来自 flex 居中 / inline 基线；文字起点 x 37 等 |
| FieldSet 开（示例 7） | collapse border 0；header 91.8×53 inline-flex row-reverse / justify flex-end、bg #fff（dark `#070d14`）；content padding 0 | header 91.8×53、同 display/方向/bg（dark Vamis fill 11 #182230）；content padding 0；border 0、radius 4 4 0 0 | 等（dark 为全局色阶差） |
| FieldSet 关（切换开关） | `Collapse-fieldset--disabled`：border 1px solid、header block（宽 736 满宽）bg fill-10、content padding 16 | 去掉 fieldset 类后：border 1px solid、header flex 满宽 bg fill-10、content padding 16；开关回切恢复 | 等（结构差 flex/block） |
| is-mobile + 375 | 文档移动 iframe：collapse border 0、margin-bottom 16、`::before` 1px scaleY(0.5) hairline；header padding-left 0、透明底；arrow float right + margin-right -18（右溢 2px）、margin-top 2；content padding-left/right 0 | 同（class `is-mobile` 驱动，媒体查询只保留 border/margin/hairline）；两站根宽差 333 vs 311 为文档壳 padding | 几何/字号/线型全等 |
| 过渡动画 | 展开：0→50 约 100ms 到 49.8；收起：50/38.95/21.19/6.31/0.19/0（30/60/100/160ms 采样） | 展开 0→50（30/60/100/160ms：28.81/40.13/48.02/50）；收起 50/38.95/21.19/6.31/0.19/0 —— 20ms 后逐点相同 | 收起完全一致；展开起始相位差来自 React onClick→DOM 更新耗时（同一 0.2s ease） |
| 手风琴 | 初始 104/54/55，点第 2 项 → 54/104/55，点第 3 项 → 54/54/105 | 同 | 等 |
| 事件 / 动作 | D7：change 先于 expand/collapse，任一 prevented 不改状态；expand/collapse scoped 动作 no-op 条件 | 同（额外单测保持） | 等 |

**差异表**：

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | 深色颜色 | header `#151c26` / content `#070d14` / border `#5c6066` / arrow `#d4d6d9` | header `#202b3a` / content `#182230` / border `#46536a` / arrow `#9aa6b4` | 全局 dark 色阶（`--colors-neutral-fill-10/11`、`--colors-neutral-line-8`、`--colors-neutral-text-5`），不在组件内写死 |
| 2 | header DOM | `<div>` display:block，箭头 inline-flex，标题 inline span | `<button>` display:flex，箭头 flex item，标题 flex item 21px 高 | 无可见像素差：padding/高度/文本基线/箭头中心一致；Vamis 用 button 获得键盘可达性（无障碍增强） |
| 3 | 箭头旋转载体 | 旋转外层 `.Collapse-arrow`（包围 svg） | 旋转 `svg` 自身（`VamisCaret`） | 视觉 10×10 字形 / 中心一致；计算 transform 落在不同节点，记录 |
| 4 | 自定义图标盒 | `<i>` 16×14（旋转后 bbox 14×16） | wrapper 16×16 包 `.vamis-node` → `<i>` 7×14（旋转后 21×7 bbox）；中心 x 相同、y 差 0.5px | 来自 flex 居中 vs inline 基线，文字/点击盒一致；亚像素记录 |
| 5 | 文档移动壳宽度 | iframe 内容 365（section 宽 333） | 375（内容 311；Page/文档壳左右 16 内边距） | 全局移动 Page 内宽差（Tabs / Nav / Panel 同源）；组件内部 padding / 高 / 字号一致 |
| 6 | `themeCss` | 已接 | 未接 | 全局共享任务；不在本卡重复 |
| 7 | 源码未文档化属性 | `size` / `headerPosition` / `collapseHeader` | 未消费 | Amis 文档 Collapse 属性表未列；`size` 在 Amis SCSS 无可观察规则；记录为剩余可数差异，不虚标 100% |
| 8 | 示例级 | 文档 8 主体示例 + 2 个事件示例（均 JSON） | 全部对应；基本/自定义图标/图标位置补齐第 3 面板；删除重复 FieldSet 简化段；额外补「挂载与卸载」「动作表」示例 | 字段/结构/动作/表达式逐项比对；Vamis 额外示例在页面差异节注明源码依据 |

## 3. Flex 整树 envOverwrite

**Amis 依据**：
- `amis-core/src/envOverwrite.ts`：`JSONValueMap(schema, mapper, true)` 深度优先；同节点 `locale` 覆盖（`if`）优先于 `mobile`（`else if`）；合并后删除覆盖键；`isMobile` 采用 `window.matchMedia('(max-width: 768px)')`。
- 应用点：`amis-core/src/index.tsx` 根渲染 `envOverwrite(schema, locale, env.isMobile() ? 'mobile' : 'pc')`；`store/service.ts` schemaApi 结果 `envOverwrite(json.data, env.locale)`；`amis/src/renderers/App.tsx` `api` 返回 `envOverwrite(json.data, locale)`。

**改动**：
- `packages/vamis-core/src/utils/schema-locale.ts`：新增 `applySchemaEnv(schema, locale, mobile)` 与 `schemaEnvIsMobile()`；`applySchemaLocale` 复用同一实现（保留原 locale 行为）。
- `packages/vamis-core/src/VamisRoot.vue`：根 schema 改为 `applySchemaEnv(props.schema, locale, mobileViewport)`；挂载时 `matchMedia('(max-width: 768px)')` 监听 change 实时切换；卸载移除监听。
- `packages/vamis/src/renderers/Service.vue`：`applySchemaResult` 先对响应做 `applySchemaEnv(data, env.locale, schemaEnvIsMobile())` 再抽 schema / nested data（与 Amis Service 一致）；`remoteSchema` 仅做 `replaceSchemaText`。
- 测试：新增 `packages/vamis-core/__tests__/env-overwrite.test.ts` 7 条；新增 `packages/vamis-sdk/__tests__/env-overwrite-ui.test.ts` 4 条（整树 mobile + Flex 方向、locale 优先、viewport 变化、Service schemaApi mobile）。
- 文档：`website/src/components/flex.md` 更新整树覆盖说明与差异；设计文档/TODO。

**实测**：`verify-flex.mjs` 覆盖 Amis 文档 5 个示例 × 4 配置 × 双站：
- 桌面浅/深：flex 根 display flex、direction / justify / alignItems / alignContent、item 盒全部与 Amis 相等；`移动端支持` 例桌面 row、375 列 column（Amis / Vamis 完全一致：item 100×50 / 纵排）。
- 移动浅/深：5 例方向/对齐/子项盒一致（`基本用法` 93.67 vs 100 的宽差来自 Vamis 容器 311 vs Amis 333 的全局移动内宽，非 mobile 覆盖规则；`移动端支持` 纵排下两者均 100×50）。
- SDK 回归验证嵌套任意节点（input-text / flex item / wrapper 子树替换）、locale 同节点优先、viewport change 重算、Service schemaApi 响应 mobile 覆盖。

**差异表**：

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | 根是否响应视口变化 | `useMemo` 依赖 `[schema, locale, options.replaceText]`，device 用 `env.isMobile()`（mountMedia 监听？无 viewport 依赖） | `VamisRoot` 监听 `matchMedia('(max-width:768px)')` change 并重算 | 增强：任意视口切换后立即正确；静态首帧与 Amis 相同。文档已记 |
| 2 | `schemaApi` 覆盖时机 | Service `fetchSchema` 内 `envOverwrite(json.data, env.locale)`（内部 `isMobile` 模块加载时捕获） | `applySchemaResult` 每次结果应用时用 `schemaEnvIsMobile()`（建立时视口） | 行为对齐；Vamis 在切换视口后下次 fetch 也生效 |
| 3 | 深色/移动全局差 | Amis dark / mobile 字阶 | Vamis 全局 dark token / mobile 字号 14/21 | 全局差异（与 Tabs/Panel 同源） |

## 4. AnchorNav

**Amis 依据**：`amis/src/renderers/AnchorNav.tsx`（`getActiveSection`、`renderSections` 的 index 游标 / href name、`handleSelect`）、`amis-ui/src/components/AnchorNav.tsx`（`IntersectionObserver(this.scrollToNav)`、`fromSelect` 300ms、`scrollToSection` smooth、初始 active scroll）、`amis-ui/scss/components/_anchor-nav.scss`（`--AnchorNav-links-container-borderRight: 2px solid #d3dae0`、`--AnchorNav-onActive-borderWidth: 0 0 0 2px`、`--Tabs--vertical-width: 140px`、sticky / 横向下划线 / section-wrap smooth/padding 12）。

**改动**：
- `packages/vamis-core/src/utils/anchor-nav.ts`：`anchorNavSections` 增加 `child` 标记、子项 key 用父游标（`1-0`，非父 href）；`anchorNavActive` 对齐 UI `String(active) === String(section.name)`，无匹配时返回空串（不误点绿）。
- `packages/vamis/src/renderers/layout/AnchorNav.vue`：DOM 重写为 `ul[role=anchorlist] > li > a` + section-wrap > section（`data-id`），去掉旧 h3 标题与 `max-h-28rem` 内部限高；IntersectionObserver 取第一个可见 section，click 设置 `fromSelect` + 300ms 保护 + smooth scroll；初始 `active`（truthy 或首项 href）滚动定位；卸载 disconnect；sections 键变化重建 observer。
- `packages/vamis-ui/src/styles.css`：替换 AnchorNav 旧按钮皮肤为 Amis 布局（详见实测表）；新增 `--anchor-nav-links-border: #d3dae0` token；删 `.vamis-anchor-nav__title`。
- 测试：`packages/vamis-core/__tests__/anchor-nav.test.ts` 扩到 6 条；新增 `packages/vamis-sdk/__tests__/anchor-nav-ui.test.ts` 4 条（DOM/child 类/`data-id`、点击滚动、IntersectionObserver 首可见高亮、初始 active 滚动 + horizontal）。
- 文档：`website/src/components/anchor-nav.md` 按 Amis 4 个主路径示例（基本 / 水平 / 默认定位 href / 索引）重写并补属性/差异；设计文档/TODO。

**实测（桌面浅色，相对 root 盒；4 配置全量 JSON 见证据）**：

| 项 | Amis | Vamis | 结论 |
|---|---|---|---|
| root | display flex；vertical flexDirection row / horizontal column；min-height 400；1456? 见下 | 同 | 等 |
| 垂直 ul | 140×180，sticky top var(--affix-offset-top)，border-left 2px solid rgb(211,218,224)，padding-bottom 20 | 同 | 等（local token 同 #d3dae0） |
| 垂直 li/a | li block 32 高；child margin-left 16；a block 140×32，padding 0 8 0 10，font 12，line-height 32，margin-left -2，border-left 2 transparent，active 文字/边 rgb(36,104,242) | 同 | 等（active 边 / 文字 / child 位置逐项） |
| 水平 ul | 高 46，sticky top，border-bottom 1px line-8，bg rgb(255,255,255)，z-index 1；li inline-block margin-bottom -1；a block padding 8 12，14/21，border-bottom 2px，radius 4px 4px 0 0，margin-right 3（末项 0） | 同（host 宽 762 vs 764；46 高由 inline-block + 行盒复现） | 等 |
| section-wrap | flex-grow 1，overflow auto，scroll-behavior smooth，bg fill-11；section padding 12，scroll-margin var(--affix-offset-top)（水平 +50px） | 同（scroll-margin 0/50 vs Amis 70/120 因 host `--affix-offset-top`） | 规则一致；宿主 token 差登记 |
| 初始 / 点击 | 初始按 active href / 索引 / 首项 href；点第 3 个链接：滚动并高亮到「工作信息-1」；点后 300ms 内 Observer 不覆盖 | 同；真实浏览器 click 第 3 项后 active 工作信息-1，scrollTop 从 540→1195 | 等 |
| 滚动自动高亮 | 真浏览器滚到 id=2 时 Amis active「工作信息-1」（window 滚动、1-0 section 顶部 70 仍可见） | Vamis active「兴趣爱好」（文档为 article 内滚动，article top 83；1-0 底 82 被裁掉 → 第一个可见是 section 2） | 组件逻辑一致；差异为文档滚动宿主不同（Amis window vs Vamis article top 83），已在差异表 |
| 移动 | 无 AnchorNav 专用 media；iframe 宽 365 | iframe 375，内部 Page padding 使内容宽 311 | 组件盒一致；宽差为全局移动 Page padding |
| 文档示例 | 4 个完整 form 示例（基本长度 1456? 实际 root 高度 desktop 1710 / 水平 1286） | 完全同 schema；desktop root 1734 / 水平 1286 | 主路径示例逐字段一致；高度差 24px 来自子区块裸 input-text（见差异） |

**差异表**：

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | `--affix-offset-top` | Amis 文档宿主设为 70px（`top: 70px`、scroll-margin 70/120） | Vamis 宿主 `--affix-offset-top: 0` → top 0、scroll-margin 0/50 | 组件读数用 `var(--affix-offset-top)`；宿主页面未设置该 token，属全局文档壳差（与 Page/Table affix 同源） |
| 2 | 子区块裸 `input-text` 高度 | 示例子节点 section（id `1-0`，两个裸 input-text）高 170（桌面）/ 移动下长表单 430 | 194（桌面）/ 622（移动：6 个裸 input 复现） | Amis 的 `links[].children` 在 `renderSections` 中只取 `section.body` 直接渲染（不包 Form）；Vamis 同语义；差来自 Vamis `input-text` 脱离 Form 时的 FormItem 高度（全局 FormItem 既有 24px 差）与移动窄 22px 布局，非 AnchorNav CSS |
| 3 | 水平/根宽 | 桌面 764，移动 333 | 桌面 762，移动 311 | 文档宿主宽与移动 Page 内宽全局差 |
| 4 | 深色 | primary rgb(22,119,255)，正文 #fff，边框 #5c6066 | primary rgb(36,104,242)，正文 #f7f8fa，边框 #46536a | 全局 dark token 色阶差（与 Tabs/Nav 同源） |
| 5 | 文档滚动宿主 | window 滚动（Amis 文档预览） | `article` 内滚动（顶部 83px 固定） | 同一滚动动作下首个可见 section 可差一项；组件均按 IntersectionObserver 首可见更新；见实测 |
| 6 | `links[x].className` | 文档属性表列出，但 `AnchorNavSection` 只读 `section.className`（来自 section 本身，不是 link 的 className 透传） | 未消费（与 Amis 运行时一致） | 记录为文档/源码差异；不伪造差异 |
| 7 | `themeCss` | 全局 | 走全局任务 | 不重复做 |

## 5. 改动文件清单（本批）

- `packages/vamis-core/src/utils/collapse.ts`
- `packages/vamis-core/src/utils/schema-locale.ts`
- `packages/vamis-core/src/VamisRoot.vue`
- `packages/vamis-core/src/utils/anchor-nav.ts`
- `packages/vamis/src/renderers/Collapse.vue`
- `packages/vamis/src/renderers/CollapseGroup.vue`
- `packages/vamis/src/renderers/Service.vue`
- `packages/vamis/src/renderers/layout/AnchorNav.vue`
- `packages/vamis-ui/src/styles.css`
- `packages/vamis-core/__tests__/collapse.test.ts`、`packages/vamis-core/__tests__/env-overwrite.test.ts`、`packages/vamis-core/__tests__/anchor-nav.test.ts`
- `packages/vamis-sdk/__tests__/collapse-gaps-ui.test.ts`、`packages/vamis-sdk/__tests__/env-overwrite-ui.test.ts`、`packages/vamis-sdk/__tests__/anchor-nav-ui.test.ts`、`packages/vamis-sdk/__tests__/renderer-api-actions-ui.test.ts`
- `website/src/components/{collapse,divider,flex,anchor-nav}.md`
- `docs/design/component/layout/{collapse,collapse-group,divider,flex}.md`、`docs/design/component/functional/anchor-nav.md`
- `docs/superpowers/specs/2026-10-20-vamis-component-todo.md`、`CONTEXT.md`
- 本文件

## 6. 自动化

- `pnpm typecheck`：**0**
- 相关单测：`collapse.test.ts` 16、`env-overwrite.test.ts` 7、`anchor-nav.test.ts` 6（core）；`collapse-gaps-ui.test.ts` 4、`env-overwrite-ui.test.ts` 4、`anchor-nav-ui.test.ts` 4、`renderer-api-actions-ui.test.ts` 6（SDK）全过。
- `pnpm compare --page <collapse|divider|flex|anchor-nav>` 桌面 / `--mobile`（结果见执行报告 / 验证日志；`--page collapse` 前次 D7 12/12、软更新后见本轮日志）。

## 7. 证据索引

`.gstack/longtail-verify-2026-12-23/`：
- `metrics/divider-verify.json`、`collapse-verify.json`、`collapse-interactions.json`、`flex-verify.json`、`anchor-verify.json`、`anchor-actions.json`
- `shots/divider-*`、`shots/collapse-*`、`shots/flex-*`、`shots/anchor-*`（每配置 × 双站 × 示例）
- `verify-divider.mjs` / `verify-collapse.mjs` / `verify-flex.mjs` / `verify-anchor.mjs` / `verify-anchor-actions.mjs`
- 日志：`verify-collapse-final.log`、`verify-anchor-*` 等
