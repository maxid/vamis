# Vamis 样式系统（Amis 水标 × shadcn 哲学）

- 日期：2026-10-23
- 状态：部分落地（目录已齐；`/style` 活示例按 **计算样式 / 盒模型** 对标，不是截图近似。进度按盒模型对齐程度，不是按「有 helper」。`box-sizing` / `display` / `overflow` / `position` / `float` / `clear` / `top-right-bottom-left` / `visibility` / `z-index` / `flex-direction` / `flex-wrap` / `flex` / `flex-grow` / `flex-shrink` / `flex-order` / `grid-cols` / `grid/column-start-end` / `grid-rows` / `grid/row-start-end` / `grid-flow` / `grid-auto-columns` / `grid-auto-rows` / `gap` / Box Alignment 全页 / Spacing 全页 / Sizing 全页 / Typography / Border Radius·Width·Style / Box Shadow / Opacity / `state` 与三类颜色色盘表（`text-color` / `background-color` / `border-color`，2026-12-23 逐档对齐 Amis 6.13.0，90%）已按该口径对齐（hover 全矩阵已进 SDK）。`registerTheme` 已接；其余 `xxxClassName` 消费点已补（未适用字段见 [验证规格](./2026-12-23-style-palette-classname-verify.md)））
- 关联：
  - [样式规范](./2026-11-15-vamis-style-standard.md)：写组件样式照着做的条款（标尺 / 色号 / 图标 / `:style` / 守卫）。本文是设计由来
  - [运行时语义设计](./2026-10-20-vamis-runtime-semantics-design.md) §13
  - [组件 P0 TODO](./2026-10-20-vamis-component-todo.md)
- 参考：
  - Amis 文档：`../amis/docs/zh-CN/style`（`index` / `css-vars` / `state` / `responsive-design`）、`types/classname.md`
  - Amis 源码：`../amis/packages/amis-ui/scss/themes/{cxd,antd,ang,dark}`、`_properties.scss`、`_components.scss`
  - 在线文档：Amis `http://localhost:8888/zh-CN/style/index`；Vamis Playground `/style`
  - 查阅约定：`.cursor/rules/amis-lookup.mdc`

水标指后台**信息密度、表单/表格/对话框可用性、状态清晰、可扫描**。**不搬 `cxd-` 前缀、不编译 Amis SCSS**；cxd 的盒子、密度、helper、交互尽量像素级转写到 shadcn-vue token、`cva` variants 与 Tailwind utility。主色走 `--primary`（云舍 pack 的 brand-5）。规则：`.cursor/rules/style.mdc`。

## 0. 准则：默认自适应

Amis 特定组件的自适应样式是**默认行为**，作者不必先配宽度。Vamis 同样：最简 YAML 就应在容器里铺满、随容器伸缩。这是降低使用难度和认识心智的产品原则，不是可选优化。

- **默认 = 吃满布局槽。** page / form / crud / table / grid / flex / container / 未写 `size` 的表单控件随父级走，`max-width: 100%`。
- **配置是例外。** `size: xs|sm|md|lg` 才钉死档位；`size: full` 只在默认吃不满时显式拉满（inline / 多列剩余）；`className: w-1/2`、`m:` / `pc:` 才是覆盖。
- **文档主路径先给无 size 的表单。** 禁止教「先写 `size: full` 或 `w-full` 才能用」。
- **渲染器禁止写死作者没要的上限。** 例如 form 上的 `max-w-3xl`。Dialog 等浮层可以有默认尺寸（对齐 Amis dialog `size`）。
- **按钮、徽标、纯文本不要被拉成 100% 宽。** 只约束布局容器和表单控件槽。

落地：FormItem 未写 `size` 时挂 `vamis-control--fluid`；Form / CRUD / Flex / Grid / Container / Wrapper 默认 `w-full min-w-0`。规则文件：`.cursor/rules/component.mdc`。

## 0.1 准则：helper 行为精度

`className` helper 与 `/style` 活示例对标 Amis 时，精度是 **计算样式 + 盒模型**，不是截图「看起来差不多」。

- 同一条 class 必须落在 **同一个元素、同一条属性、同一个计算值**。范本：`space-x-6` = 第二个盒子 `margin-left: 24px`（Amis helper `~` 兄弟选择器），不是 Tailwind v4 第一个盒子的 `margin-inline-end`。
- 先读 Amis `packages/amis-ui/scss/helper` 的选择器，再写 `@vamis/ui` CSS。Playground 会扫描文档生成同名 Tailwind 规则；语义不同时清掉 TW 那侧，禁止两套叠加（缝加倍、边多一圈）。
- 收工核宽高 / margin / padding / border / `box-sizing` / 相邻缝宽。未对齐盒模型不得标文档「已完成」。
- `/style` 含 HTML 的活示例下附同一段已缩进源码（`type: code` / `language: html`）。inline / inline-block 相邻节点不拆行。
- 规则：`.cursor/rules/style.mdc`。

## 1. Amis 样式系统（结论）

Amis 的样式不是一套设计系统原语，而是**巨型主题 CSS 包 + 组件级 CSS 变量 + 精简版 Tailwind 辅助类**。作者通过 schema 的 `className` / `xxxClassName` / `page.cssVars` 去改观感。

### 1.1 主题包（cxd / antd / ang / dark）

| 主题 | class 前缀 `$ns` | 观感 | 对 Vamis |
|------|------------------|------|----------|
| `cxd`（默认，云舍） | `cxd-` | 品牌蓝 `#2468f2`、中性灰阶 11 档、圆角 4px、控件 32px | **前缀不搬**；盒子 / 密度 / 交互尽量像素级转写。主色走 `--primary`（`--colors-brand-5`） |
| `antd` | `antd-` | Ant 红/金/绿、主色更靠 `#1677ff` 系 | 不做成命名主题包（D12 P1 `registerTheme`） |
| `ang` | `a-` | 偏紫链接触色 `#7266ba`，其余结构同套变量 | 同上 |
| `dark` | `dark-` | 中性色阶整体翻转，品牌仍偏蓝 | 对应 shadcn `.dark`，同一套语义名 |

四个主题是同一套 SCSS 组件，换的是 `:root` 里 `--colors-*` 色板和 `$ns`。Vamis **不复制这套 SCSS 包**（也不输出 `$ns` 前缀），cxd 能力落到 CSS 变量 + `.dark` + Tailwind。

### 1.2 CSS 变量分层

Amis 变量有三层：

1. **色板**：`--colors-brand-1…10`、`--colors-success-*`、`--colors-error-*`、`--colors-neutral-{text,fill,line}-1…11`
2. **语义**：`--primary` / `--success` / `--info` / `--warning` / `--danger` 及 `-onHover` / `-onActive`
3. **组件前缀**：`--Form-input-height`、`--TableCell-height`、`--Button--primary-bg`、`--Toast-*`

文档公开的常用变量（`style/css-vars.md`）是语义层。组件层在 `_properties.scss` / `_components.scss` 里有数百个。`page.cssVars` 可在运行时覆盖（不支持 IE11）。

Vamis 落地原则：语义层对照 shadcn token；组件层**折叠**进少数扩展 token（密度、表单、表格），不保留 `Form-` / `Table-` 前缀作为公共 API。

### 1.3 尺寸密度、间距、圆角、阴影

cxd 实测水标（`_cxd-variables.scss` + `_properties.scss` + `_components.scss`）：

| 量 | cxd 值 | 来源 |
|----|--------|------|
| 基字 | 14px（`--fonts-size-7`） | `--fontSizeBase` |
| 控件高 | 32px（`--sizes-base-16`） | `--Form-input-height` |
| 表单项间距 | 24px（`--sizes-base-12`） | `--Form-item-gap` |
| 横排 label 宽 | ~98px base / 136px md | `--Form--horizontal-label-width*` |
| 横排 label | 右对齐、颜色弱于值 | `--Form--horizontal-label-align` |
| 表格行高 | 40px（small 33 / large 61） | `--TableCell-height*` |
| 表头底 | 浅中性填充 | `--Table-thead-bg` |
| 圆角 | 4 / 6 / 8px | `--borders-radius-3/4/5` |
| 间距阶 | 4 / 8 / 12 / 16 / 20 / 24px | `--gap-xs…xl` |
| 阴影 | 输入几乎无阴影；浮层 `lg` | `--Form-input-boxShadow: none`、`--shadows-shadow-lg` |
| 动画 | 0.2s | `--animation-duration` |

后台观感来自**紧控件 + 弱标签 + 强状态 + 画布灰 / 面板白**，不是蓝色按钮本身。

### 1.4 状态色

`primary / secondary / success / info / warning / danger`，每色有 hover/active。Badge、Button `level`、Alert `level`、Toast 共用这套。文档辅助类还支持 `hover:` / `focus:` / `active:` / `disabled:` / `group-hover:`。

### 1.5 表单控件高度档

Amis 没有独立的 density 属性，高度绑在 `--Form-input-height`。按钮另有 `size: xs|sm|md|lg`。输入、Select、Number、Picker、ResultBox 都读同一个 `--Form-input-height`，所以后台对齐是「一条水平线」。

### 1.6 表格

表头浅底、单元格 40px、hover 浅底、可扫描数字用等宽。CRUD 工具栏在表外，表本身是一块白面板。

### 1.7 按钮 `level`

Amis `level`：`primary | secondary | success | info | warning | danger | light | dark | link | enhance`，默认是带边框的白底按钮（接近 outline）。`actionType: submit` 视作 primary。

### 1.8 自定义 `className` 约定

来自 `style/index.md`、`state.md`、`responsive-design.md`、`types/classname.md`：

- 字符串：`className: "text-danger"`
- 对象 + 表达式：`className: { "text-danger": "${status == 1}" }`
- 3.5+ 模板类名：`text-${status == 1 ? 'danger' : 'success'}`
- 辅助类是精简 Tailwind：`m-l-xs`、`rounded-xl`、`shadow-lg`、`flex`；状态前缀 `hover:` / `focus:` / `active:` / `disabled:`
- 响应式只保留 `m:` / `pc:`（不是 Tailwind 的 `sm:`/`md:`）；宽度 helper `w-full` / `w-1/2` 同样带这两档
- 另有 `xxxClassName`（`panelClassName`、`bodyClassName`…）打在子节点

`resolveClassName` 已进内核：字符串 / 对象表达式 / 模板 / `m-t-xs` 阶 / `w-*` / `h-*` / 布局 helper / `m:` `pc:`（间距、宽高、display/flex、语义色）。Page / Form / FormItem / Container / Panel 与其余渲染器的 `xxxClassName` 消费点已打到子节点（2026-12-23；Amis 只声明不消费或 Vamis 无对应子 UI 的字段见 [验证规格](./2026-12-23-style-palette-classname-verify.md)）；`registerTheme` 已接。作者也可继续写普通 Tailwind 字符串。

## 2. shadcn 落地原则

1. Token 只活在 `:root` / `.dark` / `[data-density]`。组件写 `bg-background`、`text-muted-foreground`、`border-border`、`h-[var(--control-h)]`。
2. 变体用 `cva`，不写主题包、不写 `cxd-Button--primary`。
3. 缺的原语拷进 `packages/vamis-ui`（本轮补 `Slider`；Tooltip 已有）。渲染器组合它们。
4. 亮暗主题同一套语义名。
5. 禁止输出 `cxd-` 前缀，禁止引入 Amis SCSS。cxd 能力尽量像素级落到 token / utility / variants。
6. 身份：Amis `--fonts-base-family` 系统栈（不嵌入 webfont）。密度与盒子对齐 cxd；主色走 `--primary`。顶栏主题是 **云舍 / 仿 AntD / ang / 翠绿 / 琥珀 / 金色** 六色点（`html[data-theme]`）+ 浅色/深色。`cssVars` 仍可覆盖。

## 3. Token 对照：哪些直接映射，哪些要扩展

### 3.1 直接对应 shadcn 语义 token

| Amis | shadcn / Vamis | 用法 |
|------|----------------|------|
| `--body-bg` | `--background` | 画布（略灰） |
| `--background`（表格等白底） | `--card` / `--popover` | 面板 |
| `--text-color` / `--text--loud-color` | `--foreground` | 主文字 |
| `--text--muted-color` | `--muted-foreground` | 标签、说明、placeholder |
| `--primary` | `--primary` | CTA、focus ring |
| `--secondary` | `--secondary` | 次按钮 |
| `--danger` | `--destructive` | 错误、危险按钮 |
| `--borderColor` | `--border` / `--input` | 线、输入边 |
| `--borderRadius` 4px | `--radius: 0.25rem` | 控件圆角 |
| `--link-color` | `--primary`（或未来 `--link`） | 链接 |
| `--fontSizeBase` 14px | `.vamis-root` `14px` / `line-height: 1.5`（不改 html 根字号，避免 rem 塌缩） | 正文字号 |
| `--fontFamilyBase` / `--fonts-base-family` | `.vamis-root` / SDK 根走 Amis 组件栈（实测 Helvetica Neue）；html/body 不钉字族。helper `.font-sans` 是另一条硬编码英文栈 | 正文字体，不嵌入 webfont。`--fonts-base-family` 映到 `--font-sans` token |
| `--fontFamilyMonospace` | `--font-mono` token（SFMono / Menlo / Consolas） | IR / 代码。helper `.font-mono` 是 Amis 等宽硬编码栈（`ui-monospace, SFMono-Regular, …`） |
| Layout aside 深底 | `--sidebar*` | Playground 色板、编辑器侧栏 |
| 浮层阴影 | `shadow-lg` on Dialog | 对话框 |
| 输入轻阴影 | `shadow-xs` on Input/Button outline | 控件 |

shadcn 原有 `--background / --primary / --radius / --sidebar` 继续承担画布、品牌、圆角、壳层，不改名。

### 3.2 必须扩展的 token

shadcn 默认**没有**后台密度、四态状态色（只有 destructive）、表单横排宽、表格行高。这些是 Amis 水标的来源，要加：

| 扩展 token | 默认 compact | comfortable | 对应 Amis |
|------------|--------------|-------------|-----------|
| `--success` / `--success-foreground` | 绿 | 同名、略提亮 | `--success` |
| `--warning` / `--warning-foreground` | 琥珀 | 同名 | `--warning` |
| `--info` / `--info-foreground` | 蓝 | 同名 | `--info` |
| `--control-h` | **32px** | 36px | `--Form-input-height` |
| `--control-h-sm` / `--control-h-lg` | 28 / 36px | 32 / 44px | Button size |
| `--form-item-gap` | **24px** | 28px | `--Form-item-gap` |
| `--form-label-width` | **98px** | 136px | `--Form--horizontal-label-widthBase` |
| `--table-row-h` | **40px** | 52px | `--TableCell-height` |
| `--success-bg` 等 Toast 底 | 浅语义色 | 暗色下调饱和 | Toast 四态 |

密度开关：`data-density="compact"` **就是 cxd 默认盒子**（商业 YAML 按这档排版）。`"comfortable"` 是 Vamis 加的触控档，不参与 Amis 页面对齐。写在 `html` 上，所有 `h-[var(--control-h)]` 一起变。

### 3.3 盒子系统（必须与 cxd 同值）

商业页能直接吃 Amis YAML，靠的是格子，不是品牌色。`html` 根字号保持 **16px**（与 Amis `px2rem` 同基），下列数字用 **px 写死**，禁止再改成「大约」。

cxd 尺寸阶：`--sizes-base-n = n × 2px`，`--sizes-size-3…9 = 4/6/8/10/12/14/16px`。

| 角色 | cxd 变量 | 锁定值 | Vamis token |
|------|----------|--------|-------------|
| 间距阶 | `--gap-xs/sm/base/md/lg/xl` | 4 / 8 / 12 / 16 / 20 / 24 | 同名 |
| 控件高 | `--Form-input-height` = base-16 | **32** | `--control-h` |
| 控件左右 padding | `--Form-input-paddingX` = size-6 | 10 | `--control-px` |
| 表单项间距 | `--Form-item-gap` = base-12 | **24** | `--form-item-gap` |
| 横排 label 宽 | `--Form--horizontal-label-widthBase` = base-49 | **98** | `--form-label-width` |
| 横排 label 档 | Xs/Sm/Md/Lg | 50 / 70 / 136 / 200 | `--form-label-width-*` |
| 横排 label 与控件间隙 | `--Form--horizontal-label-gap` = base-8 | 16 | `--form-label-gap` |
| 控件宽度档 | `--Form-control-widthXs…Lg` | 80 / 160 / 200 / 240 / 320 | `--form-control-width-*` |
| 表格行高 | `--TableCell-height` | **40**（small 33 / large 61） | `--table-row-h` |
| 单元格左右 padding | `--TableCell-paddingX` = size-6 | 10 | `--table-cell-px` |
| 圆角 | `--borderRadius` = radius-3 | **4** | `--radius` |
| 边框 | `--borderWidth` | 1 | 1px |
| 正文字号 | `--fontSizeBase` = fonts-size-7 | **14** | `text-sm` |
| Page 内边距 | `--Page-body-padding` = gap-base | 12 | `--page-body-padding` |

`page.cssVars` 写 cxd 名时，经 `resolveCssVars` 映到上表。未写 `size` 时控件吃满值列（`vamis-control--fluid`）。`size: xs\|sm\|md\|lg` 才落到控件宽度档（≥576px 才钉死，始终 `max-width: 100%`）；`size: full` 与默认铺满同效果，留给 inline / 多列剩余。

辅助类 `m-t-md` / `p-l-xs` 的 xs…xl 也是这套 gap，不是 Tailwind `m-1` 的另一套阶。解析仍是 D12，但阶必须先锁死。

### 3.4 明确不搬（前缀与包，不是能力）

下面这些是 **实现载体**，不搬进产物。对应 **能力** 仍要转写，见上表与 §2。

| 不搬的载体 | 转写到 |
|------|------------|
| `$ns: cxd-` 及所有 BEM | shadcn `data-slot` + utility + token |
| 主题 CSS 包 cxd/antd/ang/dark | `:root` / `.dark` + `registerTheme` |
| `--Form-*` / `--Table-*` / `--Button--*` 里颜色/阴影私有项 | 语义 token（`--primary` / `--destructive` / `--success`…）；盒子已在 3.3 抽出 |
| 辅助类文件 helper.css 整包 | Tailwind + `@vamis/ui` 的 `m-t-xs` / `w-*` / `h-*`；`m:`/`pc:` 按 cxd 语义 |
| SCSS mixin / 选择器结构 | `cva` variants |

## 4. 组件 variants 映射

### 4.1 Button `level` → `buttonVariants`

| Amis `level` / 动作 | shadcn variant |
|---------------------|----------------|
| `primary`、`submit` | `default` |
| 默认、未写 level | `outline`（白底描边，hover 主色边/字） |
| `secondary` | `secondary`（实心中灰 `#b8babf` + 白字；**不是** shadcn 浅底灰字） |
| `enhance` | `enhance`（白底主色描边） |
| `success` | `success` |
| `info` | `info`（cxd 与 brand-5 同色，走 `--button-info` → `--primary`） |
| `warning` | `warning` |
| `danger` / `error` | `destructive` |
| `light` | `light`（浅底 `#e6f0ff` + 深字，不是 ghost） |
| `dark` | `dark`（实心炭灰 `#303540` + 白字） |
| `link` | `link` |
| `size: xs\|sm\|md\|lg` | 22 / 30 / 32 / 38px（`--button-h-*`，不改 `--control-h`） |
| 空 label + `icon`，或 `iconOnly: true` | 正方形：`padding: 0`、`min-width`/`height` 跟档位（默认 32×32）；`level: link` 除外 |

实现：`packages/vamis-ui/src/ui/button/index.ts` 的 `levelToVariant` / `sizeToButtonSize(size, iconOnly)`；`Action` / `DropdownButton` 消费。

### 4.2 Alert / Badge / Status / Toast

- Alert `level` → `levelToAlertVariant`（default / success / warning / info / destructive）
- Status 值 `success|fail|pending|running|info` → Badge 同名语义色
- `env.notify` → ToastHost（对齐 Amis Toast：桌面 400px 白底 bounce；`max-width: 768px` 暗底居中）

### 4.3 表单 / 表格

- `FormItem`：`mode: horizontal|inline` 时桌面 label 右对齐、宽 `--form-label-width`；窄屏 label ~28%；色 `muted-foreground`；必填 `*` 为 `destructive`；未写 `size` 即铺满值列
- 控件高一律 `--control-h`（Input / Select / Button / native select / Static 行）
- Table 原语：容器 `border bg-card`；表头 `bg-muted/50`；行高 `--table-row-h`

## 5. 渲染器约束

1. 能走 Button / Input / Table / Card / Alert / Badge / Select / Dialog / Slider 的，禁止再写一套裸 HTML 尺寸色。
2. 暂时必须用原生元素时（季度 `<select>`、文件区），套 `vamis-native-select` / `vamis-file-drop`，高度仍吃 `--control-h`。
3. Page 是画布，不再套一层 Card；Form 的 `wrapWithPanel` 才是面板。避免双卡片。
4. `page.cssVars` 经 `resolveCssVars` 映射到 shadcn 名（`--text-color` → `--foreground` 等）。对象 `className` / `m:`/`pc:` 仍 P1。
5. **默认自适应。** 禁止给 page/form/crud/table 写死 `max-w-3xl` 等作者没要的上限；铺满是默认，`size`/`className` 才是收窄。

## 6. Playground

- 顶栏可切 **云舍 / 仿 AntD / ang / 翠绿 / 琥珀 / 金色** 六色点（`html[data-theme]`）、**浅色 / 深色**、**紧凑 / 舒适**，写入 `html.dark` 与 `html[data-density]`，localStorage 记住。
- 预览区 `bg-background`（画布），源码区 `bg-card`（面板）。

## 7. 验收标准

主路径对照 cxd **盒子数字**（32 / 24 / 98 / 40）以及同等交互密度；配色走 `--primary`（跟主题包 `--colors-brand-5`）。

1. **密度**：正文 14px；输入/按钮 **32px**；表单项间距 **24px**；横排 label **98px**；表格行 **40px**；表头浅底。
2. **横排表单**：label 右对齐、固定宽、必填 `*` 为 destructive；placeholder 是 muted。
3. **状态**：成功/警告/信息/错误能分开（toast、badge、alert、按钮 level）。
4. **控件**：range / file / 下拉不是未修饰原生控件。
5. **反馈**：Dialog 标题+关闭+token 间距；Toast 四态着色。
6. **壳**：Playground 与 Editor 同源 token；画布灰、面板白。
7. **主题**：`.dark` 对比足够；紧凑/舒适切换时控件高度一起变；产物无 `cxd-` 前缀。
8. **默认自适应**：无 `size` 的横排表单控件吃满值列；form 自身吃满 page，不靠 `w-full` / `size: full`。

未纳入本轮：`xxxClassName` 子节点全量覆盖、antd/ang 命名主题的完整视觉对齐。`registerTheme` 已接（D12）。

## 8. 本轮落地清单

- `packages/vamis-ui/src/styles.css`：语义色 + 密度 token + `.vamis-native-select` / `.vamis-file-drop` / range
- `packages/vamis-ui/src/helpers.css`：`m-t-xs` / `p-l-md` 等走 `--gap-*`；`m:` / `pc:` 媒体查询；`mb-0` 对齐 Amis `panelClassName`
- Form `wrapWithPanel`：`.vamis-form-panel` 宽 100%、下边距 `--panel-margin-bottom`（cxd 20px）；Page 无标题时 toolbar 为块级 100%，不再把 form 收成 flex 内容宽
- `packages/vamis-ui/src/helpers-width.css`：Amis `w-*` / `min-w-*` / `max-w-*`，含 `m:` / `pc:`
- `packages/vamis-ui/src/helpers-height.css`：Amis `h-*` / `min-h-*` / `max-h-*`，含 `m:` / `pc:`；`vamis-node.h-full` 把内层渲染器根也拉满
- 原语：Button / Input / Select / Table / Tabs / Slider / Sonner 吃 token；Table cell `px` 用 `--table-cell-px`
- 渲染器：未写 `size` 挂 `vamis-control--fluid`；`size` xs–lg ≥576px 钉 `--form-control-width-*`，`full` 始终 100%；Form 去掉 `max-w-3xl`；Page body 用 `--page-body-padding`
- 内核：`resolveClassName` / `resolveInlineStyle` / `resolveCssVars`；`SchemaRenderer` 挂 id/className/style
- IR：`metadata.style.cssVars` / `density` / `className`，`jsonToIr` 从 page.cssVars 提升，compile 时合并
- Playground：浅色/深色、紧凑/舒适；VamisRoot 不再写死 `data-density=compact`
