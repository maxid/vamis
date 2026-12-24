# 深色浮层回归手核与双站验收规格

> 日期：2026-12-24 · 任务：`t-mxukonjz-c39pe5`（39｜深色浮层回归：逐项手核剩余有独立浮层的组件）
> 基准：Amis **6.13.0**（`../amis`）`themes/_dark-variables.scss` / `themes/_cxd-variables.scss` / `_properties.scss` / `_components.scss` / `_breadcrumb.scss` / `_tooltip.scss` / `_toast.scss` / `_dropdown.scss` / `_modal.scss` / `_popover.scss` / `_spinner.scss` / `_text.scss`
> 站点：Vamis `http://127.0.0.1:5173/components/<type>`；Amis `http://127.0.0.1:8888/zh-CN/components/<type>`
> 证据目录（本地不提交）：`.gstack/dark-overlay-verify-2026-12-24/`（`vamis-dark/`、`dual-site/`、脚本与日志）

## 1. 口径与方法

- 范围：组件 TODO [「深色浮层回归」表](../2026-10-20-vamis-component-todo.md) 中所有「未核」项 —— 有独立浮层的 `remark`、`action`/`button`、`dropdown-button`、`input-text`、`input-password`、`toast`、`breadcrumb`、`page`、`form`/FormItem/Options、`table2`、`card`/`cards`、`badge`、`avatar`、`wizard`，以及无独立浮层的 `container`、`icon`/`tpl`/`html`、`code`（连同已核 `editor`/`diff-editor` 行）、`table-view`、`app`。`drawer`/`nav`/`alert`/`audio`/`collapse`/`portlet`/`divider`/`pagination-wrapper`/`anchor-nav`/`select` 等表内已有「已核」日期的项沿用既有结论，不重复改状态。
- 真浏览器手核：Playwright Chromium 打开两站真实文档页，切 `.dark`（Vamis `localStorage['vamis-theme']='dark'`、`html.dark`；Amis `localStorage['amis-theme']='dark'` → 文档 `dark-*` 主题类），**逐项手开** tooltip / 下拉 / 浮层 / Dialog / Toast / spinner overlay，不用静态源码、单测、SDK 对照替代，也不以「只切 `.dark` 不探 hover」的对照脚本代替。
- Vamis 深色手核（`vamis-dark.mjs`，1440×1000）：27 组交互 + 9 页默认皮；每次收集浮层根/子元素的盒模型与计算样式（`rect`、`bg`、`color`、`border`、`radius`、`shadow`、`font`、`padding`），并对可见浮层内做「浅底」与「低对比（<3:1）」扫描；另 `probe-hover2.mjs` 实测菜单/选项 hover 背景。结果 `vamis-dark/report.json` + 每场景截图。
- 双站对标（Amis 6.13.0，同页/同示例/同数据/同状态）：`dual-desktop.mjs` 对每个场景在两站对应文档页按相同索引打开同一示例（mock 同数据；Vamis 预览统一 790px 外宽 / 内 788 对齐 Amis 788），分别跑 `desktop-light`（`cxd-*`）与 `desktop-dark`（`dark-*`），触发同一交互后采集浮层根盒模型/计算样式并保存两站全页截图；`dual-mobile.mjs` 用两站文档移动模式（Vamis `preview-frame.html` 375×812 + `env.mobileUI: true`；Amis `examples/mobile.html` 365×812）跑 `mobile-light` / `mobile-dark`。结果 `dual-site/desktop-report.json`、`dual-site/mobile-report.json`、`dual-site/{desktop,mobile}-{light,dark}/{site}-{id}.png`。

## 2. Vamis 深色手核结果（桌面 1440×1000，2026-12-24）

| 项 | 手开浮层 / 触发 | 深色实测（`vamis-dark/report.json`） | 结论 |
|----|-----------------|--------------------------------------|------|
| `remark` | hover 问号 → `.vamis-tooltip` | 110×39，底 `rgb(15,21,30)` / 字 `rgb(247,248,250)` / 边 `rgb(51,65,85)` / 圆角 2px / 14px·21px；`light=0 low=0` | 已核 |
| `action` | 悬停按钮 tooltip；`操作前确认` 点开 confirm；`弹框` Dialog | tooltip 110×39 同 remark；confirm 500×164、dialog 500×165，底 `#182230`（`rgb(24,34,48)`）/ 边 `#334155` / 圆角 6px，遮罩 `rgba(0,0,0,.7)`；`light=0 low=0` | 已核 |
| `button` | 禁用/悬停提示；`基本用法` 弹框 | tooltip 110×39；dialog 500×165 底 `#182230`；`light=0 low=0` | 已核 |
| `dropdown-button` | 点开下拉、悬停菜单项 | `.vamis-dropdown-menu` 160×106，底 `#182230` / 边 `#334155` / 圆角 2px；禁用项灰、普通项 hover 暗底 `oklch(0.3055 …)` / 白字 | 已核 |
| `input-text` | 选择器模式输入 `a`；自动补全输入 `a` | `.vamis-text-control__popover` 826×42 / 826×170，底 `#182230` / 边 `#334155` / 圆角 1px；`light=0 low=0` | 已核 |
| `input-password` | 默认 `revealPassword` 填值、点显隐钮 | 控件 826×32 边 `#46536a`；显隐钮 20×14 字 `#f7f8fa`；切明文正常；`light=0 low=0` | 已核（另修复 `--white` 回归） |
| `toast` | 基本、四类型（info/success/error/warning）、Schema 节点 | `.vamis-toast` 400×34 / Schema 节点 400×62，底 `#182230` / 字 `#f7f8fa` / 圆角 2px；`light=0 low=0` | 已核 |
| `breadcrumb` | 末项 / 分隔符；点 caret 开下拉 | 下拉 70×81 底 `#182230` / 边 `rgb(70,83,106)`；末项修复后 `rgb(247,248,250)`（修复前 `rgb(11,10,34)`、对比 1.11）；下拉项字 `#f7f8fa` on `#182230` | 已核（修复 token） |
| `page` | 点动作表 `刷新Page数据加载请求` 触发加载层 | `.vamis-spinner__overlay` 876×200 `rgba(255,255,255,.1)` + `.vamis-spinner` 48×48，与 Amis 同；Page `remark` 走 Remark 组件（同一 tooltip） | 已核 |
| `form` / FormItem / Options | labelRemark hover；Options/表单 select 下拉 | labelRemark tooltip 110×39 底 `rgb(15,21,30)`；select popover 826×106 底 `#182230` / 边 `#334155`；下拉 hover 暗底 | 已核 |
| `table2` | 表头 remark hover；列 `popOver` 点开；quickEdit 的 `select` 浮层 | 表头 tooltip 82×39；`.vamis-popover-layer` 320×47 底 `#182230` / 字 `#f7f8fa`；quick-edit popover 320×107、内层 select popover 294×170 均暗底 | 已核 |
| `card` / `cards` | 卡片操作 `编辑`（Dialog）；按钮卡片点击弹框；cards quickEdit 弹层 | dialog 500×165 底 `#182230` / 边 `#334155` / 圆角 6px；quick-edit popover 320×107 底 `#182230` | 已核 |
| `badge` | 默认皮（各位置 / 级别 / 动画 / 自定义样式） | 无白底（角标色走 `--colors-neutral-*` / `--badge-color`，`light=0`）；文字 `--badge-color` 修复后 `#ffffff` | 已核 |
| `avatar` | 默认皮 + 角标示例 | 无白底；文字 `#f7f8fa` on `#d1d5db` 与 Amis dark（`#ffffff` on `#d1d5db`）同源 | 已核 |
| `wizard` | 基本使用 / 自定义按钮 / 初始化到某一步 / 限制跳转 | `.vamis-wizard` 深色面板底 `#182230` / 边 `#334155`，步骤表单控件深色；dialog 走共享 Dialog（已核） | 已核 |
| `container` | 默认皮（含内联 `style` 示例） | 无白底；示例里 `backgroundColor:#C4C4C4` 是作者 schema（Amis 同款），非默认皮肤 | 已核 |
| `icon` `tpl` | 各示例默认皮 | 无白底 / 无低对比；`tpl` 字色 `#f7f8fa` | 已核 |
| `code` | 基本使用 / 语言 / 行号折叠 | 只读 Monaco `vs-dark`：`.monaco-editor` 底 `rgb(30,30,30)`、字 `rgb(212,212,212)` | 已核（用 Monaco，既有差异） |
| `table-view` | 各示例默认皮 | 无默认白盒；白底来自示例 schema `background:#F7F7F7`（Amis 同） | 已核 |
| `app` | 基本用法 / 顶栏页脚 | 深色 Page/侧栏/面板无白盒（`light=0 low=0`） | 已核（Amis 无活示例） |
| `html` | 文档活示例 | Vamis 文档容器渲染「未知类型：(missing type)」（根 schema 只有 `body`，缺 `type`）；Amis 同例渲染为 Page 并显示「支持 Html」 | **未核** |

hover 实测补充：dropdown-button 普通项 hover 底 `oklch(0.3055 …)`、options `.vamis-select__item` hover 底 `oklch(0.3055 …)` / 字 `rgb(247,248,250)`、breadcrumb 下拉 `li` hover 底 `oklch(0.3055 …)`；禁用项保持 `rgb(120,133,149)` 且不亮 hover。

## 3. 修复（共享 token，不新增 `.dark .vamis-xxx` 皮肤）

### 3.1 breadcrumb 末项 / 下拉项误用浅色专用 `--image-hover-ink`

- 现象：`themes.css :root` 的 `--image-hover-ink: #0b0a22` 是浅色表面专用色（Alert 浅底 / Image hover 遮罩），`styles.css` 中 `.vamis-breadcrumb__item.is-last .vamis-breadcrumb__item-default`、`.vamis-breadcrumb__item-dropdown`、`.vamis-breadcrumb__dropdown > li` 错用它；深色下末项 / 下拉项变成近黑字叠暗底（对比 **1.11**，`vamis-dark` 扫描发现）。
- 对齐依据：Amis `_properties.scss:185-190` / `_breadcrumb.scss:41,100-101`：`--Breadcrumb-item-last-color` / `--BreadcrumbDropdown-item-default-color` 都是 `--colors-neutral-text-2`，`--BreadcrumbDropdown-item-default-bg: --colors-neutral-text-11`。
- 修复：`packages/vamis-ui/src/styles.css` 三条规则改 `color: var(--colors-neutral-text-2)`，下拉项底 `background-color: var(--colors-neutral-text-11)`（无新增 `.dark` 覆盖；两套主题靠中性阶反转）。
- 实测（`dual-site/desktop-dark`）：末项 `rgb(247,248,250)`、500 字重、14/21（与 Amis dark 同值同几何）；下拉根 70×81、字号 12/18、圆角 2px、padding `4px 0`（Vamis 与 Amis 尺寸 0 差）；下拉项 / li 字 `#f7f8fa` on `#182230`，hover 暗底。
- 回归：`packages/vamis-core/__tests__/dark-overlay.test.ts`（token 与自引用守卫，6 条）。

### 3.2 `:root --white` 自引用回归（`afc028cd`）

- 现象：上游提交 `afc028cd` 把 `styles.css:136` 的 `--white: #ffffff` 误改为 `--white: var(--white)`（自引用 → 该 token 失效、`var(--white)` 全部回退）。手核移动端时暴露：`vamis-tooltip--dark`（浅色下点 Remark 的暗色浮层）字色 `rgb(21,27,38)` on `rgba(0,0,0,.7)`；mobile Toast 字 `rgb(21,27,38)` on `rgba(0,0,0,.9)`（设计应白字）；`--badge-color` / `--primary-foreground`（`.dark`）等同样受影响。
- 修复：`--white: #ffffff;`（恢复「不随浅深色翻转的黑白」语义，注释恢复 `#ffffffe6`）。Amis `--white` 在 dark 下 alias 翻转的 `neutral-text-11`，而 Vamis 此 token 语义是固定白（注释约定），其余主题字色仍走 `--colors-neutral-text-2` 等中性阶，不冲突。
- 回归：`dark-overlay.test.ts` 断言 `--white: #ffffff` 且非 `var(--white)`，并守 `--tooltip-fg-dark` / `--toast-mobile-color` / `--badge-color` 仍消费它。

## 4. 双站对标（Amis 6.13.0，真浏览器）

### 4.1 桌面 1440（`desktop-light` / `desktop-dark`）

统一 Vamis 预览 790px（内 788）对 Amis 788；下表为浮层根元素：宽×高两站一致（0 实质几何差），颜色为深色实测。

| 场景（Vamis/Amis 示例） | 浮层根 | 两站尺寸 | Vamis 深色底 / 边 / 字 | Amis dark 底 / 边 / 字 | 结论 |
|---|---|---|---|---|---|
| remark（0/0） | Tooltip | 110×39 / 110×39 | `#0f151e` / `#334155` / `#f7f8fa` | `#070d14` / `#303640` / `#fff` | 几何 0 差；深底色差=全局 dark 色阶 |
| action-tooltip（30/36） | Tooltip | 110×39 同 | 同上 | 同上 | 0 差 |
| action-confirm（7/6） | confirm Dialog | 500×164 / 500×164 | `#182230` / `rgb(70,83,106)` | `#070d14` / `#303640` | 0 差；圆角 6 / 边宽 1 一致 |
| action-dialog（0/0） | Dialog | 500×165 / 500×165 | `#182230` / `#334155` | `#070d14` / `#303640` | 0 差 |
| dropdown-button（0/0） | 下拉菜单 | 160×106 / 160×106 | `#182230` / `#334155` / `#f7f8fa` | `#070d14` / `#303640` / `#fff` | 0 差；圆角 2 一致 |
| input-text（6/5） | TextControl popover | 738×42 / 738×42（rel-x 26/26） | `#182230` / `#334155` / 圆角 1px | `#070d14` / `#303640` / 圆角 2px | 0 差；圆角 1 vs 2 记差异表 |
| input-password（0/0） | 输入框 + 显隐钮 | 696×23 / 696×23；20×14 / 20×14 | 输入字 `#f7f8fa`；钮 `#f7f8fa` | 输入字 `#f7f8fa`；钮图标 `neutral-text-5`（wrapper 继承链接色） | 几何 0 差；显隐图标色走 token 记差异表 |
| toast（0/0） | Toast | 400×34 / 400×34 | `#182230` / `#182230` / `#f7f8fa` | `#070d14` / `#070d14` / `#f7f8fa` | 0 差（浅色也同尺寸/同阴影） |
| page-spinner（16/13） | Spinner overlay | 788×200 / 788×200 | `rgba(255,255,255,.1)`（与 Amis 同） | `rgba(255,255,255,.1)` | 0 差 |
| form-options-select（22/21） | Select popover | 738×106 / 738×106（rel-x 26/26） | `#182230` / `#334155` | `#070d14` / `#303640` | 0 差；padding 4px 0 vs Amis 0 + 内层留白 |
| formitem-remark（4/4） | Tooltip | 110×39 / 110×39 | 同 remark | 同 remark | 0 差 |
| options-dropdown（0/0） | Select popover | 738×106 / 738×106 | `#182230` / `#334155` | `#070d14` / `#303640` | 0 差 |
| table2-remark（48/48） | Tooltip | 82×39 / 82×39 | `#0f151e` / `#334155` | `#070d14` / `#303640` | 0 差 |
| table2-popover（43/43） | PopOver | 320×47 / 320×47 | `#182230` / `#334155` / `#f7f8fa` | `#070d14` / `#303640` / `#fff` | 0 差 |
| table2-quickedit-select（50/50） | QuickEdit popover | 320×107 / 320×107 | `#182230` / `#334155` / 圆角 2px | `#070d14` / `#303640` / 圆角 2px | 0 差；内层 select popover：Vamis 294×170（A–X 五项），Amis 另测文档时被页头语言浮层串扰，未计入 |
| card-dialog（0/0） | Dialog | 500×165 / 500×165 | `#182230` / `#334155` | `#070d14` / `#303640` | 0 差 |
| card-click-dialog（7/7） | Dialog | 500×165 / 500×165 | 同上 | 同上 | 0 差 |
| breadcrumb-dropdown（3/3） | 下拉 | 70×81 / 70×81（rel-x 83.2/82.2） | `#182230` / `rgb(70,83,106)` / `#f7f8fa` | `#070d14` / `#5c6066` / `#d4d6d7` | 0 差；选中/悬停 `--select-option-hover-bg` 暗底 |
| breadcrumb 末项 | 文本 | 56×17 / 56×21（内层 span vs Amis 链接行盒） | `#f7f8fa` 500 14/21 | `#f7f8fa` 500 14/21 | 颜色/字号/字重一致；行盒差为 Amis `a`/`span` 行高 |

静态默认皮（`dual-desktop.mjs` 采集）：`container`、`icon`、`tpl` 的 `light=0 low=0`；`tpl` 字色 Vamis `#f7f8fa` / Amis `#fff`（同源 token 深色差）；`icon` 示例文档本身字重/字号不同（Amis 文档示例内容与 Vamis 不同），`badge` 根选择器在 Amis 匹配到内层可见角标（`Vamis .vamis-badge` 是透明宿主），`avatar` 文字色 Vamis `#f7f8fa` / Amis `#fff` on `#d1d5db`，`wizard` 两站外层 wrapper 选择器不同（Vamis `.vamis-wizard` Panel vs Amis 首个 `Wizard` 节点）；这些均为选择器粒度/既有文档示例差，不是本任务新增可见样式差。`code` 两站渲染器不同（Vamis 只读 Monaco vs Amis Prism `<code>`，见 `website/src/components/code.md` 既有差异）。

### 4.2 移动 375（文档移动模式，`mobile-light` / `mobile-dark`）

两站文档移动 iframe：Vamis `preview-frame.html` 375×812（`env.mobileUI: true`）；Amis `examples/mobile.html` 365×812。宽度差 10px 来自两站文档手机壳自身，高度/字号差另记。

| 场景 | Vamis（375 iframe） | Amis（365 iframe） | 结论 |
|---|---|---|---|
| breadcrumb-dropdown | 下拉 70×81，浅 `#fff` / 字 `#151b26`；深 `#182230` / 字 `#f7f8fa`；12/18 | 70×81，浅 `#fff`；深 `#070d14` / 字 `#d4d6d7`；12/18 | 盒尺寸 0 差；深色底差同桌面全局色阶 |
| remark（点问号） | mobile Dialog（`[data-vamis-overlay="dialog"]`）375×133，浅 `#fff` / 深 `#182230`，字 `#f7f8fa`；同时 hover 出的 `.vamis-tooltip--dark` 44×22 `rgba(0,0,0,.7)` 字 **`rgb(255,255,255)`**（`--white` 修复后；修复前为 `rgb(21,27,38)`） | `cxd-Modal-content` 365×111，浅 `#fff` / 深 `#070d14`，字 `#f7f8fa`；无 tooltip | 移动端行为同为弹框提示；高度 133 vs 111 来自 Amis 移动字号 16/24 vs Vamis 14/21（全局移动排版差）；`--white` 回归已修并留实测 |
| dropdown-button | 下拉 160×106，浅白 / 深 `#182230`，字 `#f7f8fa` | 160×106，浅白 / 深 `#070d14` | 盒尺寸 0 差 |
| input-text（选择器） | popover 224×42（375 壳内满宽），浅 `#fff` / 深 `#182230` | popover 240×42（365 壳内满宽），浅 `#fff` / 深 `#070d14` | 高度 42 一致；宽度随壳（224 vs 240 因边距/字号差） |
| options-dropdown | 移动 PopUp `.vamis-popup` 375×320，浅 `#fff` / 深 `#182230` | 移动 `Select-popup`（`cxd-PopUp`）365×320，浅 `#fff` / 深 `#070d14` | 高度 320 一致、宽度随壳；Vamis 走 `VamisPopUp` 底栏、Amis 走 `PopUp`，同为底部面板 |
| action-confirm | `[data-vamis-confirm]` 375×176，浅 `#fff` / 深 `#182230` | 浅 365×176（`cxd-Modal-content`）；深色该 iframe 首帧未出按钮（重跑一次仍超时） | 浅色高度 176 一致、宽随壳；深色 Amis 取桌面 500×164 已核 |
| card-dialog | mobile Dialog 375×177，浅 `#fff` / 深 `#182230` | `cxd-Modal-content` 365×177，浅 `#fff` / 深 `#070d14` | 高度 177 一致；宽随壳 |
| input-password | 原生输入 204×23 + 显隐钮 20×14，浅字 `#151b26` / 深 `#f7f8fa` | 输入 210×21；浅字 `#151b26` / 深 `#f7f8fa` | 高度 23 vs 21 为 Amis 移动 16px 字号行高差（既有全局移动字号差） |
| toast | `.vamis-toast` 120×116 `rgba(0,0,0,.9)`，浅/深字 **`#ffffff`**（修复前浅色为 `rgb(21,27,38)` 不可读） | 点击「提示」后 2s 内 iframe 内无 `.Toast` 节点（Amis 移动示例未弹；桌面 Amis 已核 400×34） | Vamis 已核；Amis 移动 toast 缺失为其示例运行环境现象，记差异表 / 以桌面 Amis 为准 |

> 移动运行注意：Amis 文档 `examples/mobile.html` iframe 首次挂载为空壳，需等 `document.body.innerText` 非空再触发；`dual-mobile.mjs` 已加轮询等待并整体重跑（`mobile-report.json` 2026-12-24 10:44）。Vamis 移动页面 `pageerror/console error` 全程 0；Amis 移动 iframe 的 console error（findDOMNode 等）属其自身基线。Amis 移动 Select 的浮层类是 `.Select-popup`（`cxd-PopUp`/`dark-PopUp` 365×320），不是桌面 `.Select-popover`；Amis 移动 remark 只有 Dialog 没有 Tooltip，Vamis 真实手势点问号同样开 Dialog（VamisOverlay tooltip 仅 hover 事件出现）。

## 5. 差异表（均附 Amis 源码 / 既有规格依据）

| # | 差异 | 依据 | 处理 |
|---|------|------|------|
| 1 | 深色色阶：Vamis `.dark` `--background:#0f151e` / `--card:#182230` / 边 `#334155·#46536a`；Amis dark `--colors-neutral-*-11:#070d14` / `text-5:#d4d6d9` / `line-9:#303640` | Amis `themes/_dark-variables.scss:85,103,105,114`；Vamis `themes.css` `.dark` 段（全局深色层级决策，见 2026-12-23 多份验证规格） | 已知全局主题架构差；两站浮层均为暗底、几何 0 差，不改浮层 token 追 Amis 深色近黑（会破坏画布→Page→卡片的提亮层级） |
| 2 | 浮层根 margin：Vamis `VamisOverlay` 用定位坐标、根 margin 0；Amis PopOver/Tooltip 根带 `margin: 4px 0 0` / `-6px 0 0` 等 | Amis `_popover.scss` / `PopOver.tsx`；Vamis `VamisOverlay.vue` | 位置由 overlay 计算；与 Amis 视觉间距一致（`input-text`/`select` rel-x 26/26），无可见偏移；仅在计算样式 margin 字段可读出，记录不修 |
| 3 | `input-text` popover 圆角 Vamis 1px vs Amis 2px（浅/深） | Amis `PopOver` 圆角 `var(--borderRadius)`→2px；Vamis `--radius` / 既有 popover 规则 | 记录；属既有共享原语圆角差（非本次 token 改动） |
| 4 | input-password 显隐钮：Vamis `--input-password-icon-color: var(--muted-foreground)`（dark `#788595` / light 继承文色）；Amis `--input-password-view-icon-color: var(--colors-neutral-text-5)`；Amis 外层 `<a>` 继承链接色 | Amis `_components.scss:982,985` + `_text.scss:468-469`；Vamis `styles.css:362` | 几何 0 差（20×14）；颜色为既有 token 映射差，记入待后续 token 对齐（不属深色白盒问题） |
| 5 | `code` 渲染器：Vamis 只读 Monaco（深色 `vs-dark` `#1e1e1e`）；Amis 用 Prism `<code>`（`cxd-Code` / `mtk*` 高亮） | Vamis `website/src/components/code.md`「和 Amis 文档的差异」；Amis `renderers/Code.tsx` / `codemirror`? Prism `Code.tsx` | 既有已登记差异；深色手核仅验 Vamis Monaco vs-dark 与 Amis Prism 高亮各自可读 |
| 6 | `html` 文档活示例：Vamis 渲染「未知类型：(missing type)」占位；Amis 同 schema 渲染「支持 Html」 | Amis 文档渲染器对无 `type` 根默认 Page（`examples/mobile.html`/Playgroud 实测）；Vamis 文档 `doc-play__stage` 直传无 `type` schema，`Placeholder.vue:16` | 保留 **未核**（见 §6）；渲染器本身是 `tpl` 别名，`tpl` 已核；待文档 / 根 schema 默认对齐后补核 |
| 7 | Vamis 额外示例无 Amis 文档同页活示例：cards quickEdit Popover、avatar badge、wizard dialog、page remark | Amis `docs/zh-CN/components/{cards,avatar,wizard,page}.md` 无对应活示例（card quickEdit 只在属性表提 `submitQuickEdit`；avatar 文档无角标章节；page/wizard 无 remark/dialog 示例） | 这些在 Vamis 手核通过，Amis 对照按共享组件（Dialog/PopOver/Remark）已核结论 + 源码依据，不伪造同页示例 |
| 8 | Amis 文档页控制台：每次打开/操作有 1–2 条既有 React `findDOMNode`/主题警告类 console error；Vamis 页面 `pageerror/console error` 0 | Amis 6.13 docs 自身 | 基线噪声；Vamis 记录 errors=0 为证 |
| 9 | `wizard` 外层 wrapper：Vamis `.vamis-wizard` 为既含步骤条又含 Panel 的根；Amis 首个 `.Wizard` 节点高度不同（257 vs 148） | Amis `Wizard.tsx` 外层 `Wizard` + `Panel`；Vamis `Wizard.vue` 模板 | 选择器粒度差，不计缺陷；两站截图视觉均为暗 Panel |
| 10 | `badge` 选择器：Vamis `.vamis-badge` 是透明宿主，实际角标是 `.vamis-badge__text`；Amis `[class*="Badge"]` 可命中可见角标（红底白字） | Vamis `BadgeHost.vue`；Amis `Badge.tsx` | 采集粒度差；Vamis 深色手核已用 `vamis-dark` 的 `light/low` 扫描确认无白盒 |
| 11 | 375 移动字号：Amis 移动示例 16/24（Dialog root 16/24）；Vamis 14/21；由此 remark 弹框高 133 vs 111、input-text 宽 224 vs 240 | Amis `examples/mobile.html` / 文档移动壳字号；Vamis 移动预览未叠 16px 字号（既有全局移动排版 token 差，见 2026-12-24 反馈其他规格差异 #3） | 已写差异表；盒宽高随壳 / 字号差，不属深色浮层白盒或几何回归 |
| 12 | Amis 文档移动 iframe（`examples/mobile.html`）点「提示」按钮 2s 内不出现 Toast（桌面 Amis 正常 400×34；Vamis 移动 Toast 120×116 `rgba(0,0,0,.9)` 白字正常）；Amis 移动深色 iframe 首次未挂载出按钮（重跑仍超时一次） | Amis docs 移动运行环境现象（`examples/mobile.html`），非 Vamis 缺口；桌面 Amis Toast 与 Confirm 已实测一致 | 记录；以桌面 Amis 对照为准，Vamis 移动 toast 用真实点击核过（含 `--white` 修复后白字证据） |
| 13 | 移动端浮层载体：Vamis Select 走 `.vamis-popup` 375×320；Amis 走 `.PopUp`/`.Select-popup` 365×320；Vamis 下拉 160×106 vs Amis 160×106；Vamis 底部面板宽=壳宽、Amis=壳宽 | Vamis `VamisPopUp` / `PopUp.vue`；Amis `PopUp.tsx` / `Select.tsx` | 高度 320 一致、行为同为底部面板；宽度随壳，无可见偏差 |

## 6. 未核项与后续

- **`html`（未核）**：文档活示例根 schema 缺 `type`，Vamis 文档容器显示「未知类型：(missing type)」，深色默认皮无法通过该活示例手核（Amis 同例可渲染）。渲染器是 `tpl` 别名，`tpl` 深色默认皮已核。待文档 runner / 根 schema 默认对齐（或给该示例补 `type: page`）后补核；不在本卡改文档根容器行为。
- `formitem-autoFill` 的建议弹层在文档示例里未触达（`vamis-dark` `formitem-autofill` overlays=0）；其底层 `VamisOverlay`/`PopOver` 已由 options/select/popover 场景覆盖，`formitem-remark` 已手核 tooltip；后续若改 `autoFill.showSuggestion` 再补手核。
- `themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道，不挡打勾（表内口径）。

## 7. 回归与门禁

| 项 | 结果 |
|---|---|
| `pnpm typecheck` | **0**（exit 0） |
| core `__tests__/dark-overlay.test.ts` | 6/6 通过（新增：中性阶反转断言、breadcrumb 三规则 token、`--white` 非自引用、`--tooltip-fg-dark`/`--toast-mobile-color`/`--badge-color` 消费、浮层共享 token、无新增 `.dark .vamis-xxx` 皮肤） |
| core 相关 | `dark-overlay.test.ts` 6/6 + `style-system` 31 + `style` 46 + `style-palette` 9 + `breadcrumb` 5 = **97/97** 通过 |
| 分套件 | formula **185/185**；core **1348 passed / 3 failed（1351）**；editor **25/25**（4 文件）；sdk **955 passed / 2 failed（957）**（失败为既有 `i18n.test.ts` / `input-table-highlight-ui.test.ts`，与本任务无关） |
| HEAD 既有失败（非本任务） | core：`group.test.ts`（website `group.md` 已是 85% 但测试写死 `实现进度 75%`）、`mock-brand.test.ts`（`components/form/group.md:305` 正文小写 `amis-ui`）、`spec-layout.test.ts`（根目录 spec 24 vs GLOBAL_SPECS 白名单 23）；sdk：`i18n.test.ts` / `input-table-highlight-ui.test.ts`；新增 `dark-overlay.test.ts` 与相关 97 条全过 |
| SDK / editor | 未改渲染器 / 模板，无需新增 SDK 用例；CSS 用 Vamis 真站实测为准 |
| commits | 本任务只提交 `packages/vamis-ui/src/styles.css`、`dark-overlay.test.ts`、TODO/CONTEXT/lessons/本规格；不 push 远端 |

## 8. 证据索引

- 本地（不提交）：`.gstack/dark-overlay-verify-2026-12-24/vamis-dark/report.json` + `*.png`（27 交互 + 9 默认皮）
- 双站桌面：`.gstack/dark-overlay-verify-2026-12-24/dual-site/desktop-report.json`、`desktop-{light,dark}/{vamis,amis}-*.png`
- 双站移动：`.gstack/dark-overlay-verify-2026-12-24/dual-site/mobile-report.json`、`mobile-{light,dark}/{vamis,amis}-*.png`
- 脚本：`vamis-dark.mjs`、`dual-desktop.mjs`、`dual-mobile.mjs`、`probe-hover2.mjs`、`summarize.py`；日志 `vamis-dark-postfix.log`、`dual-desktop-light.log`、`dual-desktop-dark-fix.log`、`dual-desktop-qe.log`、`dual-mobile.log`
