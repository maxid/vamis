# Group gap 档与组标签双站验证规格（任务 36）

> 日期：2026-12-24 · 看板任务：`t-mxukqn01-7amdeh`（36｜Group：补齐 gap 档与组标签）
> 基准：Amis **6.13.0**（`../amis`）· Vamis：`http://127.0.0.1:5173`；Amis：`http://127.0.0.1:8888`
> 证据目录：`.gstack/group-verify-2026-12-24/`（`verify.mjs` / `analyze.py` / `data-init.mjs`、`metrics/*.json`、`shots/*.png`、`verify-final.log`、`typecheck.log`、`metrics-summary-run.txt`；gitignored）

## 1. 契约核对（Amis 6.13.0 源码 / 文档）

### 1.1 `gap` 档位

来源：`../amis/packages/amis/src/renderers/Form/Group.tsx:45`（`gap?: 'xs' | 'sm' | 'normal'`）、`Group.tsx:206-207`（horizontal 根类追加 `Form-group--${gap}`）、`Group.tsx:148`（vertical 不读 gap）、`../amis/packages/amis-ui/scss/components/form/_group.scss:7-112`、`_properties.scss:297,312-316`、文档 `../amis/docs/zh-CN/components/form/group.md:231`。

| 值 | Amis 类 / SCSS | 计算 gutter（桌面 ≥768） | 实测（两站一致） |
|---|---|---|---|
| 未写 | 不输出 gap 类，走默认 `--Form-group-gutterWidth = --Form--horizontal-gutterWidth = --gap-md` | 16px | root margin-left/right -8px；列 padding-left/right 8px |
| `xs` | `Form-group--xs` → `--Form-group--xs-gutterWidth: 10px` | 10px | margin -5px；列 padding 5px |
| `sm` | `Form-group--sm` → `--Form-group--sm-gutterWidth: var(--gap-md)` | 16px | margin -8px；列 padding 8px |
| `normal` | 输出 `Form-group--normal`，SCSS 无对应规则 → 回到默认 gutter | 16px | margin -8px；列 padding 8px |

- `sm` 与 `normal` 在 Amis 6.13.0 计算值相同（都 16px），`normal` 仍输出类名；本实现保留同一类名与计算值。
- `direction: 'vertical'` 的 `renderVertical` 不输出 gap 类（`Group.tsx:128-160`）。
- 所有 gap / flex 规则都在 `media-breakpoint-up(md)`（≥768）内；<768 不生效，列 block 满宽。
- `_group.scss:53-91` 还存在 `--md` / `--lg`（30 / 40px）样式类，但 `AMISGroupSchema.gap` 类型与文档属性表都不包含，Vamis 不对外接受（写入差异表）。

### 1.2 组标签 `label`

来源：`Group.tsx:261-271`、`../amis/packages/amis-core/src/renderers/Item.tsx:661+`（`FormItemWrap`）、`Item.tsx:1270-1445`（horizontal）、`1445-1633`（normal）。

- `typeof label !== 'undefined'` 才包 `FormItemWrap`（`sizeMutable: false`，`renderControl = renderInput`）；`label: false` / `''` 也进入包装层，只是不画/画空 label。
- layout mode：包装层取 `props.mode || formMode`（组 schema `mode` 优先于表单模式）；包装层外层类 `Form-item--{mode}`；`FormItemWrap` 把 `Form-control` class 交给 `renderControl`，所以 group 根会有 `Form-control`。
- horizontal 根类 `Form-group--hor Form-group--${subFormMode || mode || formMode}` + `Form-group--${gap}`；vertical 根类 `Form-group--ver Form-group--${mode || formMode}`（不取 subFormMode）。子项 mode 在 vertical / horizontal 都传 `subFormMode || mode || formMode`（`Group.tsx:99-106,187`）。
- label 支持数据域模板（`render('label', label)`）；`FormItemWrap` 不把 Group 折成静态文本——form `static` 时是子表单项各自静态（`Item.tsx:661+` 的 wrapper 只负责 label/value DOM）。
- horizontal 中 `label: false` 时不画 label 元素、值占满；`label: ''` 仍保留空 label 列（Amis `label !== false` 时输出空 label 元素）。
- `columnRatio`（`Group.tsx:19,229-246`）：`Form-groupColumn--n` 规则只在 `@media (min-width:768px)` 存在；<768 不压窄列盒。

## 2. 实现落点

| 文件 | 改动 |
|---|---|
| `packages/vamis-core/src/utils/form-group.ts` | 新增 `GROUP_GAP_TIERS`（xs / sm / normal）、`groupGapTier(gap)`、`groupHasLabelWrapper(schema)` 纯函数并导出 |
| `packages/vamis/src/renderers/form/Group.vue` | 有 label 时用 `FormItem container` 包装并保留同一 group 模板；根类补 `--{mode}` 与 horizontal gap 类；mode 取 `formLayout?.mode \|\| form?.mode`；`groupChildSchema` 保持既有 child mode / columnRatio / skip col 行为 |
| `packages/vamis/src/renderers/FormItem.vue` | 新增可选 `container?: boolean`：复用 FormItem 的 label / mode / labelWidth 布局，但跳过 `formItemStatic` 静态转换，避免 form `static: true` 时 labelled Group 被折成纯文本 |
| `packages/vamis-ui/src/styles.css` | 新增 `--form-group-gutter-xs: 10px`、`--form-group-gutter-sm: var(--gap-md)`、`--form-input-margin-bottom: 4px`、`--form-input-padding-x: 10px`；≥768 `--xs` / `--sm` gutter 规则（`normal` 走默认）；label 包装内 `.vamis-form-group` 底距 4px、normal / row 末尾清零；<768 块（unlayered）：columnRatio 列宽 `100% !important`、列 margin-bottom 0、no-label value 100%、label 包装内子项 `padding-top:0; padding-bottom:10px`、移动端 group 底距 0 |
| `website/src/components/form/group.md` | 更新进度 banner 与差异节；新增「间距」活示例（xs / sm / normal 三组 + 组标签） |
| 文档 | `docs/design/component/form/group.md` 85%、契约/样式/缺口/验收；`CONTEXT.md` 最近交付 + 后续计划；TODO 行与汇总、优先级表 116 行 |

## 3. 示例级 schema 对标

- Amis 文档 5 个 `schema` 代码块与 Vamis 文档对应 5 块（排除新增「间距」块）逐块 `JSON.parse` 后深度比较 **5/5 一致**（仅缩进 / 引号格式差）。
- Vamis 新增「间距」活示例 1 个：Amis 6.13.0 文档属性表声明 gap 但无示例；双站用**同一 schema**——Vamis 页面直接渲染该活示例，Amis 文档页通过第一例「编辑代码」注入同 JSON（Playwright 已验证 `JSON.stringify(schema)` 与 Vamis 块 `JSON.parse` 深度相等）。
- 组标签示例（`label: "文本组"`）沿用 Amis 文档主路径原 schema，未改字段。

## 4. 回归与命令

| 命令 / 文件 | 结果 |
|---|---|
| `pnpm typecheck` | **0** 错误（日志 `.gstack/group-verify-2026-12-24/typecheck.log`） |
| `pnpm --filter @vamis/core exec vitest run __tests__/form-item.test.ts` | **43/43** 通过（其中新增 2 条：gap 三档白名单 + label 包装判定） |
| `pnpm --filter @vamis/sdk exec vitest run __tests__/group-gaps-ui.test.ts` | **7/7** 通过（gap 类 / vertical 不输出 / 非法档忽略 / normal 与 horizontal label wrapper / label:false 与 '' / 模板与 subFormMode / static 表单不折纯文本 / columnRatio 8:4 与表单数据域写值） |
| `pnpm --filter @vamis/core exec vitest run __tests__/style-system.test.ts __tests__/style.test.ts __tests__/package-boundary.test.ts` | **87/87** 通过 |

## 5. 真实双站浏览器核验（强制证据）

- 工具：Playwright 真实 Chromium 打开 Amis `http://127.0.0.1:8888/zh-CN/components/form/group` 与 Vamis `http://127.0.0.1:5173/components/form/group`，4 配置：`desktop-light` / `desktop-dark`（1350×1000）+ `mobile-light` / `mobile-dark`（文档移动模式：Vamis 375×812 preview iframe、Amis `/examples/mobile.html` iframe）。
- 6 场景：`basic`（文例 0）、`mode-horizontal`（1）、`label-false-children`（2）、`group-label`（3，「文本组」）、`column-ratio`（Amis 4 / Vamis 5）、`gap`（Vamis 新增例 4 / Amis 第一例注入同 schema）。4 配置 × 6 场景 × 2 站 = **48 次页面采集**，截图 **48 张**（`shots/{config}-{site}-{scenario}.png`），计算样式 / bounding box **8 个 metrics JSON**（`metrics/{config}-{site}.json`），页面 `errors=0`。
- 每场景读取 group / wrapper / label（含 label inner text box）/ 每个 column / 每个 input（含 input 所属 FormItem 与其 label）的 bounding box 与 49 项计算样式；`analyze.py` 汇总在 `metrics-summary-run.txt`。统计口径：每配置 10 个 group 对（6 场景：2+1+1+1+2+3）、22 个 column 对、22 个 input 对、4 个带 label 的 wrapper 对。
- 结果（`*` 为差异表已登记全局差异）：

| 检查 | desktop-light | desktop-dark | mobile-light | mobile-dark |
|---|---|---|---|---|
| group gutter margin（ml / mr 精确） | 10/10 | 10/10 | 10/10 | 10/10 |
| column padding（pl / pr 精确） | 22/22 | 22/22 | 22/22 | 22/22 |
| column 宽占比（`col.w / group.w`，±0.002） | 22/22 | 22/22 | 22/22 | 22/22 |
| column x 位置占比（±0.003） | 22/22 | 22/22 | 22/22 | 22/22 |
| group 高度（±0.5px） | 10/10 | 10/10 | 10/10 | 10/10 |
| label wrapper 高度（±0.5px） | 4/4 | 4/4 | 4/4 | 4/4 |
| label 文本 | 4/4 | 4/4 | 4/4 | 4/4 |
| label 字体 / 字重 / 行高 / 对齐 | 4/4 | 4/4 | 4/4 | 4/4 |
| label 文本盒（宽高） | 4/4 | 4/4 | 4/4 | 4/4 |
| label 颜色 | 4/4 | 0/4* | 4/4 | 0/4* |
| horizontal label 宽（像素） | 1/1（98=98） | 0/1*（123 vs 98） | 0/1*（28% 比例一致，宿主宽 333 vs 311） | 0/1*（同左） |
| input value（同数据） | 22/22 | 22/22 | 22/22 | 22/22 |
| input 字体 / 颜色 / 背景 / 边框 / 圆角 / 阴影 | 22/22 | 22/22 | 22/22 | 22/22 |
| input 高度（±0.5px） | 22/22 | 22/22 | 0/22*（23 vs 21 / 32） | 0/22* |
| input 相对所属列偏移（±0.5px） | 22/22 | 20/22*（2 条 dark 横向 label 宽差） | 0/22*（x 为 28% 宿主宽比例一致；y 1–4.5px） | 0/22* |
| label wrapper 内 group 偏移 | 4/4 | 3/4*（group-label dark label 宽差） | 0/4*（x / 宽差为 28% 宿主宽比例一致，y=8 精确） | 0/4* |

- 关键实测：
  - `gap`：xs root margin -5 / 列 pad 5；sm / normal / 未写 -8 / 8；vertical 无 gap 类；4 配置一致。gap 例在 gap xs / sm / normal 三组的列宽占比均为 0.5；`columnRatio` 例两组列占比 8:4 = 0.6667:0.3333、6:4:2 = 0.5:0.3333:0.1667，桌面 / 375 都与 Amis 一致（375 下全为 100% block，不再压窄）。
  - 组标签：`group-label` horizontal wrapper 高 36（两站相同）、label 宽 98（light）、文本盒 42×21、字体 14/400/21、颜色 `rgb(92,95,102)`；normal 例（gap）wrapper 高 90、label 21 高、文本盒 46×21 / 50×21 / 74×21 逐组一致；移动 labelled wrapper 高 100 / group 84 / col 42 / 子 FormItem 42（padding 0/10），4 配置一致。
  - 宿主宽度差（非组件）：desktop 文档壳 wrapper 宽 754 vs 752（basic / mode-horizontal / label-false / column-ratio）、738 vs 736（group-label）、762 vs 736（gap，Amis 注入到 Page 首例、Vamis 文档卡内）；mobile Amis iframe 365 内容 333 / Vamis preview 375 内容 311（Amis 16px padding vs Vamis 32px preview padding）。因此绝对 x / 宽按比例核对，组件内部 gutter / padding / 比例 / 高度均精确。
  - 初始化后对标（`data-init.mjs`，desktop-light / desktop-dark，两站注入同 schema：`mode: horizontal`、`initApi: /api/mock2/group-init`、`group.label: ${kind}组`、`gap: xs`、两输入 `columnRatio: 6`）：两站 route 拦截返回 `{status:0,data:{kind:'客户',owner:'张三'}}`，各请求 **1 次**、`errors=0`；初始化后 label 均变为「客户组」，input 值均 `客户` / `张三`；wrapper 高 36=36、列占比 0.5:0.5、input 高 23=23；light label 98=98、同色；dark label 127 vs 98、色差为差异表 #2。截图 4 张 + `metrics/{config}-{site}-data-init.json`（共 52 张截图 / 12 份 metrics）。
- 实际截图抽查：并排看过 desktop-light/desktop-dark 的 `group-label`、`gap`、`basic` 与 mobile-light 的 `basic` / `group-label` / `column-ratio` 两站图（截图保留在证据目录，未入 git）。视觉对齐：light 两站表单高度差 2px（宿主宽度）；dark 面板背景 / 文字色差为全局 dark token；mobile 两站表单在 375px 下均为单列堆叠，Group 列宽 / 列底距 / wrapper 高度一致。

## 6. 与 Amis 的差异表（源码依据 / 处置）

| # | 范围 | 实测现象 | Amis 6.13.0 源码依据 | 处置 / 结论 |
|---|---|---|---|---|
| 1 | 文档宿主 | desktop preview 宽 2px / 26px 差（754 vs 752、738 vs 736、762 vs 736）；mobile iframe 365 内容 333 vs 375 内容 311 | 文档站壳（Amis Playground vs Vamis doc-play / card padding、Blog 滚动条），非 Amis 组件样式 | 按相对 / 比例 / 内部间距核对，全部组件级几何一致；不修改宿主 |
| 2 | 全局深色主题 | desktop-dark：horizontal label 实测 123/127px vs Vamis 98px；label 色 `rgb(232,233,235)` vs `rgb(212,218,227)`；面板底色、深色整体色阶差 | `packages/amis-ui/src/themes/cxd.ts:18-20` 仅 cxd 主题给 `form.horizontal.leftFixed=true`；`amis-core/src/renderers/Form.tsx:456-460` 默认 `horizontal:{left:2,right:10}`，dark 主题未覆写 → 横向 label 2/12；dark 标签色在主题 token | Vamis 深色沿用 cxd 98px 与 `--text-secondary`；全局 FormItem / 主题差，不在 Group 单点硬改；差异可复现并留 metrics |
| 3 | 全局移动 FormItem / InputText | mobile：InputText 高 23 vs Amis normal 21 / horizontal 32；移动输入为下划线无边框；label 盒高 Amis 拉伸到 group 高（84）vs Vamis 32（文本盒 21 相同）；input 相对列 y 差 1~4.5px；x 差为 28% 宿主宽比例 | `amis-ui/scss/components/form/_form.scss` `media-breakpoint-down(sm)`（562+）：`.Form-item` 移动 padding `var(--Form-item-mobile-gap)`（实测 8px）、`.Form-item .Form-groupColumn > .Form-item { padding-bottom: var(--Form-input-paddingX) }`（10px）、`.Form-group--horizontal .TextControl-input input { height: var(--Form-input-height) }`、下划线 `::after`；Vamis 全局移动块尚未逐项对齐 InputText / label flex 拉伸 | Group 专属移动规则已补：列宽 100%、列 margin 0、wrapper 100 / group 84 / 列 42 / label 包装子项 padding 0/10、no-label 满宽、group 底距 0；余输入内部与 label 盒拉伸归全局移动皮肤，记差异不虚标 |
| 4 | 全局 InputText 桌面基线 | desktop：input 相对列 y 偏移 34 vs 33.5、5 vs 4.5（常数 0.5px），input 高 / 字体 / 颜色 / 边框 / 圆角 / 阴影 / 值全等 | 共享 InputText/FormItem 桌面基线（非 Group 样式），两站同一 input 组件在 basic 等所有场景都有此 0.5px | 记全局 0.5px 基线差；Group 不覆盖 input 内部 |
| 5 | 全局 FormItem 布局表达 | normal label：Amis `margin-bottom:8px` + wrapper `display:block`；Vamis grid `gap:8px` + wrapper `display:grid`；horizontal label：Amis label 盒高 36（被 flex stretch）、Vamis 26.5（padding-top 5.5 + 21 行高），wrapper 高均 36、文本盒 21、位置同 | `Item.tsx:1270-1633` 的 `Form-item` 输出 + `_form.scss`；Vamis `vamis-form-item` 共享布局 | 视觉等高、文本位置一致；DOM / 盒高表达差记全局 FormItem（此前 FormItem 验证规格已记录），不影响 Group 契约验收 |
| 6 | DOM 包装 | Amis `FormItemWrap.renderControl` 把 `Form-control` 加在 group 根；Vamis 在 FormItem value 下多一层 `.vamis-control--fluid`，group 处其内 | `Item.tsx` 661+ `renderControl` vs Vamis `FormItem.vue` slot 包装 | 盒子度量一致（见 §5）：wrapper 高 / group 偏移 / 列宽比例无差；记结构差，不做多余 DOM 改动以免牵动全部表单控件 |
| 7 | themeCss / wrapperCustomStyle | Group / FormItem 尚未接 themeCss class 权重与 wrapperCustomStyle；JS `registerTheme` 与 light/dark 切换路径已走 Vamis 主题 token | Amis `FormItemWrap` 调 `setThemeClassName`（`Item.tsx`），Group 自身无额外 themeCss；Vamis 全局 FormItem 管道未接 | 记全局管道差；浅/深主题切换实测已留证据（差异 #2） |
| 8 | 未文档化源码字段 | `subFormHorizontal`、`columnRatio:'auto'`、`columnClassName`；`gap` 的 SCSS `md/lg`（30/40px） | `Group.tsx:14,19,45,59`（SM 类型 `gap` 仅 xs/sm/normal；`columnRatio` 类型含 auto；`columnClassName` 在 `AMISGroupSubItem`；`subFormHorizontal` 在 `AMISGroupSchema`）；文档属性表只列 className / label / body / mode / gap / direction | 文档契约以外字段不在本任务扩大范围，不输出 md/lg 类；写入本表与 website 差异节 |
| 9 | `gap` 三档实际值 | `sm` 与 `normal` 实测同为 16px（margin -8 / pad 8），`normal` 类单独输出；`xs` 10px | `_properties.scss:297,314,316` + `_group.scss:73-91`；`Group.tsx:207` | 不是缺陷：按 Amis 同值对齐并保留类名，写入文档「间距」节 |
| 10 | 移动 `columnRatio` | 修复前 Vamis <768 仍按 inline flex-basis 压窄列（207 / 103），Amis mobile 全 100% block（333） | `_group.scss:94-112` 的 `Form-groupColumn--n` 在 `media-breakpoint-up(md)` 内；`Group.tsx:237-238` class 输出，不写 inline | 已修：Vamis <768 用 unlayered `width:100%!important` 覆盖；修复后 4 配置列占比全 22/22 通过 |

## 7. 结论与提交

- `group` **75% → 85%**：文档属性（label / gap / mode / subMode / direction / columnRatio）主路径全部落地；文档 5 例语义一致，新增 gap 活示例；4 配置 6 场景真实双站截图 / 计算样式 + 初始化后 initApi 场景 4 张截图，页面 errors=0；core 2 + SDK 7 条回归、typecheck 0、style / boundary 87 条通过。
- 未标 90+ / 100% 的原因：全局深色横向 label 宽 / 标签色差、全局移动 InputText/FormItem 皮肤、themeCss/wrapperCustomStyle 管道，以及源码未文档化字段未接（均列 §6 差异表，有 Amis 源码 / 文档依据）。
- 本地 commit：仅提交本任务改动（源码 + 测试 + 文档 + 本规格），**不推送远端**；提交哈希见看板 `kanban_execution_report` / 评论（本文件随提交落库，不回写自身哈希）。
