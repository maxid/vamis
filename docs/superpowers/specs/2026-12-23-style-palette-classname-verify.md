# 样式收尾：色盘表逐页核对 + 其余 `xxxClassName` 双站核验（2026-12-23）

> 任务：`t-mxukonj8-v2girl` · `22｜样式收尾：色盘表与剩余 xxxClassName`
> 基准：Amis **6.13.0**（`../amis`；文档站 `http://localhost:8888`）
> Vamis：`http://127.0.0.1:5173`；样式规范：[2026-11-15-vamis-style-standard.md](./2026-11-15-vamis-style-standard.md)
> 范围：`/style/typography/text-color`、`/style/background/background-color`、`/style/border/border-color` 三张色盘表 + Vamis 渲染器 `*ClassName` 子节点消费点。Panel 像素级归 Panel 收口卡（`docs/superpowers/specs/component/layout/2026-12-22-panel-dual-site-verify.md`），本卡不重复。

## 1. 色盘表：Amis 6.13.0 逐档核对

对照 Amis `packages/amis-ui/scss/_variables.scss` `$colors`、`helper/typography/_text-color.scss`、`helper/background/_background-color.scss`、`helper/border/_border-color.scss` 与 Vamis `website/scripts/gen-style-helper-pages.mjs` / `helpers-palette.css`。

### 1.1 发现的真实差异与修复

| # | 差异 | Amis 6.13.0 依据 | 修复 |
|---|---|---|---|
| 1 | `text-light` / `text-dark` 未进表（CSS 已生成） | `_text-color.scss` 102 行：`light` `#f8f9fa`、`dark` `#343a40` | 补表行 + 活示例；Vamis 表 105 行（102 Amis + 3 Vamis 语义扩展） |
| 2 | `bg-light` / `bg-dark` 未进表 | `_background-color.scss`：`#f8f9fa` / `#343a40` | 补表行 + 活示例 |
| 3 | `bg-<color>-transparent` / `bg-<color>-current` 共 18 档完全缺失（CSS + 表） | `bg-colors-map` 递归每一层调色盘都发 `-transparent` / `-current`（9 组 × 2） | 生成器 `emitPaletteBlock` 补齐 18 档（含 hover/focus/active/disabled/group-hover/m:/pc: 全前缀）；表 124 行（121 Amis + 3 Vamis 扩展） |
| 4 | `bg-transparent` / `bg-current` 用了 `background-color`，Amis 是 `background` 简写（会重置 `background-image`） | `_background-color.scss` `bg-colors` / `bg-colors-map` | 生成器对 transparent/current 输出 `background:`；其余仍 `background-color:` |
| 5 | `border-black` / `border-white` / `border-info` / `border-warning` / `border-light` / `border-dark` 未进表 | `_border-color.scss` 100 行 | 补表行 + 活示例；表 105 行（100 Amis + border-transparent/current 2 + Vamis 语义扩展 3） |
| 6 | `text-secondary` 表写 `var(--secondary-foreground)`，实际 CSS 是 `var(--secondary)`；且 `--secondary` 是 fill-9 近白，浅色下文字不可见 | Amis `text-secondary` = `#6c757d`（次要文字灰） | 生成器改为 `var(--text-secondary)`（= neutral-text-4 `#5c5f66`，Amis 次要文字角色）；表 / 测试同步；`bg-secondary` / `border-secondary` 仍走 `--secondary` |
| 7 | `border-destructive` 在表里但 helpers CSS 未定义 | Vamis 语义扩展 | `helpers-utility.css` 补 `.border-destructive { border-color: var(--destructive); }` |
| 8 | `helpers-utility.css`（`@layer components`）与 `helpers-palette.css`（`@layer utilities`）重复定义 22 个颜色 helper，`text-secondary` 两处值不同 | 样式规范 §1 一个量只有一处定义 | 删除 utility 里被 palette 覆盖的 30 个重复选择器（含 `m:` / `pc:`），palette 成为唯一来源 |
| 9 | `text-danger` 表 Properties 列夹带 `；Amis \`text-danger\`` 破坏表结构 | — | 清理为 `color: var(--destructive)` |

### 1.2 与 Amis 的差异（保留，写入三张页面「与 Amis 的差异」）

| 类 | Amis 6.13.0（`$colors`） | Vamis | 依据 |
|---|---|---|---|
| `text-primary` / `text-success` / `text-info` / `text-warning` / `text-danger` | `#007bff` / `#28a745` / `#007bff` / `#fad733` / `#dc3545` | `var(--primary)` / `var(--success)` / `var(--info)` / `var(--warning)` / `var(--destructive)` | 语义色走 token（`.cursor/rules/style.mdc`），换主题色点 / 深浅色跟着变 |
| `text-secondary` | `#6c757d` | `var(--text-secondary)`（neutral-text-4） | 次要文字角色；不与 `bg-secondary` / `border-secondary` 共用 `--secondary`（面填充） |
| `bg-primary` / `bg-secondary` / `bg-success` / `bg-info` / `bg-warning` / `bg-danger` | 固定 hex（文档表 `bg-warning` 误写 `#28a745`，源码 `$colors.warning` 是 `#fad733`） | 对应语义 token | 同上 |
| `border-primary` / `border-secondary` / `border-success` / `border-info` / `border-warning` / `border-danger` | 固定 hex | 对应语义 token | 同上 |
| `text-destructive` / `text-foreground` / `text-muted-foreground`、`bg-destructive` / `bg-muted` / `bg-card`、`border-border` / `border-input` / `border-destructive` / `border-transparent` / `border-current` | 无 | shadcn token 别名 / Tailwind 同名工具 | Vamis 语义扩展，不覆盖 Amis 同名类 |
| 状态 / 响应式 | `hover:` / `active:` / `focus:` / `disabled:` / `group-hover:` / `m:` / `pc:` | 同名同值 | 生成器全量写入；浏览器实测 0 差异 |

## 2. `xxxClassName` 消费点

用 Amis 6.13.0 schema 接口（含继承解析）与渲染器源码消费点逐个核对；Vamis 已在 `resolveClassName` 里支持字符串 / 对象表达式 / 模板。本轮补齐：

| 渲染器 | 字段 | 落点（对齐 Amis） |
|---|---|---|
| `Progress.vue` | `progressClassName` | `.vamis-progress` 根（Amis `Progress` 内层前缀根） |
| `display/QRCode.vue` | `qrcodeClassName` | 二维码 `<svg>`（Amis `QRCodeRender` 的 `className`） |
| `form/ButtonGroupSelect.vue` | `btnClassName` / `btnActiveClassName` | 每个选项 `Button`；选中项叠加 `btnActiveClassName` |
| `form/FieldSet.vue` | `headingClassName` / `bodyClassName` | `<legend>` / `.vamis-fieldset__body`（Amis 透传 Collapse） |
| `form/InputCity.vue` | `itemClassName` | 省 / 市 `SelectItem`（Amis `itemClassName`） |
| `form/InputRating.vue` | `charClassName` / `textClassName` | 星形 `.vamis-rating__star` / 数值 `.vamis-rating__value` |
| `form/NestedSelect.vue` | `menuClassName` | `.vamis-nested-select__menu` |
| `rest/DropdownButton.vue` | `menuClassName` | `ul.vamis-dropdown-menu`（Amis `DropDown-popover`） |
| `rest/Card2.vue` | `bodyClassName` | `CardContent` 根 |
| `form/InputSubForm.vue` | `addButtonClassName` / `itemClassName` / `itemsClassName` | 新增按钮 / 每个 item / items 容器 |
| `layout/Timeline.vue` | `timeClassName` / `titleClassName` / `detailClassName` | 时间 / 标题 / 详情；item 同名优先（`item.xClassName \|\| schema.xClassName`） |
| `Image.vue` | `imageControlClassName` / `imageContentClassName` / `titleControlClassName` / `desControlClassName` / `iconControlClassName` / `imageGallaryClassName` | `.vamis-image` / `.vamis-image-thumb` / title / caption / 放大图标 / `ImageGallery` 根（新增 `galleryClass` prop） |
| `Images.vue` | `listClassName` / `imageGallaryClassName` | `.vamis-images` 列表 / 透传每个 Image 的 gallery class |
| `form/InputFile.vue` | `btnClassName` / `btnUploadClassName` | 选择上传按钮 `.vamis-file__select` / 手动上传 `.vamis-file__upload-btn`（仅 `input-file`，Amis InputImage 不消费这两个字段） |
| `rest/Tasks.vue` | `btnClassName` / `retryBtnClassName` / `tableClassName` | 操作按钮（重试优先 `retryBtnClassName \|\| btnClassName`）/ `Table` 根 |
| `display/Video.vue` | `playerClassName` | 视频容器（Amis `Video-player`） |
| `Wizard.vue` | `stepsClassName` / `stepClassName` / `bodyClassName` / `footerClassName` / `actionClassName` | steps `<ol>` / step `<li>` / body / footer 操作区 / 每个 action 按钮（自定义 actions 合并 className） |
| `form/InputTable.vue` | `toolbarClassName` | `.vamis-input-table-toolbar` |
| `data/CRUD2.vue` | `headerToolbarClassName` / `footerToolbarClassName` | header / footer 工具栏容器 |
| `CRUD.vue` | `tableClassName` / `headerClassName` / `footerClassName` / `itemClassName` | 手写 `Table` / `TableHeader` / 底栏 / Cards 子 schema |
| `Dialog.vue` / `Drawer.vue` / `OverlayHost.vue` | `headerClassName` / `bodyClassName` / `footerClassName` | 弹层 header / body / footer（Amis Dialog/Drawer 透传；`dialogBodyClass` 改为 `resolveClassName`） |
| `form/Checkboxes.vue` | `itemClassName` / `labelClassName` | 选项根 / 选项文字（含全选行） |
| `form/Radios.vue` | `optionClassName` / `labelClassName`（deprecated 别名） | 每个选项 `<label>`（`optionClassName ?? labelClassName`，同 Amis） |
| `TooltipWrapper.vue` | `tooltipClassName` / `tooltipArrowClassName` | 已由 `tooltipLayerSchema` 透传到 `VamisTooltipLayer`（本轮核实，非缺口） |

### 2.1 不接线 / 不适用（有源码依据）

| 字段 | 依据 / 处置 |
|---|---|
| Breadcrumb `dropdownClassName` / `dropdownItemClassName` / `separatorClassName` | Amis 6.13.0 `Breadcrumb.tsx` 只在 schema 声明，渲染器源码不消费；Vamis 同样不接 |
| Nav `overflowListClassName` / `togglerClassName` / `popupClassName` | Amis `overflowListClassName` / `togglerClassName` 只声明不消费；`popupClassName` 用于 rc-menu 嵌套浮层，Vamis Nav 当前无嵌套浮层 DOM |
| Progress `progressBarClassName` | Amis 只在 defaultProps 声明，Progress 组件源码不消费；Vamis 不接 |
| ButtonGroup `btnClassName` / `btnActiveClassName` | Amis `ButtonGroup.tsx` 只声明不消费；真正消费在 `ButtonGroupSelect.tsx`（已接） |
| CRUD `innerClassName` | Amis `CRUD.tsx` 只声明不消费 |
| Image `avatarClassName` 等 Card 字段 | 来自其他接口同名 `type: 'image'` 解析噪声；Amis `Image.tsx` 不消费 |
| Combo `columnClassName` / InputTable `innerClassName` / InputDate `iconClassName` / ChartRadios `labelClassName` / InputArray `addButtonClassName`·`formClassName` / InputImage `btnClassName`·`btnUploadClassName` | Amis 6.13.0 源码只声明（或仅内部赋值）不消费，Vamis 不接 |
| Formula `variableClassName` / `functionClassName` | Amis 传给 FormulaEditor 的变量 / 函数面板；Vamis `input-formula` 是只读计算结果输入，无该面板 DOM，记为未适用 |
| Timeline `iconClassName` | Amis 传给节点图标；Vamis Timeline 只画圆点、未实现 icon 节点，记为未适用 |
| Video `framesClassName` | Amis 用于缩略帧列表；Vamis Video 无帧列表，记为未适用 |

## 3. 浏览器双站实测（真实打开 Vamis 5173 / Amis 8888）

**方法**：Playwright（chromium headless）打开两站真实文档页；`localStorage` 预置 `amis-theme=cxd|dark`、`vamis-theme=light|dark` 并重新加载。配置 4 组：`desktop-light`（1440×1000）、`desktop-dark`、`mobile-light`（375×812）、`mobile-dark`。在同页注入固定宿主，以同名 helper 类构造相同示例，采集 `getComputedStyle`（color / backgroundColor / backgroundImage / borderTopColor / fontWeight），并截图。脚本与原始数据在 `.gstack/style-verify-2026-12-23/`（不入库）。

### 3.1 色盘 helper（三页 × 4 配置 × 2 站）

| 页面 | 表行 | 与 Amis 同值 | 预期差异（语义 token / Vamis 扩展） | 意外差异 |
|---|---|---|---|---|
| text-color | 105 | 97（浅）/ 96（深） | 8（浅）/ 9（深） | **0** |
| background-color | 124 | 115 | 9 | **0** |
| border-color | 105 | 95 | 10 | **0** |

- 4 组配置结果一致（桌面 / 375px、浅 / 深）。
- 状态 / 响应式抽样（`hover:bg-gray-500`、`hover:bg-gray-transparent`、`hover:bg-red-current`、`focus:text-green-700`、`active:bg-gray-500`、`disabled:bg-gray-500`、`m:bg-blue-500`、`pc:bg-blue-500`、`m:hover:bg-gray-500`、`pc:hover:bg-gray-500`、`group-hover:text-red-500`）：**stateDiff 0**；group-hover 两站均 `rgb(239, 68, 68)`。
- 语义差异样例（desktop-light / desktop-dark）：`text-primary` Amis `rgb(0,123,255)` 两主题固定；Vamis 浅 `rgb(36,104,242)`、深 `rgb(36,104,242)`（brand-5 实色）。`text-success` Amis `rgb(40,167,69)`；Vamis 浅 `rgb(48,191,19)`、深 `oklch(0.68 0.14 145)`。`text-secondary` 修复后 Vamis 浅 `rgb(92,95,102)` / 深 `rgb(212,218,227)`。
- 证据：`.gstack/style-verify-2026-12-23/shots/{config}-{site}-{page}-page.png`、`…-host.png`；原始计算样式 `.gstack/style-verify-2026-12-23/metrics/color-palette.json`。

### 3.2 `xxxClassName` 注入对照（25 个探针 × 4 配置）

同 schema 注入两站（Amis `minimal.ts` render / Vamis SDK embed），探针按唯一 helper 类名在宿主内找落点并读计算值：

- 4 组配置一致：**11/25 计算值完全相同**（`fieldset-body`、`qrcode`、`checkboxes-item`、`bgs-btn`、`card2-body`、`wizard-steps`、`wizard-body`、`wizard-footer`、`wizard-action`、`subform-add`、`video-player`）。
- 其余 14 项分类（均为已知全局条件或结构差异，不是字段没接线 —— 类名都已在 DOM 上）：
  1. **层叠优先级**：Vamis helper 在 `@layer utilities`，组件默认样式是 unlayered（如 `.vamis-fieldset__legend { color: var(--text-color) }`、`.vamis-progress { color: ... }`、`.vamis-rating__star`、`.vamis-timeline__time`、`.vamis-checkboxes` 文字、`.vamis-radios__option`、`.vamis-wizard__step`、`.vamis-subform__item`），unlayered 压过 utilities → helper 计算值未生效（`fieldset-heading`、`progress`、`timeline-time`、`timeline-detail`、`timeline-item-time`、`rating-char`、`checkboxes-label`、`radios-option`、`wizard-step`、`subform-item`）。Amis 部分节点同样被自身组件 CSS 压过（如 `timeline-time` / `timeline-detail` / `timeline-title` 的 `text-red-500` / `font-bold` 在 Amis 计算值也是默认值 `rgb(21,27,38)` / `400`）。Vamis 与 Amis 的差别是 Vamis 用 layer 管 helper（Tailwind v4 机制），需后续全局把组件 CSS 降层或给作者 helper 提权，不在本卡范围。
  2. **默认值差异**：`timeline-title` Vamis 默认 `font-weight: 500`（`.vamis-timeline__title`）vs Amis 默认 400 —— 属 Timeline 默认皮肤差异，已记录。
  3. **结构差异**：`rating-text`（Amis 需 `showValue` 才渲染数值文本，Vamis 始终渲染）、`bgs-active`（未点击时两站都无 active）、`subform-item` / `subform-items`（Amis 的 `input-sub-form` 未按该 schema 渲染出对应 DOM）。
- 证据：`.gstack/style-verify-2026-12-23/shots/{config}-{site}-classnames.png`；原始数据 `.gstack/style-verify-2026-12-23/metrics/classnames.json`。

## 4. 自动化门禁

- `pnpm typecheck`：**0**。
- `pnpm test`：**2143 passed**（formula 185 + core 1227 + editor 23 + sdk 708；含新增 `packages/vamis-core/__tests__/style-palette.test.ts` 9 条、`classname-wiring.test.ts` 3 条、`packages/vamis-sdk/__tests__/classname-ui.test.ts` 7 条）。
- 色盘守卫覆盖：三通道类数（102/121/102）、缺失档补回、`bg-<palette>-transparent/current` 与状态/响应式前缀、`background` 简写、hex 档值、表行与 CSS 逐项一致、`text-secondary` 唯一来源、utility/palette 不重复、三页 90% 已完成 + 差异表。
- `xxxClassName` 守卫：每个已接线渲染器文件包含字段；不适用字段写入本规格；SDK 运行时 7 条挂载断言（含 Timeline item 覆盖、ButtonGroupSelect 选中态、NestedSelect 菜单）。

## 5. 剩余风险

- **helper 与组件默认样式的层叠优先级**（见 3.2 #1）：全局机制问题；本轮只保证 `xxxClassName` 落到与 Amis 相同的子节点并接 `resolveClassName`，不改 14k 行 `styles.css` 的层。
- 色盘语义色仍走 token，与 Amis 固定 hex 的差异是设计选择（已写入三页差异表）。
- 部分 Amis 声明但不消费的字段（§2.1）保持不接，避免造出 Amis 没有的行为。
- 浏览器探针的 Amis 侧 console 有既有 React 警告（findDOMNode / legacy context / video-react defaultProps），无页面异常；Vamis 侧仅测试用视频 URL 解析失败的既有 console error（`ERR_NAME_NOT_RESOLVED`，测试资源域名，不涉及生产）。
