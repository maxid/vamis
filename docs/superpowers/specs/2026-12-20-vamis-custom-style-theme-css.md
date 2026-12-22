# 全局 themeCss / wrapperCustomStyle 自定义皮肤管道

> 状态：**已实现（2026-12-20）** · 来源：组件 TODO / 设计文档「themeCss 是编辑器 CustomStyle / FormItem 工厂 HOC」
> 对照基准：Amis 6.13.0（`../amis` @ `43a33ee06`）`packages/amis-core/src/utils/style-helper.ts`、`packages/amis-core/src/components/CustomStyle.tsx`、`packages/amis/src/renderers/*.tsx`

## 1. Amis 6.13.0 契约（源码确认）

| 项 | Amis 源码行为 | Vamis 落点 |
|----|---------------|-----------|
| `themeCss` 结构 | `{ [classNameKey]: { [cssPropOrGroup:state]: value \| { subProp: value } } }`；编辑器的 `font:default` / `background:hover` / `padding-and-margin:default` / `radius:default` / `iconSize:default` 等都在 `formatStyle` 里展开 | `formatStyle` 对齐 `style-helper.ts` 同函数：状态 `default/hover/active/focused/disabled`（pseudo 为 `''/:hover/:hover:active/:focused/:disabled`）、`valueMap`、`inheritValueMap`、`radius` 四角、`iconSize` 三属性 |
| classNames 权重 | `{ key, weights?: { [state]: { important, parent, inner, pre, suf } } }`；输出 `parent + pre + key-id + suf + pseudo + inner` | 同左；`formatStyle` 保持 Amis 的字符串模板（包括 `parent` 为空时的前导空格、`inner` 紧贴 `{`） |
| `wrapperCustomStyle` | 嵌套选择器对象：`{ root: { prop: value, '子选择器': {...} } }` 或 `{ '.子选择器': { 'a,i': {...} } }`；非 `root` 顶层键生成 `.wrapperCustomStyle-id 子选择器`；`root` 里的属性原样输出（不转 camelCase，作者写 CSS 属性名） | `formatCustomStyle` 对齐 `traverseStyle` / `formatCustomStyle`；生成 `.wrapperCustomStyle-{id}` |
| 作用域 / id | 只用 schema `id`；`u:` 前缀在 class 与 style id 中剥掉；style `<style>` 的 id 为 `amis-{类名}`、`amis-wrapperCustomStyle-{id}`；`wrapperCustomStyle` 的类直接挂在宿主（如 Panel 根） | `setThemeClassName` / `insertCustomStyle` / `insertEditCustomStyle` / `removeCustomStyle` 对齐；`useCustomStyle` 从 schema `id` 取 |
| 表达式与 index | 值走 `resolveVariableAndFilter(value, data, '| raw') || value`；`hasExpression(themeCss)` 为真且 `data.index` 是 number 时，class 与 style id 追加 `-{index}`，每个行实例单独注入 | `resolveStyleValue` 走 `filterTpl(value, data, 'raw')`；`hasCustomStyleExpression`；`formatStyle` / `formatCustomStyle` / `setThemeClassName` / `useCustomStyleEffect` 都带 index 分支 |
| 注入与优先级 | `findOrCreateStyle` 建 `<style>` 并插到 `before` 类元素之前；`insertCustomStyle` 先插 themeCss，`insertEditCustomStyle` 后插 wrapperCustomStyle（同权重后者覆盖前者）；`env.customStyleClassPrefix` 加在生成规则前（Amis `value = prefix + ' ' + value` 只作用于首条规则，wrapper 逐条加） | 同名函数逐行对齐；`useCustomStyleEffect` 先 theme 后 wrapper；`env.customStyleClassPrefix` 已加入 `RendererEnv` |
| 多实例引用 | `styleIdCount` 按 `styleId`（id + 可选 index）计数，cleanup 时只在无其他实例引用时 `removeCustomStyle`；`doc` 取 `env.getModalContainer()?.ownerDocument` | `useCustomStyleEffect` 维护 `held` 引用计数并在 scope dispose 释放；`doc` 同源；watchEffect `flush: 'post'` 跟随响应式 schema / data 更新 |
| 表达式检测 | `isExpression`：`/(^|[^\\])\$\{[\s\S]+\}/` | `isStyleExpression` 同正则；`hasCustomStyleExpression` 同时覆盖对象的嵌套属性与值 |
| 着色器选择器适配 | Amis 各渲染器 `CustomStyle` 的 `classNames` 映射见源码 | 组件只声明自己的 `classNames` 权重；不写 `<style>`、不写 `.dark` 皮肤 |

## 2. 共享实现

- `packages/vamis-core/src/custom-style.ts`：纯函数 `formatStyle` / `formatCustomStyle` / `hasCustomStyleExpression` / `setThemeClassName` / `insertCustomStyle` / `insertEditCustomStyle` / `removeCustomStyle` / `findOrCreateStyle` / `insertStyle`，Vue 组合式 `useCustomStyle` / `useCustomStyleEffect`。
- `packages/vamis-core/src/CustomStyle.vue`：声明式挂载（供 Grid 列、Tabs 每个 tab 等需要在 `v-for` 中按子 schema 注入的场景）；只消费调用方传入的 `data`，不隐式回落外层数据域（对齐 Amis `{...column}` / `{...tab}`）。
- `packages/vamis-core/src/types.ts`：`RendererEnv.customStyleClassPrefix`。
- `packages/vamis-core/src/index.ts`：导出 `custom-style` 与 `CustomStyle` 组件。

### 本次接入的受管组件（9 个）

| 组件 | 根 / 区域 class 映射 | 说明 |
|------|---------------------|------|
| `panel` | root `baseControlClassName` + `wrapperCustomStyle`；header `headerControlClassName`；h3 `titleControlClassName`；body `bodyControlClassName`；footerWrap `footerControlClassName` | header 权重 suffix 用 `[data-vamis-panel-heading]` 替代 Amis `.cxd-Panel-heading`（Vamis 不搬 cxd 前缀） |
| `cards` | 根 `.vamis-cards-wrap`：`baseControlClassName` + `wrapperCustomStyle` | 与 Amis Cards.tsx 一致 |
| `tabs` | root `wrapperCustomStyle`；link/overflow `titleControlClassName`；toolbar `toolbarControlClassName`；content `contentControlClassName`；每个 tab：`panelControlClassName` 同时挂链接与 pane，另挂 `<CustomStyle>` | 权重 `inner` 用 `> button`（Vamis 结构 `div.vamis-tabs__link > button`，Amis 是 `li > a`）；复用 tab 的 `themeCss` / `id` / `data` |
| `grid` | root：`baseControlClassName` + `wrapperCustomStyle`；每列：`baseControlClassName` + `wrapperCustomStyle`，并逐列挂 `<CustomStyle>` | 列上取 `wrapperCustomStyle` 类名传入列 `themeCss`，对齐 Amis Grid.tsx 的现有判断；`packages/vamis-ui/src/styles.css` 用 `:where([data-vamis-grid])` 把默认列 / gap 规则权重降为与 Amis `.cxd-Grid-col--*` 同级，让单个类 themeCss 覆盖 gap 左右 padding 与列宽 |
| `flex` | root `baseControlClassName` + `wrapperCustomStyle` | 与 Amis Flex.tsx 一致 |
| `container` | `baseControlClassName` + `wrapperCustomStyle` | 默认 div 外壳 `display: contents`，皮肤落 `.vamis-container-body`（真正有盒子的 body）；`wrapperComponent` 非 div 落外层；`wrapperBody: false` 有皮肤时外壳成为真实盒子 |
| `each` | root `baseControlClassName` | 与 Amis Each.tsx 一致（Amis 不挂 wrapperCustomStyle 类） |
| `divider` | `titleWrapperControlClassName`（仅 horizontal 且有 title）、`titleControlClassName`；权重 `::before/::after` + `important` | 与 Amis Divider.tsx 一致 |
| `switch-container` | root `baseControlClassName` + `wrapperCustomStyle` | 与 Amis SwitchContainer.tsx 一致 |

> 其余 Amis 渲染器（表单家族 / Tooltip / Nav 等）尚未接入本管道；本次只核销上表受管组件的 `themeCss`（及已列出 `wrapperCustomStyle`）单项，不改变它们其它缺口 / 百分比 / 状态。

## 3. 测试与验证

- Core：`packages/vamis-core/__tests__/custom-style.test.ts`（21 条）——Amis 官方 `formatCustomStyle` 全部用例（6 条嵌套选择器）、`formatStyle` 状态 / 权重 / `radius` / `iconSize` / `inheritValueMap` / 表达式 / index 后缀 / 空值 / `valueMap`、`hasCustomStyleExpression`、`setThemeClassName`。
- SDK 集成（happy-dom）：`packages/vamis-sdk/__tests__/custom-style-ui.test.ts`（12 条）——Panel 全部区域 + wrapperCustomStyle 注入 / 卸载清理、theme 先于 wrapper 的注入顺序、styleIdCount 共享 id 卸载、缺 id / 缺 key、`customStyleClassPrefix`、Tabs root / 链接 / toolbar / content / 逐 tab pane + `<CustomStyle>`、Cards、Grid 列、Container（body / section / wrapperBody:false）、Flex / Each / Divider（::before/::after）/ SwitchContainer、Each 行表达式 + index 后缀、`registerTheme` token + `.dark` 类切换。
- `pnpm typecheck` = 0；`pnpm test` 通过（实现提交时 formula 185 + core 1114 + editor 8 + sdk 567 = 1874；2026-12-20 补核当前 HEAD formula 185 + core 1128 + editor 8 + sdk 575 = 1896）。
- 真实双站站点浏览器对比（2026-12-20，验收清单第 11 项；`../amis` 本地没有 node_modules、无法起 8888，改用真实可访问的 Amis 官方文档站与 Vamis 文档站）：
  - 打开 Amis 官方文档站 `https://aisuda.bce.baidu.com/amis/zh-CN/components/<comp>` 与 Vamis 文档站 `http://127.0.0.1:5173/components/<comp>`（Playwright Chromium；桌面 viewport 1350×1000，两站预览容器同宽 **788px**；移动走各站自带移动预览：Vamis `preview-frame.html` **375**×812，Amis `mobile.html` **365**×490；浅 / 深色分别用 `vamis-theme=dark` / `amis-theme=dark`）。
  - 用页面上的「编辑 Schema」/「编辑代码」为 9 个受管组件分别注入同一份 `themeCss` + `wrapperCustomStyle` schema（同数据 / 同状态）：Panel 根 + header / title / body / footer、Cards（文档站原始 5 条数据）、Tabs（启用 / 禁用 + hover + 切到第二 tab）、Grid 根 + 两列、Flex、Container、Each、Divider（titleWrapper `::before/::after` + title）、Switch-container。共 **72 次站点运行、460 项目标计算样式属性 Amis 与 Vamis 全部相等（0 失败）**；Tabs hover / active(`focused`) / disabled 文字色、切到第二 tab 后 link / pane 背景也相等。
  - Switch-container 的 Amis 官方文档站路由 `/zh-CN/components/switch-container` 当前返回 HTTP 500（6.13 未发布该页）；改在 Amis 官方文档站 `/zh-CN/components/container` 页注入同一 switch-container schema 做浏览器对照（JSON 记录标 `hostComp: "container"` / `fallbackReason`）。
  - 证据（不入库）：`/tmp/vamis-site-evidence/site/screens/`（逐站预览图 + 整页图）、`/tmp/vamis-site-evidence/site/side-by-side/`（36 张并排图）、`/tmp/vamis-site-evidence/site/metrics/`（72 份逐运行 JSON）、`/tmp/vamis-site-evidence/site/site-diff-report.json`（`records: 72`、`checks: 460/460`、`targetDiffs: []`、`assertionErrors: []`）。
- SDK 级预核（保留作回归定位）：同一页面同一 schema / data，桌面 1000×1400、375×812，浅色 / 深色；Amis 6.13.0 官方 SDK 从 unpkg 加载 `sdk.js` + 未加 Scope 前缀的 `lib/themes/cxd.css` / `lib/themes/dark.css` + `lib/helper.css`，Vamis 使用 `pnpm sdk:build` 产物；截图与计算样式见 `/tmp/vamis-theme-evidence/`。SDK 对照不能代替上面真实站点证据；`customStyleClassPrefix` 的注入形式与 `.dark` 切换由 SDK 测试覆盖，`registerTheme` 的 token 对照见既有 `theme.test.ts` / `embed.test.ts` 与本轮新增 `registerTheme` SDK 用例。

## 4. 与 Amis 的差异

### 4.1 管道实现的自适应差异（均有 Amis 源码依据）

| 项 | Vamis 行为 | Amis 源码依据 / 理由 |
|----|-----------|----------------------|
| Panel header 权重后缀 | `suf: '[data-vamis-panel-heading]'` | Amis Panel.tsx `suf: '.${ns}Panel-heading'`（`.cxd-Panel-heading`）；Vamis 不搬 cxd 前缀，用宿主真实 data 属性获得等价特异性 |
| Tabs title 权重 `inner` | `> button` | Amis Tabs.tsx 权重 `> a`，其 DOM 为 `li.cxd-Tabs-link > a`；Vamis DOM 为 `div.vamis-tabs__link > button`，同一权重语义 |
| Tabs `panelControlClassName` 挂点 | tab 链接、溢出菜单项、pane 都挂 | Amis `Tab` 把 `tab.props.className`（Tabs.tsx 传入 `setThemeClassName(panelControlClassName)`）同时挂到 Tabs-link `li` 与 Tabs-pane div |
| Grid 列 `wrapperCustomStyle` 类 | 由列 `themeCss` 是否 truthy 决定是否输出 `wrapperCustomStyle-{id}` | 逐行对齐 Amis Grid.tsx `renderColumn` 的 `setThemeClassName({ name: 'wrapperCustomStyle', themeCss })`（传入列 `themeCss` 而非 `wrapperCustomStyle`） |
| Grid 默认 CSS 权重 | `:where([data-vamis-grid])` 归零宿主属性权重 | Amis 默认列 / gap 规则是 `.cxd-Grid-col--*` / `.cxd-Grid--* > div`（约 0,1,0–0,1,1）；Vamis 原 `[data-vamis-grid] > [data-col]` 为 0,2,0 会压过单类 themeCss，使 baseControlClassName 无法覆盖左右 padding |
| Container 皮肤落点 | 默认 div（`display:contents`）时 themeCss / wrapper 类落 `.vamis-container-body`；非 div 落外层；`wrapperBody:false` + 皮肤时外壳切成真实盒子 | Amis Container 外层 `.cxd-Container` 本身是有盒子的根；Vamis 外壳是扁平 `display:contents`，皮肤必须落到实际 body 盒子才对可见 UI 生效 |
| `CustomStyle.vue` 数据 | 仅显式 `data` prop，不注入外层数据域 | Amis CustomStyle 位于 Grid/Tabs 时用 `{...column}` / `{...tab}`，不会自动读取父数据域；`useCustomStyle` 组合式默认取注入数据（对应 Amis 普通渲染器 `{...this.props}`） |
| `hasCustomStyleExpression` | 额外检测顶层平坦字符串中的 `${...}`；Amis `hasExpression` 对 `traverseStyle` 展平后的顶层字符串用 lodash `some` 按字符迭代，检测不到平坦字符串表达式 | 增强侧，避免顶层 `{ color: '${c}' }` 漏判；不改变 Amis 能检出的嵌套 `themeCss` 行为 |
| 表达式依赖清理 | `watchEffect` 响应 schema/data 变化并移除空 themeCss；实例改为显式 held 引用计数 | 对应 Amis CustomStyle 的 `useEffect` 依赖 + `styleIdCount`；Vamis 额外处理 id 消失再回来时的计数一致性 |

### 4.2 视觉 / 计算样式实测中仍存在的既有基础皮肤差异（非本管道引入，不据此改动百分比）

以下差异来自组件默认皮肤 / 全局 token，不是 themeCss 注入结果；本次实测记录下来供后续对应组件任务核销，Vamis 未在本任务修改这些基础样式，也没有据此把任何组件标成 80%+/100%。

| 项目 | Amis 6.13.0 计算值 / 盒子 | Vamis 计算值 / 盒子 | Amis 源码依据 | 归属 |
|------|--------------------------|---------------------|---------------|------|
| 深色继承文字色 | 真实文档站 dark 主题根文字 `rgb(255, 255, 255)`、标题区继承 `rgb(242, 243, 245)`（SDK/CDN dark.css 预核时根文字 `rgb(232, 234, 237)`） | 根文字 `rgb(247, 248, 250)`、标题区继承 `rgb(237, 241, 247)`（Vamis dark token） | Amis `amis-ui/scss/themes/dark-variables.scss` / 文档站 dark 主题；Vamis `themes.css` 的 dark 档 | 全局主题 token（既有） |
| 375px 基础字号 / 行高 | `16px / 24px` | `14px / 21px` | Amis cxd CSS `@media (max-width:767px){:root{--fontSizeBase:var(--fontSizeLg)}}`；Vamis `.vamis-root` 固定 14px | 全局响应式 token（既有） |
| Panel 区域默认边框 | 多数区域 `border-top-style: none` / `border-color` 透明 | 默认 1px `var(--border)` 分隔线 | Amis `_panel.scss` 仅色档面板设置部分边框；Vamis `.vamis-panel` 现有分隔线 | `panel` 默认皮肤（既有；Panel 仍 76%） |
| Panel 高度（同内容） | 桌面 193px；375 下 204px（正文/脚注 padding 与 mobile 字体） | 桌面 198px；375 下 198px | 上述边框 / 行高差异叠加 | `panel` 默认皮肤（既有） |
| Cards 卡片项默认皮肤 | 同 5 条数据、同宽：根高桌面 229px / 移动 542px | 根高桌面 241px / 移动 541px | Amis `_cards.scss` / `_card.scss` 的 `--gap-*` / item 间距与字号；Vamis `.vamis-cards`（gap 12px）/ `.vamis-card` | `cards` 默认皮肤（既有；TODO cards 80%，`itemClassName` 像素级栅格另列） |
| Tabs 默认 chrome | toolbar `display:flex; margin-left:12px`；内容有上边框；pane `display:flex; padding:0 16px 0 0; overflow:hidden`；按钮圆角 4px / 2px（dark） | toolbar `display:block; margin-left:0`；内容无上边框；pane `display:block; padding:12px; overflow:visible`；按钮无圆角 | Amis `_tabs.scss` + `Tabs.tsx`；Vamis `.vamis-tabs` 现有默认皮肤 | `tabs` 默认皮肤（既有；任务 14） |
| Grid 未写 `md` 列在 375 下左右 padding | `0px`（`.cxd-Grid-col--md6` 的 padding 只在 ≥768px 生效） | `8px`（Vamis `[data-col]` 基础规则始终加） | Amis `_grid.scss` media 查询；Vamis `:where([data-vamis-grid]) > [data-col]` | `grid` 响应式默认皮肤（既有） |
| Each / Divider 等基础边框、默认卡片面 | 默认区域边框透明 / none；Amis cxd 面板/卡片 token 面；Divider 375 高度 8px | Vamis 1px border / `--card` 面；Divider 375 高度 16px | Amis 各 `_*.scss` 默认值（无 border / 使用 fill token）；Vamis 现有默认皮肤 | 各自组件默认皮肤（既有） |

### 4.3 真实站点对比中的宿主布局差异（非组件样式，不据此改皮肤）

| 项 | 站点实测 | 归属 |
|----|----------|------|
| 桌面预览容器 | 两站文档页预览容器同为 788px；组件根 rect 宽 Amis 764px vs Vamis 762px（Panel / Cards / Flex / Container / Each / Switch-container），来自两站文档页 Page body 宿主内边距差 | 文档站宿主布局（既有，不计组件皮肤） |
| Grid 根 / 列宽 | 同预览容器下 Amis Grid 根 780px vs Vamis 762px、Amis 列宽 380px vs Vamis 371px；Amis `_grid.scss` 默认 gutter 使用负 margin，Vamis 默认无（TODO grid 行已记录「Amis 16px gutter 折半 padding + 负 margin」）；列 2 无显式 padding 时 375 下 Amis 0px vs Vamis 8px 见 §4.2 Grid 行 | 文档站宿主 + Grid 默认响应式皮肤（既有） |
| 移动预览 | Vamis `preview-frame.html` 375px iframe、Page body 左右各 32px → 组件可用 311px；Amis `mobile.html` 365px iframe、左右各 16px → 可用 333px；截图绝对宽 / 高坐标不同，但 460 项目标 padding / border / radius / color / background / font 值全等（移动继承字号见 §4.2） | 两站官方文档站宿主 iframe / Page body 既有布局 |

结论：**themeCss / wrapperCustomStyle 本体的数据契约、注入顺序、作用域、表达式 / index、前缀以及 9 个受管组件的自定义计算样式在浅 / 深 × 桌面 / 375 全部与 Amis 对齐（真实双站文档页浏览器 460/460 项目标计算样式相等、0 失败，见 §3；SDK 级预核亦全等）**；上表保留的是 Vamis 既有基础皮肤差异，已附 Amis 源码依据并记录，不通过皮肤管道掩盖，也不在任何 TODO 中替这些差异背书。
