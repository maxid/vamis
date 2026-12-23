# 包边界原语复核与 CRUD 复用规划验证

> 日期：2026-12-23 · 任务：`t-mxuko98n-a2hkbg` · 结论：完成原语引用复核、确认错位替换、双站实测与 CRUD 分步方案；组件百分比不抬，不宣称任何组件达到 80%+/100%。

## 1. 结论

按 `.cursor/rules/packages.mdc` 与 `style.mdc` 的「原语配方闸门」复核低引用 shadcn 原语：

| 原语 | 复核前引用 | 复核结论 | 落地 |
|---|---|---|---|
| shadcn `Switch` | 仅 `form/JsonSchema.vue` | **错位**：Amis `InputJSONSchema` 的 boolean 项用 Amis `Switch`（44×20 轨道、滑块 16、无 shadcn 18×32 皮）；且 shadcn `Switch` 已无消费者 | 新增 `@vamis/ui` `VamisSwitch`（Amis 配方），`JsonSchema` 改用它；删除 shadcn `Switch.vue` 与导出；package-boundary 守卫禁止渲染器再导入 `Switch` |
| shadcn `Select` | `InputRepeat` / `InputCity` / `Combo` 条件分支 | **保留**：Amis 同名位置就是 `amis-ui` Select；`ChainedSelect` 的「Select」是 Vamis 自定义 chrome（`VamisPopUp` + `.vamis-select`），不导入 shadcn Select | package-boundary 守卫锁定三个文件；不再把 `ChainedSelect` 记作 shadcn Select 消费者 |
| shadcn `Badge` | `InputTag` / `GridNav` / `JsonNode` / `StaticValue` / `Tasks`，编辑器外壳仍有使用 | **渲染器错位，编辑器外壳保留**：这些 type 在 Amis 里分别是 ResultBox-value / GridNavItem Badge / react-json-view data-type-label / Password / `.label`，不是 shadcn Badge | 全部替换为对应 Amis 配方；`Badge` 仅留给 `@vamis/editor` 外壳；package-boundary 守卫禁止 `vamis` 渲染器导入 `Badge` |
| `Picker` | 任务描述列为 Badge 消费者 | 复核时 `Picker.vue` **没有** shadcn Badge 导入，属于过期描述 | 不改 Picker；记录为审计事实 |

### 1.1 渲染器替换

- **InputTag**：`Badge variant="secondary"` → `.vamis-select__chip` + `.vamis-select__chip-label` + `.vamis-select__chip-close`，即 Vamis 现有 Amis `ResultBox-value` 配方；`vamis-input-tag__chip` 只负责把 padding 调回 Amis 的 4px、行高 18。桌面实测 chip `52×22` 与 Amis 一致。
- **Tasks**：`Badge :variant` → `<span class="label" :class="taskStatusLabelClass(item)">`；core 新增 `taskStatusLabelClass`，状态 0–5 → `label-warning / label-info / label-info / label-danger / label-success / label-danger`，对齐 Amis `Tasks.statusLabelMap`。同时修正 `--label-fg` 为 `var(--white)`，与 Amis `--label-color: #fff` 一致（深色实测白色文字一致）。
- **GridNav**：内联 Badge → 共享 `BadgeHost` 包住图标，`schema: { badge: item.badge }`；Amis `GridNavItem` 的 badge 是覆盖在图标上的 `Badge`，不是文本行内的 shadcn Badge。无图标时按 Amis `renderIcon` 分支不渲染 badge。
- **JsonNode**：shadcn Badge → `.vamis-json-node__type`，只给原始值，名称对齐 react-json-view：`int / float / bool / string / date / function / regexp`；对象 / 数组 / null 不显示 type label。高度实测 `13px` 与 Amis `.data-type-label` 一致；深浅色类型色都走 `--json-rjv-*`。
- **StaticValue password**：shadcn Badge → 普通 `.vamis-static-value` 文本。Amis `renderers/Password.tsx` 是独立 Password 渲染器（`mosaicText` + 眼睛切换），不是 Badge；Vamis 当前仍是精简的静态遮罩，不伪造眼睛能力。

### 1.2 零引用 shadcn 导出清理

按 `packages.mdc`「零引用的删掉，不要先备着」清理 root `@vamis/ui` 导出与对应死文件：

`badgeVariants`、`CardAction`、`CardDescription`、`DialogOverlay`、`ScrollBar`、`SelectGroup`、`SelectItemText`、`SelectLabel`、`SheetClose`、`SheetDescription`、`SheetTrigger`、`Switch`、`TableCaption`、`TableEmpty`、`TableFooter`。

内部仍被原语自身使用的 `DialogOverlay` / `ScrollBar` 文件保留，但不从 root 导出。`VamisSwitch` 已从 root 导出。

### 1.3 主题 token 修正

复核 JsonNode 深色类型色时发现 `--json-rjv-*` 浅色值写在 `styles.css :root`、深色值写在 `themes.css .dark`，后者被前者按导入顺序压回浅色。现将 9 个 `--json-rjv-*` 颜色 token 移到 `themes.css :root`，深色仍由 `.dark` 覆盖；`--json-rjv-indent` 与新增的 type-label 字号 / 间距 / 透明度留在 `styles.css`。实测深色 int type label 为 `rgb(210, 123, 83)`，与 Amis 相同。

## 2. 改动文件

- `packages/vamis-ui/src/ui/switch/VamisSwitch.vue`、`ui/switch/index.ts`、`index.ts`
- `packages/vamis-ui/src/styles.css`、`themes.css`
- `packages/vamis/src/renderers/form/JsonSchema.vue`、`InputTag.vue`
- `packages/vamis/src/renderers/layout/GridNav.vue`
- `packages/vamis/src/renderers/display/JsonNode.vue`
- `packages/vamis/src/renderers/rest/StaticValue.vue`、`Tasks.vue`
- `packages/vamis-core/src/utils/tasks.ts`
- `packages/vamis-core/__tests__/package-boundary.test.ts`、`tasks.test.ts`
- `packages/vamis-sdk/__tests__/primitive-recipes-ui.test.ts`
- 删除零引用 shadcn 文件（见 §1.2）

## 3. 浏览器双站实测

### 3.1 方法

- 真实浏览器：Playwright Chromium（headless），Vamis `http://127.0.0.1:5173`，Amis `http://127.0.0.1:8888`（6.13.0）。
- 6 个组件页：`form/json-schema`、`form/input-tag`、`tasks`、`grid-nav`、`json`、`form/input-password`（Vamis 无独立 password 文档，注入 `type: password`；Amis 同页注入同 schema）。
- 同一 schema / 同一数据 / 同一状态注入两边；InputTag 桌面端在两边实际输入「苹果」「香蕉」并回车，移动端两边都保留空态（Amis 移动 InputTag 走移动选择器，不显示内联输入框）。
- 4 组配置 × 2 站 × 6 组件 = **48 次运行**；桌面 1350×1000、移动 375px 文档移动预览；浅色 / 深色均通过站点自身主题开关或 `localStorage` 初始化并实测。
- 每个运行保存目标预览截图、计算样式与盒模型 JSON；桌面浅色另存整页截图。
- 证据目录：`.gstack/primitive-boundary-verify-2026-12-23/`
  - `verify.mjs`（复跑脚本）
  - `report.json`（48 次运行、盒模型、计算样式、console、失败列表）
  - `shots/*.png`（48 张预览截图 + 6 张 desktop-light 整页截图）
- 运行结果：**48/48 有指标，failures 0；Vamis console/pageerror 0**。Amis 站点侧有 6 次 console 记录（ReactDOM.render 警告、GridNav defaultProps 警告、Tasks 移动 `reading 'alert'` pageerror），均来自 Amis 文档站自身，不是 Vamis 引入。

### 3.2 已对齐项（实测）

| 组件 | 项 | Amis | Vamis |
|---|---|---|---|
| JsonSchema | Switch 根盒 | 44×20 | 44×20（桌面 / 移动、浅 / 深） |
| JsonSchema | Switch 上边距 | 8px（`mt-2`） | 8px（`.vamis-json-schema__switch`） |
| InputTag | 桌面 chip 盒 | 52×22 | 52×22 |
| Tasks | 状态 label class | `label label-warning/info/danger/success` | 逐状态一致 |
| Tasks | 深色 label 文字色 | `rgb(255, 255, 255)` | `rgb(255, 255, 255)` |
| GridNav | 角标数量 / 模式 | 3 个（text / dot / ribbon） | 3 个，均用 `BadgeHost` 覆盖图标 |
| Json | type label 高度 | 13px | 13px |
| Json | 深色 int type label 色 | `rgb(210, 123, 83)` | `rgb(210, 123, 83)` |
| Json | type label 名称 | `int / string / bool` | `int / string / bool` |

### 3.3 盒模型 / 计算样式差异表（未清项，均附 Amis 源码依据）

> 本卡不抬任何组件百分比，也不把下列既有架构差异标成像素级完成。差异按「本轮改动引入 / 既有架构」区分。

| # | 组件 / 状态 | Amis（实测） | Vamis（实测） | 判定与 Amis 源码依据 |
|---|---|---|---|---|
| 1 | JsonSchema 字段布局（桌面 / 移动） | root 762×134.38（移动 262.8×136.86） | 736×174（移动 223.91×174） | **既有精简**：Amis `json-schema/Object.tsx` 画 key + value 横排成员；Vamis `JsonSchema.vue` 只做 label + 控件纵排，缺 key/类型编辑器。 |
| 2 | JsonSchema 隐藏 checkbox | input 13×13 | input 1×1（a11y 隐藏） | Vamis 用原生 checkbox 作 a11y 代理、视觉走 `.vamis-switch`；不改变可见开关盒。Amis `Switch.tsx` 的 input 是可见 DOM。 |
| 3 | JsonSchema 移动字号 | 16px / 24px | 14px / 21px | 全局移动字号 token 差异（既有，多份验证规格已记录）；桌面 14 / 21 一致。 |
| 4 | JsonSchema 深色关闭态轨道 | `rgb(132, 135, 140)` | `rgb(102, 114, 132)` | 全局深色 neutral-fill-7 token 差异；Vamis `--switch-bg` 走 `--colors-neutral-fill-7`，未为单组件改色。 |
| 5 | InputTag 桌面输入框 | bare input 624×18.09，无边框 | shadcn Input 606×28，带圆角 / 背景 | **既有精简**：Amis `InputTag.tsx` → `Select` → `ResultBox` 内嵌裸 input；Vamis 仍用 shadcn Input 作输入区。chip 已对齐，输入壳未迁移。 |
| 6 | InputTag 移动端 | 只显示移动选择器触发器（`is-mobile`，无内联 input） | 仍显示内联 input | **既有精简**：Amis `Select` / `ResultBox` 的 mobileUI 分支；Vamis InputTag 尚未接移动选择器。 |
| 7 | InputTag chip 背景 / close 钮 | 背景 `rgb(247,248,250)`；close 21px 高、block、14px | 背景 `rgb(242,243,245)`；close 10px 高、flex、12px | chip 容器盒 52×22 已同；背景 / close 内部仍是 Vamis Select chip 的 token 与按钮结构（Amis `ResultBox-value` + `<a>` 图标）。 |
| 8 | Tasks 表格壳 / 行盒 | raw `<table>`：行 55、cell padding 11/16、root 788×379 | 共享 Table 原语：行 40、cell padding 0/10、root 762×280 | **既有架构**：Amis `Tasks.tsx` 直接画 `<table>`；Vamis 用共享 `Table` 原语。label class / 色已对齐，字体 9 vs 10.8 来自父级字号 12 vs 14.4。 |
| 9 | Tasks 移动端 cell 边线 / 宽度 | cell 宽 97.3、无底边 | 85.7、1px 底边 | 共享 Table 原语移动规则（既有）；Amis Tasks 不走 `.cxd-Table`。 |
| 10 | GridNav 图标 / Badge 包盒 | img 14.39×14.39，Badge 24×21 | img 32×32，Badge 32×32 | **既有精简**：Amis `GridNav.tsx` 按 `iconRatio`（默认 60%）画 `.GridNavItem-image`；Vamis `GridNav.vue` 固定 `h-8 w-8`。角标已从文本 Badge 改为图标覆盖 BadgeHost。 |
| 11 | GridNav 文字间距 / 根盒 | root 394×100（移动 182.5×74），text margin-top 0 | root 381×90（移动 155.5×90），text margin-top 8 | Vamis 用 flex + 文字 margin-top 近似 Amis 图标 / 文字布局；Amis 的 `.GridNavItem-icon + .GridNavItem-text` 在 Badge 包裹下不命中，故 margin 0。 |
| 12 | GridNav 深色底 / 角标色 | 根底 `rgb(7,13,20)`，badge `rgb(255,66,66)` | 根底 `rgb(24,34,48)`，badge `oklch(0.65 0.19 25)` | 全局深色 surface / danger token 差异（既有，见主题 spec）。 |
| 13 | Json 根边框 / 内距 | 无边框、无圆角 | 1px border、6px 圆角、ScrollArea 内距 | **既有**：Amis `Json.tsx` 只渲染 `.JsonField` + react-json-view；Vamis `Json.vue` 为轻量树加了边框与 ScrollArea。 |
| 14 | Json 树字号 / 字体 | 14px / 21px，`monospace` | 12px / 18px，Vamis monospace 栈 | **既有**：Vamis `.vamis-json-node` 用 `--fontSizeSm`；type label 已对齐 11px / 13px 高。 |
| 15 | Json type label display | inline | block（flex 子项 blockify） | Vamis 节点行是 flex，inline-block 子项计算为 block；实测盒高 13px 一致，不改变视觉行盒。 |
| 16 | Password 展示 | `cxd-Password-field` 53.44×16，`********` + 眼睛图标 | `.vamis-static-value` 29.41×16，`••••••`，无眼睛 | **既有精简**：Amis `renderers/Password.tsx` 有 `mosaicText` 与 visible toggle；Vamis `password` 仍注册到 StaticValue，未实现 Password 渲染器。 |
| 17 | 全局深色正文 / 移动字号 | 白色 / 16px | `rgb(247,248,250)` / 14px | 既有全局 token 差异（Vamis 深色 text-2、移动字号未整体抬到 16）；本卡未改全局标尺。 |

### 3.4 验收口径

- 本轮是**包边界 / 原语配方**切片，不是组件完成度切片；不修改组件 TODO 百分比，不将上述未清项标成 80%+/100%。
- 双站浏览器实测已覆盖桌面 / 375px、浅 / 深色；差异均落在上表并有 Amis 源码依据。可见 UI 的替换项（Switch、InputTag chip、Tasks label、GridNav 角标、Json type label）已用同页同数据同状态验证。

## 4. 测试与守卫

- `pnpm typecheck`：0
- core：`package-boundary.test.ts` 10 条、`tasks.test.ts` 2 条、`style-system.test.ts` 31 条、`style.test.ts` 46 条，全部通过
- sdk：`primitive-recipes-ui.test.ts` 6 条，全部通过
- package-boundary 新增守卫：
  - 渲染器不得导入 shadcn `Badge` / `Switch`
  - shadcn `Select` 只允许 `Combo` / `InputCity` / `InputRepeat`
  - root `@vamis/ui` 不得再导出零引用 shadcn 壳件（含 `Switch` / `badgeVariants` 等）
  - `VamisSwitch` 必须导出

## 5. 相关文档

- [CRUD 复用 Table 分步方案](component/display/2026-12-23-crud-table-reuse-plan.md)
- 登记 backlog：`t_fccc16f940ec49c7`（CRUD 复用 Table：Phase 1 抽取纯适配器与回归基线）
- 规则：`.cursor/rules/packages.mdc`、`.cursor/rules/style.mdc`
- 进度：`CONTEXT.md`
