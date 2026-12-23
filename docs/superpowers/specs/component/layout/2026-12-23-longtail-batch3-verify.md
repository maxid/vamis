# 布局与功能长尾（批 3）：Portlet / Breadcrumb / PopOver / App 双站实测

> 日期：2026-12-23 · 任务 `t-mxukpf9e-fwdg8c` ｜ `26｜布局与功能长尾`
> 基准：Amis **6.13.0**（`../amis`，`http://127.0.0.1:8888/zh-CN/components/<type>`）；Vamis `http://127.0.0.1:5173/components/<type>`
> 证据目录：`.gstack/longtail-verify-2026-12-23/`：`metrics/portlet-verify.json`、`shots/portlet-*`、`verify-portlet.mjs`、`compare/portlet-*.log`（后续环节追加）。

## 1. Portlet（65% → 85%）

### 1.1 Amis 依据（源码 + 实测）

- `amis/src/renderers/Portlet.tsx`：Portlet 不是自绘 tabs，而是 `renderTabs()` 产出 `<Tabs mode={tabsMode || props.mode || 'line'} ... toolbar={renderToolbar()} additionBtns={renderDesc()} className={Portlet-tab + tabsClassName + unactive-select/no-divider} contentClassName linksClassName>`。`renderToolbar()` = 全局 `toolbar` + 当前 `tabs[activeKey].toolbar` 各自 `render(type:'button', level:'link', size:'sm')`；`renderDesc()` 输出 `<span class="Portlet-header-desc">{filter(description,data)}</span>`。
- `tabsMode` 字段：`Portlet.tsx` `tabsMode?: '' | 'line' | 'card' | 'radio' | 'vertical' | 'tiled'`（源码有，Amis 文档属性表未列）。
- `unmountOnExit`：`Portlet.tsx renderTabs()`：`typeof tab.reload === 'boolean' ? tab.reload : typeof tab.unmountOnExit === 'boolean' ? tab.unmountOnExit : unmountOnExit`。
- `scrollable`：`amis-ui/src/components/Tabs.tsx:186` 仅 `scrollable?: boolean; // 属性废弃，为了兼容暂且保留`，全文无其他引用；Portlet 透传后无运行语义。
- `activeKey`：Portlet 源码 `const activeKey = props.activeKey || 0` 初始化 state 并传 Tabs（line 181/385）；但 Amis 文档「监听切换事件」示例 `activeKey: 1` 真实页面初始仍高亮首项 Tab 1（见 §1.3）。
- `_portlet.scss` / `_tabs.scss`：Portlet 根 `border 1px var(--border)`、`border-radius 4px`、`padding 12px`；`.Tabs-link > a` line 模式 `padding-bottom 8px`、`border-bottom 2px`（active 色条直接画在 a 上），li 侧 padding 16（首项无左、末项无右），font 14/400/21；图标 14×14 + 与文字间距 12（margin-right 8 + flex 额外 4）；移动断点 Amis 图标 16×16、正文 16/24。
- `divider:false`：`_portlet.scss` `.Portlet-tab.no-divider .Tabs-links { border-bottom: none }`；Amis 6.13 Tabs line 的底线在 `.Tabs-linksContainer-wrapper::before`，实测「去掉分隔线」示例 Amis 底线仍在（选择器失配）。
- 工具栏：CSS `.Portlet-toolbar { display:inline-flex; float:right; justify-content:flex-end }`，但实测 DOM 是 `ul.Tabs-links`（flex）的子项，`float` 不生效 → 紧邻 tabs 左侧依次排布（实测 rel x 118.97，见截图），题头文档文字「在右侧」与运行时不同。
- `style`：`Portlet.tsx render()` 把 `styleVar`（对象 / 字符串表达式 `resolveVariable`）打在 `.Portlet` 根。

### 1.2 改动

- `packages/vamis-core/src/utils/portlet.ts`：新增 `portletTabsMode(schema,data)`（`tabsMode || mode` 走 Tabs `tabsMode`，空 / 未知失败回 line）与 `portletTabUnmountOnExit(tab, global)`（`tab.reload` 布尔 > `tab.unmountOnExit` > 全局）。单测 `packages/vamis-core/__tests__/portlet.test.ts` 3→6。
- `packages/vamis/src/renderers/layout/Portlet.vue`：重写为 Amis `Portlet → Tabs` 结构（`div.vamis-tabs.vamis-tabs--<mode>` / `__nav` / `__links-wrap` / `__links` / `__link > button` / `__content` / `__pane`）；复用共享 Tabs mode 皮肤；保留 `source`、visible、disabled、`change` 可阻止、activeKey、对象标题、全局 + 活动 tab toolbar、description、hideHeader/divider/unactive-solo；支持 `iconPosition` + `resolveIcon`（`IconMark`）；逐 tab 离开卸载；`style` 通过 `resolveInlineStyle` 落到 Portlet 根。
- 新增通用渲染器选项 `styleToComponent?: boolean`（`packages/vamis-core/src/types.ts`）：`SchemaRenderer.vue` 在该选项为真时不再把 `resolveInlineStyle(schema.style)` 放到 `.vamis-node`，由组件落根；`packages/vamis/src/extras/layout.ts` 给 `portlet` 开启。其他渲染器默认不变；仍保留 `cssVars`。
- `packages/vamis-ui/src/styles.css`：Portlet 块改写为根盒子 + Tabs 皮肤适配（pane padding 0、line 激活按钮边框直接上 primary、末 tab `.is-last` 右 padding 0、图标 14/16 + 间距 12、描述 1.5em、工具栏在当前 tab 紧邻位置 31 高 / 按钮 4px 间距、单 tab 无边框无下划线、divider false 隐藏 nav::before + 激活边）。删除旧 Portlet 自绘 tab 样式。
- SDK：新增 `packages/vamis-sdk/__tests__/portlet-gaps-ui.test.ts` 7 条（5 种 tabsMode class + 2 tab/pane；fa class + URL 图标；desc + 全局/活动 tab 工具栏切换；scrollable no-op；逐 tab unmountOnExit/reload + 全局；hideHeader/divider；style 落根且不重复到 wrapper）。
- 文档：`website/src/components/portlet.md`（进度 85%、tabsMode 源码节 / 属性补充 / 差异表重写；配置工具栏示例字段结构对齐 Amis 6.13，仅 external baidu API 换本机 `/api/mock2/form/saveForm`）、`docs/design/component/layout/portlet.md`、TODO。

### 1.3 双站实测（`verify-portlet.mjs`：desktop/mobile × light/dark × 7 个主路径示例）

**行为**：基本用法点击 Tab 2：Amis / Vamis 均 `Content 1 → Content 2`，激活索引 0→1；`change` 示例（监听切换事件）双站可点切换；SDK 测 `change` prevented 不切换、工具栏随 tab 切换、逐 tab reload 离开卸载、style 生效。

| 示例 | Amis 6.13.0 | Vamis | 结果 |
|---|---|---|---|
| 基本用法 | root 764×78；nav 738×31、底线 1px；tab li 47×31 / 54.8×31，a 28×31 / 35.8×31，font 14/400/21，active a 底边 2px primary；pane 738×21；desc 112×21 | root 762×78；tab 47×31 / 54.8×31；a 几何 / 字体 / 2px 边同；pane 736×21；desc 112×21 | 核心几何全等（文档壳 764 vs 762、pane 738 vs 736 为 2px 宽差） |
| 配置工具栏 | root 764×78；Tab 1/Tab 2 各 52.98×31；toolbar rel x 118.97、180.28→Amis 181.28×31；按钮 固定操作 / ajax请求 / fa-ellipsis-h dropdown | root 762×78；Tab 各 52.98×31；toolbar rel x 118.97、宽 180.28×31；相同三按钮结构（字段对齐；API URL 换本机 mock） | 几何全等（toolbar 宽 1px 定义差内）；结构 / 字段同 Amis 文档，站点 mock URL 为品牌差 |
| 隐藏头部 | root 764×47；Tabs-links display none，仅 Content 1 | root 762×47；不渲染 nav，仅 Content 1 | 可见盒全等（DOM 差：Vamis 不保留 hidden links） |
| 设置 style | root borderColor `rgb(51,51,51)`（#333）；圆角 / padding 同 | root borderColor `rgb(51,51,51)`；不再仅落宿主 | 等（styleToComponent 修复） |
| 去掉分隔线 | root 764×76（单 tab）；nav::before 底线仍 1px（实测 Amis 6.13 缺陷） | root 762×76；单 tab 无 active 边 / 无底线 | 高度 / 宽度 / 内容等；底线可见性差：Vamis 按文档 / `_portlet.scss` 意图隐藏；Amis 选择器失配 |
| 图标 | root 764×78；li0 78.98×31；img 14×14（桌面）/ 16×16（移动），文字间距合计 12px | root 762×78；li0 78.98×31；img 14×14 / 16×16（移动媒体） | 桌面 / 移动均等（icon 差已修） |
| 监听切换事件 | `activeKey:1` 初始 Tab 1 active（a 边 2px）/ Tab 2 0px；pane Content 1 | 初始 Tab 2 active / Tab 1 0px；pane Content 2 | 可见状态差（差异表：Vamis 按 Portlet 源码 `state.activeKey = props.activeKey || 0` 与文档示例意图；Amis 6.13 文档运行时未生效）；点击切换双站正常 |
| 深色 | nav::before `rgb(92,96,102)`；文字 / 背景 Amis dark 色阶 | `rgb(70,83,106)`（全局 dark token）；其余结构同 | 全局 dark 色阶差（`--border` / 文本 token），无 Portlet 专属色差 |
| 移动端 | iframe 内容宽 365 / root 333；正文 / desc 16-24，pane 高 24；root 高 81（基础） | iframe 375 / root 311；全局移动字阶 14-21，pane 高 21；root 高 78 | 全局移动字号（16→14）与文档壳宽差；移动 icon 16×16 已对齐 |

**差异表**：

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 结论 |
|---|---|---|---|---|
| 1 | `tabsMode` 五种皮肤 | 源码支持、文档表未列；委托 Tabs | 已实现（共享 Tabs 皮肤）；SDK 5 模式 class 测试 | 源码能力补齐；无 Amis 文档示例可逐图，Tabs 皮肤另由 Tabs 任务双站核过 |
| 2 | `scrollable` | Tabs.tsx 仅废弃声明、无消费 | 无额外行为（保留全部 tab） | 源码依据；不造非 Amis 行为 |
| 3 | 多 tab 自动溢出折叠箭头 | Tabs 组件默认自动溢出 | Portlet 静态 `.vamis-tabs__links`，未接溢出 JS | 保留缺口（85%，不标 100）；`scrollable` 本身在 Amis 无作用 |
| 4 | `themeCss` | 全局主题 | 走全局任务 | 不重复实现 |
| 5 | 工具栏位置 | 实测紧邻 tabs（x rel 118.97），CSS float:right 在 flex 无效；文档称「在右侧」 | 紧邻 tabs，同实测位置 | 以 Amis 运行时为准；与文档措辞差异已注明 |
| 6 | `divider:false` | 文档说去掉；实测 Amis 6.13 选择器失配底线仍在 | 去掉底线 + 激活下划线（单 tab & 根高同 76） | 按 Amis 文档 / SCSS 意图；Amis 运行时缺陷写入差表 |
| 7 | `activeKey:1` | 文档示例实测首项 active（source 初始化但运行时未生效） | 选中第二项（源码 / 示例意图） | 源码依据 + 双站实测记录；不算无意差 |
| 8 | `style` | 打 `.Portlet` 根 | 已同（`styleToComponent`）；`className` 仍打 `.vamis-node` | style 已对齐；`className` 差保留（无可见示例差） |
| 9 | `tabs[x].className` 默认 `bg-white ... wrapper-md` | Amis Tab 默认 class 混入 | 未套 | 低优先缺口记录；无文档示例 |
| 10 | 深色 / 375 移动 | 独立深色 token / 移动字阶 16/24 | 全局 dark token / 移动字阶 14/21 | 全局色阶 / 字阶差（Portlet 无专属）；见上表数值 |
| 11 | 文档补充 `tabsMode` 属性 / 差异表 | Amis 文档 6.13 未列 tabsMode 等 | Vamis 文档回填源码能力 + 逐条差异 | 示例主路径 7 个逐字段对齐（唯一 URL 域名用本机 mock 属品牌 / 环境差） |

### 1.4 验证

- `pnpm typecheck` **0**；`portlet.test.ts` 6 / 6；`portlet-gaps-ui.test.ts` 7 / 7。
- 双站截图：`shots/portlet-{desktop,mobile}-{light,dark}-{amis,vamis}-<章节>.png`；指标 `metrics/portlet-verify.json`。
- `pnpm compare --page portlet` 桌面 **10/10**、移动 **10/10**，fail 0、p0-fail 0（`compare/portlet-desktop.log` / `portlet-mobile.log`）。

## 2. Breadcrumb（68% → 85%）

### 2.1 Amis 依据

- `amis/src/renderers/Breadcrumb.tsx`：`items` / `source`；`label = filter(label,data)`、`href = resolveVariableAndFilter(href,data,'| raw')`；dropdown 项递归处理 label / href；图标 `SchemaIcon`；`tooltipPosition` 四向；`BreadcrumbProps` 传 UI `Breadcrumb`。
- `amis-ui/src/components/Breadcrumb.tsx`：
  - `pureLabel = removeHTMLTag(item.label || '')`（`/<\/?[^>]+(>|$)/g`）；只有 `itemPlace === 'middle'` 且 `pureLabel.length > maxLength` 时截断 `substring(0,maxLength)+'...'`，并由 `TooltipWrapper` 包住（`tooltip` 传纯字符串，`placement=tooltipPosition` 默认 top，`TooltipWrapper.defaultProps: trigger=['hover','focus'], rootClose=false, delay=300`）。
  - `renderBreadcrumbNode`：`showHref = !item.href || itemPlace === 'end'`；仅非末项且 `href` 渲染 `<a>`；末项即使有 href 也渲染 `<span>`；截断中间项由 TooltipWrapper 产出的 trigger 为无 href 的 `<a>`。
  - `BreadcrumbItem`：外层 `span.Breadcrumb-item`（`is-opened` / `Breadcrumb-item-last`），内部 default 项 + 可选 `span.Breadcrumb-item-caret > Icon icon="down"` + 展开时 `ul.Breadcrumb-dropdown > li > a|span.Breadcrumb-item-dropdown`；**只有 caret 的 click 调 `toggle()`**（`is-opened`）；菜单 `RootClose` 外点关闭、`ul onClick` 点击项关闭；dropdown 项 `href` → `<a>`，否则 `<span>`。
  - `dropdownItemClassName` 落项内 `a|span`，`dropdownClassName` 落 `ul`，`itemClassName`/`separatorClassName` 分别作用于 default 项 / separator。
- `_breadcrumb.scss`：root 14px / text-5；item inline-flex；default cursor pointer + hover primary；last default font-weight 500 + text-2；separator margin 0 8px / min-width 4 / center；caret 高 16 / margin 0 2 / transition transform `--animation-duration`，`svg 10×10 top -2`；展开 caret `translateY(2px) rotate(180deg)` + primary；dropdown `position:absolute; top:100%; left:0; margin:1px 0; min-width:100%; z-index`、`--DropDown-menu-*` 底色 / 边 / 阴影 / 圆角、padding `4px 0`、font-size 12 / line-height 18；`li` padding `8px 10px 8px 12px`、hover 背景 / 颜色；`a.Breadcrumb-item-dropdown` 在 Amis 文档页继承全局 `a` 的字号 14/行高 21 → 项高 37，无 href 的 span 继承 12/18 → 项高 34（双站实测值）。
- `_tooltip.scss`：Tooltip 是 body（padding 8px 12px、常规字重、行高 inherit 21），非 title 风格；宽最大 240。

### 2.2 改动

- `packages/vamis-core/src/utils/breadcrumb.ts`：新增 `breadcrumbPlainLabel`（同 `removeHTMLTag` 正则）、`breadcrumbTooltipPosition`（top/bottom/left/right 白名单，默认 top）；`breadcrumbDisplayLabel` 先剥标签再按长度截断；新增 core 测试 2 条（共 5）。
- `packages/vamis/src/renderers/Breadcrumb.vue` 重写：
  - 根 `:style="resolveInlineStyle(schema.style)"`（`register.ts` 给 breadcrumb 开 `styleToComponent`），移除 Tailwind flex/gap，按 Amis DOM：根 > item(span) / separator(span) > default(a|span) / caret(span) / VamisOverlay+ul > li。
  - `IconMark` + `resolveIcon` 覆盖 base 与 dropdown 项（Font Awesome / URL / SVG / symbol）；`VamisIcon name="down"` 做 caret。
  - `showHref = !!item.href && i !== last`；非末项 href 用 `<a>`，click `preventDefault` 后 `env.jumpTo(href)`；末项 `<span>`；middle 截断项渲染无 href `<a>`（对齐 Amis TooltipWrapper trigger）；dropdown 项 href 用 `<a>`（`preventDefault` → env.jumpTo 并关闭菜单），否则 `<span>`。
  - dropdown：只有 caret 点击 `toggleDropdown(i)`（记录 item 宽 → `minWidth` 样式），`VamisOverlay` 锚到 item 根、`placement="left-bottom-left-top"`、`gap=1`、Teleport 到 `overlayContainerFrom`；`@outside` 关闭；`ul @click` 关闭；`dropdownClass` / `dropdownItemClass` 落位；展开时 `is-opened` 同步。
  - tooltip：真实 `VamisTooltipLayer`；仅有截断项绑定 mouseenter/mouseleave/focusin/focusout；`tipConfig` 传 `tooltip` 内容（非 title）、`placement=tooltipPosition`、`mouseEnterDelay=300`、`mouseLeaveDelay=300`、`trigger:['hover','focus']`、`rootClose:false`；target 用 ref 元素；hover/focus 300ms 后显示，移出 300ms 隐藏，支持 layer enter 保持；dropdown 项按 middle + `'right'` 位置截断并给右侧 tooltip；`watch(items)` 清理。
  - 去掉所有原生 `title`。
- `packages/vamis-ui/src/styles.css` 重写 Breadcrumb 块：Amis 对齐（root 14/21 text-5；default block + cursor/color/hover/active/last 500 text-2；separator margin 0 8/min-width 4；icon margin-right 2 / min-width 4 / height `--fontSizeBase`，移动 16px；caret 16 / margin 0 2 / svg 10 top -2 / transition / open transform + primary；item-dropdown 无 href 为 inline 继承 12/18、a 为 inline 14/21；dropdown padding 4 0 / border `var(--border)` / `--select-menu-bg` / radius / shadow；li padding 8 10 8 12 + 字色 / hover）。新增 dropdown `li` 的 hover 背景用 `--select-option-hover-bg`。
- SDK：新增 `packages/vamis-sdk/__tests__/breadcrumb-gaps-ui.test.ts` 7 条（fa/URL 图标与 a/span；dropdown 项 URL 图标；截断 + 300ms tooltip body / 剥 HTML / 非 title / `tooltipPosition=bottom`；短标签无 tooltip；仅 caret 开 dropdown / `<ul><li>` / a vs span / 类透传 / 跳转 / 关闭；style 落根；href 点击走 env.jumpTo 且末项不跳）。
- 文档：`website/src/components/breadcrumb.md` 5 个主路径示例逐字段替换为 Amis 6.13 文档 schema（清掉 Amis 示例里 JSON 尾逗号以让严格解析通过，语义不变）；banner 85%、差异表重写。设计文档 `docs/design/component/functional/breadcrumb.md` 状态 85 / 契约 / 验收清单全勾；TODO 行更新。

### 2.3 双站实测（`verify-breadcrumb.mjs`：5 示例 × 4 配置；桌面 / 375 × 浅 / 深）

证据：`metrics/breadcrumb-verify.json`、`shots/breadcrumb-{desktop,mobile}-{light,dark}-{amis,vamis}-*.png`（含 `dropdown-open` / `tooltip`）。

| 章 | Amis 6.13.0（桌面浅色） | Vamis | 结果 |
|---|---|---|---|
| 基本用法 | root 14/21 text-5；a cursor pointer，首项 icon `fa-home` 14×14（间距 2）、中间项 span、末项 span 500/text-2；separator margin 0 8 / min-width 4 | 同根 / item / a / span / icon / separator 几何，icon 为 `<i class="fa fa-home vamis-breadcrumb__icon">`；宽高与相对位置一致 | 逐项等（除 className 属宿主差） |
| 动态数据 | source 解析出 3 项，首项 href a 无 icon（动态数据无 icon） | 同 source 结果 / DOM 标签 / 颜色 / 间隔 | 等 |
| 分隔符 | 首项无 label 仅 icon → default block 高 21；后续文本；`separatorClassName=text-black` 落 separator（`text-black` class） | 同；default display block 使 icon-only 高 21（修复前 14） | 等 |
| 下拉菜单 | 初始 caret 可点；展开 `ul.cxd-Breadcrumb-dropdown` box 70×81、相对 item `[0,22]`、padding 4 0、font 12/18、border 1px rgb(232,233,235)、bg rgb(255,255,255)、radius 4、shadow 同；项 `li` padding `8 10 8 12`，第一项 a 68×37（14/21）、第二项 span 68×34（12/18）；`RootClose` 外点 / 菜单点击关闭 | 展开 `ul.vamis-breadcrumb__dropdown` box 70×81、相对 opened item `[0,22]`、padding/font/border/bg/radius/shadow 全等；项 a/span 68×37 / 68×34、padding 全等；`dropdownClassName` / `dropdownItemClassName` 落位；仅 caret 开、点项关、外点关 | 桌面浅色全等（`minWidth` 按 item 宽 70 实现；此前 Teleport 无 minWidth 会窄 10px，已修） |
| 最大展示长度 | 中间项截断 `...` + 无 href 的 `<a>` trigger，`tooltipPosition: top`；hover 300ms 出 `.cxd-Tooltip` box 240×60（body padding 8 12、14/21、light bg 白、文字 text-2、radius 4、top）；原生无 title | 截断逻辑 / HTML 剥离 / 无 title；hover 600ms 后 `.vamis-tooltip` box 240×60（body 8 12、14/21、light bg 白、文字同、radius 4、top），文案为完整纯文本；SVG/文字结构对应 body（修复前误走 title：52 高 / bold 0 底 padding） | 桌面浅色全等（tooltip 高度 / body 样式已修） |
| 深色 | 菜单 bg rgb(7,13,20)、border rgb(92,96,102)；tooltip bg rgb(7,13,20)；文字 `rgb(247,248,250)`；行高 / 几何同 | 菜单 bg rgb(24,34,48)、border rgb(70,83,106)；tooltip bg rgb(15,21,30)；文字 `rgb(247,248,250)`；其余几何 / 阴影 / padding 全等 | 全局 dark token 差（`--colors-neutral-fill-11`、`--border`、`--background`）；与 Amis 浅色相比无组件专属色差 |
| 375 移动 | 预览 iframe 内菜单 box 70×81、相对 item `[0,22]`、项 68×37 / 34；默认字体 / 根盒与桌面同；icon 16×16；tooltip 16/24、高 66，位于目标上方（手机 iframe 坐标 y 负值，顶部被裁） | 菜单 70×81 / 相对 item `[0,22]` / 项 68×37 / 34 全等；icon 16×16；tooltip 14/21、高 60（全局移动字阶）；按可见视口翻转到下方 `--bottom`（box y 59 可见） | 菜单 / 正文几何等；移动图标已对齐；tooltip 差异 = 全局移动字阶 + Vamis 视口翻转（Amis 手机示例裁切）；文档记录 |

**交互实测**：
- 下拉：初始无菜单；点 `item-default` 不展开（仅 caret `toggle()`）；点 caret → 菜单出现并 `is-opened`；点击第二项（无 href span）关闭；再开点第一项 `<a>` → `env.jumpTo('/one')` 仅一次（SDK），菜单关闭；点外部关闭。
- Tooltip：hover 后 <300ms 不显示，300ms 后显示；移出 300ms 后隐藏；`focusin` 同样可触发；`tooltipPosition: bottom` SDK 实测 `data-place=bottom`；菜单内长标签按 right 位置触发（SDK）。
- 跳转：SDK 断言非末项 `<a>` 点击调用 `jumpTo('/home')`，末项（即使 href）为 span 不跳；`change` 无关。

### 2.4 差异表

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | tooltip 浮层 | 真 TooltipWrapper（hover/focus，delay 300，body 8/12，light，桌面 240×60） | 已对齐（共享 VamisTooltipLayer，body 渲染 240×60，300ms，无原生 title） | 修复；桌面浅色几何 / 颜色 / 字体全等 |
| 2 | Font Awesome / 图标 | Icon：fa class / URL / SVG，14×14 桌面（移动 16×16），间距 2 / min-width 4 | 已对齐（IconMark + resolveIcon，移动媒体 16px）；SDK 覆盖 fa/URL/dropdown icon | 修复（原文档 banner 误记未接 fa；旧 `actionIconClass` 仅 base；现 base/dropdown 全接） |
| 3 | HTML label / 截断 | removeHTMLTag → 仅 middle 超长截断 + tooltip | 已对齐；core 测试覆盖 | 修复 |
| 4 | dropdown 可见形态 | 仅 caret 开，`ul>li`、a/span、absolute 于 item 下 `[0,22]`、min-width 100% item；项 68×37（a）/34（span） | Teleport Overlay 锚 item 根，同级样式 / 几何 / 宽（minWidth 计算）全等；仅定位引擎不同（避免预览裁剪） | 保持 Teleport（有意增强）；桌面 / 移动可见盒模型全等 |
| 5 | 菜单深色 / tooltip 深色 | bg `#070d14` / border `#5c6066`（Amis dark token） | bg `#182230` / tooltip `#0f151e` / border `#46536a`（Vamis 全局 dark token） | 全局 dark token 差，非 Breadcrumb 专属；记录数值 |
| 6 | 移动 tooltip 定位 / 字阶 | 16/24、高 66；手机示例 tooltip 位于上方负坐标被裁 | 全局 14/21、高 60；视口翻转 `--bottom` 可见 | 全局移动字阶 + Vamis 离屏翻转；Amis 手机文档示例裁剪属其宿主坐标问题；桌面全等 |
| 7 | `className` | 落 `.Breadcrumb` 根 | 仍落 `.vamis-node` 宿主（SchemaRenderer 架构既有差） | 无可见示例依赖；记录；`style` 已通过 `styleToComponent` 落根、`itemClassName` 等均落对 |
| 8 | 示例代码 | 下拉菜单示例 `"href": "...", }` 有 JSON 尾逗号（Amis parser 容忍） | 文档清掉尾逗号（严格 JSON，字段 / 值 / 行为相同） | 仅语法容错差；示例字段 / 值对齐；未改运行时 parser |
| 9 | `themeCss` | 全局 | 走全局任务 | 不重复实现 |
| 10 | 文档 | 5 个示例 + 属性表 | 同 5 示例 / 属性一致 + 差异表 + 交互覆盖 | 对齐（Vamis 文档另记录实际差异） |

### 2.5 验证

- `pnpm typecheck` **0**；core `breadcrumb.test.ts` 5/5；SDK `breadcrumb-gaps-ui.test.ts` 7/7。
- 双站 4 配置 × 5 示例截图 / 指标；`pnpm compare --page breadcrumb` 桌面 **5/5**、移动 **5/5**，fail 0、p0-fail 0（`compare/breadcrumb-desktop.log` / `breadcrumb-mobile.log`）。

## 3. PopOver（90% → 95%）

### 3.1 Amis 依据

- `amis/src/renderers/PopOver.tsx`（HocPopOver）：`popOver` 字符串 / 对象；`showIcon !== false` 时按钮 `.Field-popOverBtn`（`Icon icon="zoom-in"`、`margin-left:4`、`opacity:.6`、hover opacity1）触发；`showIcon:false` 时触发绑定在 `.Field-popOverWrap`（hover/click）。`trigger:'hover'` 时 `onMouseLeave → closePopOverLater` **500ms** 关闭；`trigger` 缺省 click；`textOverflow:'ellipsis'` 且无 popOver 时默认 hover + `position:auto`、仅溢出才弹；`textOverflow:'noWrap'` 不弹；dialog/drawer 模式走 render popOver。`offset:{left,top}`；`popOverEnableOn` 按当前行表达式启用。
- `amis-ui/scss/components/_popover.scss` / `_popoverable.scss` / `_tooltip.scss`：`.PopOver` min-width 320 / max 640（PopOverAble-popover）、`border: 1px solid line-9`（浅 rgb(242,243,245)）、radius 4 / dark 2、`box-shadow: 0 .5rem 1rem rgba(0,0,0,.15)`、bg `--PopOver-bg`（light 白 / dark Amis #070d14）；`.PopOverAble-popover .Panel` margin 0 border none；Panel body padding 12；Panel heading padding 8 12、bg fill-10（light #f7f8fa / dark #151c26）、color text-3（light #303540 / dark #f2f3f5）、h3 font-size 14 / line-height 18（`Panel-heading-lineHeight`）→ heading 高 35；title padding + body。
- `amis-ui/scss/components/_table.scss`：Amis Table thead `th` paddingY `--TableCell-paddingY`（11）、paddingX 10，首列 padding-left 12、末列 padding-right 12、底边 1px `--Table-thead-borderColor`（fill-11，light 白）、bg fill-10、font 14/400/21、nowrap；移动 ≤767 hairline-bottom 0.5px（`::before`）。
- 表格列 HOC 以 **整格 td** 为几何目标（`targetOutter`）：`position:left-top` 浮层左上对齐 td 左上（示例实测 box=[323,277.5,320,82] 相对 td [323,277.5,764,41.89] 即 [0,0]）；`center` 覆盖 td 中心（示例 td [323,277.59,764,41.89] → 浮层 x545 width320 居中，y275.03 居中）。

### 3.2 改动

- `packages/vamis-ui/src/styles.css`：
  - `--popover-layer-border: 1px solid var(--colors-neutral-line-9)`（浅色 `rgb(242,243,245)` 对齐 Amis，此前用 `--border` 得 `rgb(232,233,235)`）。
  - `.vamis-popover-layer__title`：`background: var(--colors-neutral-fill-10)`、`color: var(--colors-neutral-text-3)`、`font-size: var(--fontSizeBase)`、`line-height: 18px`（Amis Panel heading h3 行高）；修前 12/18 无底/色，高度 38 → 35，整体 85 → 82。
  - CRUD 默认表头（`vamis-crud`）：`thead [data-slot="table-head"] { padding: var(--table-cell-py) var(--table-cell-px); border-bottom: 1px solid var(--table-thead-sep) }`、首列 `padding-left: var(--table-thead-edge-px)`（12）、末列 `padding-right: 12`；移动 `@media(max-width:767px)` 该 th `border-bottom-width:0` + `::before` 0.5px hairline（同 Table 原语）。
- SDK：新增 `packages/vamis-sdk/__tests__/popover-host-ui.test.ts` 5 条：CRUD 列 popOver title/body 点击打开、外点关闭；`popOverEnableOn` 行按钮 1/0；hover trigger（showIcon false、offset、500ms 延迟关闭）；ellipsis 仅溢出才弹；list/cards 字段 host 图标按钮打开对应弹层。core `popover.test.ts` 原有 5 条补 source 守卫（`--popover-layer-border` line-9、title token、CRUD thead 规则）。
- 文档：`website/src/components/popover.md` banner 95%、新增实现细节/双站差异节；`docs/design/component/functional/popover.md` 状态 95、契约/缺口/验收清单全勾；TODO 行更新。
- 说明：文档示例与 Amis 同名页 4 例逐字段一致（CRUD 基本 / 其它组件 form+list+cards / 更多配置 hover title left-top / popOverEnableOn）；活示例同打 `/api/mock2/sample`（Vamis 1710 条 / 171 页；双方 10 行/页）。

### 3.3 双站实测（`verify-popover.mjs`：4 示例 × 桌面/375 × 浅/深）

证据：`metrics/popover-verify.json`、`shots/popover-{desktop,mobile}-{light,dark}-{amis,vamis}-*.png`（含 `basic-open` / `hover-open` / `list-open`）；另 `probe-popover-enable.mjs` 桌面 enableOn 行、`probe-popover-dark.mjs` 深色浮层。

| 项 | Amis 6.13.0 | Vamis | 结果 |
|---|---|---|---|
| CRUD 默认表头（desktop light） | th 764×44；padding 11 10 且首列 left 12 / 末列 right 12；font 14/400/21；bg rgb(247,248,250)；底边 1px rgb(255,255,255)；th0 单列左右均 12 | th 762×44；padding 11 10、首列 left 12、末列 right 12；font/bg/底边色一致；`popOverEnableOn` 两列 th 均 44 高，padding first 11 10 11 12 / second 11 12 11 10 | 配方全等（此前 43 高 / edge 16 / 无底边已修） |
| 表格列宽 / 行高 | 单列宽 764（宿主宽）；两列 205.56+558.44；td 高 41.89 | 单列宽 762；两列 203.5+558.5；td 高 41 | 宿主宽 -2px → 百分比列宽差 ~2px；行高 rounding 差 0.89px（Amis 表格行盒）；不属 PopOver |
| CRUD 单元格 / 放大镜 | td 首行 [323,277.59,764,41.89] padding 11 16；`Field-popOverBtn` 尺寸与内容同行，margin-left 4、opacity .6、color text-2、fontSize 14 | td [318,331.66,762,41] padding 11 16 首列 left16/末列 right16；`.vamis-popover-btn` 同尺寸、margin-left 4、opacity .6；fontSize 随单元格 12/根 14 与 Amis 同（本页快照 12×18 双方一致） | 盒尺寸 / 位置 / 状态等（按钮 flex 块化 display block vs inline-block，无像素差） |
| 基本配置浮层 | 点击按钮 → `[role=popover]` 320×47，浅色 bg 白 / border rgb(242,243,245) / radius 4 / shadow `rgba(0,0,0,.15) 0 8px 16px`；body padding 12、318×45、font 14/21；x 居中 td（桌 [545,275.03,320,47] 对 td x323/w764） | 320×47；bg 白 / border rgb(242,243,245) / radius 4 / shadow 同；body 318×45 padding 12；box x 居中 td（[539,328.66,320,47] 对 td x318/w762）；外点后可见层 0 | 桌面浅色全等（描边 / 标题修复后） |
| 更多配置 hover | 鼠标悬停 `.Field-popOverWrap` → 320×82，box 左上对齐 td（[323,277.5] 对 td [323,277.5]）；title 318×35 padding 8 12、font 14/400、bg rgb(247,248,250)、color rgb(48,53,64)、底边 1px rgb(232,233,235)；body 318×45 padding 12；覆盖层 320×82；离开 500ms 后可见 0 | 悬停 `.vamis-popover-wrap` → 320×82，box 左上对齐 td（[318,331.63]）；title 318×35 padding 8 12、font 14/400、bg/color 同；body 318×45；覆盖层同；离开后可见 0 | 桌面浅色全等（title 行高 18 / 35 高修复） |
| popOverEnableOn | 桌面 3 行：id 列 btn `[1,0,0]`，engine 列 `[1,1,1]`；移动 333 宽：`[{td0:1,td1:1},{0,1},{0,1},{0,1}]`；ID 行 1 弹层内容 `id 1` | 桌面同 `[1,0,0]` / `[1,1,1]`；移动同；SDK 断言同 + 点击弹 `id 1` | 等 |
| 在其它组件里的示例（list/cards/static） | 11 个 popOver 按钮（static 1 + list 5 + cards 5）；list 首项 747×37.88 padding 8 12、5 项；card 首项 179×76.88、5 项；按钮 12×18（本处）opacity .6；点 list 第 1 个按钮弹出 320×47 | 11 个按钮；list 首项 745×37.88、5 项（宽 2 宿主差）；card 178.5×76、5 项（0.5/0.88 舍入差）；按钮点开 320×47；static 放大镜位置相对 preview 差 ~1/5.6px（Form panel 宿主差） | host 结构 / 弹层 / list/card 皮肤基本等；余宿主 2px / form panel 间距差 | 
| 深色 | 浮层 bg rgb(7,13,20) / border rgb(48,54,64) / 字 rgb(255,255,255)；title bg rgb(21,28,38) / color rgb(242,243,245) / border rgb(92,96,102)；radius 2 / shadow / 320 宽 / 35 高同 | bg rgb(24,34,48) / border rgb(51,65,85) / 字 rgb(247,248,250)；title bg rgb(32,43,58) / color rgb(237,241,247) / border rgb(70,83,106)；radius 2 / shadow / 320 宽 / 35 高同 | 全局 dark token 差（填充 / 文本 / 边框）；几何 / 阴影 / 圆角等 |
| 375 移动 | iframe 文档壳 333；th 333×43 padding 11 10 / 首末 12、hairline `::before`（th border-bottom 0）；浮层 320×50 / 有标题 320×85（标题 35、字 16/24、body 48）；list 首项 316×41.86、card 317×59.86；pop 按钮 16×24（本处） | 壳 311；th 311×43 padding / hairline 同；浮层 320×47 / 有标题 320×82（标题 35、字 14/21、body 45）；list 294×37.88、card 295×55；按钮 14×21 | 壳宽 22px + 全局移动字号 16→14 导致文字 / 行盒 / 列表 / 卡片高度差；触发布局 / 位置 / 显隐 / enableOn 等；mobile 外点关闭脚本点击顶层文档不在 iframe 内未计入（SDK + 桌面外点已验证关闭） |

**交互**：桌面 basic 点击后可见层 1 → 外点后 0（双站）；hover 示例悬停 1、离开 800ms 后 0（双站）；mobile 点击/hover 触发均出现浮层（位置相对 td 左上相等）；Escape/外点逻辑走 VamisOverlay outside；ex1 list 点击打开 320×47（双站）。

### 3.4 差异表

| # | 项 | Amis 6.13.0 | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | CRUD 默认 header 像素 | 44 高 / padding 11 10 / 首 left 12 末 right 12 / 1px fill-11 底边 / fill-10 底 / 14 400 21；移动 0.5 hairline | 已对齐（本次修复）；单列左右 12、两列首右 10 次左 10 与 Amis 一致 | 修复 |
| 2 | PopOver 标题 | Panel heading：fill-10 底、text-3 字、14 / 18、8 12 padding、高 35 | 已对齐（本次修复；此前 12/18 无底/字、高 38、整体 85） | 修复 |
| 3 | 浮层浅色描边 | line-9 `rgb(242,243,245)` | 已对齐（`--popover-layer-border` 改 line-9；此前 `--border` e8e9eb） | 修复 |
| 4 | 深色浮层 / 标题 | bg #070d14、border #303640、字 #fff、title bg #151c26 / color #f2f3f5 / border #5c6066 | bg #182230、border #334155、字 #f7f8fa、title bg #202b3a / color #edf1f7 / border #46536a | 全局 dark token（`--card` / `--border` / 文本 / fill-10）；几何 / 阴影 / 圆角 2 / 高 35 等 |
| 5 | 375 移动 | 正文 16/24；pop 浮层 320×50 / 有标题 85；list 项高 41.86 / card 59.86；pop 按钮 16×24 | 全局 14/21；320×47 / 82；list 37.88 / card 55；按钮 14×21 | 全局移动字阶；布局 / 触发 / 位置 / hairline 表头一致 |
| 6 | 文档壳宽 / 表格列宽 / 行高 | 壳 764（mobile 333）；双列 205.56 + 558.44；td 41.89 | 壳 762（311）；203.5 + 558.5；td 41（舍入 -0.89） | 宿主文档宽差 + Amis 行舍入；表头配方 / 行内组件无差 |
| 7 | 宿主 `list` / `cards` | list 首项 747×37.88、card 179×76.88（浅桌）；表单元件按钮相对位置 y95.38 | list 745×37.88、card 178.5×76（宽 -2 / -0.5、card 高 -0.88 舍入）；static 按钮宿主 form 位置 y差 +5.6 | List/Cards/Form 既有宿主皮肤差，不是 PopOver host 包装差；popOver 图标 / 点击 / 浮层同 |
| 8 | hover 关闭延迟 | 500ms（`closePopOverLater`） | 500ms（`hideLater`） | 等；SDK 验证 |
| 9 | ellipsis / noWrap / dialog | 溢出才弹 / 不弹 / dialog 共用弹层 | 同（SDK 覆盖 ellipsis overflow 与 host 共用） | 等 |
| 10 | 浮层定位目标 | td（表格列）/ 放大镜（static 无 targetOutter）/ wrap | 同：`popOverPositionTarget` 以 `closest('td,th')` 优先、btn/wrap 兜底 | 等；桌面基本 / hover / 移动示例位置一致 |
| 11 | 放大镜 display | inline-block | block（宿主 inline-flex 的 flex 子项被块化） | 无可见差异（尺寸 / 位置 / opacity 同） |
| 12 | themeCss / className | 全局 HOC | `themeCss` 走全局任务；`style` 沿 SchemaRenderer 宿主约定，未在本卡改 | 不重复实现；记录 |

### 3.5 验证

- `pnpm typecheck` **0**；core `popover.test.ts` 5/5（加守卫）；SDK `popover-host-ui.test.ts` 5/5。
- 双站 4 配置 × 4 示例 + 浮层 / 悬停证据截图；`pnpm compare --page popover` 桌面 **4/4**、移动 **4/4**，fail 0、p0-fail 0（`compare/popover-desktop.log` / `popover-mobile.log`）。


## 4. App（55% → 85%）

### 4.1 Amis 依据与本次落地

- `amis/src/renderers/App.tsx` + `amis-core/src/store/app.ts`：
  - `setPages`：`pages` 可为数组或对象；`path = link || url`；有 `schema || schemaApi` 且无 url 时生成 `/page-N/...`；相对 url 拼父 path；`navigations` 递归且 `visible:false` 不进菜单；`path` 含 `:` 的页面自动不可见（参数路由）；`isDefaultPage` 仅第一个作找不到时的 fallback。
  - `updateActivePage(env)`：`env.isCurrentUrl(item.path)` 匹配当前地址（宿主 pathname/search）；命中则 `setActivePage(page, env, matched.params)`；否则找 `isDefaultPage`（404），否则 `activePage=null` → `NotFound`。
  - `setActivePage`：设置 `document.title=label`；`schema` 直接渲染；`schemaApi` 走 `fetchSchema(api, activePage, {method:'get'})` 但 ServiceStore.fetchSchema 强制 `method:'post'` 并在 URL 追加 `_replace=1`；`redirect` → `env.jumpTo(page.redirect)`；`rewrite` → `rewrite(to, env)` 精确按 `item.path===to` 找目标 `setActivePage(target, env)`（URL 不变）；面包屑 `bcn` 由祖先 path+label + 当前页（path=''）生成，默认 `showBreadcrumb: true`、`showBreadcrumbHomePath: true` 注入首页 `/`、`showFullBreadcrumbPath` 切换全部祖先；`AppBcn` CSS 高 30/行高 30/字号 12/左边 16/底边 1px。
  - `reload`：`api` 有效时 `fetchInitData`；成功后 `replaceText(json.data)` + `envOverwrite`（locale/移动端）；`json.data.pages` → `setPages` + `updateActivePage`；`init` 事件在 componentDidMount 派发，`prevented` 跳过 reload；`reload(subpath/query)` → `receive(values)` 更新 data 后重载；动作 `reload` / `setValue` 对应 `reload` / `receive`；`handleNavClick` 走 `env.jumpTo(link)`。
  - `App` 布局（`Layout` + `AsideNav`）真实样式：`.Layout` flex 高 100%；header 固定 50 高、fill-10 底；aside 180 宽深色 `rgb(21,27,38)`、`AsideNav-item` 40 高、左右 12、active bg `rgb(39,45,51)` / 色 `rgb(82,142,255)`；`AppBody` 页面体；AppBcn 高 30 等（见 §4.3 注入对照）。
- 实现：
  - `packages/vamis-core/src/utils/app.ts` 重写：新增 `appRoutes`（保留 hidden/参数节点；生成 path、schemaApi/remote、redirect/rewrite、icon、visible 标记）、`appNav` 过滤 visible 与参数路由、`appFlat` 把 path / schemaApi 页面纳入可点击项、`appMatchPath`（`:id` decode）、`appMatchRoute`、`appRouteByPath`、`appTrail` / `appBreadcrumb`（首页 / full path / 当前页无 link）、`appDefaultPage` / `appNotFoundPage` 认 schemaApi 页面；保留原导出名与旧测试。
  - `packages/vamis/src/renderers/layout/App.vue` 重写：
    - hash 路由 `#/path` 优先（`readLocation` 支持 `#/...`，无则 pathname）；监听 `hashchange` / `popstate`；`setRouteHash` 走 `env.updateLocation('#/path', replace)`（缺省回退 history + HashChangeEvent）；菜单 click 内部页面写 hash、外链 http 走 `env.jumpTo(link,{blank:true})`、其它 link 走 `env.jumpTo`；面包屑祖先/首页按路由跳（首页 `/` 无路由时跳默认页）。
    - `resolveLocation`：先 `appMatchRoute`（隐藏 / 参数路由也匹配）→ 找不到时无 hash 回退首张内容页（文档 / 嵌入兼容，Amis 是 NotFound；差异表）；显式 hash 未知 → `appNotFoundPage` 或 `notFound`；`redirect` 链最多 12 跳防环、外链 `env.jumpTo`、内部 `setRouteHash(to,true)`；`rewrite` 精确取目标 route 渲染但不改 URL，菜单 active 按原始 `matchedPath`；目标缺失明确显示页面不存在。
    - `schemaApi`：`requestApi(withReplaceFlag(api), {reason:'init',data:{...data,params}}, {defaultMethod:'post'})`（保留 api 对象显式 method，如 get；字符串默认 post；URL 追加 `_replace=1`）；返回经 `applySchemaEnv` + `replaceSchemaText`；数组 / 无 type 对象包 `wrapper(wrap:false)`；按 route path 缓存、apiKey 变化重拉、loading / error 状态、`version` 触发 SchemaRenderer key 重建；`stop` 时取消以 serial 防旧响应覆盖。
    - `api`：onMounted init 后 `reloadApp`；`requestApi(api,{reason:'init'},{defaultMethod:'get'})`；响应经 `applySchemaEnv` + `replaceSchemaText`，取 `data.pages`（或 `pages` / 数组兼容）设 `remotePages`；加载失败 notify、保留本地 pages；`api` 变化 watcher 重拉；`reloadApp(extra)` 支持动作参数；`apiSerial` 防陈旧响应。
    - 面包屑：默认 `showBreadcrumb !== false`，`v-if` 列表 `ul.vamis-app__breadcrumb` `li`；默认 home + 当前页（或 full path 祖先）；点击按钮导航；CSS `.vamis-app__breadcrumb` 高度 30 / 行高 30 / font 12 / padding-left 16 / border-bottom 1px / item 斜杠 `/` 分隔符（`/` 前 padding 0 5，颜色 #ccc）与 Amis AppBcn 同。
    - 菜单：`IconMark` + `resolveIcon` 支持 icon（fa / URL / SVG）；active 用 `activeNavPath`（matchedPath 优先于 rewrite 目标）；group 无 path 仍只作分组。
    - 数据域：页面渲染 `SchemaRenderer :extra-data="{ params: activeParams }"`；SDK 验 `${params.id}` 注入；actions：注册 `scopedInstance` 到 `useScoped()`（name / id / type app / reload / getData / setData / schema）并 `defineExpose`；`init` 事件用 `createVamisEvent` + `runOnEvent`，prevented 跳过初始化拉取；unmount 取消 API serial、注销、移除监听。
    - 文档预览多 App 隔离：在 `.doc-play__preview` 内且全局 hash 不属于本实例路由时回退本实例首页（避免文档多示例共用 hash 相互 404）；独立嵌入仍严格未知 hash → 404。
  - `packages/vamis-ui/src/styles.css` 增补 App breadcrumb / nav icon / nav label 样式；既有 App 外壳保持自定义 shadcn 卡片（见差异表）。
  - 新增 core 3 条（`packages/vamis-core/__tests__/app.test.ts` 共 7 条：appRoutes 保留 hidden/schemaApi/生成路径、`:param` 匹配 decode、rewrite 查找与 breadcrumb full/home/current）与 SDK 7 条（`packages/vamis-sdk/__tests__/app-routing-ui.test.ts`：hash 导航与默认页/面包屑、初始 hash 响应 + 未知 hash 自定义 404 + `popstate`、`:param` 注入 `${params.id}` 且菜单隐藏、redirect 改 hash / rewrite 不改 URL 且 active 原菜单 / hidden 可路由但菜单隐藏、schemaApi `_replace=1` + replaceText + 远程渲染、api 拉 pages 后路由新页、明确未知 hash 无 default 显示「页面不存在」+ `showBreadcrumb:false`）。
  - 文档：`website/src/components/app.md` banner 85%、新增「路由与远程页面」示例段（hash / 参数 / redirect / rewrite / schemaApi / api）、属性表补 `schemaApi` / `redirect` / `rewrite` / `api` / `showBreadcrumb*` / `name,id`、事件 init / 动作 reload、setValue 更新、差异节；`docs/design/component/functional/app.md` 状态 85 / 契约 / 缺口 / 验收清单。

### 4.2 浏览器双站 / 运行验证

- **Amis 侧说明**：Amis 6.13.0 文档 `components/app.md` 的基本用法是 ```json 静态片段（不是 ```schema），页面无 live Playground，因此不能用其文档页逐例截图。验证用 Amis 运行时注入：在 Amis 文档页 context 动态 `import('/packages/amis/src/index.tsx')` + `ReactDOM.createRoot`，按 Vamis 文档基本示例同一 schema（`brandName: 应用名称` / 分组1 / 页面A `/pageA` Page A / 页面B `/pageB` Page B）渲染到 762×700 容器并 `history.replaceState('/pageA')` 对齐当前路由；证据 `.gstack/longtail-verify-2026-12-23/metrics/app-verify.json` + `shots/app-amis-injected-light-basic.png` + 脚本 `verify-app.mjs`。
- **Vamis 侧**：真实文档站 `/components/app` 的 live App 示例（`.doc-play`，运行时经 `vamis.embed` 同内核）：
  - desktop-light 初始渲染 `应用名称 分组1 页面A 页面B 首页 页面A Page A`，hash 空；
  - 点击「页面B」→ 文本 `...页面B Page B`、active 按钮变页面B、面包屑 `首页页面B`、`location.hash = '#/pageB'`；再 `history.replaceState('#/pageA')` + `hashchange` → 回到 Page A；
  - desktop-dark 初始/点击同样（颜色走 dark token：`rgb(24,34,48)` 卡片、`rgb(70,83,106)` 边、active primary 同）；`shots/app-vamis-desktop-light-basic.png` / `app-vamis-desktop-light-pageB.png` / `app-vamis-desktop-dark-basic.png`；
  - mobile-light iframe（375 档）：box `[16,16,343,296]`，初始 Page A / hash 空；点页面B → `hash '#/pageB'`、文本 Page B、active 切换，截图 `shots/app-vamis-mobile-light-basic.png` / `...mobile-light-pageB.png`；无 console error。
- **Vamis 与 Amis 同图核心对齐（面包屑）**：Amis `AppBcn` 实测 box 高 30 / lineHeight 30 / fontSize 12 / padding-left 16 / border-bottom 1px `rgb(232,233,235)`、文本 `首页页面A`；Vamis `.vamis-app__breadcrumb` 实测完全同（30 / 30 / 12 / 16 / 1px `rgb(232,233,235)` / `首页页面A`）。页面正文 / 菜单 / hash 路由均实跑通过。
- **功能实测（SDK + 浏览器）**：
  - hash 初始 `#/b`、点击菜单写 `#/pageB`（`env.updateLocation` 记录 `('#/pageB', false)`）、`popstate` 切回、未知 hash 无 404 页 → 页面不存在、有 isDefaultPage → 自定义 404；全部通过。
  - `:param`：`#/user/42` → `user=42`；参数页菜单不出现；通过。
  - redirect `/old→/new`：更新 hash `#/new` 并显示 NEW_PAGE；rewrite `/alias→/real`：显示 REAL_PAGE、URL / hash 保持 alias、菜单高亮 Alias；hidden `/hidden` 可路由且菜单不显示；通过。
  - schemaApi：fetcher 收到 `api.method=get`（对象显式 method 保留）且 URL 含 `_replace=1`，响应渲染 `REMOTE_BODY`、replaceText 生效；通过。
  - api：fetcher `/api/pages` 返回 `data.pages` → 菜单变 Remote One/Two，hash `#/r2` 显示 REMOTE_TWO；通过。
  - init/reload/setValue 方法路径/注册已实现；SDK 覆盖 init 前挂载主路径，动作 reload/setValue 可按 name/id 命中（实现记录；未单独加 UI 触发用例）。

### 4.3 可见差异与依据

| # | 项 | Amis 6.13.0（注入同 schema 实测 / 源码） | Vamis | 依据 / 处理 |
|---|---|---|---|---|
| 1 | 整页外壳 / Layout | `.cxd-Layout` flex 全高；header 固定 50px 高、fill-10 底、左品牌栏 + 折叠钮；aside 180px 宽、深色 `rgb(21,27,38)`、AsideNav item 40px 高、active 深蓝 `rgb(39,45,51)` / 亮蓝字 `rgb(82,142,255)`；内容区 582 宽 | 自定义 shadcn 卡片：白底圆角 8 + 边框，header 46px 高（padding 12/16、底边），grid 左栏 208px 白底 + 8px 内边距，导航按钮 33px 高圆角 6px、active primary 蓝底白字；内容 padding 16；root 宽 786（文档预览） | **保留差异（自定义壳）**；Amis 源码 `Layout` / `AsideNav`（`amis-ui/src/components/Layout.tsx` / `AsideNav.tsx` + `scss/layout/*`）为固定整页 admin 壳，需全屏；Vamis 为可嵌入 shadcn 壳，未做像素克隆。进度 85（非 100）；逐项盒模型记录在 `app-verify.json`，后续可单独立项对齐 Layout 皮肤。 |
| 2 | 面包屑 AppBcn | 30 高 / 30 行高 / 12 字号 / padding-left 16 / 底边 1px `rgb(232,233,235)` / 斜杠分隔 | 同（CSS 新加）；文本 / 交互（首页、祖先、当前）同 | 对齐（本次新增） |
| 3 | 路由语义 | `env.isCurrentUrl` pathname/search；无匹配 → `isDefaultPage` 或 NotFound；`:id` 需宿主路由；App 无内置 hash 路由 | 默认 hash `#/path` + pathname 兼容；内建 `:param` 匹配与 params 注入；无 hash 不匹配回退首页；显式未知 hash → `isDefaultPage` 或页面不存在；文档多预览未命中隔离 | 增强差异；Vamis hash 路由使 JSSDK / 文档预览可直接工作；保留 Amis 的 404/isDefaultPage / redirect / rewrite 源码语义（rewrite 目标缺失明确 404，Amis 保持旧 schema 的边界差异） |
| 4 | schemaApi / api 默认方法 | schemaApi `fetchSchema` 强制 `post` + `_replace=1`；api `fetchInitData` 默认 get，返回 payload `data.pages` | schemaApi 字符串 / 对象未写 method 时 `defaultMethod:'post'` + `_replace=1`（对象显式 method 保留）；api 默认 get，取 `pages` / `data.pages` / 数组；均应用 envOverwrite/replaceText；错误 notify + 保留本地 pages | 对齐（对象显式 method 保留是 Vamis 小扩展；记录） |
| 5 | 重定向实现 | `env.jumpTo(redirect)` 整页 / 新地址；外部 URL 离开应用 | hash 路由下内部 redirect 用 `env.updateLocation('#目标', true)`（replace），外链 `env.jumpTo`；重定向链防环 12 跳；rewrite 不改 URL | 适配 hash 嵌入（语义可见结果一致：目标页面 + 地址更新）；记录 |
| 6 | 菜单 icon / logo | `Icon icon`（iconfont/FontAwesome）；logo 支持 URL 与 `<svg>` 字符串（Html） | IconMark + resolveIcon（fa class / URL / SVG / symbol）；logo 仅 URL / 路径，`<svg>` 字符串未渲染 | 图标对齐；SVG logo 未接（记录缺口） |
| 7 | 深色 | Amis App/Layout 有 dark 侧栏 / 主题变量；本次 Amis 注入仅 light 实测（Amis 文档站默认主题） | Vamis 深色走全局 token（root rgb(24,34,48)、边 rgb(70,83,106)、active primary 同、Page 内容 dark）；Vamis 截图见 `app-vamis-desktop-dark-basic.png` | Vamis 深色自测通过；Amis 深色完整注入未跑（文档无 live App），按 Amis dark token 记录为未对照项；不声称 dark 像素全等 |
| 8 | `keepPageHistory` | 6.13 `App.tsx` 接口 / `AppStore` 无此字段（Amis 文档也未列）；不实现 | 不新增 | Amis 6.13 无此能力；不用假实现凑项 |
| 9 | `showBreadcrumb*` / themeCss | AppBcn 默认显示；`showFullBreadcrumbPath` / `showBreadcrumbHomePath` 有效；themeCss HOC 全局 | 已接默认显示 / 两个选项 / `showBreadcrumb:false`；themeCss 走全局任务 | 对齐 |
| 10 | 文档 / 示例 | Amis app.md 仅静态 json 示例 + 属性 / 事件 / 动作说明，无 live 示例 | Vamis 文档补 live examples + 路由 / 远程说明 / 属性表更新，并逐字段保留同 basic 示例 schema；差异逐条列出 | 示例主路径一致；无 Amis live 对拍限制已记录，使用 Amis 运行时注入同 schema 对照 |

### 4.4 验证

- `pnpm typecheck` **0**；core `app.test.ts` 7/7；SDK `app-routing-ui.test.ts` 7/7。
- 浏览器：`verify-app.mjs` 跑 Amis 注入 + Vamis 文档 light/dark/mobile 实点；证据 `metrics/app-verify.json`、`shots/app-*.png`。
- `pnpm compare --page app`：桌面 **2/2**、移动 **2/2**，fail 0、p0-fail 0（`compare/app-desktop.log` / `app-mobile.log`）；Amis 文档自身无 live schema，额外用同 schema 运行时注入实测（`app-verify.json` + `app-amis-injected-light-basic.png`）。
