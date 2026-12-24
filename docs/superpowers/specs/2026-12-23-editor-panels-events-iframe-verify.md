# 编辑器：Form / CRUD 专用面板、事件动作设计器、区域占位、iframe 移动隔离与拖拽改尺寸验证规格

> 状态：**2026-12-23 首版、2026-12-24 五项对齐切片（§5）、二次真实鼠标回归修正（§6）、2026-12-25 六项点名位置修正 + 逐组件审计（§7）与 2026-12-25 P0–P2 TODO 执行复核（§8）均已实现并双站核验** · 基准：Amis **6.13.0** 源码（`../amis/packages/amis-editor`、`amis-editor-core`）· 浏览器参照：§1–§4 使用 Amis 官方 demo **6.11.0**；§5 起使用本地 Amis **6.13.0** 编辑器 `http://127.0.0.1:8888/packages/amis-editor/` · Vamis 站点：`http://127.0.0.1:5173/editor` · 结论：§7 时点为 70%；§8 执行完 P0–P2 25 项待办复核后调整为 **80% 进行中（主路径可用，未宣称完整复刻 Amis Editor）**，剩余明确未接项见 §8.6 与 [逐组件对标 TODO LIST](../plans/2026-12-25-vamis-editor-alignment-todo.md)。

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


---

## 7. 2026-12-25 六项点名位置修正与逐组件点击审计

本节取代 §5 差异表第 3 行「插入/替换用子菜单直接完成，不开抽屉式物料面板」的旧载体差异：本轮右键插入、右键替换、工具条前/后插入均已改为 Amis 对应的左侧抽屉面板。

### 7.1 用户点名的 6 个位置与根因修复

| # | 用户反馈 / 点名位置 | 根因与关键证据 | 本轮实现 |
|---|--------------------|----------------|----------|
| 1 | 左侧「自定义组件」页签空白「没有匹配的组件」；Amis 有自定义组、常见布局 12 项、滚动容器 2 项 | Vamis 没有非基础物料的物料源，且 `palette` 过滤为 `isBaseComponent === false` 才进自定义，导致未写 `isBaseComponent` 的宿主插件进不去。实测 Amis demo 的 `自定义渲染器` 来自 demo 插件 `my-renderer`；Amis `store/editor.ts:716-733` 规则为系统取 `renderer.isBaseComponent`（真值）、自定义取 `!renderer.isBaseComponent`（假值），两边互斥 | 新增 `presets.ts`（14 个预设真实 Schema 草稿，从 Amis `data-dnd-data` 提取）+ `PresetScaffoldPlugin`（`isBaseComponent = false`、`order = 20`），补 9 枚同源布局 SVG；`palette.ts` 新增 `matchesPaletteScope` 采用 Amis 真值/假值互斥规则；`manager.buildRenderers` 物料 `id` 改稳定键（原为每次 `guid()` 随机 key，导致 rebuild 重挂载与拖拽 id 漂移）；左侧物料与抽屉统一用 `matchesPaletteScope` 过滤 |
| 2 | 左右两侧栏不能像 Amis 一样通过边缘手柄收缩 | 原有分隔条只支持拖拽改宽，无折叠状态与边缘小箭头 | `VamisEditor.vue` 新增 `leftPanelCollapsed` / `rightPanelCollapsed` 与 `.vamis-editor-panel-collapse--left/right` 手柄；左收起只保留 48px 图标轨，右收起 `aside` 隐藏；手柄垂直居中、收起后贴边可点展开；点左轨「组件 / 大纲」也会展开左面板 |
| 3 | 工具栏、边栏占位是「灰色的」（颜色/底色/虚线框不像 Amis） | 原占位文字用了较深 `muted-foreground` 且背景 `transparent`，字号 12px / 行高 20px | `editor.css` 覆盖为 Amis 实测精确值：`#b8babf` 字、`rgba(10,19,37,0.05)` 底、`1px dashed #ced0d3` 虚线、`14px/21px`、`padding: 0`；工具栏占位 `min-height: 23px`，边栏占位 flex 撑满并居中；`:root.dark` 提供暗色可读覆盖 |
| 4 | 右侧开关与「左/右」按钮组要「右对齐」 | `panel.css` 359–379 行把 switch 行固定成 label `66.67%` + value `33.33%`，且中间 `.vamis-control--fluid` 宽 100% 内部左对齐，导致开关不靠最右缘 | `panel.css` 末尾高特异性覆盖：switch / `button-group` 行 label 自适应宽（带 max-width 限制），value 与中间 `value > div` 链改 `width: auto !important` + `justify-content: flex-end` + `margin-inline-start: auto`，按钮组 `inline-flex` 贴右 |
| 5 | 「边栏宽度可调节」不可调节时，下面「最小/最大宽度」两个选项隐藏 | 原 `asideMinWidth`/`asideMaxWidth` 无 `asideResizor` 联动条件，且标签为「边栏最小宽度/最大宽度」；`remark` 标签是「标题提示」；移动端用「禁用下拉刷新」（默认开）且 `下拉文案`/`释放文案` 常驻 | `pagePanel`：`remark.label` 改 `控件提示`（`!title \|\| (regions && !ARRAYINCLUDES(regions, 'header'))`）；`asideMinWidth`/`asideMaxWidth` 标签改 `最小宽度`/`最大宽度`、`pipeIn` 默认 160/350、`hiddenOn` 增加 `\|\| !asideResizor`；移动端改 `下拉刷新` 开关 |
| 5b | 修正过程中抓到的隐藏联动反相 bug | 第一版给 `pullRefresh.disabled` 写了 `pipeIn: v => v === false` 与 `pipeOut: v => !v`，但 `SchemaControls.buildPanelData` 把 `pipeIn` 后的值写进 `data['pullRefresh.disabled']`，而兄弟字段 `hiddenOn` 读的正是这份 `data`：初始 `data.pullRefresh` 被塞成 `{ disabled: false }` 反而显示文案框；点开开关后 `data` 变成 `true` 反而隐藏文案框 | 去掉该 switch 的 `pipeIn`/`pipeOut`，改用 Vamis `Switch` 原生 `trueValue: false, falseValue: true`（`checkboxTrueValue` 用 `?? true` 保留 `false`）。这样 `data` 与 `schema` 里始终是原始 `disabled` 布尔值：初始 `undefined` 时 `panelData` 不创建 `pullRefresh` 键，文案框隐藏；开启后 `pullRefresh.disabled === false`，文案框显示。新增全链路单测覆盖 `buildPanelData` → `checkboxIsChecked` → `checkboxWriteValue` → `convertPanelWriteValue` → `hiddenOn` |
| 6 | 右键菜单层级子菜单弹层到左上角/三级组件菜单过长，需对标 Amis 插入与替换入口 | 原右键 `插入组件` 展开一长串组件三级菜单，`替换组件` 也展开组件列表；点击组件小菜单直接执行 | 核对 `amis-editor-core/src/plugin/BasicToolbar.tsx` 与本地真机后确认 Amis 有**两种不同抽屉**：①右键 `插入组件` 调 `store.showInsertRendererPanel()` 打开 `插入组件面板`（`AvailableRenderersPanel`，复用系统/自定义 tabs 的网格面板，宽 417px）；②右键 `替换组件` 调 `manager.showReplacePanel(id)` 打开 `更改组件类型`（`InsertSubRendererPanel`，`DrawerPanel` 宽 500px，左标签栏 + 单列缩略卡 + 底部按钮），工具条「向前/向后插入组件」也走后者（`选中组件插入到 …`，支持 `beforeId`） |

### 7.2 抽屉、区域与右键菜单契约落地

- **`EditorInsertDrawer.vue`（插入组件面板抽屉，承载右键 `插入组件`）**：
  - 左缘 `x = 0`、宽 **417px**、全高、带遮罩与右上关闭按钮；标题 `插入组件面板`、小标题 `组件`、线型 tabs `系统组件 / 自定义组件`、搜索框 `输入关键字查询组件`，按 `tags` 分组 + 3 列物料网格（`EditorRendererIcon` + 名称）。
  - 多区域 `insert` 父项不设 `onSelect`（点击只展开区域子层），区域子项（无三级子菜单）`onSelect` 调 `manager.openInsertPanel({ mode: 'insert', targetId, region })`；单区域 `insert.children = undefined`、父项 `onSelect` 直接发请求。
  - 抽屉内点击物料调 `manager.addChild(req.targetId, region, schema, req.beforeId, item)`，**插入成功抽屉保持打开**便于连续插入；点关闭按钮、遮罩或关闭事件关闭。
- **`EditorSubRendererPicker.vue`（选择器抽屉，承载右键 `替换组件` 与工具条前/后插入）**：
  - 左缘 `x = 0`、宽 **500px**、带遮罩；`replace` 模式标题 `更改组件类型`、footer 主按钮 `替换`；`insert` 模式标题 `选中组件插入到 <code>目标名 > 区域名</code>`、footer 主按钮 `插入`。搜索 placeholder 精确为 `输入关键字可过滤组件`。
  - 左侧标签栏 `全部` 置顶 + 各 `tags` 标签（带 `全部` 浅蓝高亮胶囊样式），右侧单列卡片（缩略框 + 名称 `h4` + 描述）。空列表显示 `没有可用组件，也许你该切换容器试试。`。
  - 单击卡片只选中并加 `.is-active` 高亮、启用 footer 主按钮（未选时 `disabled: true`）；双击卡片立即执行。执行走 `replaceChild` 或 `addChild(..., beforeId, ...)`（含 `beforeId` 精确位置），**成功才关闭**抽屉并选中插入子节点；有必填 `scaffoldForm` 时转 `scaffoldRequest` 走既有配置对话框。
  - 工具条 `向前插入组件` / `向后插入组件` 改为直接发 `openSubRendererPanel({ mode: 'insert', targetId: parent.id, region, beforeId })`（前插 `beforeId = node.id`，后插 `beforeId = 下一兄弟?.$$id`），删除原内联小浮层及死 CSS。
- **两种请求互斥**：`manager.state.insertPanelRequest` 与 `manager.state.subRendererPanelRequest` 分别由 `openInsertPanel` / `openSubRendererPanel` 打开，互相同步清空另一个并关闭右键菜单；`setSchema` 时两者清空。
- **区域与右键菜单补齐**：
  - `regionsFor` 给 `form` 补 `[body(表单集合), actions(操作区)]`、给 `panel` 补 `[body(内容区), actions(按钮组)]`（`Form.vue` 与 `Panel.vue` 均消费 `schema.actions`，`preview.ts` 自动在空 `actions` 注入占位）；右键 `insert` 区域 label 改为 `region.label` 优先，不再被固定 `REGION_LABELS` 覆盖成「内容区」。
  - `PagePlugin.regions` 加 `hiddenOn`（`schema.regions` 为数组且不含该 key 时隐藏），顺序调整为 `body, aside, toolbar` 与 Amis 实测子层 `内容区 / 边栏 / 工具栏` 顺序一致。
  - 工具条「更多」简化为直接调 `manager.openContextMenu`（与右键菜单项完全一致，移除原先拼接的 `插入区域` 前缀与额外清空后缀）。
  - 右键 `insert` 仅在 `regions.length > 0` 时出现（叶组件不再渲染禁用的 `插入组件(d)`）；`container` 专属 `清空容器`（`id: 'clear'`）位于 `insert` 与 `replace` 之间（空 `body` 禁用）；`粘贴配置` 去掉 `!hasClipboard` 禁用（对齐 Amis `BasicToolbar.tsx:490-494`，空剪贴板点击为 `manager.paste` 内安全 no-op）。
  - 画布 `onCanvasContextMenu` 识别 `[data-editor-region]` 区域占位，解析所属真实容器节点并以 `region` 打开菜单；`BasicToolbarPlugin` 在 `context.region` 非空时返回区域菜单三项 `插入组件 / 清空 / 粘贴`。
  - 画布 `onCanvasClick` 点选区域占位时同步 `insertRegion = clickedRegion`，补回移除「插入区域」菜单后「先点目标区域、再点左侧物料插入到该区域」的能力。

### 7.3 逐组件真实点击审计结果（23 个组件 + 工作区入口）

使用独立 context（每组件独立 schema 注入，真实鼠标/键盘交互）在 Amis 与 Vamis 上逐个核对：左轨面板、`系统/自定义组件`、搜索 `email`、选中工具条按钮 tooltip、右键菜单项与区域子层、右面板 `属性 / 外观 / 事件` 分组与标签、真实键盘/下拉修改字段回写 `schema` 与画布。同时结合 `amis-editor-core` 源码确认边界（避免把脚本点击位置偏差当成 Amis 行为）。

- **组件点选**：Vamis 23/23 个目标组件真实鼠标点选后 `activeNode` 命中目标节点（`selectedId === targetId`）。
- **实时编辑回写**：21 个做回写测试的组件 **21/21** 同时更新了 Schema 对应键与画布显示（`page/form/collapse/panel/crud/table/divider/image` 标题或文字、`input-*` 字段名、`select/switch/checkbox` 字段名、`button.label`、`tpl` 文字、`flex` 主轴方向下拉选择写 `direction: 'column'`、`tabs.defaultKey`）。
- **字段覆盖现状（如实量化）**：22 个平铺属性页组件采集到的 Amis 标签 360 个中 Vamis 同名重合 **96（26.7%）**；结构性根因是 Amis 把 `可见 / 条件 / 隐藏 / 禁用` 放在「属性 → 状态」组、表单项另有「校验」组（`接口校验 / 校验触发` 等），而 Vamis 把显隐/禁用放在「外观 → 状态」、无属性页「校验」组；另有 API 弹层、键值对 `data` 编辑、`options`/`tabs`/`columns` 可视增删、CRUD 内嵌子页签、外观 `themeCss` 分组等差距。
- **工作区差距**：Amis 左轨 4 枚（含全局变量）、大纲为「视图结构」（`组件大纲 / 弹窗列表` + `查询页面元素` + 中文节点与虚拟区域节点）、源码左面板内嵌 Monaco；Vamis 左轨 3 枚、大纲为基础树（显示原始 `type`）、源码为居中 Modal。Amis 23/23 组件工具条首按钮均为「上下文数据」；Vamis 未接。
- **产出**：全部 14 项已完成项与 25 项待办（P0 7 / P1 13 / P2 5）已写入 [2026-12-25-vamis-editor-alignment-todo.md](../plans/2026-12-25-vamis-editor-alignment-todo.md)，每项附 Amis 实测、Vamis 实测、落点建议与验收标准，供后续逐项执行勾选。

### 7.4 真实鼠标双站数值与截图核对

Playwright Chromium（1600×1000），所有被测交互均为真实 `page.mouse.click` / `locator.click` / `pressSequentially`（未用 `el.click()` 代替）。专项脚本 **18/18 项断言通过，Vamis 浏览器 console / pageerror 为 0**：

| 核对点 | Amis 6.13 实测 | Vamis 实测 | 结果 |
|--------|---------------|-----------|------|
| 自定义页签物料 | `自定义`（demo 插件）+ `表单项`（demo 插件）+ `常见布局` 12 项 + `布局容器` 2 项 | `常见布局` 12 项 + `布局容器` 2 项（共 14 个真实预设）；点「左右均分」插入 `flex`（`items.length = 2`） | 预设部分一致；`my-renderer` 属 demo 插件不硬编码（见 TODO 第 7 节） |
| 左/右手柄收起与恢复 | 手柄均 `16×50`；左收起后 `left-panel-arrow` 移到 `x = 47`；右收起后右面板宽 `0`、手柄移到 `x = 1585`；再点恢复右宽 `280` | 手柄均 `16×50`；收起后仅剩 1 个 48px 左图标轨 `aside`（x=17, w=48），画布宽 `946 → 1486`；再点恢复 3 个 `aside`（48 / 260 / 280），手柄回到原位 | ✅ 通过 |
| 占位计算样式 | `color: rgb(184, 186, 191)`、`bg: rgba(10, 19, 37, 0.05)`、`1px dashed rgb(206, 208, 211)`、`14px/21px`、工具栏高 23 / 边栏撑满 | 与左列逐项相等：边栏占位高 778（padding 0），工具栏占位高 **23**（padding 0） | ✅ 精确相等 |
| 开关与按钮组右对齐 | 开关与「左/右」按钮组靠右面板最右缘 | 所有可见开关 `.vamis-switch` 右缘与 `.vamis-form-item` 右缘差 **0px**；`边栏位置` 按钮组右缘差 **0px** | ✅ 通过 |
| 标签与条件显隐（边栏） | 初始 `最小/最大宽度` 隐藏；点开 `边栏宽度可调节` 后显示 `最小宽度=160`、`最大宽度=350` | 标签 `控件提示` 存在、`标题提示` 不存在；初始 min/max 隐藏；点开 switch（input.checked=true）后 min=`160`、max=`350`，键盘改 min 为 `210` 后 `schema.asideMinWidth = 210`，再关即隐藏 | ✅ 通过 |
| 下拉刷新开关联动 | 初始 `下拉文案` 隐藏；点开 `下拉刷新` 后出现 `下拉文案` 输入框 | 默认 `下拉刷新` 开关关闭且两个文案框隐藏；点开后 input.checked=true、`schema.pullRefresh.disabled === false` 且两个文案框出现，键盘输入写入 `pullRefresh.pullingText = '正在下拉'`；再关写回 `disabled: true` 并隐藏 | ✅ 通过 |
| 右键插入抽屉 | Form 右键 `插入组件` 子项为 `['表单集合', '操作区']`；点 `表单集合` 打开 `.ae-InsertRendererPanel-drawer`（`x=0, w=417, h=1000`，标题 `插入组件面板` + `组件` + `系统组件/自定义组件`）；点抽屉内 `文本框` 后 Form `body` 长度 `3 → 4` 且抽屉仍开；点 `.cxd-Drawer-close`（约 `(398, 20)`）后关闭 | Form 右键子层同为 `['表单集合', '操作区']`；抽屉 `x=0, w=417`、标题/tabs/placeholder 相同；抽屉内搜索 `email` 出 `文本框`，点击后 `body` 长度 `3 → 4` 且抽屉保持打开；点关闭按钮后关闭 | ✅ 通过 |
| 替换抽屉 / 选择抽屉 | 右键直接点 `替换组件` 打开 `.ae-InsertPanel-drawer`（`x=0, w=500`，标题 `更改组件类型`，搜索 `输入关键字可过滤组件`），左标签栏 `全部/布局容器/数据容器/表单项/功能/展示/自定义/常见布局`；选中卡片启用「替换」，点击替换后目标被替换且抽屉关闭 | 抽屉 `x=0, w=500`，标题、placeholder 相同，标签栏顺序一致（无自定义插件时自然少 `自定义` 组）；初始 footer `替换` 禁用，单击卡片后启用，点「替换」把 `input-text` 换成 `container` 并关闭抽屉；工具条「向前插入组件」打开 `选中组件插入到 页面 > 内容区` 选择抽屉并把 `容器` 插到 Form 前 | ✅ 通过（缩略图为静态图标框，列为 P1/P2 迭代项） |
| 工具条「更多」与右键菜单 | 「更多」调用 `manager.openContextMenu` 打开同一菜单 | 实测「更多」与右键菜单根项数组逐项相等（无多余「插入区域」项） | ✅ 通过 |

双站并排截图（左 Amis、右 Vamis，均人工查看确认）：

- `/tmp/vamis-editor-align/s6-pair-custom.png`
- `/tmp/vamis-editor-align/s6-pair-collapsed.png`
- `/tmp/vamis-editor-align/s6-pair-default-panel.png`
- `/tmp/vamis-editor-align/s6-pair-resizor-on.png`
- `/tmp/vamis-editor-align/s6-pair-insert-drawer.png`
- `/tmp/vamis-editor-align/s6-pair-replace-picker.png`

### 7.5 自动化测试与回归结果

- `pnpm --filter @maxid-open/vamis-editor test`：**10 文件、73/73 通过**（含新增预设/SVG/稳定 id、Page 面板条件显隐 `evalExpression` 断言、`pullRefresh` 原生真假值全链路、`matchesPaletteScope` 互斥规则、宿主自定义插件分流、两个抽屉请求互斥、Form/Panel 区域标签、container `清空容器`、Page 区域隐藏、区域占位右键菜单、`tpl`「编辑」与叶组件右键契约等）。
- `pnpm typecheck`：**0 错误**。
- 包边界测试 `package-boundary.test.ts`：**10/10 通过**。
- SDK 定向测试（`page-regions-ui`、`persist-data-dynamic-ui`、`editor-did-mount-ui`、`editor-diff-actions-ui`、`editor-mount-lifecycle-ui`）：**18/18 通过**。
- SDK 全量重跑（在本轮编辑器改动前后核对）：**992 通过 / 2 失败（994）**，失败仍只有既有的 `i18n.test.ts`（Yesterday 相对时间）与 `input-table-highlight-ui.test.ts`（extraName）。根 `pnpm test` 在 core 提前停：core **1363 通过 / 6 失败（1369）**，6 条均为既有文档/白名单基线（`button-group`、`group`、`mock-brand` 的 `group.md:305`、`spec-layout`、`style` 的 `Amis width helpers`、`transfer`），formula 与 version/registry 门禁通过；以上失败均非本任务引入。
- Playwright 回归脚本（更新到新抽屉/菜单契约后重跑）：
  - 二次四场景回归：全部通过（`ALL FOUR USER SCENARIOS PASSED`），浏览器错误 0。
  - 通用四组端到端（`palette-icons-groups`、`form-panel-live-metadata`、`toolbar-and-context-menus`、`mobile-iframe-and-dark`）：4/4 全部通过，浏览器错误 0。
- 编辑器整体百分比保持 **70% 进行中**，未因抽屉与面板对齐虚抬到 80%。

---

## 8. P0–P2 TODO LIST 执行与双站复核（2026-12-25 第二批）

### 8.1 范围、提交与执行方式

- 前置状态：上一批「自定义物料、侧栏收缩与插入/替换抽屉 + 对标 TODO」已本地提交（commit `f4d69e5b`，未 push）。本轮按用户指令「提交后执行 todo list」，执行 `docs/superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md` 中的 25 项 P0–P2 待办并回填勾选。
- 编码与验收方式：编码由多个 coder 子代理（模型 k3.2-flash）在互不重叠的文件归属下并行完成；主代理负责接缝集成、根因诊断、单测/typecheck 门禁与真实鼠标/键盘浏览器验收。所有被测交互均用 Playwright `page.mouse.click` / `locator.click` / `ElementHandle.click` / `pressSequentially` / 真实剪贴板 `Meta+V`，未用 `el.click()` 冒充用户点击（`setSchema` / `setActivePath` 仅作初始用例或前置选中准备）。
- 落库审计脚本与规格：`scripts/audit-editor-components.mjs` 与 `scripts/editor-audit-specs.json`（99 项离线规格，剥离 `$$id` 与外部主机 URL；可一键重跑，只写 `--out` 目录不改仓库文件）。

### 8.2 实现与根因修复要点

1. **属性「状态」组与表单项「校验」组**（`panel-metadata.ts` `stateGroup` / `commonStateGroup` / `withCommonPropertyGroups`、`builtins.ts` `pagePanel`）：属性页通用补「状态」组（`visible` 可见开关、`visibleOn` 条件文本、运行时消费类型的 `disabled` 禁用开关），外观页移除旧显隐/状态组；表单项属性页补「校验」组（`required` 移入不重复、`validateApi`、`validateOnChange`；`switch` 不放 `required`）。Amis 的 `validateTrigger` 运行时不消费，不放假的枚举下拉，值变化触发用 `validateOnChange` 表达。CRUD 的「状态」组在「其他」页签。
2. **接口 API 配置弹层**（`ApiConfigControl.vue`、`panel-special-controls.ts`）：注册 `api-config-control` 面板渲染器（`panelCustomControl: true`），URL 输入 + 齿轮按钮（`aria-label="配置接口"`）弹 Vamis `Dialog`「接口配置」，支持 `url/method(get,post,put,delete)/data/headers/qs`；`get` 无附加 JSON 写字符串 URL，否则写 `{url, method, ...}` 对象；非法 JSON 提示错误且不关闭、不写 Schema。接入 Page `initApi`、Form 4 个接口字段、CRUD 3 个接口字段。未加 `dsType/feat`（第 7 节映射差异）。
3. **Page 静态数据 KV 与响应式数据域**（`KvDataEditor.vue`、`kv-data.ts`、`SchemaRenderer.vue`）：
   - 面板 KV 控件显示 `<空>` / `+ 新增` / 行输入 / 删除 `×`。
   - 根因修复 1：编辑器内部 `state.schema.data` 经 `JSONPipeIn` 含 `$$id`，原 `toRows` 把 `$$id` 渲染成伪行，导致删第一行删错对象；现 `cleanKvSource` 过滤所有 `$` 开头键。
   - 根因修复 2：空行新增（外部值未变）原先也触发 `setValue` 压历史栈；现仅当 `rowsToKvObject` 与外部清洗值序列化不同才 `host.setValue`，且 `watch` 回显命中时复位 `lastEmittedJson` 防外部 undo/redo 不同步。
   - 根因修复 3：`SchemaRenderer.vue` 原 `childScope` 只在建域时读一次 `schema.data`，后续改 `schema.data` 不合并进 scope；新增 `watch(schemaData, {deep:true})` 按差异键增量 merge、删除键置 `undefined`，**不覆盖用户在表单里手输的其他字段值**（有 SDK 回归 `schema-data-reactive-ui.test.ts` 佐证）。因此 KV 改 `a=1` 后画布 `${a}` 立即解析为 `1`。
4. **可视化列表编辑**（`ListItemsEditor.vue`、`list-items-control.ts`）：`options`、`tabs`、`columns`、`buttons` 接入 `list-items-editor`（`panelCustomControl: true`，`SchemaControls.isPanelFieldNode` 排除自定义面板控件避免混入普通表单字段收集）。支持增删、上移/下移与子字段即时写回。
5. **CRUD 外层五页签、动态页签与列级面板**（`crudPanelBody`、`VamisEditor.vue`、`manager.ts`、`builtins.ts`）：
   - `crudPanelBody()` 顶层直接返回 5 个 tab（`常规/接口/外观/事件/其他`），与 Amis `CRUD.tsx` `panelBodyCreator` 替换外层页签行为一致；`VamisEditor.vue` 新增 `panelTabTitles` 读取当前面板顶层 `tabs` 标题列表（默认 `['属性','外观','事件']`），外层按钮栏内联 `gridTemplateColumns` 按页签数自适应，切节点时当前页签不存在则落到第一页。`事件` 页内含真实 `event-editor`（`onEvent`），全树字段 `name` 无重复。
   - 列点选：`manager.refreshNodes` 对 `columns` 区域子节点（父类型 `table/crud/crud2`）用 `TABLE_COLUMN_RENDERER` 元数据识别，`TableColumnPlugin` 提供 `label/name/width/align/sortable/fixed` 与外观 `className` 字段（均 grep 核对运行时消费）；`onCanvasClick` 识别点击 `<th>` 并按表头文字/位置映射到 `columns.N` 选中列节点。
   - 根因修复（列宽/对齐不生效）：`Table.vue` `colWidthStyle` / `colGroupStyle` 对字符串数字 `'210'` 原样输出无单位 `width: 210`（非法 CSS 被忽略）；`CRUD.vue` 手写 `<TableHead>` / `<TableCell>` 未绑列 `width/align` 样式。新增 `packages/vamis/src/renderers/table/column-style.ts` `normalizeColWidth`（数字字符串补 `px`）统一供 `Table.vue` 与 `CRUD.vue` 使用，并为 `CRUD.vue` 列头/单元格补绑 `crudHeadStyle`（`headerAlign || align`）与 `crudCellStyle`（`align`）样式。实测 CRUD 列 `width='210'` 时画布 `<th>` 计算宽 210px、`textAlign` 为 `right`。
6. **移动 iframe 业务弹层 portal 与指针锁根因**（`packages/vamis-ui/src/lib/portal-target.ts`、`DialogContent.vue`、`DialogScrollContent.vue`、`SheetContent.vue`、`EditorFrame.vue`、`iframe-body-lock.ts`）：
   - 新增 `ModalPortalTargetKey`（provide/inject），vamis-ui Dialog/Sheet Portal 使用 `:to="portalTarget || undefined"`；`EditorFrame.vue` 在 iframe 内 `innerApp` 上 provide `computed(() => frameDoc?.body)`。业务 Dialog / Drawer / Sheet 的弹层与遮罩均落在 iframe `body` 内。
   - **根因（深链排查）**：弹层打开后手机上所有按钮（包括弹窗关闭钮）点不动。用 `document.elementFromPoint` 与捕获事件追踪发现点击落在宿主 `<html>` 上——原因是 reka-ui `DialogContentModal` 调用的 `useBodyScrollLock` 硬编码操作模块级全局 `document.body`（非层所在文档），往**宿主** `body` 写入内联 `pointer-events: none; overflow: hidden`，`<iframe>` 作为宿主 `body` 子元素继承 `pointer-events: none` 从而鼠标穿透。
   - **修复**：`iframe-body-lock.ts` 监听 iframe `body` 的内联 `pointer-events`（MutationObserver + 100ms 兜底轮询），仅当 iframe `body` 被模态锁为 `none` 时往宿主 `<head>` 注入一条带 `!important` 的 `html body { pointer-events: auto !important; }` 样式；iframe `body` 自己的 `pointer-events: none` 锁保持不变（手机屏内仍是遮罩拦截 + 弹层 `auto`），关闭弹层或卸载时立即移除该样式节点并恢复原内联值。默认 `closeOnEsc` 为 false 与 Amis 一致（Amis/Vamis 的 `dialogCloseOnEsc` 均为 `closeOnEsc === true`）；默认弹层通过弹窗内关闭按钮真实鼠标点击关闭，`closeOnEsc: true` 时 Escape 经 iframe `window`（reka `onKeyStroke` target 为 `ownerDocument.defaultView`）正常关闭。
7. **工作区左轨、视图结构、全局变量、源码、面包屑、多选、上下文数据、区域胶囊**：
   - 左轨：`组件` → `全局变量`（第 2 枚）→ `大纲` → 底部 `源码`。全局变量面板（`GlobalVariablesPanel.vue`）经 `manager.setRootDataValue` / `replaceRootData` / `removeRootDataValue` 绑定根 `schema.data`（可撤销，过滤非法/内部键；值尝试 JSON.parse 否则存字符串）。
   - 视图结构（`tree.ts` `buildOutlineNodes` / `filterOutlineNodes` / `collectDialogEntries`、`SchemaTreeNav.vue`）：标题「视图结构」、tabs「组件大纲 / 弹窗列表」、搜索 placeholder「查询页面元素」；中文插件名 + 虚拟区域节点（无 type Badge）；节点 `searchText` 聚合 label/schema.label/schema.title/schema.name/type，搜索保留祖先链；虚拟区域行点击 emit `select-region` 由 `onSelectOutlineRegion` 选中父节点、设插入目标区域并高亮；「弹窗列表」列出 `actionType: 'dialog'` 等来源，点击选中宿主节点。
   - 源码：移除原源码 Modal，左轨/顶部「源码」切 `leftPanel = 'source'` 在左侧内嵌 `EditorSourcePanel`（Monaco 内嵌，保留 YAML/JSON 双 Tab、错误提示与上一份有效 Schema 保留逻辑，`data-source-back-components` 返回组件面板）。
   - 面包屑、多选与上下文数据：画布祖先面包屑（`data-breadcrumb-node-id` 点击 `setActiveId`）；`setActiveId` 同 id 时清理多余 `selections` 修复，`Shift/Ctrl/Cmd` 点选 `toggleSelection` 与 `.vamis-editor-multi-selected` 多选高亮，右键「取消多选」；工具条首枚「上下文数据」（`order: -1000`）弹只读 JSON `Dialog`，`context-data.ts` 从画布节点元素 Vue 实例链提取该节点渲染器自身的 `props.data`（非父容器 data）序列化（WeakSet 防循环、剔除 `$` 键与函数）。
   - 区域高亮胶囊：`EditorRegionHighlight.vue` + `region-highlight.ts`（`unionRects`）为选中节点区域与当前父区域渲染蓝框和 `#2468f2` 蓝底胶囊（区域名 `| ×`），清空调 `emptyRegion`，叠加层 `pointer-events: none`、胶囊可点、移动模式下关闭。
8. **事件紧凑下拉与单动作弹窗**（`EventEditor.vue`）：空态全宽「添加事件」下拉 + 「快去添加事件，让你的产品动起来吧」；已添加事件在下拉里禁用；事件条目可折叠（新增默认展开）含防重/埋点；动作摘要行 + 「添加动作 / 编辑」弹窗内按 `actionType` 切换参数 Schema，「确定」一次性写回 `onEvent`、「取消」丢弃草稿。
9. **快速构建真正重建字段/列**（`builtins.ts` `scaffoldFormForType`）：Form `body` 与 CRUD/`input-table` `columns` 用 `list-items-editor`（带 `pipeIn` / `pipeOut` 映射到真实 Schema 数组并保留原有项额外键），预填现有清单，增删改后确认同时更新 `title` 与 `body` / `columns`。
10. **物料扩充、描述/链接、抽屉候选与多 tags**（`palette.ts`、`palette-descriptions.ts`、`drawer-order.ts`、`EditorInsertDrawer.vue`、`EditorSubRendererPicker.vue`、`manager.ts`）：
    - `paletteGroups` 扩至 113 项（布局容器 11 / 数据容器 4 / 表单项 48 / 功能 17 / 展示 33）：覆盖 Amis 非 `my-renderer` 基础侧栏 109 个物料并同前缀顺序，另保留 4 个 Vamis 补充物料；补齐新增物料对应的同源 SVG。`description` 为真实功能文案，`docLink` 指向已核对的 Vamis 本站 `components/...` 文档路由，抽屉渲染 `target="_blank"` 的「详情」链接。
    - `getRenderersForRegion(targetId, regionKey)` 按区域 `accept/hiddenOn` 过滤并按 `preferTag` 优先（返回新数组不改全局候选）。插入抽屉经 `buildDrawerGroups` 处理：普通区域严格按左侧分组顺序；带 `preferTag` 区域置顶推荐（Form 表单集合「表单项」组置顶、操作区新增置顶「按钮」推荐组），其余组保持左侧顺序；多 tag 物料跨组展示，卡片 key 为 `组名:id`。抽屉过渡 `0.3s`，reka Sheet 原生 Tab 焦点圈定与 Escape 关闭经实测生效。

### 8.3 自动化测试与类型门禁（最终定稿代码实跑）

| 项目 | 实测结果 | 既有基线说明 |
|------|----------|--------------|
| `pnpm --filter @maxid-open/vamis-editor test` | **172/172 通过**（28 个测试文件，0 失败） | 本轮新增测试全部包含在内 |
| `pnpm typecheck`（`vue-tsc --noEmit`） | **0 错误（exit 0）** | CI 门禁保持 0 |
| 包边界 `package-boundary.test.ts` | **10/10 通过** | `vamis-ui` 不依赖 `vamis-core` 未破 |
| SDK 全量 `pnpm --filter @maxid-open/vamis-sdk test` | **998 通过 / 2 失败（共 1000）** | 失败仅既有的 2 条：`i18n.test.ts`（Yesterday 相对时间）与 `input-table-highlight-ui.test.ts`（extraName）；较基线 994 增加 6 条新测试全过 |
| core `mock-brand.test.ts` | **8 通过 / 1 失败（共 9）**，唯一失败为既有 `components/form/group.md:305` | 唯一失败项为既有 `components/form/group.md:305`（本轮未改该行）；website 编辑器页更新后无新增 brand 违规 |
| core `spec-layout.test.ts` | **1 通过 / 1 失败（共 2）**，既有根 spec 白名单 25 vs 24 | 既有根 spec 白名单基线（25 vs 24），未新建根 spec 文件 |

### 8.4 既有浏览器回归与专项真实鼠标/键盘验证

- 既有脚本重跑（冻结代码串行执行）：
  - `verify-wave3.mjs`：**18/18 PASS，exit 0**（视图结构大纲/弹窗列表/虚拟区域、全局变量 `greet` 画布实时解析、内嵌源码 Monaco 粘贴与容错、面包屑跳选、Shift 多选与右键取消多选）。
  - `verify-wave1.mjs`：**15/15 PASS，exit 0**（属性状态组/选项列表/标签新增/KV/API 弹层/事件紧凑下拉与动作弹窗/移动 iframe 弹窗入 iframe）。
  - `verify-six-points.mjs`：**18/18 PASS，exit 0**（自定义布局插入、左右收缩恢复、占位样式、开关右对齐与条件显隐、下拉刷新开关联动、417 插入抽屉连续插入且保持打开、500 替换抽屉、前插选择抽屉、「更多」=右键菜单、0 错误）。
  - `verify-region-hl.mjs`：**ALL CHECKS PASSED，exit 0**（区域胶囊色 `rgb(36, 104, 242)`、清空恢复、点胶囊文字不切换选中、点占位设插入区域后物料插入、子项点选正常、0 错误）。
- 本轮补充专项真实鼠标验证（脚本报告落盘 `/tmp/vamis-editor-align/`）：
  - 23 个代表组件属性「状态」组：22 个平铺组件外层「属性」100% 含「状态」组及「可见/条件」，CRUD 在「其他」页签含「状态/可见/条件」；`visible` 开关与 `visibleOn=false` 输入均实时隐藏画布节点、恢复可见。
  - 校验组：打开 `required` / `validateOnChange` 开关、输入 `validateApi` 后三者均写入 schema；空值点提交产生 `.is-error` 与「这是必填项」可见错误文案。
  - KV：无 `$$id` 伪行，`a=1` 写入后画布文本变为「值:1」，撤销到无 `a` 画布恢复、重做到 `a=1`、删除后 `schema.data` 无 `a`。
  - 列表与列：options 新增「上海/sh」后画布下拉可见「上海」；tabs 新增后画布出现可点击「新标签页」；CRUD 面板改列标题表头变「编号列」，点选列后列宽 210、右对齐同步到画布 `<th>`（宽 210px、textAlign right）。
  - 移动 iframe：默认 Dialog 与默认 Drawer 弹层均在 iframe 内（宽 375、矩形完全贴合 iframe），遮罩宽 375 只盖手机屏，宿主 body 泄漏 0；打开时宿主 body 计算指针为 `auto`、iframe body 为 `none`；点关闭按钮真实鼠标点击后弹层消失且两者均恢复（宿主 `auto`、iframe body 内联 `''`）；`closeOnEsc: true` 的 Dialog/Drawer 按 Escape 均关闭。
  - `themeCss` 计算样式实测：Panel 标题背景 `#e0f2fe` → `rgb(224, 242, 254)`，Panel 内容 `#fef3c7` → `rgb(254, 243, 199)`，Form 标题 `#fde68a` → `rgb(253, 230, 138)`，Form 标签色 `#b91c1c` → `rgb(185, 28, 28)`，Page 标题 `#dcfce7` → `rgb(220, 252, 231)`。
  - 抽屉：Form「操作区」抽屉首组「按钮」首项「按钮」；Form「表单集合」抽屉首组「表单项」；Page「内容区」抽屉与左侧系统物料 5 组组名、组序、组内名称顺序完全相等；连续 Tab 25 次焦点不出抽屉，Escape 正常关闭，过渡时长 `0.3s`。
  - 宿主插件：tags `['自定义', '表单项']` 且 `isBaseComponent: false` 的插件同现两组并均可真实点击插入（body 0→2，无重复 key 警告）；`isBaseComponent` 未写与为 false 的插件均不进「系统组件」。
  - 上下文数据：选中带根 `data.ctxUser='张三数据域'` 的节点后，「上下文数据」弹窗 JSON 含 `ctxUser: "张三数据域"` 且关闭正常。

### 8.5 99 项双站扩面审计与全物料点击冒烟结果

全量审计命令（可一键重跑）：

```bash
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" \
  node scripts/audit-editor-components.mjs --platform both --out /tmp/vamis-editor-audit
```

| 审计指标 | 双站实测结果 |
|----------|--------------|
| 规格总数 | **99** 项（同一份离线基准 Schema 注入两站） |
| 画布 DOM 命中目标元素 | Amis **99/99**；Vamis **99/99** |
| 目标节点真实鼠标选中命中 | Amis **99/99**（其中大纲回退 13）；Vamis **99/99**（其中大纲回退 21）；双站同时 **99/99** |
| 外层页签序列完全一致 | **51/99** |
| 共同外层页签字段标签同名重合 | **468/1780（26.3%）**；首个属性页标签重合 **385/1205（32%）** |
| 至少 1 个字段真实回写改变目标节点 Schema | Amis **91/99**；Vamis **99/99**；双站同时 **91/99** |
| 工具条首枚动作按钮为「上下文数据」 | Amis **99/99**；Vamis **99/99** |
| 非网络/非 React 告警 JS 错误为 0 | Vamis **99/99** |

- 记录完整性核对：点名类别覆盖映射表见 TODO 第 8.2 节（全部覆盖）。
- 补采来源说明（如实记录）：全量单轮跑完后，仅 `tag` / `datetime` / `flex` / `list` 4 项因当时脚本自身误向「条件」（`visibleOn`）输入 falsy 文本隐藏了节点或触发输入弹层导致漏采右键菜单；修正脚本候选过滤与菜单重试后，用同一脚本定向 `--only tag,datetime,flex,list` 补采并合并重算本表汇总（其余 95 项保持原单轮结果），说明与 key 列表落盘 `/tmp/vamis-editor-audit/patched-keys.json`。右键菜单项采集现已双站 **99/99 非空**，双站并排图 **99/99 张** 齐全。
- 双站同时回写未同时通过的条目（如实列出，供后续按面板字段细项继续拆解）：Vamis 侧回写未改 Schema 的 key：无（全部通过）；Amis 侧回写未改 Schema 的 key：flex、tpl、nav、progress、remark、tag、custom、iframe。
- 外层页签序列不同的条目：panel(属性/外观 vs 属性/外观/事件)；flex(属性/外观 vs 属性/外观/事件)；divider(属性/外观 vs 属性/外观/事件)；wrapper(属性/外观 vs 属性/外观/事件)；uuid(常规/外观/显隐/验证 vs 属性/外观/事件)；button-toolbar(属性/外观 vs 属性/外观/事件)；dropdown-button(属性/外观 vs 属性/外观/事件)；alert(属性/外观 vs 属性/外观/事件)；wizard(常规/接口/外观/其他/事件 vs 属性/外观/事件)；button-group(属性/外观 vs 属性/外观/事件)；each(属性/外观 vs 属性/外观/事件)；property(常规/外观/显隐 vs 属性/外观/事件)；breadcrumb(常规/外观/显隐 vs 属性/外观/事件)；progress(属性/外观 vs 属性/外观/事件)；status(属性/外观 vs 属性/外观/事件)；mapping(属性/外观 vs 属性/外观/事件)；steps(属性/外观 vs 属性/外观/事件)；remark( vs 属性/外观/事件)；crud2(属性/事件 vs 属性/外观/事件)；input-color(属性/外观 vs 属性/外观/事件)；input-kv(常规/外观/显隐/验证 vs 属性/外观/事件)；static(属性/外观 vs 属性/外观/事件)；link(属性/外观 vs 属性/外观/事件)；markdown(常规/外观/显隐 vs 属性/外观/事件)；input-group(属性/外观 vs 属性/外观/事件)；input-repeat(常规/外观/显隐/验证 vs 属性/外观/事件)；input-sub-form(常规/外观/显隐/验证 vs 属性/外观/事件)；fieldset(常规/外观/显隐/验证 vs 属性/外观/事件)；condition-builder(常规/外观/显隐/验证 vs 属性/外观/事件)；tabs-transfer(属性/事件 vs 属性/外观/事件)；tooltip-wrapper(属性/外观 vs 属性/外观/事件)；anchor-nav(属性/外观 vs 属性/外观/事件)；table-view(属性/外观 vs 属性/外观/事件)；custom( vs 属性/外观/事件)；iframe(属性/外观 vs 属性/外观/事件)；qrcode(常规/外观/显隐 vs 属性/外观/事件)；card(常规/外观/显隐 vs 属性/外观/事件)；sparkline(属性/外观 vs 属性/外观/事件)；datetime(属性/外观 vs 属性/外观/事件)；json(属性/外观 vs 属性/外观/事件)；timeline(属性/外观 vs 属性/外观/事件)；code(常规/外观/显隐 vs 属性/外观/事件)；log(属性/外观 vs 属性/外观/事件)；cards(属性/外观 vs 属性/外观/事件)；list(属性/外观 vs 属性/外观/事件)；hidden(常规/外观/显隐/验证 vs 属性/外观/事件)；input-kvs(常规/外观/显隐/验证 vs 属性/外观/事件)；formula(常规/外观/显隐/验证 vs 属性/外观/事件)。
- fatal 异常项：Amis 0 项；Vamis 0 项。
- Vamis 侧仍有 JS 错误的条目：0 项。
- 双站并排审计截图：`/tmp/vamis-editor-audit/screenshots/pair-<key>.png` 已按 key 生成；单站原图与 JSON/MD 汇总均在 `/tmp/vamis-editor-audit/`（只写临时目录，不入库）。

**全物料点击插入冒烟**（对左侧系统 113 项 + 自定义预设逐项真实鼠标点击插入、检查 DOM 与「未知渲染器」与右面板与错误后点真实「撤销」恢复）：

- 总计 **127** 项，通过 **127** 项，失败 **0** 项。
- 逐项结果 JSON：`/tmp/vamis-editor-align/palette-smoke-all.json`；执行日志：`/tmp/vamis-editor-align/palette-smoke.log`。

### 8.6 剩余未接项与编辑器进度口径（70% → 80% 进行中）

编辑器外层工作区、物料库、专用面板、属性状态/校验组、列表编辑、API 弹层、事件紧凑下拉与动作弹窗、快速构建、左侧源码/大纲/全局变量、区域胶囊/面包屑/多选/上下文数据与移动 iframe 业务弹层闭环均已可用并双站实测。剩余明确未接项（不虚报已接）：

- Amis DSBuilder 数据源可视化拖拽向导（Form `feat` / `dsType`）。
- 可视化校验规则构建器与 `validateTrigger` 枚举。
- 多状态 `themeCss`（hover/active/focused/disabled）与样式构建器高阶组合控件、`动画` 分组（进入/强调/悬浮/退出动画）。
- 选择抽屉 `RendererThumb` 实时组件缩略预览（当前静态图标卡片 + 描述 + 本站详情链接）；部分组件中文命名细节差异（如 `table` 叫「表格」而 Amis 叫「原子表格」）与少数非通用专有面板项（AddOn/计数器等）。
- `renderMethod` / VNode `RegionWrapper` React 专用扩展、`beforeResolveJsonSchema` / `afterResolveJsonSchema` 与外部 `$schemaUrl` 提示源、插件市场 / 多人协作 / 可视化逻辑编排。

据此把编辑器整体进度从 70% 调整为 **80%（进行中）**：主路径与高频编辑闭环已完整可用且双站覆盖扩大，但剩余 DSBuilder、规则构建器、多状态 themeCss 样式构建器等高级子系统未接，不宣称 100% 或完整复刻 Amis Editor。

### 8.7 本轮人工目检并排与专项截图路径

双站并排图（左 Amis 6.13、右 Vamis，均位于 `/tmp/vamis-editor-align/`）：

- `final-pair-01-page-props.png`、`final-pair-02-input-state-validation.png`、`final-pair-03-form-capsules-toolbar.png`
- `final-pair-04-crud-five-tabs.png`、`final-pair-05-outline-view-structure.png`、`final-pair-06-select-options-editor.png`
- 99 项逐组件双站并排图：`/tmp/vamis-editor-audit/screenshots/pair-*.png`

专项图（均位于 `/tmp/vamis-editor-align/`）：`w5-themecss-panel-form.png`、`w5-form-themecss-header.png`、`w5-validation-required.png`、`w5-mobile-dialog-in-iframe.png`、`w5-mobile-drawer-in-iframe.png`、`w5-context-data-dialog.png`。
