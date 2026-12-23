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
