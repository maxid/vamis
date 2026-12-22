# 编辑器：Form / CRUD 专用面板、事件动作设计器、区域占位、iframe 移动隔离与拖拽改尺寸验证规格

> 状态：**已实现（2026-12-23）** · 基准：Amis **6.13.0** 源码（`../amis/packages/amis-editor`、`amis-editor-core`）· 浏览器参照：Amis 官方编辑器 demo **6.11.0**（当前可公开访问的最新官方编辑器 demo；6.13.0 只发布源码/npm 包，没有官方在线编辑器 demo）· Vamis 站点：`http://127.0.0.1:5173/editor` · 结论：**未达 80%+**，完整内置面板库、弹窗式动作配置逐项对齐与 iframe 内 Dialog/Sheet portal 仍缺。

## 1. 范围与实现

| 项 | 实现 |
|----|------|
| Form 专用面板 | `formPanelBody()`：属性页「数据源 / 基本 / 提交设置 / 组合校验 / 高级」，外观页「布局 / 基本样式 / 状态」，事件页 `event-editor`。覆盖 `initApi` / `api` / `initAsyncApi` / `asyncApi`、`title`、`name`、`autoFocus`、`persistData`、`canAccessSuperData`、`submitText`、`submitOnChange`、`resetAfterSubmit`、`preventEnterSubmit`、`closeDialogOnSubmit`、`rules`（JSON）、`debug`、`mode`、`labelAlign`、`labelWidth`、`columnCount`、`wrapWithPanel`、`affixFooter` 等运行时已消费字段。 |
| CRUD 专用面板 | `crudPanelBody()`：把 Amis 的「常规 / 接口 / 其他」收进属性页分组「常规 / 操作列 / 接口 / 其他」，外观页「列表 / 工具栏 / 基本样式 / 状态」，事件页 `event-editor`。覆盖 `filter`、`selectable`、`multiple`、`checkOnItemClick`、`syncLocation`、`primaryField`、`keepItemSelectionOnPageChange`、`labelTpl`、`bulkActions` / `itemActions` / `headerToolbar` / `footerToolbar`（JSON）、`api` / `initApi`、`loadDataOnce`、`loadDataOnceFetchOnFilter`、`filterTogglable`、`filterDefaultVisible`、`mode`、`alwaysShowPagination`、`hideQuickSaveBtn`、`columnsTogglable`、`perPage`、`pageField` / `perPageField` / `totalField` / `orderField`、`perPageAvailable`、`itemCheckableOn`、`source` / `valueField` / `labelField`。 |
| 面板控件 | 只使用 `SchemaControls` 已支持集合（`input-text` / `textarea` / `input-number` / `switch` / `select` / `json` / `tabs` / `collapse` / `event-editor`）。`type: 'json'` 解析回写；非法 JSON 不写入 Schema。 |
| 事件动作设计器 | 按当前组件 `type` 列出事件（通用 7 个 + Form 6 个 + CRUD 8 个）；事件防重 `debounce.wait`、埋点 `track.id` / `track.name`；18 种动作：`toast` / `ajax` / `dialog` / `drawer` / `setValue` / `reload` / `copy` / `url` / `link` / `confirmDialog` / `submit` / `reset` / `closeDialog` / `closeDrawer` / `close` / `broadcast` / `custom`；公共 `expression` / `confirmText`；动作增删、复制、上下排序。 |
| 区域占位 | 空 `body` / `items` / `buttons` 注入 `.vamis-editor-region-placeholder` 虚线占位；点击占位选父节点；拖到占位按父路径 + `data-editor-region` 插入/移动到区域；Tab / Steps 条目的空 `body` 也注入。新增组件优先 `body` / `items` / `buttons`；多区域容器工具条提供「新增组件插入区域」下拉。 |
| iframe 移动隔离 | `EditorFrame.vue` 把 `VamisRoot` 挂到同源 iframe 的 `about:blank` 文档：复制宿主 `<link>` / `<style>`、`html` / `body` class 与 style、监听主题属性变化；注入 `env.mobileUI: true` 与 `env.getModalContainer`（iframe body）；转发 click / contextmenu / dragover / dragleave / drop / keydown；`provideEditorSelection` 通过 `EditorSelectionKey` 注入 iframe 应用，选中环在 iframe 内生效。 |
| 拖拽改尺寸 | 画布右侧（宽）、底部（高）、右下角（宽高）手柄；工具条显示 `395px × 812px` / `自适应`，可重置。左右面板分隔条；右面板默认 280、最小 260、最大 600；左面板默认 260（+48 图标栏 = 308），最小 212、最大 480。 |
| 包边界 | `@vamis/ui` 未新增任何 core / vamis / editor 依赖；新增样式只在 `packages/vamis-editor/src/editor.css`，未写渲染器 `<style>`。 |

## 2. 浏览器双站实测

**工具**：Playwright Chromium（与仓库 `pnpm compare` 同浏览器）；Vamis `http://127.0.0.1:5173/editor`；Amis 官方 demo `https://aisuda.github.io/amis-editor-demo/demo-6.11.0/index.html#/edit/0`（通过 `window.store.updateSchema` / `pages[0].updateSchema` 注入同一份 schema，`localStorage['suda-i18n-locale']='zh-CN'`）。证据目录 `/tmp/vamis-editor-verify/`（`report.json` + `screenshots/*.png`，临时证据不入库）。

**同一 schema**：

- `formSchema`：Page（title「表单页面」/ subTitle「页面 / 表单黄金样例」）+ 水平 Form（Name / Email / VIP / `unknown-chart`）。
- `showcaseSchema`：Page + 空 Container + 水平 Form「新建工单」+ CRUD「工单列表」（`api: /api/mock2/sample`、`syncLocation`、`perPage: 5`、`primaryField: id`）；Form 带 `submitSucc` 防重 300ms + toast，CRUD 带 `columnToggled` + toast。与 Vamis 活示例 `playground/src/examples/editor-showcase.yaml` 同源（Amis 侧去掉 IR 信封）。

### 2.1 会话矩阵与截图

| 会话 | Vamis | Amis demo | 说明 |
|------|-------|-----------|------|
| 桌面 1440×900 浅色 Form 面板 | `vamis-desktop-form-panel.png` | `amis-desktop-form-panel.png` | 选中 Form；右侧「属性」页 |
| 桌面浅色事件面板 | `vamis-desktop-event-panel.png` | `amis-desktop-event-panel.png` | 空事件态；Amis 文案「快去添加事件，让你的产品动起来吧」，Vamis 已对齐该文案 |
| 桌面浅色 CRUD 面板 | `vamis-desktop-crud-panel.png` | `amis-desktop-crud-panel.png` | Vamis 用属性页分组；Amis 用 5 个一级 Tab |
| 桌面移动预览 | `vamis-desktop-mobile.png` | `amis-desktop-mobile.png` | 手机壳 + iframe |
| 桌面深色 Form | `vamis-desktop-dark-form.png` | — | Amis 官方编辑器 demo 无深色开关；Vamis 验证 `html.dark` 与 iframe 内 `html.dark` 同步 |
| 桌面深色移动预览 | `vamis-desktop-dark-mobile.png` | — | iframe 同步深色 |
| 375×812 | `vamis-375-editor.png` | `amis-375-editor.png` | 两站编辑器都是桌面工作区；见差异表 |
| 行为后 | `vamis-after-behavior.png` | — | 事件配置 + 画布/面板拖拽 + iframe 点选 |

### 2.2 盒模型 / 计算样式

| 元素 | Vamis | Amis 6.11 demo | 结论 |
|------|-------|----------------|------|
| 右侧属性面板 | 280×759.5，背景 `rgb(255,255,255)`，无阴影，无圆角 | 280×852，背景 `rgb(255,255,255)`，阴影 `rgba(0,0,0,0.1) -2px 0 20px`，无圆角 | 宽度一致（280）；高度随宿主页面外壳；阴影为外壳差异（Amis `_rightPanel.scss` 的 `-2px 0 20px`，Vamis 用 1px 边框） |
| 左侧面板 | 48 图标栏 + 260 内容 = 308；背景白 | 309（含 1px 边框）；背景白；阴影 `2px 0 20px` | 总宽差 1px（边框取整）；阴影为外壳差异（Amis `_leftPanel.scss`） |
| 画布桌面 | 778×451.4，1px `rgb(232,233,235)` 边框，`shadow-sm` | `.ae-Preview-body` 851×829，背景 `rgb(247,247,249)`，左 padding 16，无边框 | 画布容器不是同一结构：Amis 预览区是整块灰色底，Vamis 是白色卡片画布；记录为差异 |
| 移动手机壳 | 395×812，边框 10px `rgb(34,34,34)`，圆角 30px，padding 0，无阴影，iframe 375×792 | 395×687，边框 10px `rgb(34,34,34)`，圆角 30px，padding 0，无阴影，iframe 375×621 | 宽 / 边框 / 圆角 / iframe 宽度完全一致；高度 Vamis 固定 812、Amis 随预览区高度 687（见差异表） |
| 移动 iframe 文档 | iframe body 375，`scrollWidth` 375，注入 8 个 style/link；VamisRoot 根 `.vamis-root` | iframe body 375，`scrollWidth` 375，注入 16 个 style/link | 两站 iframe 内容宽度与无横向溢出一致；样式数量差异来自两套主题/组件 CSS |
| 375 视口 | 文档 `scrollWidth` 375；编辑器根 `clientWidth` 341 / `scrollWidth` 588，内部横向滚动 | 文档 `scrollWidth` 522（`.ae-Editor` `min-width: 980px` 经外壳折半后的可见溢出） | 两站均非移动布局；Vamis 在编辑器根内部横向滚动，Amis 在页面层溢出 |

### 2.3 行为实测

| 行为 | 结果 |
|------|------|
| 事件设计器：选 `submit` → 添加事件 → 添加动作（默认 toast）→ 切换 `dialog` → 标题填「确认提交」→ 开启事件防重 | 面板出现 `submit` 事件、1 个动作、`dialog` 参数（标题 / 内容 Schema / 尺寸 / 等待确认）、防重时间 100ms；无 pageerror / console error |
| 画布宽拖拽 | 1440×900 下 Vamis 画布宽度 778 → 698（−80px）；高度不变 |
| 右面板宽拖拽 | Vamis 280 → 340（−60px 拖手柄）；Amis 官方 demo 280 → 340（同一 −60px 拖拽），两边行为一致 |
| 移动 iframe 点选 | iframe 内 `[data-editor-path="body.0.body.0"]` 点击后，编辑器选中节点切换为「单行文本 / input-text」；iframe 内选中环生效 |
| 深色主题同步 | Vamis 点击顶栏「外观」开关后 `html.dark`；切换到移动 iframe 后 iframe `html.dark` 为 true；无错误 |
| 空区域占位 | Vamis showcase 示例的空 Container 渲染 1 个 `.vamis-editor-region-placeholder`，文案「内容区」；点击占位后选中父 Container |
| Amis demo CRUD 网络 | Amis 官方 demo 的 `/api/mock2/sample` 在 demo 宿主返回 404（2 条 console error），CRUD 渲染假数据；Vamis 走本地 mock 返回 1710 条数据。属于宿主 / mock 差异，不是编辑器面板差异 |

### 2.4 示例级 schema 对标

- Vamis 活示例 `playground/src/examples/editor-showcase.yaml` 使用 Amis 真实 schema 字段（`type` / `title` / `mode` / `api` / `onEvent` / `debounce` / `track` / `filter` / `columns` / `perPage` / `primaryField` 等），未发明平行字段。
- Amis 6.13.0 编辑器文档/示例没有可直接复用的「Form / CRUD 面板」活示例；本刀双站注入同一 schema，逐项核对字段名与事件/动作结构。Vamis 专属字段 / 品牌仅 `@vamis/editor` 的编辑器 API（`formPanelBody` / `crudPanelBody` 等）与 Vamis 站点 URL，已在本规格与 `website/src/extend/editor.md` 的「与 Amis 的差异」记录。
- Vamis 示例额外提供空 Container 以展示区域占位；Amis 侧同一 schema 也渲染该空区域（Amis 用 `.ae-Region-placeholder`，Vamis 用注入的 `tpl` 占位），文案均为「内容区」。

## 3. 差异表与 Amis 源码依据

| # | 差异 | Vamis | Amis 6.13.0 / 源码依据 | 处置 |
|---|------|-------|------------------------|------|
| 1 | 编辑器外壳 / 面板阴影 | `@vamis/ui` shadcn 壳层；1px 边框、无面板阴影；右面板默认 280 | `amis-editor-core/src/component/base/WidthDraggableBtn.tsx` 最小 260；`scss/_rightPanel.scss` 280 / max 600；`_leftPanel.scss` 308 + 阴影 | 宽度与拖拽约束已对齐；阴影/字体 14 vs 16 属于 Vamis 外壳设计语言，不伪造 Amis 阴影；未进 80%+ |
| 2 | CRUD 面板层级 | 外层「属性 / 外观 / 事件」；属性页分组「常规 / 操作列 / 接口 / 其他」 | `amis-editor/src/plugin/CRUD.tsx` `panelBodyCreator` 为「常规 / 接口 / 外观 / 事件 / 其他」 | Vamis 外层三页是现有工作区架构（`VamisEditor.vue` `rightTab`）；字段与分组语义对齐，层级差异记录在此 |
| 3 | 事件动作编辑方式 | 行内卡片，直接展开动作参数与公共字段 | `amis-editor/src/renderer/event-control/index.tsx` + `action-config-dialog.tsx` 使用事件/动作弹窗；防重默认 100ms、埋点字段 `track.id` / `track.name` 一致 | 按现有 `SchemaRenderer` 面板架构增量实现，未逐项复刻弹窗；事件文案、防重默认值、埋点字段与 Amis 对齐 |
| 4 | 移动 iframe 内 Dialog / Sheet | 主内容、样式、主题与选择事件隔离；`@vamis/ui` Dialog / Sheet 仍经 Vue Teleport 挂到宿主文档；`env.getModalContainer` 指向 iframe body 的 Vamis 浮层在 iframe 内 | `amis-editor-core/src/component/IFramePreview.tsx` 用 `react-frame-component` 在 iframe 文档内挂载全部 React 渲染树 | 已知隔离缺口；需要给 `@vamis/ui` 的 DialogContent / SheetContent 增加 portal 容器透传后再关闭，本轮不伪装已隔离 |
| 5 | 画布宽高拖拽 | Vamis 扩展：右侧 / 底部 / 右下角手柄 + 自适应重置 | Amis 只有左右面板宽度拖拽（`WidthDraggableBtn`），无画布宽高拖拽 | 保留为 Vamis 扩展，不冒充 Amis 行为；面板宽度拖拽已按 Amis 约束实现 |
| 6 | 移动手机壳高度 | 固定 395×812（内容 375×792） | `scss/editor.scss` `.ae-Preview-body.is-mobile` 10px `#222`、30px 圆角、宽度 375，高度随预览区（1440×900 实测 687 / iframe 621） | 宽 / 边框 / 圆角 / iframe 宽度一致；高度差异记录，Vamis 采用与文档移动预览一致的 375×812 |
| 7 | 375 窄屏 | 编辑器根内部横向滚动（client 341 / scroll 588） | `scss/editor.scss` `.ae-Editor { min-width: 980px }`；官方 demo 375 视口 `scrollWidth` 522 | 两站均非移动端编辑器；Vamis 不再裁切内容（从 `overflow-hidden` 改为根横向滚动），差异记录 |
| 8 | 未知 type | Vamis 占位「未知类型：unknown-chart / 运行时没有对应渲染器…」 | Amis `ae-ErrorRenderer` 显示「类型错误，无法渲染」 | 属于运行时未知 type 占位差异，非编辑器面板；双站截图可见 |
| 9 | CRUD 数据源 | Vamis 本地 mock 1710 条数据 | Amis demo 宿主 `/api/mock2/sample` 404，显示假数据 | 属于宿主 / mock 环境差异，记录；面板字段与交互不受影响 |
| 10 | 深色主题 | Vamis 支持浅 / 深并同步到 iframe | Amis 官方编辑器 demo 无深色开关；`amis-editor-core` cxd 壳层没有等价 dark 切换 | 深色按适用原则只在 Vamis 验证；Amis 深色不作为基准 |

## 4. 未覆盖 / 风险

- 未做完整 Amis 内置面板库、`themeCss` 可视化面板、API 配置弹层与事件动作弹窗的逐项对齐。
- 移动 iframe 中 `@vamis/ui` Dialog / Sheet 的 portal 容器未透传；需要改 `@vamis/ui` 原语并回归所有弹层。
- Amis 浏览器参照是官方 6.11.0 编辑器 demo；行为与字段以 6.13.0 源码核对，未找到可公开访问的 6.13.0 在线编辑器 demo。若后续有 6.13.0 demo，应重跑本规格矩阵。
- 编辑器仍非 80%+ / 100%，不得以本规格作为「完整 Amis Editor 已复刻」的依据。
