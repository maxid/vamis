# 编辑器：Form / CRUD 专用面板、事件动作设计器、区域占位、iframe 移动隔离与拖拽改尺寸验证规格

> 状态：**2026-12-23 首版、2026-12-24 五项对齐切片（§5）与二次真实鼠标回归修正（§6）均已实现并双站核验** · 基准：Amis **6.13.0** 源码（`../amis/packages/amis-editor`、`amis-editor-core`）· 浏览器参照：§1–§4 使用 Amis 官方 demo **6.11.0**；§5 起使用本地 Amis **6.13.0** 编辑器 `http://127.0.0.1:8888/packages/amis-editor/` · Vamis 站点：`http://127.0.0.1:5173/editor` · 结论：**整体仍未达 80%+**，完整物料扩充、API / 校验规则专用弹层、事件动作弹窗与 iframe 内 Dialog/Sheet portal 仍缺。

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

---

## 5. 2026-12-24 五项编辑器对齐（图标分组 / 右栏 / 元数据回写 / toolbarPopover / 右键菜单）

### 5.1 范围与实现

| 用户要求 | 交付与落点 |
|----------|------------|
| 1. 复用 Amis 图标；「布局」是否包括文本 | 左侧保留原有 49 个物料，使用 Amis 同源 SVG（含工具栏与壳层共 **59/59 个 SVG 文件与 Amis 源文件字节一致**：46 个物料图 + 13 个 `amis-editor-core` 工具图），16×16 `currentColor` 内联渲染；分组对齐 Amis 五组「布局容器 / 数据容器 / 表单项 / 功能 / 展示」，支持折叠和搜索自动展开。**`tpl` 文本移到「展示」，布局容器不再包含文本**；`form` / `crud`（增删改查）归入「数据容器」。CRUD 名称对齐 `CRUD.tsx` 的 `name = '增删改查'`。 |
| 2. 右侧风格与 Amis 统一，用 Vamis 原生组件 | 右栏继续由 `SchemaRenderer` 自驱；新增编辑器专用 `packages/vamis-editor/src/panel.css`，作用域限制在 `.vamis-editor-right-panel` / `.vamis-editor-controls`。分组条、右箭头、横向标签/控件槽、开关右对齐和字号按本地 Amis 6.13 实测；浅色保持 `#f2f2f4` 分组头，深色改走 `--card` / `--muted` / `--foreground` token。 |
| 3. 对标组件 schema 元数据，变化实时更新配置 | `panel-metadata.ts` 通过 `panelBodyForType` 为全部 49 个物料 type 及 `input-email` / `input-password` / `input-url` / `action` / `table` / `collapse` / 别名提供专用三页面板。字段均使用运行时真实 schema 名（不写 `type` 编辑框，不伪造 `feat` / `dsType`）。`SchemaControls` 修复默认 `pipeIn/pipeOut` 双跑、switch `false` 被默认值覆盖、`event-editor` 数据干扰、嵌套字段收集与 undo/redo 缓存滞后；非法 JSON 不落 schema。`Form.vue` 的 `persistData` 改为响应式 `persistKey` 并补动态开启/关闭写入。非物料架的 `input-email` 等类型注册 `disabledRendererPlugin: true` 插件，提供 info/面板但不出现在左侧物料列表。 |
| 4. `editor toolbarPopover` 对标 | 去掉画布上方静态选中工具条，改为跟随选中节点定位的蓝色 `toolbarPopover`（24px 高、`#205dd9`、圆角 0）：父级/当前名称、向前/向后插入组件（弹可搜索组件选择层，按 `beforeId` 精确插入）、快速构建、快速配置（有 `popOverBody` 时）、删除、更多。「更多」单击直接打开完整右键菜单，并附多区域插入区域、非空区域清空及插件自定义文本工具项。支持滚动、尺寸变化、iframe 内目标跟随与边缘翻转。 |
| 5. 右键菜单对标 | `EditorContextMenu.vue` + `EditorContextMenuList.vue` 实现主菜单与多级 hover/focus/方向键子菜单。顺序：选中当前、选中层级、取消选中、向前/后移动、重复一份、复制/剪切/粘贴配置、删除、撤销/重做、插入组件、替换组件、快速构建（适用时）。右键非激活目标不抢占 `activeId`；移动按菜单目标节点 id 执行；剪贴板有内部 `hasClipboard` 状态；插入/替换以组件子菜单真实执行 `addChild` / `replaceChild`。iframe 内右键坐标通过 `frameElement` 换算到宿主视口并防溢出。 |

**快速构建脚手架**：Form / CRUD / `input-table` 配置实例级 `scaffoldForm`（`canRebuild: true, canSkip: true`），点物料插入时不弹窗，`reScaffold` 打开对话框时保留 `body` / `columns` 子树。

### 5.2 双站基准与证据位置

- **Amis**：本地 6.13.0 编辑器 `http://127.0.0.1:8888/packages/amis-editor/`（不是上一节的 6.11.0 线上 demo），用 `window.editorStore.setSchema` 注入同一 schema。
- **Vamis**：`http://127.0.0.1:5173/editor`，注入同一 `EditorManager.setSchema`；窗口 1600×1000、中文 locale、浅色；另测深色和移动 iframe。
- **共同 schema**：Page（title `Simple Form Page`、subTitle `页面 / 表单黄金样例`、`regions: ['body']`）+ Form（title `表单`、`mode: horizontal`、`api: /api/mock2/form/saveForm`）+ `input-text(Name, required)`、`input-email(Email)`、`switch(VIP)`。
- 按规则**先拍 Amis，再拍 Vamis** 同一状态。截图和结构化 metrics 保存在 `/tmp/vamis-editor-align/`（不入库）：
  - 并排图：`compare-palette.png`、`compare-form-selected.png`、`compare-context-menu.png`。
  - 原图：`final-amis-*.png`、`final-vamis-*.png`（含 `final-vamis-email-panel.png`）以及深色右键截图 `vamis-dark-context.png`。
  - 数据：`final-visual-metrics.json`、`verify-report.json`。

### 5.3 计算样式 / 盒模型核对

| 对象 | Amis 6.13 实测 | Vamis 实测 | 结论 |
|------|----------------|-----------|------|
| 右侧分组标题条（数据源/基本/提交设置/组合校验） | 宽 280、高 31、背景 `rgb(242,242,244)`、字色 `rgb(7,12,20)`、12px / 500 / 18px、padding `6px 12px`、radius 0 | 宽 279（右栏自带 1px 左边框）、高 31，其余全部相同 | 数值相等，差 1px 外框归属 |
| 长开关标签（自动填充数据域同名变量） | 标签列 2/3（170.66px）占 2 栏，开关靠最右（44×20） | 标签 `flex-basis: 66.6667%`，value 剩余 1/3 右对齐；实测标签单行 | 对齐 |
| 工具条高度 / 颜色 / 圆角 | 24px、`rgb(32,93,217)`、白字、12px/24px、radius 0 | 24px、`rgb(32,93,217)`、白字、12px/24px、radius 0 | 全等 |
| 工具条与选中 Form 位置 | 浮条底边贴合选中区上缘 | Form 顶 `y=208.5`，工具条 `top=184.5, height=24, bottom=208.5` | 贴合（桌面允许伸入画布上方灰留白，不全受内部画布顶边推到底部） |
| 右键主菜单宽度 / 行高 / 壳 | 宽 158、菜单项高 30、radius 6、shadow `rgba(7,12,20,0.12) 0 2px 8px`、字 12px | 宽 158、菜单项高 30、radius 6、同一 shadow、字 12px | 全等（总高 494 vs 496，差 1px×2 外边框） |
| 右键 15 项文案与顺序 | 选中表单…快速构建「表单」共 15 项 | 共 15 项且顺序、文案逐项一致 | 一致；Vamis 因未放 `DataDebug` bug 图标但保留右键完整菜单 |
| 物料卡与图标 | 卡高 32、图标 16×16、字号 14px / 21px | 卡高 32、图标 16×16、字号 14px / 21px；49 项文字 `scrollWidth <= clientWidth` | 全等、0 截断 |

### 5.4 端到端行为实测（Playwright Chromium）

四组脚本全部通过，Vamis 页面 `pageerror` / console error 均为 **0**：

1. `palette-icons-groups`：五组顺序、布局组不含文本、展示组含文本、49 项 16×16 SVG、无 `▣`、32px 卡、折叠与搜索自动展开。
2. `form-panel-live-metadata`：Form 分组全宽与样式；`title` 修改后 schema 与画布同步变化；撤销后二者回到 `表单`、重做后回到新值；`canAccessSuperData` 来回切换写 `false` / `true`；`persistData` 开启生成字符串键并立即写入 localStorage、关闭删除键；`style.width` 写 `420px` 与清空删除；`mode` 选「行内布局」写 `inline`；`input-email` 切回属性页显示专用分组，修改 label 同步到 schema 与画布；无旧 `options` 文本重复块。
3. `toolbar-and-context-menus`：工具条贴边与主按钮齐全；`insert-before` 弹出组件选择并插入到 Form 前；快速构建修改标题且保留 3 个原字段；点「更多」立即出现含标准 15 项及「清空容器」的完整菜单；清空容器后字段清空、撤销恢复 3 个字段；Escape 关闭；复制配置后粘贴解禁；重复一份、撤销、插入组件子菜单、替换组件子菜单均改变真实 schema 并可撤销；非激活输入项右键不改 `activeId`，「选中层级 → 表单」选中正确父节点；「取消选中」后工具条移除。右键标准菜单本身仍为无附加项的 15 项。
4. `mobile-iframe-and-dark`：移动 iframe 内选中 Form 的工具条限制在手机画布内；iframe 内右键菜单在宿主视口的落点与目标坐标差小于 12px（未被手机边框裁剪）；切回桌面恢复 DOM；深色模式下分组头与右键菜单均非白底浅色。

### 5.5 自动化、构建与已知非本任务失败

- `pnpm --filter @maxid-open/vamis-editor test`：**8 文件、55/55 通过**（含新增 `SchemaControls` 11 条、`interactions` 11 条、palette、图标清洗、panels、manager 等）。
- `pnpm --filter @maxid-open/vamis-core exec vitest run __tests__/form-events.test.ts __tests__/form-item.test.ts __tests__/package-boundary.test.ts`：**65/65 通过**。
- `packages/vamis-sdk/__tests__/persist-data-dynamic-ui.test.ts`：通过（`embed` + `updateSchema` 动态开启立即写当前值、开启后修改继续写、关闭后不再写）。
- SDK 全量 `pnpm --filter @maxid-open/vamis-sdk test`：**991 通过 / 2 失败（993）**。两条失败均为本任务开始前已存在的失败：`i18n.test.ts` 的 dayjs `Yesterday` 相对时间、`input-table-highlight-ui.test.ts` 的 `extraName` 读取数组为空；与本次编辑器及 `persistData` 修改无关。
- 根 `pnpm test`：`version:check`、registry 生成门禁、formula 测试通过；core **1363 通过 / 6 失败（1369）** 后链式命令按 pnpm 默认停止。6 条失败为既有文档/白名单断言：`group`（期望 75% 而文档已 85%）、`button-group` 文档 JSON 字符串、`transfer` 文档选择器字符串、组件 `editor` 文档 YAML 字符串、`mock-brand`（`group.md:305` 既有小写 amis 文本）、`spec-layout`（既有 `2026-12-23-amis-upstream-3-commits-eval.md` 未在白名单）。这些文件均非本任务修改，本次未新增根 spec 文件。
- `pnpm typecheck`：**0 错误**（代码收工复核）。
- Playground 生产构建 `pnpm --filter @maxid-open/vamis-playground build`：通过，生成 243 个静态路由 + 404；`pnpm preview:size`：预算门禁通过（raw 2,075,117 ≤ 2,200,000、gzip 485,010 ≤ 520,000、brotli 376,862 ≤ 410,000）。
- 编辑器百分比保持 **70% 进行中**，未虚标 80%+。

### 5.6 本批差异与源码依据

| # | 差异 | Amis 6.13 源码依据 | Vamis 处置与理由 |
|---|------|--------------------|------------------|
| 1 | Form 数据源页无「使用场景 / 数据源（`feat` / `dsType`）」下拉 | `amis-editor/src/plugin/Form/Form.tsx` `scaffoldForm`（`feat` 字段约 473 行）与数据源 builder（`dsType` 约 585–720 行）用它们驱动 DSBuilder 生成字段和接口 | `feat` / `dsType` 是插件向导状态；Vamis Form 运行时读取 `initApi` / `api` 等而不消费它们，故只展示真实生效的接口字段，避免假配置 |
| 2 | API / 校验规则 / `options` 用文本或 JSON 编辑，无专用弹窗 | Amis `ApiControl`、Form 规则控件与 `themeCss` 面板 | 复用 Vamis `SchemaRenderer` 可渲染控件实时回写；专用弹层列入后续，不伪造未接按钮 |
| 3 | 插入/替换用子菜单直接完成，不开抽屉式物料面板 | `amis-editor-core/src/plugin/BasicToolbar.tsx`（插入/替换菜单与 `showInsertRendererPanel`） | 区域、组件选择与执行结果保留；载体改为多层菜单 / 工具条选择层，交互链路更短 |
| 4 | 主工具条无 `fa fa-bug`「上下文数据」按钮 | `amis-editor-core/src/plugin/DataDebug.tsx:34-41`（`order: -1000`，打开组件 props.data 查看弹窗） | Vamis 编辑器尚无组件实例 `props.data` 检查弹窗；不画无响应图标，列入未接 |
| 5 | 编辑器外层保留 Vamis 站点顶栏、示例选择器与源码入口；物料为原有 49 项 | Amis 独立编辑器壳与全量插件物料库 | 保留 Vamis 宿主工作区，不扩未列物料范围；未接项如实写入网站「与 Amis 的差异 / 明确未接」 |

---

## 6. 2026-12-24 二次回归修正：真实鼠标路径下的四项重点

### 6.1 用户反馈与根因

§5 的脚本大量使用了 `evaluate(el.click())`、直接读 schema 断言或漏掉依赖联动，漏掉了以下真实用户路径：

| # | 现象 | 根因 |
|---|------|------|
| 1 | 取消「区域展示 → 内容区」复选后，设计器内容区仍显示 | `Checkboxes` 默认 `joinValues: true`，写入 `schema.regions` 的是逗号字符串（如 `'toolbar,aside,header'`），而 `Page.vue` 的 `configuredRegions` 只接受 `Array.isArray`，于是按 `null`（全部启用）处理。另发现 Page 面板 5 个 `hiddenOn` 写成 JS `regions.includes('aside')`，而 Vamis 公式引擎对应函数是 `ARRAYINCLUDES(regions, 'aside')`，方法调用返回 false，导致关联设置项不隐藏。 |
| 2 | Page 画布只随内容缩成一张小卡片；设计模式下空边栏、工具栏不显示 | 桌面画布 `min-height` 受 ScrollArea 内层 auto 高度 wrapper 限制，未铺满滚动视口；`Page.vue` 的 `hasAside` / `hasToolbar` 即使在 `regions` 显式数组中仍额外要求内容非空；通用占位注入器只处理 `body` 空数组，不处理 `toolbar` / `aside` 未定义或空数组。 |
| 3 | 搜索 `email` 显示「没有匹配的组件」 | 物料 `searchKeywords` 只拼了当前标签与 `type`（`单行文本框 input-text`），未包含 Amis `InputText.tsx:39-40` 的真实关键词 `'文本框、邮箱框、input-email、URL框、input-url、密码框、input-password、密码输入框'`；标签也未用 Amis 的「文本框」。 |
| 4 | 「更多 → 插入区域」子菜单跳到左上角 `(0,0)` | 子菜单 `openPath` 变化已触发显隐，但位置字典 `submenuPositions` 的突变没有驱动 inline style 更新，模板保留初始 `{left:0,top:0}`。修掉位置后又发现斜线移向深层子项会穿过兄弟菜单并立即切换子层，导致按移动前坐标点击误执行「替换组件」。 |

### 6.2 修复与契约

- **区域显隐**：
  - `pagePanel.regions` 按 Amis `Page.tsx:165-179` 配置 `joinValues: false`、`extractValue: true`、`inline: false`、`pipeIn` / `pipeOut`（缺省四区）；`pipeIn` 额外兼容旧逗号字符串，保证已被旧 bug 写入的 YAML 复选状态与画布一致。
  - `Page.vue` 的 `configuredRegions` 兼容数组与逗号串；显式 `regions` 下 `hasAside` / `hasToolbar` / `hasTitleBlock` 只按 `regionEnabled` 决定（与 Amis `Page.tsx:861,913,1044` 对齐），`body` 继续走 `v-if="regionEnabled('body')"`。原始 `body` 数据在隐藏期间完整保留在 `manager.schema` 中。
  - Page 面板 `hiddenOn` 全部改为 `regions && !ARRAYINCLUDES(regions, 'aside')`。
- **全屏编辑 Page 与默认占位**：
  - `preview.ts` 新增纯函数 `preparePageEditorRegions(root, { defaultAll })`：只在 `previewWidget` 克隆体上设置默认四区并生成 `工具栏`、`边栏内容`、缺省标题占位；显式数组时严格按数组过滤。桌面 `defaultAll: true`，移动默认不注入桌面边栏/工具栏。
  - `shouldInjectRegion` 对显式 `regions` 禁用的 Page 区域不再注入占位。占位节点 `__editorPath` 在 `annotateEditorPaths` 之后写入为父节点路径，点选/拖入仍指向父节点与目标区域，但不显示选中蓝环与拖拽手柄。
  - 视口高度由 `ResizeObserver` 测量 ScrollArea viewport，stage 最小高为视口高，画布四周 16px 内边距（`p-4`），桌面无手动高度时画布 `min-height = viewportHeight - 32`。
- **关联搜索**：
  - `palette.ts` 新增 `paletteSearchText`（Amis 原插件 `searchKeywords` + 类型/标签 + 中英文同义词）与 `matchesPaletteKeyword`（空格分词、逐词关联包含、名称/description/searchKeywords/type/scaffold.type 联合 haystack）。`input-text` 标签改回「文本框」，插件 `this.searchKeywords` 使用 `paletteSearchText(item)`。
- **子菜单位置与悬停意图**：
  - 移除 `submenuPositions` 字典；`EditorContextMenuList` 只维护 `openPath`，每次渲染 `positionFor` 直接从当前 entry DOM `getBoundingClientRect()` 计算像素字符串 `left/top`。
  - 加悬停意图定时器：兄弟子层切换延迟 `120ms`，叶子项关闭更深子层延迟 `180ms`；指针进入当前打开子层立即取消定时器，对 `openPath` 的同步深度 watch 负责在所有外部重置（含空数组 splice）时清理定时器。

### 6.3 真实鼠标 / 键盘双站与回归证据

工具与窗口：Playwright Chromium 1600×1000；Amis 本地 6.13 `/packages/amis-editor/`；Vamis `/editor`。每条路径都用真实 `page.mouse` / `locator.click()` / `pressSequentially()`，不用 `el.click()` 替代。

**双站截图**（先 Amis 后 Vamis；存 `/tmp/vamis-editor-align/`，不入库）：

| 状态 | Amis | Vamis | 结果 |
|------|------|-------|------|
| 默认四区全部显示、Page 全屏 | `four-amis-page-all.png` | `four-vamis-page-all.png` | Vamis 画布距预览视口四边 16px（x 差 16、宽差 32、高差约 32）；Page 内 `.vamis-page` 高 778、边栏高 778、边栏占位高 778、垂直中心偏差 0、占位无蓝色阴影；标题栏/工具栏/边栏/正文全部存在 |
| 取消「内容区」后 | `four-amis-body-hidden.png` | `four-vamis-body-hidden.png` | 两边 checkbox 都未勾、画布 Form 立即隐藏；Vamis `schema.regions` 为数组 `['toolbar','aside','header']`，而 `schema.body.length` 仍为 1（原数据未丢）；撤销恢复勾选和正文、重做再次隐藏 |
| `email` 关键字搜索 | 截图见用户参考 / Amis 本地同结果 | `four-vamis-email-search.png` | Vamis 仅显示 `表单项 → 文本框`；真实键盘 `pressSequentially` 输入；点击结果向目标插入 `input-text`，`密码` 也关联到文本框 |
| 子菜单斜线移动 | `clean-amis-submenu.png`（「插入组件」→ 区域子层） | `four-vamis-submenu-open.png`、`clean-vamis-submenu.png` | 「插入区域」子菜单 x 紧贴父项右缘（402 → 404）、y 差 4px，不在 (0,0)；干净会话右键「插入组件」对照：Amis 子层 x=691（父右缘 683，偏移 8px），Vamis x=699（父右缘 697，偏移 2px），均在锚点旁且不破视口；鼠标斜线穿过后子层保持打开，`插入组件 → 文本框` 点击执行的是**插入到 Form.body**而非替换 Form |

**其他真实面板联动实测**：
- 取消边栏：`.vamis-page__aside` 为 0，且依赖项 `asideResizor` 同步隐藏；重勾后两者恢复。取消标题栏、工具栏同样即时生效。
- 键盘输入「键盘实时标题」后 `schema.title` 与 `.vamis-page__title` 同时更新；「边栏位置」点「右」后 `schema.asidePosition === 'right'`、Page 带 `vamis-page--right-aside` 且边栏移到主内容右侧；`asideResizor` 开关控制 `.vamis-page__resizor` 显隐。
- Form 选中后真实输入 `title`（实时表单标题）和 `submitText`（立即保存），schema 与画布文本同步更新。
- 「插入区域」子菜单选「边栏」后点击左侧「按钮」物料，真实写进 `Page.aside`（说明子菜单选择结果与物料插入路径也联动）；右键「插入组件 → 文本框」真实写进 `Form.body`。

**自动化结果**：
- `pnpm --filter @maxid-open/vamis-editor test`：**9 文件、61/61 通过**（新增预览区域 3 条、菜单定位与 hover intent 2 条、关键词联想 1 条，更新原预览 6 条等）。
- `pnpm --filter @maxid-open/vamis-sdk exec vitest run __tests__/page-regions-ui.test.ts __tests__/persist-data-dynamic-ui.test.ts`：**2/2 通过**（含数组与逗号字符串 regions 的运行时渲染/隐藏/恢复）。SDK 全量重跑：**992 通过 / 2 失败（994，比上轮多 1 条新增通过）**，失败仍只有既有的 `i18n.test.ts`（Yesterday）与 `input-table-highlight-ui.test.ts`（extraName），Page `regions` 改动未引入新增失败。
- `pnpm typecheck`：**0 错误**。
- 上一轮通用四组 Playwright 回归脚本重跑仍全部通过（含深色与移动 iframe），浏览器错误为 0。
- 新增两条稳定经验到 `.cursor/rules/lessons.mdc`（数组复选 + `ARRAYINCLUDES`、多级菜单位置直读与悬停意图）。编辑器整体仍为 **70% 进行中**，不虚抬百分比。
