# RTL 支持（单独立项）验证规格

> 日期：2026-12-24 · 任务：`t-mxukqn2h-c99t25`（44｜i18n：RTL 支持（单独立项））
> 设计：[docs/design/extend/rtl.md](../../design/extend/rtl.md) · 站点：[website/src/extend/rtl.md](../../../website/src/extend/rtl.md)
> 基准：Amis **6.13.0**（本地 `../amis`，commit `43a33ee06`）；Amis 文档站 `http://127.0.0.1:8888/zh-CN/...`，Vamis 文档站 `http://127.0.0.1:5173/...`
> 证据目录（不入库）：`.gstack/rtl-verify-2026-12-24/`

## 1. 交付范围

- **方向 API**：`VamisRoot` / `VamisApp` 的 `direction?: 'ltr' | 'rtl' | 'auto'`、SDK `EmbedProps.direction` + `updateProps` / `updateSchema`、根 schema `direction`；缺省 `auto` 按 RTL 语种 locale 推导，否则继承宿主 `dir`；`env.direction` 解析结果贯穿 Teleport 与 JS 计算。
- **核心工具**：`packages/vamis-core/src/direction.ts`（`normalizeDirection` / `languageOfLocale` / `isRtlLocale` / `resolveDirection` / `readElementDirection` / `scrollEdges` / `textAlignForDirection`）；`overlay-layer.ts` 增加 `rtl` 参数，镜像 `auto` / 显式 `left`·`right` / `x-y` placement，并保持自动翻边按视口计算。
- **样式**：`packages/vamis-ui/src/styles.css` 物理方向声明迁为逻辑属性（统计：单值方向属性 742、圆角 42、多值 shorthand 431、多值 `border-radius` 31、`float` 4；`text-align` 保留物理值并用 55 条 `:dir(rtl)` 规则覆盖）。Teleport / 浮层图标 / 固定列阴影 / 抽屉动画 / 日历范围渐变补 RTL 覆盖。模板里 47 个方向性 Tailwind token 中的相关项改为 `text-start`、`pe-*`/`ps-*`、`end-*`、`border-s/e`、`-ms-*`。
- **组件逻辑**：`RangeSlider` 逆向指针与键盘；`Table`/`Table2` 固定列逻辑 inset 与 RTL 滚动边缘/阴影；`Nav` 横向 swipe；`ImageGallery` 滚动条；`Progress` 阈值；`Transfer`/`InputTable`/`CRUD`/`Table`/`App`/`NavItem` 树缩进；`Carousel` 基本翻页；Teleport 根挂 `dir`（Overlay / Popup / Dialog / Drawer / Confirm / Toast / Spinner / 日期 sheet / Select 条件面板 / Editor 全屏 / ImageGallery / PopOver 固定层）。
- **文档**：新增站点页 `/extend/rtl`（2 个 RTL 活示例 + API + 差异/边界）、设计文档与 extend 索引、i18n 文档中 RTL 单独立项说明；`website/nav.mjs` 扩展导航新增「从右到左（RTL）」。

## 2. 自动化检查

- `pnpm typecheck` = **0**。
- 新增 / 更新测试：
  - core `direction.test.ts` **8 条**（规范化、locale、RTL 语种、resolve、无 DOM 回退、`scrollEdges` LTR/RTL 负值与旧 WebKit 正值、`textAlignForDirection`）。
  - core `overlay-layer.test.ts` 新增 **1 条**（RTL auto 右对齐 / 显式 placement 镜像），全套 19 条通过。
  - SDK `rtl-ui.test.ts` **4 条**：`EmbedProps.direction` / 动态更新、RTL locale 自动、宿主 `dir` 继承、根 schema `direction` 与 prop 覆盖。
  - 既有 core 测试中 18 个文件的 CSS 文本断言由物理属性更新为逻辑属性（button-group / cards / chrome-radius / combo / confirm / date-range / dialog / input-text / options / popover / radio / select-docs / style-system / style / tabs / textarea 等）。
  - 既有 SDK `combo-input-batch-ui.test.ts`（InputRange `style.left → style.insetInlineStart`）与 `table2-ui.test.ts`（固定列 style）各 1 处更新。
- 全量结果：
  - formula **185 passed**；editor **25 passed**。
  - core **1357 passed / 3 failed**：3 条均为本次改动前已存在的非本任务失败——`group.test.ts`（`website/src/components/form/group.md` 未更新「实现进度 75%」，未改该文件）、`mock-brand.test.ts`（命中同一 `group.md:305` 既有行）、`spec-layout.test.ts`（根目录既有 `2026-12-23-amis-upstream-3-commits-eval.md` 未在白名单）。本次新增的 `2026-12-24-rtl-support-verify.md` 已登记白名单。
  - SDK **983 passed / 2 failed**：既有的 `i18n.test.ts`（`Yesterday`）与 `input-table-highlight-ui.test.ts`（`extraName`），本次未改相关逻辑或测试。
  - `pnpm test` 首段 core 失败后短路，因此分别跑了四个包。

## 3. 真实浏览器双站实测

**工具**：Playwright Chromium 156（本机 `packages/vamis-sdk/node_modules/playwright`）；Vamis `5173`、Amis `8888` 均在启动状态；证据写入 `.gstack/rtl-verify-2026-12-24/`。

### 3.1 LTR 不回归（Vamis 改前 vs 改后）

- 脚本 `snapshot-ltr.mjs`（基线）/ `compare-ltr.mjs`（改后 `final`）：同一套 SDK 注入的 4 组场景（`page-form` / `table` / `navigation` / `controls`）× 4 配置（desktop 1440×900、mobile 375×812 × light/dark）= **16 次运行、2,122 个元素**；每个元素 50 项计算样式（direction / text-align / margin / padding / border / radius / inset / 布局 / 字体 / 颜色 / 阴影 / transform / 尺寸 / overflow 等）+ 盒模型 + 文本。
- 结果：`final-ltr-diff.json` = **0 差异**（`DIFFS: 0`），`errors=0`。截图 `final-{config}-{scenario}.png` 与基线 `baseline/ltr-*.png`。

### 3.2 双站矩阵（LTR 与 RTL 对照）

- 脚本 `dual-site.mjs`：5 场景（`page-form` / `table` / `navigation` / `controls` / `feedback`）× 4 配置（desktop-light / mobile-light / desktop-dark / mobile-dark）× 2 方向（LTR / RTL，Vamis 用 `direction` 选项；Amis 用 `documentElement.dir` + 注入容器 `dir`）× 2 站（Vamis SDK 注入 / Amis `render(schema, {locale:'zh-CN', theme})` 注入）= **80 次运行**。
- 产物：`matrix/{vamis|amis}-{ltr|rtl}-{config}-{scenario}.png` 共 **80 张截图** + `dual-site-report.json`（每次运行 115~156 个元素的 50 项计算样式、盒模型、文本、根 `dir`/计算方向、错误列表）。
- 结果：**fatals 0**；Vamis 40 次运行 **0 console error / 0 pageerror**；Amis 40 次运行每次仅 1 条既有 React 开发 warning（`findDOMNode is deprecated`，来自 `amis-ui/src/components/Spinner.tsx:74`），无页面异常。
- Amis 深色：实际启用文档页的 `link[title=dark]` 样式表并把 `theme:'dark'` 传给 `render`（Amis `themes/dark.ts` 前缀 `dark-`）；Vamis 深色用 `html.dark` + `vamis-theme=dark`。
- 代表性盒模型（快照文本定位；坐标单位为 px，值来自 `dual-summary.txt`）：

| 配置 / 场景 | 项 | Vamis LTR | Amis LTR | Vamis RTL | Amis RTL |
|---|---|---|---|---|---|
| desktop-light page-form | 标签「姓名」 | [95, 239.5, 28, 16] | [95, 235.5, 28, 16] | [1317, 239.5, 28, 16] | [1371, 235.5, 28, 16] |
| desktop-light page-form | 面板标题「面板一」 | [25, 91, 682, 18] | [25, 89, 36, 14] | [733, 91, 682, 18] | [1379, 89, 36, 14] |
| desktop-light table | 表头「商品」 | [92, 108, 28, 21] | [92, 113, 28, 16] | [1320, 108, 28, 21] | [977.9, 113, 28, 16] |
| desktop-light table | 单元格「苹果」 | [92, 160, 24, 14] | [92, 157, 24, 14] | [1324, 160, 24, 14] | [977.9, 157, 24, 14] |
| mobile-light page-form | 标签「姓名」 | [16, 256, 28, 16] | [16, 258, 28, 16] | [331, 256, 28, 16] | [263, 258, 28, 16] |
| mobile-light table | 表头「商品」 | [96, 112, 28, 21] | [96, 120, 28, 16] | [251, 112, 28, 21] | [250, 120, 28, 16] |
| desktop-dark page-form | 标签「姓名」 | [95, 239.5, 28, 16] | [95, 235.5, 28, 16] | [1317, 239.5, 28, 16] | [1371, 235.5, 28, 16] |

> 说明：LTR 下 Vamis 与 Amis 的框内位置一致（标签 x=95 / 移动 x=16），但既有字号 / 行高 / 盒高差异（如 Panel 标题 18 vs 14、表格 header 21 vs 16、input height）是既往组件任务已登记的全局差异；本任务 LTR 改前改后 computed style 0 差异证明未引入回归。RTL 下 Amis 只发生浏览器原生 flex/文本方向翻转（表单标签 x=1371），表格等物理列宽 / 文本对齐 / 按钮位置不镜像；Vamis 完整镜像（标签 x=1317，表头「商品」x=1320、按钮在左等）。

### 3.3 RTL 功能断言（15/15）

脚本 `functional.mjs` → `functional-report.json`，Vamis 16 次页面加载全部 `0 pageerror / 0 console error`：

1. 根 schema `direction: rtl` → `.vamis-root[dir=rtl]`，computed `rtl`。
2. `locale: ar-EG` 自动 RTL。
3. 宿主 `<html dir=rtl>`：根无显式 `dir`，computed `rtl`；点击按钮打开的 Teleport Dialog 继承 `dir=rtl`（`env.direction` 生效）。
4. 分页：prev 在右（x=1396）、next 在左（x=1204）；两个图标 `matrix(-1,0,0,1,0,0)` 镜像；点 prev 后 active page 2→1。
5. Tabs：点击「详细设置」后墨条盒与激活按钮盒一致（x=1309, w=56）。
6. InputRange：RTL 点击轨道 25% 处 → 值 75（不是 25）；聚焦后 `ArrowLeft` 75→85；LTR 点击同位置为 25。
7. Switch：RTL 选中 thumb 在左（left 2px）/ 未选中在右（26px）；LTR 反向（选中 26 / 未选 2）。
8. Steps：RTL 三项 x 坐标降序（769 / 110 / 12）。
9. Dialog：`dir=rtl`、`computed rtl`，盒 [350,60,500,165] 与 Amis LTR 同尺寸；关闭钮在左（x=375），底栏按钮从右到左为「取消 / 确认」。
10. Drawer：默认 `side=right` 在 RTL 位于左侧（x<600，500 宽），`animationName=vamis-drawer-from-left`；`position:'left'` 位于右侧（x>600），`vamis-drawer-from-right`。
11. Tooltip：居中触发点 `placement:'left'` 在 RTL 镜像到右侧（tipX=483 > 触发右缘 477），class `--right`，`dir=rtl`；LTR 同 schema 在左侧。
12. Date picker：弹层 `dir=rtl`，右缘 1061 对齐输入右缘 1061；`date-icon-arrow-left` transform 单位矩阵、`date-icon-arrow` 旋转 180°（翻月箭头方向互换）。
13. 宽表固定列：RTL 初始 ID 固定列在右（x=259），`is-scrolled-right`；滚到末端（scrollLeft=-717）后 `is-scrolled-left`，ID 仍固定右侧；固定列 style 为 `inset-inline-start / inset-inline-end`；375 宽 1060 内容滚动实测。
14. 无控制台错误：16 次加载全部 0。

### 3.4 文档活示例

脚本 `verify-docs.mjs`：Vamis `/docs/extend/rtl` 在 desktop 1440×1000 / mobile 375×812 × 浅 / 深 **4 配置**实测：每页 2 个活示例均渲染 `.vamis-root[dir=rtl]`（`computed=rtl`），页面 `0 console error / 0 pageerror`；桌面端点击「打开对话框」得到 `[data-vamis-overlay=dialog][dir=rtl]`、盒 [470,60,500,165]；截图 `docs-{config}.png`、`docs-{config}-example1.png`。脚本 `probe-docs.mjs` 同样核对两个示例标题与内容。

### 3.5 其余交互探针（证据保留）

- `probe-actions.mjs` / `probe-overlays.mjs` / `probe-more.mjs`：Select 下拉、DropdownButton 菜单、Dialog、Drawer、Tooltip、Date picker 的 Teleport 根 `dir=rtl` 与计算方向；Drawer / Tabs / Pagination / Tooltip 截图见证据目录 `action-*.png`、`probe-*.png`。
- `probe-table-scroll.mjs`：宽表 RTL 滚动到末端截图 `probe-table-rtl-scrolled.png`（固定操作列贴左，列顺序镜像）。
- `probe-functions.mjs`：分页 / 表头 / Switch / Steps / RangeSlider 初始数值（含 `after: content:""` 与 `insetInlineStart:88px`）。

## 4. 与 Amis 的差异

| # | 项 | Amis 6.13.0 | Vamis | Amis 源码依据 / 处理 |
|---|---|---|---|---|
| 1 | 全局 RTL API | 无 | `direction` prop / SDK / 根 schema / `env.direction` | `packages/amis-core/src/Root.tsx`、`SchemaRenderer.tsx` 无 `dir` 属性或 setAttribute；`locale.tsx` 无方向映射。Vamis 扩展，LTR 原样保留。 |
| 2 | 唯一 direction 字段 | Menu `direction?: 'rtl' \| 'ltr'`（默认 `ltr`） | 与页面 `direction` 独立，不借用 | `packages/amis-ui/src/components/menu/index.tsx:98,254`、`MenuItem.tsx:228`、`_menu.scss:607+`（仅菜单箭头边距/子菜单侧）。 |
| 3 | 原生 `dir=rtl` 行为 | 只靠浏览器 flex/文本方向翻转；物理 `margin/padding/left/right` 与表格列宽不镜像 | 逻辑属性 + 对称图标 + JS 换算全量镜像 | 见 §3.2 坐标：Amis RTL 表格「商品」x=977.9 而 Vamis x=1320；Amis 表单按钮仍在右，Vamis 到左（行内终点）。 |
| 4 | Teleport 浮层与 placement | 不向 portal 写 `dir`；placement 为物理方向 | 浮层根写 `dir=env.direction`；placement（含 auto）RTL 镜像并保留视口翻边 | `OverlayHost` / Dialog / Drawer / Toast / Select 等 Amis 走 React Portal 无方向透传；Vamis 见 `VamisOverlay.vue` + `overlay-layer.ts`。 |
| 5 | `text-align` 与 schema `align`/`fixed`/`placement` | 固定物理值 | LTR 计算值保持 `left/right`；RTL 下按逻辑 start/end 互换 | 与 RTL 扩展语义一致；LTR computed diff=0（§3.1）。 |
| 6 | 抽屉 / 提示默认方向 | 无 RTL，默认 `position:right` 物理右侧、tooltip placement 左/右物理 | RTL 下 `right` 为逻辑终点，默认抽屉在左并从左滑入；tooltip `left` 镜像到右 | 见 §3.3 第 10/11 项；LTR 完全不变。 |
| 7 | 既有 LTR 视觉差异 | Panel 标题 18/14、Table header 21/16、input 高度等全局皮肤差 | 同既有差异，本任务未改 | 历史组件验收规格已登记；§3.2 表仅展示位置对齐与既有字号差。 |

## 5. 已知边界 / 未覆盖

- 未覆盖第三方画布/编辑器内部（ECharts、Monaco、CodeMirror、视频/图片画面、iframe、Office 预览、Custom 组件）。
- Carousel 多图跑马灯与横向拖拽排序只做基本翻页/图标/浮动逻辑，未逐组件像素级回归。
- Debug 面板 / 编辑器外壳保持工具 UI 的 LTR；未接方向。
- Amis 侧因无全局 RTL，本规格的 RTL 对照是「同 schema 下在 Amis 宿主编排加 `dir=rtl` 的原生浏览器行为」，不是与 Amis 的 RTL 像素验收；所有差异均按上方 Amis 源码依据入表。

## 6. 交接

- 本地提交（不 push）与执行报告见看板任务 `t-mxukqn2h-c99t25` 的 `kanban_execution_report` / 评论；提交仅包含本任务改动（direction 核心/UI/组件/测试/设计/站点/验证规格）。
- 移交 `in_review`，未移动到 `done`。
