# 编辑器：Form / CRUD 专用面板、事件动作设计器、区域占位、iframe 移动隔离与拖拽改尺寸验证规格

> 状态：**2026-12-23 首版、2026-12-24 五项对齐切片（§5）、二次真实鼠标回归修正（§6）、2026-12-25 六项点名位置修正 + 逐组件审计（§7）、P0–P2 TODO 第一批执行（§8）、二次真实点击回校准（§9）与第三轮 41 项收口 + 后续新反馈落地（§10）均已留档** · 基准：Amis **6.13.0** 源码（`../amis/packages/amis-editor`、`amis-editor-core`）· 浏览器参照：§1–§4 使用 Amis 官方 demo **6.11.0**；§5 起使用本地 Amis **6.13.0** 编辑器 `http://127.0.0.1:8888/packages/amis-editor/` · Vamis 站点：`http://127.0.0.1:5173/editor` · 当前结论（2026-12-25 第三轮后）：§9 回退的 5 项旧勾选已由对应 `ED-NP*` 新项覆盖完成、36 项细化待办全部编码并通过定向双站/浏览器验收，TODO LIST 全文 **75 项 `[x]` / 0 项 `[ ]`**，编辑器整体进度由 70% 调整为 **80% 进行中**（仍有 §10.5 列出的明确未接子系统与事件/外观剩余差异，不宣称完整 Amis Editor / 100%）。§8 的 39/0、80% 与 §9 的 34/41、70% 均为各自时点历史结论，原证据与数字原样保留；最新汇总见 §10 与 [TODO LIST 第 10 节](../plans/2026-12-25-vamis-editor-alignment-todo.md)。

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

> 注（2026-12-25 二次复核；其后第三轮已收口）：本节「70% → 80%」口径当时基于窄口径脚本指标，被 §9 证伪部分前提并回校准为 **70% 进行中**；随后第 9 节回退 5 项与 36 项新待办已全部落地并定向验收，当前进度重新定为 **80% 进行中**（依据见 §10，不再是本节窄口径指标）。本段及以下原文保留作历史记录。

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


## 9. 2026-12-25 上午：窄口径复核回退与第二轮深度细化取证

本节是 2026-12-25 上午针对用户点名的 8 组位置、自扩展点击路径及随后补充的 Page 区域级外观截图做的**二次真实鼠标复核与源码取证**证据真源，供后续编码子代理直接定位根因与验收。结论先行：§8 的窄口径功能（字段能写回、入口能点开、列表能重建、蓝色胶囊能清空）确实已交付，但**不能推出画布设计态视觉模型、弹层高级形态、快速构建向导与样式构建器已对齐 Amis**；据此回退 5 项旧 `[x]` 勾选（`ED-D06`、`ED-D09`、`ED-P0-03`、`ED-P1-03`、`ED-P1-05`），为 7 个窄口径保留 `[x]` 项补边界备注，新增第 9 节 36 条细化待办（`ED-NP0-01`–`ED-NP2-10`，全部 `- [ ]`），TODO LIST 全文 checkbox 变为 **34 项 `[x]` / 41 项 `[ ]`**，编辑器整体进度由虚抬的 80% **回校准为 70% 进行中**（任务编号与标题的唯一映射见 [TODO LIST 第 9 节](../plans/2026-12-25-vamis-editor-alignment-todo.md)，本节引用编号严格使用该套映射）。

### 9.1 取证方法与产物路径

**方法与防污染约定**：

- 浏览器环境：Playwright headless Chromium，视口 **1600×1000**（部分移动用例另测窄视口），`zh-CN`，浅色默认主题；Amis 为本地 **6.13.0** 编辑器 `http://127.0.0.1:8888/packages/amis-editor/`，Vamis 为 `http://127.0.0.1:5173/editor`。
- 每次用例使用独立 browser context 或重新注入干净基准 Schema（Page `{type:"page", title:"表单页面", subTitle:"页面 / 表单黄金样例", body:[form(3 个表单项)]}`，未显式写 `regions`），`setSchema` / `setActivePath` 仅用于初始用例准备，不代替交互动作。
- 所有点击、右键、悬停、开关切换、输入、拖拽均走真实输入管线：`page.mouse.move/down/up/click`、`locator.click`、真实右键、`pressSequentially` / `keyboard.type` / `keyboard.press`；拖拽用 `mouse.down` → 多步 `mouse.move` 轨迹 → 停留 400–600ms 在 `mouse.up` **之前**抓 DOM / computed style / `dataTransfer` / 截图，再 `mouse.up` 验证落库结果。**未用 `el.click()` 冒充用户点击**。
- 无选中态测试：两站按 Escape 均不清空 `activeId`（Vamis `VamisEditor.vue:755-758` 仅关右键菜单），因此统一用**真实鼠标右键菜单点击「取消选中」**得到 `activeId === ""`（Amis `BasicToolbar.tsx:404-409`，Vamis `builtins.ts` 取消选中项），并在报告 `s5_none_realMouseMenu` 单独记录。
- 证据只落 `/tmp`（`/tmp/editor-v2-audit/` 及各目录截图），**临时目录不入库、不污染导出 Schema**；本小节取证全程只读源码，未改仓库任何文件。本节引用的截图路径均已逐一核实文件存在。

**5 份证据报告完整路径与关键字段**：

| JSON 完整路径 | 顶层结构 | 覆盖范围 |
|---------------|----------|----------|
| `/tmp/editor-v2-audit/box-region/report.json` | `partA`（`amis`/`vamis` 各 `s1_initial`、`s2_page`、`s3_form`、`s4_input`、`s5_none`、`s5_none_realMouseMenu`、`rectDiffs_vs_s5none`）、`partC`（`container`/`panel`/`tabs`/`collapse`/`flex` 各 `states.c1_select_container`/`c2_select_child`/`c3_select_sibling`）、`meta`、`sourceRefs`（`amis`/`vamis` 源码引用清单）、`hoverTests`（双站交叉 hover）、`summary`（`amisRules`/`vamisDeviations`） | Page 四区显隐与占位、选中/hover 高亮框、rhlbox、5 类容器占位矩阵 |
| `/tmp/editor-v2-audit/workspace-ui/report.json` | `environment`、`investigationA`（`vamisDefaultFormPage.states` / `internalState` / `shortSchemaViaSetSchema` / `rootCause` 与 `amis.before/previewOn/afterExit`）、`investigationB`（`amisLeftRail`、`vamisLeftRail.globalVarRootCause`、`reusableIconsInventory`）、`investigationC`（物料卡 `hoverTests`、`sourceLocations`、`primitivesInventory`） | 预览退出高度塌陷、左轨 4 图标与 glob 缓存、物料 hover 富提示 |
| `/tmp/editor-v2-audit/panel-dialogs/report.json` | `meta`（含防抖与 `regions` 副作用备注）、`investigationA_api`（`amis.dialog`/`tabs`/`sourceMappingSummary`/`initApiWritebackObserved`、`vamisEditor`、`vamisRuntimeApiMatrix` 16 行）、`investigationB_remark`（`amis.row/dialog/remarkWriteback/applicability`、`vamisEditorAndRuntime`） | API 高级设置三页签与 Vamis 消费矩阵、remark 开关/弹窗/运行时矩阵 |
| `/tmp/editor-v2-audit/extra-spots/report.json` | `meta`、`items`（7 大项共 24 个子检查，子检查 P0 0 / P1 14 / P2 10，每项含 `amisFacts`/`vamisFacts`/`amisSource`/`vamisSource`/`screenshots`）、`summary` | 上下文数据、工具条、右键剪贴板与选中层级、四类快速构建、拖拽、tpl 编辑、外观样式、顶栏/面包屑/源码/移动预览 |
| `/tmp/editor-v2-audit/extra-spots/report-pin-color.json` | `meta`、`pinButton`（`summary`/`rawMeasurements`/`keyFacts`/`sources`）、`themeColorPicker`（`summary`/`rawMeasurementsPart1`/`rawMeasurementsPart2`/`keyFacts`） | 左面板悬浮模式图钉、Theme 取色器四页签与 `background:default` 写回 |

**双站截图目录与代表截图完整路径**（截图根目录即上述 5 个 JSON 所在目录；以下路径均已 `ls` 核实存在）：

- 截图目录清单：`/tmp/editor-v2-audit/box-region/`、`/tmp/editor-v2-audit/workspace-ui/`、`/tmp/editor-v2-audit/panel-dialogs/`、`/tmp/editor-v2-audit/extra-spots/`（`pin-before-click.png`、`pin-after-first-click.png`、`color-picker-popup-open.png`、`color-after-brand-swatch.png` 也在 `extra-spots/` 根目录下）。
- 代表性截图完整路径（Amis 与 Vamis 成对或对应，共 35 张）：

| 主题 | Amis 截图完整路径 | Vamis 截图完整路径 |
|------|-------------------|-------------------|
| 选中 Page（工具栏/边栏 dummy 挂载） | `/tmp/editor-v2-audit/box-region/amis-s2-page.png` | `/tmp/editor-v2-audit/box-region/vamis-s2-page.png` |
| 选中 Form（toolbar/aside 卸载、操作区占位） | `/tmp/editor-v2-audit/box-region/amis-s3-form.png` | `/tmp/editor-v2-audit/box-region/vamis-s3-form.png` |
| 真实右键「取消选中」无选中态 | `/tmp/editor-v2-audit/box-region/amis-s5-none-real.png` | `/tmp/editor-v2-audit/box-region/vamis-s5-none-real.png` |
| 选中 Page 同时 hover Form（虚线来源） | `/tmp/editor-v2-audit/box-region/amis-hover-form-when-page-selected.png` | `/tmp/editor-v2-audit/box-region/vamis-hover-form-when-page-selected.png` |
| Tabs 选中态工具栏占位 | `/tmp/editor-v2-audit/box-region/c-tabs-amis-s1-container.png` | `/tmp/editor-v2-audit/box-region/c-tabs-vamis-s1-container.png` |
| flex 未选中态空区域占位文案与宽度 | `/tmp/editor-v2-audit/box-region/c-flex-amis-s3-sibling.png` | `/tmp/editor-v2-audit/box-region/c-flex-vamis-s3-sibling.png` |
| 退出预览恢复（Vamis 高度塌陷对照） | `/tmp/editor-v2-audit/workspace-ui/amis-preview-off.png` | `/tmp/editor-v2-audit/workspace-ui/vamis-preview-off.png` |
| 左轨图标与 tooltip | `/tmp/editor-v2-audit/workspace-ui/amis-left-rail-tooltip.png` | `/tmp/editor-v2-audit/workspace-ui/vamis-left-rail.png` |
| 物料 hover 帮助图标与富提示 | `/tmp/editor-v2-audit/workspace-ui/amis-palette-hover.png` | `/tmp/editor-v2-audit/workspace-ui/vamis-palette-hover.png` |
| API 弹窗整体对比 | `/tmp/editor-v2-audit/panel-dialogs/amis-api-dialog-full.png` | `/tmp/editor-v2-audit/panel-dialogs/vamis-api-dialog.png` |
| remark 弹窗 vs 普通文本框 | `/tmp/editor-v2-audit/panel-dialogs/amis-remark-dialog.png` | `/tmp/editor-v2-audit/panel-dialogs/vamis-remark-row.png` |
| 注入对象 remark 后 hover 浮层 | `/tmp/editor-v2-audit/panel-dialogs/amis-canvas-with-remark-clean.png` | `/tmp/editor-v2-audit/panel-dialogs/vamis-object-remark-hover.png` |
| 上下文数据弹窗 | `/tmp/editor-v2-audit/extra-spots/amis-1-context-data-modal.png` | `/tmp/editor-v2-audit/extra-spots/vamis-1-context-data-modal.png` |
| Form 快速构建弹窗 | `/tmp/editor-v2-audit/extra-spots/amis-3-scaffold-form.png` | `/tmp/editor-v2-audit/extra-spots/vamis-3-scaffold-form.png` |
| CRUD 快速构建弹窗 | `/tmp/editor-v2-audit/extra-spots/amis-3-crud-modal-0.png` | `/tmp/editor-v2-audit/extra-spots/vamis-3-crud-scaffold.png` |
| crud2 两步向导第 1 步（Amis 独有） | `/tmp/editor-v2-audit/extra-spots/amis-3-crud2-wizard-step1.png` | `/tmp/editor-v2-audit/extra-spots/vamis-3-crud-scaffold.png`（Vamis `crud2` 无构建入口，以选中态对照） |
| 拖拽中过程视觉反馈（`mouse.up` 前） | `/tmp/editor-v2-audit/extra-spots/amis-4-palette-drag-hover.png` | `/tmp/editor-v2-audit/extra-spots/vamis-4-palette-drag-hover.png` |
| tpl「编辑」锚定 PopOver vs 居中 Dialog | `/tmp/editor-v2-audit/extra-spots/amis-5r-tpl-popover.png` | `/tmp/editor-v2-audit/extra-spots/vamis-5r-tpl-dialog.png` |
| Page 外观页 Theme 控件 vs 裸文本框 | `/tmp/editor-v2-audit/extra-spots/amis-6-page-appearance.png` | `/tmp/editor-v2-audit/extra-spots/vamis-6-page-appearance.png` |

补充对应截图：`/tmp/editor-v2-audit/extra-spots/amis-3-crud2-wizard-step2.png`、`/tmp/editor-v2-audit/extra-spots/amis-3-scaffold-table.png`、`/tmp/editor-v2-audit/extra-spots/amis-7-shortcut-modal.png`、`/tmp/editor-v2-audit/extra-spots/amis-7-mobile-clean-edit.png`（Vamis 对应 `/tmp/editor-v2-audit/extra-spots/vamis-7-mobile-mode.png`）、`/tmp/editor-v2-audit/extra-spots/pin-before-click.png`、`/tmp/editor-v2-audit/extra-spots/pin-after-first-click.png`、`/tmp/editor-v2-audit/extra-spots/color-picker-popup-open.png`、`/tmp/editor-v2-audit/extra-spots/color-after-brand-swatch.png`。

**三点防误报边界（后续编码与验收不得越界解读）**：

1. **「条件」（`visibleOn` / 数据源条件）下拉未取证成功**：`cond-ds` 内联探针脚本因 `ReferenceError: loc is not defined` 失败，`/tmp/editor-v2-audit/cond-ds/` 目录下**只有一张截图 `cond-options.png`，没有任何可用 `report.json`**。因此本节**不**把「条件」下拉完整选项列表与切换行为写成已核实事实；相关结论如需引用必须重新取证，不属于本轮已证实清单。
2. **内部剪贴板核心语义两站一致，不写成「复制粘贴逻辑做错」**：两站都用编辑器内部私有字段 `clipboardData`（Amis `manager.ts:217` 字符串，Vamis `packages/vamis-editor/src/manager.ts:195` 深拷贝 Schema 对象），复制后 `navigator.clipboard.readText()` 在两站均为 `""`；「粘贴配置」在两站都是 `replaceChild` **原地替换目标节点**（实测跨类型把外部 `button` 替换为 `input-text` 且 `bodyLen` 不变），不是插入子组件；「重复一份」两站都正确（紧挨原节点后插入副本，button `4→5`、Form `1→2`）。真正差异只在：**大纲区域右键「粘贴」（`addChild` 插入）入口可达性**、**复制/剪切成功 toast 缺失**、**空剪贴板提示与 `!Array.isArray(parent)` 禁用条件**（归 `ED-NP1-15`）。
3. **选中框是独立 overlay，截图里的蓝虚线主要来自 hover 框**：Amis 选中框是独立于组件 DOM 的绝对定位 overlay `.ae-Editor-hlbox.selected`（`border: 2px solid rgb(32,93,217)`，背景 `rgba(32,93,217,0.05)`，`regionOn` 时背景透明）；`1px dashed rgba(32,93,217,0.75)` 是 **hover** 高亮框 `.ae-Editor-hlbox.hover`。实测「选中 Page + 鼠标悬停 Form」会同时出现 Page 的 `2px solid` 蓝框与 Form 的 `1px dashed` 蓝虚线框（见 `hoverTests.amis` 与 `amis-hover-form-when-page-selected.png`）；灰色占位自带的 `1px dashed rgb(206,208,211)` 是另一种灰边，不能与选中框混为一谈。

### 9.2 Page 区域占位、选中/hover 高亮与区域高亮（RegionHLBox）实测

#### 9.2.1 Amis 6.13 源码规则（均在 `../amis` 逐行核对）

- **dummy 注入只发生在容器自身激活或 drop 命中时**：`packages/amis-editor-core/src/component/ContainerWrapper.tsx:78-122` 的 `render()` 仅在 `editorStore.isActive($$editor.id) || editorStore.dropId === $$editor.id` 时遍历 `regions`，给**非 `optional` 且内容为空**的区域塞入 dummy 节点 `{children: () => null}`（`renderChild` 里 `hiddenOn?.($schema)` 返回 null，不渲染真实子组件，但占位节点数组长度非 0，使区域 DOM 临时挂载、末尾的 `.ae-Region-placeholder` 成为 `:first-child`）。容器未激活时**不注入**，`props[key]` 保持原值。
- **Page toolbar / aside 的运行时挂载条件**：`packages/amis/src/renderers/Page.tsx:913` 的 `toolbar` 在 `Array.isArray(regions)` 时取 `~regions.indexOf('toolbar')`，否则取 `toolbar` prop；`Page.tsx:1044-1046` 的 `hasAside` 在 `Array.isArray(regions)` 时看 `regions` 是否含 `aside`，否则看 `aside` 非空（`aside && (!Array.isArray(aside) || aside.length)`）。当 `schema.regions` 未显式声明且容器未激活时，空 `toolbar` / 空 `aside` 数组不成立，Page 的 `.cxd-Page-toolbar`、`.cxd-Page-aside` **DOM 根本不渲染**。选中 Page 后 `ContainerWrapper` 给 `toolbar`/`aside` 塞入 dummy 数组，`toolbar` / `aside.length` 变为真值，两区才挂载并出现「工具栏」「边栏内容」占位。
- **占位分两类（`RegionWrapper.tsx:110-129`、`util.ts:1180-1201`、`editor.scss:1335-1393`）**：
  - 每区末尾渲染 `<span class="ae-Region-placeholder">`，CSS 默认 `display: none`；仅当它是区域的 **`:first-child`**（即区域内没有任何子节点，含 dummy）时才 `display: flex; width: 100%; height: 100%`。
  - `needFillPlaceholder`（`Page` 的 `aside`/`body`、自由容器 `isFreeContainer` 或插件/区域配置声明）再加 `.fill-placeholder`：`position: absolute` 四边 `inset 4px`（`top/left: 4px; width/height: calc(100% - 8px)`）铺满；其余用流式 `1px dashed` 灰块。占位计算样式为 `border: 1px dashed rgb(206, 208, 211)`、`background: rgba(10, 19, 37, 0.05)`、`color: rgb(184, 186, 191)`；`[data-region]` 最小高 `min-height: 34px`。
  - **普通空容器的 `body`（container / tab.body / flex.items / collapse.body / panel.body）未选中也常驻灰占位**：因为区域 DOM 本身由运行时正常渲染，空内容时 `<span class="ae-Region-placeholder">` 天然是 `:first-child`。只有 Page toolbar/aside、Form 空 `actions` 这类「区域内容数组依赖激活注入 dummy 才非空」的场景才表现为「仅选中显示占位」。
- **Form 空 `actions` 与默认提交按钮互斥**：`packages/amis-core/src/renderers/Form.tsx:1821-1860` 的 `buildActions()` 在 `wrapWithPanel !== false`、`actions === undefined`、`submitText` 非空且无 `bodyHasButton` 时返回默认 `[{type:'submit', ...}]`；`ContainerWrapper` 在 Form 激活时给 `actions` 注入非空 dummy，使 `typeof actions !== 'undefined'` 成立并走自定义 actions 分支 → 默认 submit 按钮被替换为 `RegionWrapper` 的「操作区」灰块；Form 取消选中后恢复默认 submit 按钮，占位不再是 `:first-child` 而隐藏。实测 Form actions 区高度因此在 **49px（默认提交按钮，非激活）↔ 40px（激活占位 929×23px，占位块上下各留间距）** 之间切换，Form Panel 总高对应 **360.38px ↔ 351.38px（差 9px）**。
- **Panel 空 `actions` 两站都不显示占位**：`partC.panel` 中空 Panel B 在两站三态都只显示 `body` 的「内容区」占位（Amis `929×23`、Vamis `846×23`），`actions`（按钮组）均无可见占位；Panel 选中态 `partC.panel.amis.states.c1_select_container` 里 `按钮组` 占位也是 `display: none`。

#### 9.2.2 `partA` Page + Form + input 双站实测对照（基准 schema 未写 `regions`）

| 状态（真实鼠标准备） | Amis 实测（`partA.amis`） | Vamis 实测（`partA.vamis`） |
|----------------------|---------------------------|------------------------------|
| `s1_initial` 初始选中 Page（`activeRegion: "body"`） | Page `cxd-Page--withSidebar` 宽 979、高 897；挂载 aside `160×897`（占位「边栏内容」151×889）、toolbar `372×65`（占位「工具栏」359.72×23）；Form Panel x=497、宽 **795**、高 360.38（actions 区高 49，默认提交按钮，无「操作区」占位）；Page hlbox `ae-Editor-hlbox selected regionOn`（`2px solid rgb(32,93,217)`，背景透明 `rgba(0,0,0,0)`），rhlbox 仅 `body` 为 `is-highlight`（`1px solid rgb(50,107,225)`），`aside`/`toolbar` 的 `:before` 为 `1px dotted` 且 `visibility: hidden` | Page `.vamis-page--with-sidebar` 宽 **944**、高 **746**（x=342）；假 aside 宽 **160**、高 746（占位「边栏内容」159×746 常驻），假 toolbar 占位「工具栏」367.78×23 常驻；Form x=514、宽 **760**、高 249.38；根 `.vamis-node`（path `""`）class 含 `ring-2 ring-primary ring-offset-1 ring-2 ring-dashed ring-primary`；叠加 3 个常亮 `.vamis-editor-region-box` |
| `s2_page` 点击选中 Page（`activeRegion: ""`） | Page 宽 979、高 897；aside/toolbar 同样挂载；Form Panel 宽 **795**（x=497）、高 360.38；Page hlbox 为 `ae-Editor-hlbox selected`（`2px solid rgb(32,93,217)`，背景 `rgba(32,93,217,0.05)`）；3 个 rhlbox 的 `:before` **全部 `visibility: hidden`**（`activeRegion=""` 且 Page 有 3 个子区域非 `isOnlyChildRegion`） | 与 `s1` 几乎无差别：Page 944×746，Form 仍为 760×249.38，假 aside/toolbar 占位仍常驻，根节点仍叠双份 `ring-2` 蓝环；3 个 `.vamis-editor-region-box` 仍常亮 |
| `s3_form` 选中 Form（`activeId` 为 Form，`activeRegion: ""`） | Page 类名变为 `cxd-Page`（无 `--withSidebar`），**toolbar/aside DOM 均未挂载**，只有 `page:body`（979×831）；Form Panel x=337、宽 **955**、高 **351.38**（actions 区高 40，出现可见「操作区」占位 **929×23**，替代默认提交按钮）；选中 overlay 矩形 `[337,165,955,351.38]`，border `2px solid rgb(32,93,217)`；Form 的 `body`/`actions` 两个 rhlbox **均 `visibility: hidden`**（非唯一区域且 `activeRegion=""`） | Page 仍挂 `--with-sidebar` 宽 944，aside/toolbar 假占位依旧常驻，Form 仍 x=514、宽 **760**、高 **249.38**（被假 aside 挤压）；Form 空 `actions` **没有「操作区」占位**，仍显示默认提交按钮；Form 自身 `.vamis-node` 有 `ring-2 ring-primary ring-offset-1`，同时 `EditorRegionHighlight` 画出 **3 个蓝框**：`734×139`（表单集合/子项区）、`760×249.38`（「操作区」实际套住整个 Form 的 fallback）和 `760×249`（父 Page 区域框） |
| `s4_input` 选中 input-text | Page toolbar/aside 不挂载；Form Panel 955×**360.38**，actions 区恢复 49（默认提交按钮回来、「操作区」占位隐藏）；input 选中 overlay `[350,213,929,61]`（`2px solid` 蓝框），input 的 `rhlboxes` 为空数组 `[]` | 根 Page 仍有 2px 蓝环（`ring-2 ring-dashed ring-primary`），input 自身有 `ring-2 ring-primary ring-offset-1`，且 `EditorRegionHighlight` **额外框出 Form 的 `734×139` 大蓝框**（把父容器同 key 区域混入高亮目标） |
| `s5_none` / `s5_none_realMouseMenu`（右键「取消选中」`activeId: ""`） | Page 宽 **1259**、高 897，`cxd-Page` 无 toolbar/aside DOM；Form Panel x=337、宽 **1235**（内层 `.cxd-Form` 1209）；无选中 hlbox（真实右键取消后仅剩残留鼠标悬停处的 `1px dashed rgba(32,93,217,0.75)` hover 框）；无可见灰占位（Page body 有子节点） | Page 仍 944×746 带 aside/toolbar 假占位，Form 仍 760×249.38；`activeId` 虽为空字符串，根 Page `.vamis-node`（path `""`）反而出现 **`ring-2 ring-primary ring-offset-1`**（计算 box-shadow 含白色 1px offset 环 + `rgb(36, 104, 242)` 3px 蓝环） |

关键盒模型结论：选中/hover 框本身用绝对定位 overlay 实现，**不改变组件 DOM 自身 border、offset 或宽度**；Amis `Page` 组件自身 border 始终 `0px none rgb(21, 27, 38)`，`Form` Panel 自身 border 始终 `1px solid rgb(232, 233, 235)`。Amis 的矩形差值全部来自**真实区域 DOM（aside/toolbar/actions 占位）随激活态挂载/卸载**：`rectDiffs_vs_s5none` 实测 `formInS2_vs_S3` `dx=-160, dw=160, dh=-9`（x 从 497 变 337、宽从 795 变 955、高从 351.38 变 360.38），`formInS3_vs_S4` `dh=9`（取消选中 Form 恢复默认提交按钮）。Vamis 的 `ring` 用 `box-shadow` 实现虽不改 border，但假 aside 常驻把 Form 宽度恒锁在 760px，布局基础就已偏离 Amis。

#### 9.2.3 选中 / hover / focused / rhlbox 数值与源码位置

- 选中框 `.ae-Editor-hlbox`：渲染在 `packages/amis-editor-core/src/component/Preview.tsx:743-774` 的 `#aePreviewHighlightBox` 层（`store.highlightNodes.map(node => <HighlightBox ...>`），`HighlightBox.tsx:245-270` 按 `selected`（`isActive && !store.activeElement` 或在 `store.selections` 多选内）、`hover`、`focused`（`store.activeElement && isActive`）、`regionOn` 拼 class，内联 `top/left/width/height = node.y/x/w/h`。
- `editor.scss:725-742`：基础 `position: absolute; z-index: 1; border: 1px dashed $Editor-hlbox-bg; box-sizing: border-box; pointer-events: none`；`&.selected { background: rgba($Editor-hlbox--onActive-bg, 0.05); border: 2px solid $Editor-hlbox--onActive-bg; }`（`$Editor-theme: #205dd9` 即 `rgb(32,93,217)`，见 `_variables.scss:8-13`）；`regionOn` 时背景透明、`z-index: 5`；`focused` 为 `1px solid` 蓝边加 5px padding。实测 hover 框 border 精确为 `1px dashed rgba(32, 93, 217, 0.75)`。
- 交叉 hover 实测（`hoverTests`）：Amis「选中 Page + hover Form」同时存在 `.ae-Editor-hlbox.hover`（Form 矩形 `795×360.375`，`1px dashed rgba(32,93,217,0.75)`）与 `.ae-Editor-hlbox.selected`（Page `979×897`，`2px solid`）；「选中 Form + hover Page」反之亦然。Vamis hover 只是在被悬停节点的 `.vamis-node` 上拼 `hover:ring-1 hover:ring-primary/40`（实测 box-shadow 为 `oklab(... / 0.4) 0px 0px 0px 1px`，**1px 半透明实线，不是虚线，也不是独立 overlay**）。
- rhlbox 规则：`store/editor.ts:332-339`（`isActive`）、`store/editor.ts:364-375`（`isRegionHighlighted`：仅 `hoverId+hoverRegion` 命中、或 `activeId+activeRegion` 命中、或 `dropId+dropRegion`、或 `insertId+insertRegion` 命中时返回 true）、`store/editor.ts:377-385`（`isRegionActive`：`isActive(id)` 或 `id === dropId` 或 `id === planDropId` 或 `isRegionHighlighted`）。`Preview.tsx:755-772` 只为 `node.childRegions` 中满足 `!memberImmutable && !store.activeElement && !readonly && store.isRegionActive(...)` 的区域渲染 `<RegionHighlightBox>`，并传 `isOnlyChildRegion={node.childRegions.length === 1}`。
- `RegionHLBox.tsx:39, 54, 69-70`：仅组件内 `let isHiglight = store.isRegionHighlighted(id, name)`，`className` 拼 `isOnlyChildRegion || isHiglight ? 'is-highlight' : ''`（外加拖拽 `is-dragenter` / `region-can-be-drop`）。`editor.scss` `.ae-Editor-rhlbox` 默认 `border-color: transparent`、`:before` 为 `1px dotted rgb(94,139,231)` 且 `visibility: hidden`、`region-tip` 隐藏；只有 `.is-highlight`（`editor.scss:1588-1600`）才显示 `1px solid rgb(50,107,225)`（`lighten($Editor-region-bg,5%)`）内框与蓝色区域标签。
  - 推论（已被 `partA` 实测验证）：单区域容器被选中（如 `container` A 的 `body`、空 `flex` 的 `items`）因 `isOnlyChildRegion=true` 显示 `is-highlight`；多区域容器（Page 3 区、Form 2 区）仅被点选而 `activeRegion=""` 时所有 rhlbox **隐藏**，只有点进具体区域（`s1_initial` `activeRegion="body"`）才高亮该区域。选中容器 `activeRegion=''` 时**不应有满屏蓝框**。

#### 9.2.4 Vamis 精确根因（本轮重新 Read/Grep 核实的行号）

| 现象 | 根因位置与机理 |
|------|----------------|
| Page 伪造四区与 toolbar/aside 假占位四态常驻 | `packages/vamis-editor/src/VamisEditor.vue:152-156` `previewWidget` 在非预览态无条件调用 `preparePageEditorRegions(filtered, { defaultAll: !internalMobile.value })` 与 `injectRegionPlaceholders(filtered, manager)`；`packages/vamis-editor/src/preview.ts:16` 定义 `DEFAULT_PAGE_EDITOR_REGIONS = ['body','toolbar','aside','header']`，`:74-86` 在 `regions` 未显式写数组时强写 `node.regions = ['body','toolbar','aside','header']` 并塞入 `toolbar`/`aside` 假占位。`packages/vamis/src/renderers/Page.vue:66-78` 的 `configuredRegions` / `hasAside` 一旦看到 `regions` 数组含 `aside`/`toolbar` 就直接挂载对应区域 DOM，于是四态 aside 恒 160px、Page 宽恒 944px、Form 宽恒 760px。导出 Schema（`manager.state.schema`）虽未被克隆体污染，但画布 DOM 与布局被严重污染。 |
| 根节点恒蓝实线环（drop 态与选中态混淆） | `VamisEditor.vue:86` `const dropPath = ref('')` 初始为空串；`packages/vamis-core/src/SchemaRenderer.vue:259-271` 根 Page 的 `editorPath` 经 `annotateEditorPaths` 也是 `''`，`:269-271` `editorDrop = editor.dropPath?.value === editorPath.value` 对根节点**恒为 true**；`:447-448` 因此常驻拼 `ring-2 ring-dashed ring-primary`。其中 **`ring-dashed` 不是 Tailwind 有效类**（border-style 不变、box-shadow 仍是实线），产生 `rgb(36, 104, 242) 0 0 0 2px`（或与选中 ring 叠加成 3px）蓝 box-shadow。`preview.ts:14` `PLACEHOLDER_REGIONS = new Set(['body','items','buttons'])` 还把注入范围限制死在这三个 key。 |
| 无选中时根 Page 反而出现选中蓝环 | `VamisEditor.vue:134-137` `selectedPath` 的 getter 写死 `selected.value?.path \|\| ''`：取消选中后 `activeId=''` 时 `selected` 为 null，`selectedPath` 回退为 `''`，恰好等于根 Page 的 `editorPath`，使 `SchemaRenderer.vue:266-267` `editorSelected` 为 true。另外 `packages/vamis-editor/src/manager.ts:316, 338, 359, 374` 在初始化/刷新时若 `activeId` 为空会自动回退成根 schema `$$id`（默认选中根 Page），只有右键菜单手动 `setActiveId('')` 后处于瞬时无选中态也会触发 `''` 回退 bug。 |
| 占位 wrapper 与父容器共享 `data-editor-path` 并带选中 ring class | `preview.ts:45-55` `createPlaceholder` 把 `__editorPath: parentPath` 写为父节点路径；`SchemaRenderer.vue:258-261` 以 `__editorPath` 作为自身 `editorPath` / `data-editor-path`。实测 `partA.vamis.s2_page.regions` 中两个占位记录：`wrapperPath: ""`，`wrapperCls: "vamis-node inline vamis-editor-region-placeholder-wrap relative rounded-sm ring-2 ring-primary ring-offset-1 ring-2 ring-dashed ring-primary"`（aside 占位 wrapper 159×746、toolbar 占位 wrapper 367.78×23），与根 Page 共享 path 并挂上 `ring-2`。 |
| 区域蓝框混入父区域、`activeRegion` 无概念、常亮显示 | `packages/vamis-editor/src/EditorRegionHighlight.vue:42-70`（对应 sourceRefs 47-80 段）：`regionTargets` 把 `selected.info.regions` **全部**无条件下加入，还额外加入「父容器与 `selected.region` 同 key 的 region」（所以选中 input 时也框出 Form 区域）；`packages/vamis-editor/src/editor.css:1027` `.vamis-editor-region-box { box-sizing: border-box; border: 1px solid rgba(36, 104, 242, 0.45); pointer-events: none; }` 常亮蓝框（带蓝底胶囊），无 `activeRegion` / `is-highlight` / `isRegionActive` 判定。 |
| 「操作区」框套住整个 Form | `EditorRegionHighlight.vue:89-117` `measureTarget`：先按 `owner.children` 的 `child.region === region.key`（或 `!child.region && region.key === primaryRegionKey`）找子节点矩形，找不到再查 `[data-editor-region="actions"]` 占位元素；Form 的 `actions` 占位从未注入，且默认 submit 按钮没有对应 `editor-path` 子项匹配 `actions` region，最终 `:117` 兜底 `toPlainRect(ownerRoot.getBoundingClientRect())` 返回**整个 owner 根节点矩形**（Form 760×249.38），导致「操作区」蓝框包住整个 Form。 |
| Form 激活无「操作区」占位、仍显示提交按钮 | 双根因叠加：① `preview.ts:14` `PLACEHOLDER_REGIONS` 不含 `'actions'`，`shouldInjectRegion`（`:99-101`）对 `actions` 直接返回 false，而 `builtins.ts:30-33` Form 的 `RegionConfig` key 是 `'body'` 和 `'actions'`；② Vamis 设计态并未像 Amis 那样在 `ContainerWrapper` 层对激活容器注入 dummy `actions` 来触发 `Form.vue` `buildActions` 的「`actions` 已定义则替换默认 submit」分支，故取消选中也不存在「替换/恢复提交按钮」的切换。 |
| flex 空区域占位英文 `items`、宽度塌陷 | `builtins.ts:27-55` `regionsFor` 对非 body 区域统一返回 `{ key, label: key === 'body' ? '内容区' : key }` → flex `items` 的 `label` 直接是英文字符串 `'items'`；`preview.ts:138` 取 `region.placeholder \|\| region.label \|\| '内容区'` 于是生成文案为 `items` 的 `tpl` 占位。flex 布局下该 `tpl` 占位 shrink 收缩，实测宽仅 **36px**、高 23px（`partC.flex.vamis` B 容器三态均为 `items(36x23)`），而 Amis 为「子节点集合」宽 **955px**、高 23px。另选中/hover 反馈依赖 `SchemaRenderer.vue:447` 的 `hover:ring-1` 与 `:448` 的 `ring-2 ring-dashed` 混叠。 |

**对应新待办**：`ED-NP0-01`（Page toolbar/aside 平时隐藏、选中才临时挂载、去伪造四区）、`ED-NP0-02`（独立 overlay 选中/hover 框，修根 `dropPath`、空 `selectedPath`、占位共享 path）、`ED-NP0-08`（rhlbox 命中规则、去父区域/整 owner 大框、Form 激活操作区占位与提交按钮恢复）、`ED-NP1-17`（Tabs toolbar 激活占位等）、`ED-NP2-06`（flex 中文占位文案与宽度塌陷、各容器占位高度）。

#### 9.2.5 `partC` 五类容器双站占位与高亮实测表

`partC` 状态定义：`c1_select_container` 选中容器 A（内含一个按钮子节点，非空；container A 另加 `style.padding: 24px` 便于真实鼠标点容器内边距）；`c2_select_child` 选中 A 内子按钮；`c3_select_sibling` 选中外部兄弟节点。容器 B 为**完全空的同类容器**。表中 `rhl` 为 Amis `.ae-Editor-rhlbox` 中 `:before` `visibility: visible` 的区域；Vamis 高亮为其 `.vamis-node` wrapper 的 `ring-2`（`partC` 未采集 `.vamis-editor-region-box` 矩形列表，蓝框情况以 `partA` 与源码为准）。

| 类型 | 状态 | Amis A（选中态 rhl / 占位） | Amis 空容器 B（占位 `宽×高`） | Vamis A（选中态 class / 占位） | Vamis 空容器 B（占位 `宽×高`） |
|------|------|----------------------------|-------------------------------|--------------------------------|--------------------------------|
| `container` | `c1` 选中 A | `.ae-Editor-hlbox selected`；`rhl=body`；`内容区` 占位 `display:none` | `内容区` `907×34`（`display:flex`） | `.vamis-node` 带 `ring-2`；A 内无占位元素 | `内容区` `872×23`（flex 可见） |
| `container` | `c2` 选中子 / `c3` 选兄弟 | A 无 hlbox，`内容区` `none` | `内容区` `907×34` 常驻 | A 无 `ring-2`，无占位 | `内容区` `872×23` 常驻 |
| `panel` | `c1` 选中 A | `.selected`；A 的 `body`/`actions` rhlbox **均 `hidden`**（2 区域非唯一且 `activeRegion=""`）；`内容区:none`、`按钮组:none` | 仅 `内容区` `929×23` 可见；**无按钮组占位** | A `ring-2`；无可见占位 | 仅 `内容区` `846×23` 可见；**无按钮组占位** |
| `panel` | `c2` / `c3` | A 无 hlbox，`内容区` `none` | `内容区` `929×23` 常驻 | A 无 `ring-2` | `内容区` `846×23` 常驻 |
| `tabs` | `c1` 选中 A | `.selected`；**`rhl=toolbar` 可见**，且出现「工具栏」占位 `904.2×34`（`toolbar` 区被激活注入 dummy）；tab `body` 占位 `none` | `内容区` `931×23` | A `ring-2`；**无「工具栏」占位**（`allPhCls` 为空） | `内容区` `896×23` |
| `tabs` | `c2` / `c3` | A 的 toolbar rhlbox 不再高亮/隐藏，`allPhCls: ["内容区:none"]`，无可见「工具栏」占位 | `内容区` `931×23` 常驻 | A 无 `ring-2`，无占位 | `内容区` `896×23` 常驻 |
| `collapse` | `c1` 选中 A | `.selected`；`rhl=body` 可见；`内容区` `none` | `内容区` `921×20`（`flex`） | A `ring-2`；无占位 | `内容区` `838×23` 常驻 |
| `collapse` | `c2` / `c3` | A 无 hlbox，`内容区` `none` | `内容区` `921×20` 常驻 | A 无 `ring-2` | `内容区` `838×23` 常驻 |
| `flex` | `c1` 选中 A | `.selected`；`rhl=items` 可见（`isOnlyChildRegion`）；`子节点集合` `none` | **`子节点集合` `955×23`** | A `ring-2`（wrapper 宽 920、高 32） | **`items` 英文文案，`36×23` 塌陷** |
| `flex` | `c2` / `c3` | A 无 hlbox，`子节点集合` `none` | `子节点集合` `955×23` 常驻 | A 无 `ring-2` | `items` `36×23` 常驻塌陷 |

注：Amis `tabs` 的 `c2_select_child` 在 `partC.tabs.amis.states.c2_select_child.containerA` 中 `placeholders` 仅记录到 `内容区:none`（toolbar 区域 DOM 未作为激活 dummy 保留），说明 Amis Tabs 的 `toolbar` 占位与 Page toolbar 一样属于激活态区域显隐（点 tab 本体 vs 点虚拟 tab/标签按钮的差异正是 `ED-NP1-17` 要求核对的点选边界）。Vamis 空 body 占位高 23px 且外层 wrapper 自身带 `SchemaRenderer` 的 `ring`/`⋮` 手柄（`editor.css:623` 虽用 `display:none` 隐藏占位 wrapper 内的手柄按钮，但 `.vamis-editor-region-placeholder-wrap` 与区域容器本身的占位高由 Vamis 通用 `tpl` 包裹决定），与 Amis `RegionWrapper` 原生区域 DOM 内的 `:first-child` 占位高度（container 34px、collapse 20px、panel/body 23px）存在 1–14px 不等的高度差，统一归入 `ED-NP2-06` 核对。

### 9.3 预览退出高度塌陷与预览顶栏

**实测数值**（来源：`workspace-ui/report.json` 的 `investigationA`，未注入 schema、直接测默认打开的「表单页面」，视口 `innerHeight = 1000`）：

| 状态 | Vamis 画布 `.vamis-editor-canvas` | Vamis `.vamis-editor-stage` | Vamis 内部 `stageViewportHeight` / 内联样式 | Amis `.ae-PageWrapper` / `.cxd-Page`（`invA.amis`） |
|------|-----------------------------------|------------------------------|----------------------------------------------|--------------------------------------------------------|
| 进入预览前 `initial` / `before` | `width: 946, height: 748`（`x=341, y=223.5`），计算 `min-height: 748px` | 高 `780`，`min-height: 780px` | `780`；stage `min-height: 780px`、canvas `min-height: 748px` | Page `height: 897`（`y=87`），`.ae-Editor` 高 `952`（`y=48..1000`）；顶栏按钮文本「预览」（72×32，x=1504, y=7.5） |
| 预览态 `previewOn` / `previewOn600ms` | 画布 `.vamis-editor-canvas` **不存在**（预览分支卸载 stage/ScrollArea，DOM 中 viewport 计数 `0`） | `stage` 不存在（Amis Page 在预览态高度变 `920`、`y=64`，因 23px 面包屑行 `.ae-Header` 隐藏） | `null`；内联样式全部变 `null`；右属性面板卸载 | `.ae-Editor` 加 `preview` class，Page 高 **920**（`y=64`）；顶栏原按钮**文本原地变为「编辑」**、class 变 `header-action-btn primary`，48px 顶栏保留 |
| 退出预览 800ms `afterExit` / 800ms+ `afterExit1800ms` | 高度仅 **`365.4px`**（`y=223.5..588.9`，宽仍 946），`min-height: auto` | 高度 `397.4`，`min-height` 丢失（回落自然高度） | `stageViewportHeight` 仍 **`null`**，stage/canvas 内联 `min-height` 均为 **`null`**，右面板已恢复挂载 | 退出后 Page 高恢复 **897**（`y=87`），按钮变回「预览」，`.ae-Editor` 去掉 `preview` |
| 第 2 轮切换 `cycle2AfterExit` / `afterWindowResize` | 仍 **`365.4px`**（重复切换不恢复） | 仍 `397.4` | `afterWindowResize` 后 `stageViewportHeight` **仍 `null`**（窗口 resize 也救不回来） | Amis `before` / `previewOn` / `afterExit` 三态 Page 高严格 `897 → 920 → 897` 往返一致 |

补充边界：`shortSchemaViaSetSchema` 注入 `{type:'page', title:'短页', body:[{type:'tpl', tpl:'短内容'}]}` 后，画布初始高 `202px`（stage `234px`），退出预览后也是 `202px`——短页面没塌陷只是因为自然内容高本来就是 202px；一旦页面原本依赖 `min-height: 748px` 铺满视口，退出预览丢掉 `min-height` 后就塌成内容自然高度 `365.4px` 且永久不恢复。外层根 `div`（高 `861.5px`）与 stage 祖先 `<section>`（高 `859.5px`）高度全程未变，塌陷只发生在 `stageStyle` / `canvasStyle` 的 `minHeight` 失效。

**Vamis 根因（源码已核实）**：

1. `packages/vamis-editor/src/VamisEditor.vue:907` `<template v-if="!isPreview">` 在进入预览时**卸载整个编辑工作区**（含顶栏、左轨、左右面板、`ScrollArea` 与 `stageRef`），预览分支在 `:1294` `<div v-else class="relative min-w-0 flex-1 bg-background p-4">` 与 `:1295` 浮出按钮 `<Button class="absolute right-6 top-6 z-10" size="sm" variant="outline" @click="togglePreview">退出预览</Button>`。
2. `VamisEditor.vue:103` 定义 `const stageViewportHeight = ref<number | null>(null)`；`canvasStyle`（`:159-169`）在桌面非移动且 `stageViewportHeight != null` 时输出 `minHeight = max(320, stageViewportHeight - 32)px`（780 − 32 = 748），`stageStyle`（`:170-174`）输出 `minHeight = stageViewportHeight px`。
3. `VamisEditor.vue:451-454` `syncStageViewportHeight()`：`const viewport = stageRef.value?.closest('[data-slot="scroll-area-viewport"]')`；进入预览卸载 `stageRef` 后旧 viewport 被移除，触发 ResizeObserver 回调，`stageRef.value` 已为 null → `stageViewportHeight.value` 被写成 `null`。
4. `VamisEditor.vue:456-466` `onMounted` 只在首次挂载时 `syncStageViewportHeight()` 并 `stageResizeObserver.observe(viewport)` **一次**：它观察的是**已被卸载的旧 viewport DOM 节点**；退出预览后 `stageRef` 指向全新 DOM 节点，但代码里**既没有 `watch(isPreview)` 也没有 `watch(stageRef)` 重新同步高度并重绑 observer**（只有 `:470-471` 卸载时的 `disconnect`）。于是 `stageViewportHeight` 永久停在 `null`，后续 window resize 也不会触发那个挂在死节点上的 ResizeObserver 重新指向新 viewport。

**独立顶栏差异（不与高度塌陷混为同一根因）**：Amis 预览态保留外层 48px 顶栏（`#headerBar`），由同一个按钮原地「预览 ↔ 编辑」切换（`packages/amis-editor/examples/Editor.tsx:633-642` `togglePreview` / `handlePreviewChange`、`:778-784` `<div className="header-action-btn">`；`packages/amis-editor-core/src/component/Editor.tsx:658-715` 预览时只隐藏左 panels、`.ae-Header` 面包屑行和右 panels）；Vamis 把顶栏整个 `v-if` 卸载、靠画布右上角新浮出的「退出预览」按钮返回。对应新待办：**`ED-NP0-03`**（退出预览恢复全屏高度、重绑 ResizeObserver）与 **`ED-NP2-01`**（预览保留顶栏，原按钮「预览 ↔ 编辑」切换）。

### 9.4 左轨图标、物料 hover 富提示与悬浮模式图钉

#### 9.4.1 左轨四枚图标与自定义 tooltip（`ED-NP1-01`、`ED-NP2-07`）

**Amis 实测**（`workspace-ui/report.json` `investigationB.amisLeftRail`）：

- 左面板 `.editor-left-panel` 总宽 **309px**（含 1px 边框），左轨 `ul.editorPanel-tabs-header` 宽 **48px**、`padding-top: 20px`；4 个 `li.cxd-Tabs-link.editorPanel-tabs-pane` 各为 **48×48**，`y` 依次为 `68 / 128 / 188 / 248`（间距 pitch = **60px**，即 `height 48 + margin-bottom: 12px`），`textContent` / `innerText` **全为空字符串**（纯图标，无中文小字）。
- 四枚图标 `icon` 属性顺序精确为 **`editor-renderer` → `global-var` → `editor-outline` → `editor-code`**；tooltip 文案通过内层 `span.editor-tab-icon[editor-tooltip]` 提供，依次为 **`组件` / `全局变量` / `大纲` / `代码`**（第 3 枚面板展开后标题是「视图结构」，第 4 枚 tooltip 是「代码」）。
- 视觉：激活项 `li` 背景 **`rgb(238, 243, 254)`**、左边框 **`3px solid rgb(36, 104, 242)`**，激活 `a` 字色 `rgb(36, 104, 242)`；未激活项背景透明、左边框 `0px none`、图标色 `rgb(132, 135, 140)`。SVG viewBox：第 1/3/4 枚为 `0 0 6 6`，第 2 枚 `global-var` 为 **`0 0 1024 1024`**（轨道/节点环绕图形）。
- tooltip 机制：**纯 CSS 气泡**（`packages/amis-editor-core/scss/_tooltip.scss:4` 起 `[editor-tooltip]::after { content: attr(editor-tooltip); ... background: rgba(7, 12, 20, 0.85); }`），非原生 `title`，也非 JS 富浮层。
- 源码位置：`packages/amis-editor-core/src/component/Panel/LeftPanels.tsx:145-176`（`Tabs tabsMode="sidebar" sidePosition="left"`，`Tab title` 为 `panel.title ?? span.editor-tab-icon[editor-tooltip=panel.tooltip]`）；`packages/amis-editor/src/plugin/GlobalVar.tsx:28-41`（`key: 'global-var'`，title 为带 `editor-tooltip="全局变量"` 的 `<Icon icon="global-var" />`）；`packages/amis-editor/src/icons/index.tsx:163`（`import globalVar from './other/global-var.svg'`）与 `:321`（`registerIcon('global-var', globalVar)`）；SVG 文件本体 `packages/amis-editor/src/icons/other/global-var.svg`。

**Vamis 实测与根因**：

- DOM/模板位置：`packages/vamis-editor/src/VamisEditor.vue:908-945`（左轨 `<aside class="... w-12 ... py-2">` 内 4 个 `h-12` 按钮，实测按钮宽 47、高 48，`y` 为 `135.5 / 183.5 / 231.5 / 931`，按钮间距 pitch 48px 而非 60px，激活态 `border-left` 为 `2px` 而非 3px，背景透明）。
  - 第 1 枚（`:916`）`<EditorRendererIcon icon="toolbar/renderer" :size="18" />` + `<span>组件</span>`（`11px` 小字）；第 3 枚（`:936`）`icon="toolbar/outline"` + 「大纲」小字。
  - 第 2 枚（`VamisEditor.vue:926`）写的是 `<EditorRendererIcon icon="url-plugin" :size="18" /><span class="text-[10px] leading-none">全局变量</span>`：**图标选型本身就是错的**——`url-plugin.svg` 是链接链条图标（`palette.ts:152` 用于 `type: 'link'` 物料），不是 Amis `global-var` 环绕轨道图标，且 `packages/vamis-editor/src/icons/` 目录下**根本没有 `global-var.svg`**（124 个 svg 中无 `global-var.svg`、无 `editor-help.svg`）。
  - 调查时第 2 枚 SVG 返回**空串（`svgCount: 0`）**的额外原因（`vamisLeftRail.globalVarRootCause` 已实证）：`packages/vamis-editor/src/renderer-icons.ts:1-3` 用 `import.meta.glob('./icons/**/*.svg', { eager: true })` 打包图标；当时 Vite dev server 进程启动于 `2026-12-24 23:52:32`，而 56 个新增 SVG 的 mtime 为 `2026-12-25T00:39:30 (+08:00)`（晚于 Vite 启动），Vite dev 返回的模块里 `iconModules` **只有 68 个 key，漏了磁盘上已有的 56 个文件（磁盘共 124 个）**，`url-plugin.svg` 正在其中。`EditorRendererIcon.vue:15-29` 仅在 `markup` 非空时渲染 `<span class="vamis-editor-icon" v-html>`，否则输出 `<!--v-if-->`，于是按钮只剩「全局变量」4 个字（40×10px）。**重启 Vite dev server 可刷新 `import.meta.glob` 缓存恢复加载，但重启后 `url-plugin` 仍是错误的链条图标，必须同时换成同源 `global-var.svg`。**
  - 第 4 枚源码（`VamisEditor.vue:939-945`）用 `mt-auto` 钉在屏幕最底部（实测 y=931），内容不是 SVG 而是 `<span class="font-mono text-xs leading-none">&lt;/&gt;</span>` 文本加「源码」二字（「源码」在 47px 宽内折成两行，span 矩形 32×24）；而 Amis 第 4 枚 `editor-code` 是**紧跟第 3 枚大纲下方（y=248）的纯 SVG 图标**，不在底部 `mt-auto`，且 Amis 顶栏没有额外「源码」按钮（Vamis 顶栏 `VamisEditor.vue:1123` 还多一枚「</> 源码」按钮）。

**`vamis-ui` 与 `editor-help` 图标现状（供 `ED-NP1-01`/`ED-NP1-02`/`ED-NP2-07` 复用）**：

- `packages/vamis-editor/src/icons/` 已有 124 个 SVG，但缺 `global-var.svg`、`editor-help.svg`、`editor-fixed.svg` / `editor-no-fixed.svg`；Amis 侧可直接对照复制的源文件：`packages/amis-editor/src/icons/other/global-var.svg`（viewBox `0 0 1024 1024`）与 `packages/amis-editor-core/src/icons/v3/editor-help.svg`（viewBox `0 0 16 16` 问号圆圈，注册于 `amis-editor-core/src/icons/index.tsx:63,98`），以及图钉 SVG（`report-pin-color.json` 已抓 `editor-no-fixed` / `editor-fixed` 完整 path）。注意补入 SVG 后需重启 dev server 或确保 `import.meta.glob` 构建期收录。
- 自定义黑色 tooltip：Amis 用 `editor-tooltip` CSS `::after`（`rgba(7,12,20,0.85)` 黑底白字，即时出现，无原生 title 延迟）；工具条按钮则用 `data-tooltip` + `data-position`（见 §9.7）。Vamis 左轨与工具条目前都是原生 `title`（`VamisEditor.vue:913,923,933,941`、`EditorNodeToolbar.vue:258,274`）。

#### 9.4.2 物料 hover 富提示（`ED-NP1-02`；关联保留项 `ED-P2-02` 窄口径备注）

**Amis 实测与源码**（`workspace-ui/report.json` `investigationC.amis`）：

- 物料卡 `div.ae-RendererList-item` 实测 `112×32`（如「容器」`x=61, y=266.3`），内部为 16×16 `.icon-box` + 78×20 名称 `.ae-RendererInfo` + 右侧 `div.ae-RendererIcon`（内嵌 `16×16` 的 `icon="editor-help"` 问号圆圈 SVG）。平时 `.ae-RendererIcon` 计算 `display: none`；`.icon-box` 自带原生 `title="点击添加「容器」"`（Amis 在图标盒上确有原生添加提示，与帮助富提示是两回事）。
- **文字区 / 卡片中心 hover 不弹富提示**：`hoverTests.amis["容器"]` 与 `["文本框"]` 的 `cardCenterSamples` 在 `200ms / 600ms / 1200ms` 采样**全部为空数组 `[]`**。
- **卡片 hover 只露出右侧帮助图标**：hover 卡片后 `.ae-RendererIcon` 变 `display: flex`，位置在卡片右侧 `x=148`（`16×16`），同时 `.ae-RendererInfo` 名称 `max-width` 从 `80px` 缩到 `64px`（`packages/amis-editor-core/scss/_renderers.scss:208-225`）。
- **只有 hover 右侧 16×16 问号图标才弹右侧白底富提示**：`iconCenterSamples` 在 200/600/1200ms 均命中同一个 `.cxd-Tooltip.cxd-Tooltip--right.ae-RendererThumb.cxd-Tooltip--light`（`mouseEnterDelay: 0`，`<=200ms` 即出现，placement `right`，`offset: [10,0]`，`rootClose: true`）：
  - 容器富提示实测 `rect: {x:180, y:243.8, width:328, height:77}`，白底 `rgb(255,255,255)`、1px 边框 `rgb(242,243,245)`、三层浅阴影；内部 `.ae-Renderer-title`（14px/500 加粗标题「容器」）+ `.ae-Renderer-info` 描述（`<Html>` 渲染「一个简单的容器，可以将多个渲染器放置在一起。」）+ 可点击 `<a target="_blank">详情</a>`（href 为 `store.amisDocHost + item.docLink`）+ 可选 `previewSchema` 实时预览区（`.ae-Renderer-preview` `max-height: 200px; overflow: auto`）。
  - 文本框富提示 `328×129`（含描述与富文本/输入框预览，innerText 含「文本」预览标签）。
- 源码精确位置：`packages/amis-editor-core/src/component/Panel/RenderersPanel.tsx:175-261` —— `TooltipWrapper`（`tooltipClassName="ae-RendererThumb"`，`trigger="hover"`，`placement="right"`，`tooltip={{offset:[10,0], children: ...}}`）**只包住 `:255-257` 行的 `<div className="ae-RendererIcon"><Icon icon="editor-help" /></div>`**，没有包住整张物料卡；`packages/amis/src/renderers/TooltipWrapper.tsx:184-187` 默认 `placement: 'top'` 在此被覆盖为 `'right'`。卡片样式见 `_renderers.scss:245-276`（`max-width: 328px`、`min-height: 70px`、`padding: 5px`）。

**Vamis 现状与复用边界**：

- 模板：`packages/vamis-editor/src/VamisEditor.vue:993-1009` `<button class="vamis-editor-palette-item" :title="item.description || ...">`（实测 114.5×32），内仅 `<EditorRendererIcon :icon="item.pluginIcon || item.icon" :size="16" />` + `<span class="truncate">{{ item.name }}</span>`；实测 `hasRightInfoIcon: false`、`svgCount: 1`。CSS `packages/vamis-editor/src/editor.css:220-254` 只定义 32px 高、图标+文字的样式，hover 仅变蓝边框/文字，无右侧 info 位。
- 实测 hover 物料卡中心 200/600/1200ms `cardCenterSamples` 全为 `[]`（无富提示），仅原生 `title`（容器为「一个简单的容器，可以将多个渲染器放置在一起。」）。
- 数据已具备、无需重造：`description`（`palette-descriptions.ts` `PALETTE_DESCRIPTIONS` 与 `palette.ts` `withPaletteMeta`）、`docLink`（`palette-descriptions.ts:117+` `PALETTE_DOC_LINKS`、`palette.ts:36` 注入 `PaletteItem.docLink`，如 `/components/container` 相对路径，展示时需拼本站文档 host 而非 Amis 外站）、`previewSchema`（`plugin.ts:41,333,442` 已支持透传，物料种子部分以 `snippet` 为主）。
- 浮层原语约束（重要包边界）：`packages/vamis-ui/src/index.ts` 当前**没有导出 `Tooltip` / `Popover` / `HoverCard` / `ColorPicker`**；`reka-ui ^2.6.0` 已是 `@maxid-open/vamis-ui` 的直接依赖（`packages/vamis-ui/package.json:20`），而 **`vamis-editor` 未直接依赖 `reka-ui`**（根 `node_modules` 也未 hoist 给 editor）。因此应在 **`packages/vamis-ui` 基于 `reka-ui` 封装并导出 `HoverCard` 系列原语**（支持指针移入浮层内容点击「详情」链接；纯 Tooltip 面向文本提示、指针移入内容易关闭），再由 `packages/vamis-editor` 从 `@maxid-open/vamis-ui` 引入。`packages/vamis` 的 `VamisTooltipLayer.vue` / `DataTooltipHost.vue` 未从 `vamis` 入口导出且只支持纯文本 tooltip，不适合本场景。`ED-P2-02`（`description`/`docLink` 数据与抽屉卡片链接已齐）保留 `[x]` 但只能声明到数据层，交互层差距归入 `ED-NP1-02`。

#### 9.4.3 左面板「悬浮模式」图钉（`ED-NP2-09`）

来源：`/tmp/editor-v2-audit/extra-spots/report-pin-color.json` 的 `pinButton`（真实鼠标 `page.mouse.click` 两次往返实测）。

- 位置与控件：Amis 左面板头部右侧 `div.editor-panel-btn`（`x=281, y=60, w=16, h=16`），通过 `editor-tooltip` 属性给自定义提示；图标是 `Icon`，未开启时 `icon="editor-no-fixed"`，开启后 `icon="editor-fixed"`。
- 未开启（默认 dock 内嵌）：
  - tooltip 文案 **`开启悬浮模式`**，图标 `editor-no-fixed`；
  - 面板 `.editor-left-panel.width-draggable` 计算 `position: relative`，实测 `rect: {x:0, y:48, w:309, h:952}`；
  - 主画布区 `.ae-Main` `rect: {x:309, y:48, w:1011, h:952}`（右侧属性面板从 x=1320 起宽 280）；无占位元素（`placeholderExists: false`）。
- 第一次真实点击（开启悬浮）：
  - `isFixedStatus` 翻转，面板 class 增加 `fixed-status`（完整 `editor-left-panel width-draggable fixed-status`），计算 `position: fixed`（`top: 0; left: 0`，面板视觉矩形不变仍 `x:0, y:48, w:309, h:952`）；
  - tooltip 变为 **`关闭悬浮模式`**，图标变 `editor-fixed`；
  - DOM 新增占位 `<div class="editor-left-panel-fixed-placeholder">`：`flex: 0 0 48px`、实测 `rect: {x:0, y:48, w:48, h:952}`（**只留 48px 左轨宽度占位**）；
  - 主画布区随之扩为 **`x=48, w=1272`**（宽从 1011 增加 261px），悬浮的 309px 左面板覆盖在画布左侧上方而不是挤占布局。
- 第二次真实点击（关闭悬浮）：恢复 `position: relative`、去掉 `fixed-status`、移除 placeholder，主画布回到 `x=309, w=1011`，tooltip 与图标还原。
- Amis 源码：`packages/amis-editor-core/src/component/Panel/LeftPanels.tsx:34`（state `isFixedStatus` 默认 false）、`:54-58`（`handleFixed`）、`:122-139`（class 拼接 `fixed-status` 与 `.editor-panel-btn` 的 `editor-tooltip` / Icon）、`:185-187`（渲染 `editor-left-panel-fixed-placeholder`）；样式 `packages/amis-editor-core/scss/_leftPanel.scss:18-25`（`.fixed-status -> position: fixed`）、`:27-53`（按钮 16×16 绝对定位 `top:12px right:12px; z-index:100`）、`:244-249`（占位 `flex: 0 0 48px`）。
- Vamis 现状：`packages/vamis-editor/src/VamisEditor.vue:948-950` 左面板 header 只有 `<h2 class="text-sm font-medium">组件</h2>` 文本，**无图钉按钮、全仓库无 `fixed-status` / 「悬浮模式」逻辑**。现有相近能力只有**侧栏整体折叠手柄**（`:1270` `.vamis-editor-panel-collapse--left` `title="收起左侧面板"`，把整个左内容面板收起为 0 宽）和宽度拖拽（`:1102` `.vamis-editor-panel-resize--left`）；侧栏折叠与悬浮模式的区别是：折叠后面板内容消失不可用，而悬浮模式面板保持可见并浮在画布上方、只留 48px 左轨占位。

### 9.5 API「高级设置」弹窗与 Vamis 运行时消费矩阵（`ED-NP0-04`、`ED-NP0-05`）

来源：`panel-dialogs/report.json` 的 `investigationA_api`（源码 `packages/amis-editor/src/renderer/APIControl.tsx`，以下 Amis 行号均指该仓相对路径 `../amis` 下文件）。

#### 9.5.1 Amis「高级设置」弹窗外壳与合并写回

- 入口：接口行右侧齿轮按钮 `<button class="cxd-Button cxd-Button--size-sm cxd-Button--iconOnly ae-ApiControl-setting-button">`，内嵌 `icon-setting` 齿轮 SVG（`APIControl.tsx:501-523` `renderApiDialog`，`type: 'action'`, `actionType: 'dialog'`, `icon: 'setting'`）。
- 弹窗外壳：标题 **`高级设置`**，`size="md"`（`.cxd-Modal--md`，内容盒宽 **800px**；实测 `liveRect` 为 `{x:400, y:60, width:800, height:683}`，带全屏遮罩 `modalOverlayRect`），顶部页签栏 `cxd-Tabs`，3 个页签依次为 **`接口设置` / `HTTP配置` / `提示信息`**（默认激活第 1 个「接口设置」，激活 tab class `cxd-Tabs-link is-active`）。未激活 tab 的表单项以 `display: none` 保留在 DOM 中（采集时已按 `getBoundingClientRect()` 过滤可见项）。`closeOnEsc: true`（实测 Escape 可关）、`closeOnOutside: false`（点遮罩不关闭）；底部按钮从左到右为 **`取消`（`cxd-Button--default`）/ `确认`（`cxd-Button--primary`）**。三页签源码在 `renderApiConfigTabs` `APIControl.tsx:525-963`。
- 合并写回（关键，不能整体覆盖 api 对象）：`handleSubmit` 在 **`APIControl.tsx:315-344`**，用 **`mergeWith` 合并原 `api` 与新表单值**——未在本次表单里编辑的键（如宿主手写的其他配置）保留；特殊处理 `data` / `responseData` / `headers`：当对应新值为 `null` 时**删除该 key**，其余键做深合并。`requestAdaptor` / `adaptor` 关闭开关写空串 `""`，`messages` 未填时实测提交出 `{}`（`cleanWithoutEditorIds` 实测写回样例见下）。
- 实测一次确认写回样例（`initApiWritebackObserved.cleanWithoutEditorIds`，操作：url 填 `/api/mock2/demo-api`、method 点 POST、HTTP 配置开「请求头」填 `X-Test`/`abc`、数据格式停在 JSON、开 `silent`、适配器开过又关、提示信息未填）：

```json
{
  "url": "/api/mock2/demo-api",
  "method": "post",
  "requestAdaptor": "",
  "adaptor": "",
  "messages": {},
  "dataType": "json",
  "silent": true,
  "headers": { "X-Test": "abc" }
}
```

注意细节：Amis 编辑器 `store` 里的节点对象会自动附加内部跟踪字段 `$$id`（`messages`、`headers` 对象内部也有各自 `$$id`），这不是业务键；method 写成**小写 `"post"`**；`requestAdaptor: ""` 与 `adaptor: ""` 作为空默认值随提交带上（运行时对空串自动跳过）；点「确认」关闭弹窗后触发了一次 Page 初始化接口请求。Page 面板入口是 `packages/amis-editor/src/plugin/Page.tsx:271-279` `getSchemaTpl('apiControl', { name: 'initApi', mode: 'row', label: tipedLabel('初始化接口', ...) })`。

#### 9.5.2 「接口设置」页签字段明细（`APIControl.tsx:545-699`）

| Schema 键（`name`） | 行 label | 控件类型（DOM/源码） | 默认值与按钮组选项 | 写回格式 / pipeIn·pipeOut | 说明与描述文案 | 源码行号 |
|---------------------|----------|---------------------|--------------------|---------------------------|----------------|----------|
| `method` | 发送方式 | `button-group-select` 按钮组（默认 size，5 枚并排按钮） | 未配置时默认激活 **GET**（`value: 'get'`，`:548`）；选项 label/value 为 `GET/get`、`POST/post`、`PUT/put`、`PATCH/patch`、`DELETE/delete` | 小写字符串（实测点 POST 写 `"post"`） | 激活按钮 `cxd-Button--primary cxd-ButtonGroup-button--active`，正常背景 `rgb(36,104,242)`（hover 后实测 `rgb(84,144,255)`） | `APIControl.tsx:545-573` |
| `url` | 接口地址 | `input-text`（`size: 'lg'`，必填） | 空串 `""`，placeholder **`http://`**；label 前渲染红星 `<span class="cxd-Form-star">*</span>`，`form-item` 带 `is-required` | 字符串（支持 `${}` 模板） | 空值时输入框右侧无图标，填写后 TextControl 自带清除 × | `APIControl.tsx:574-582` |
| `sendOn` | 发送条件 | `input-text` | 空串，placeholder **`如：this.type == "123"`** | 表达式字符串 | 下方 description：**「用表达式来设置该请求的发送条件」** | `APIControl.tsx:584-591` |
| `dataType` | 数据格式 | `button-group-select`（`size: "sm"`） | **`APIControl.tsx:594-614` 无 `value` 默认值：初始 `api.dataType` 为空时三个按钮均不选中**（实测初始态 `active` 全 false） | 选项 `JSON/json`、`FormData/form-data`、`Form/form`；写小写 `"json"` / `"form-data"` / `"form"` | description 模板随选中实时变化：`发送体格式为：<MIME>，当发送内容中存在文件时会自动使用 form-data 格式。`（json→`application/json`，form-data→`multipart/form-data`，form→`application/x-www-form-urlencoded`，空→空串）；切换只改按钮态与 MIME 描述，不增删其他字段 | `APIControl.tsx:594-614` |
| `silent` | 静默请求 | `switch` | 关（`false`） | `true` / `false`（或布尔真值） | 无下方 description；说明在 label 问号 tip：**「是否静默发送请求，屏蔽报错提示」** | `APIControl.tsx:615-628` |
| `cache` | 是否设置缓存 | `switch` + 开启后展开的 `input-number`（第二项 label 为空、name 同为 `cache`） | 关（`false`）；开启后数字框默认 **`3000`** | pipeIn `!!value`；pipeOut `value ? 3000 : undefined`（即开写 **`3000`** 数字、关**删除键**）；数字框 **`min: 0`、`step: 500`** | 数字框下方 description：**「设置该请求缓存有效时间，单位 ms」** | `APIControl.tsx:629-649` |
| `responseType` | 文件下载 | `switch` | 关（`false`） | pipeIn `value === "blob"`；pipeOut `value ? "blob" : undefined`（开写 **`"blob"`** 字符串、关删键） | description：**「当接口为二进制文件下载时请勾选，否则会文件乱码。」** | `APIControl.tsx:650-659` |
| `replaceData` | 数据替换 | `switch` | 关（`false`） | `boolean` | description：**「默认数据为追加方式，开启后完全替换当前数据」** | `APIControl.tsx:660-666` |

条件显隐子组（默认隐藏，且 Vamis 不建议放进 `initApi` api 对象内，见 §9.5.5）：`interval`（`input-number`，`visibleOn: typeof this.interval === "number"`，`step: 500`，description「定时刷新间隔，单位 ms」）、`silentPolling`（「静默刷新」`switch`，`visibleOn: !!data.interval`）、`stopAutoRefreshWhen`（「定时刷新停止」`input-text`，`visibleOn: !!data.interval`，placeholder「停止定时刷新检测表达式」）——源码 `APIControl.tsx:668-699`。

#### 9.5.3 「HTTP配置」页签字段明细（`APIControl.tsx:705-931`）

该页签实测由 5 个主行组成（开关开启后各自展开子控件；实测开启 `headers` + 填 `X-Test`/`abc` 后 DOM 顺序为 headers 开关行 → headers combo 行 → `key`/`value` 行 → `data` 开关行 → `requestAdaptor` → `responseData` → `adaptor`）：

| Schema 键（`name`） | 行 label | 控件形态 | pipeIn / pipeOut（Schema 写回格式） | 展开子控件与细节 | 源码位置 |
|---------------------|----------|----------|-------------------------------------|------------------|----------|
| `headers` | 请求头 | `switch` + 开启后展开 `combo`（`name="headers"`, `multiple: true`） | 开关 pipeIn `!!value`、pipeOut `value ? {"": ""} : null`（关写 `null` 触发 `handleSubmit` 删键）；combo `pipeOut` 把 `[{key, value}]` 转成**普通对象** `{ [key]: parsedValue }`，**value 会尝试 `JSON.parse(value)`**（成功则写成数字/布尔/对象等类型，失败保留原字符串） | 行 Key 列 `input[name="key"]`（required、unique，带预设自动补全选项 `Content-Encoding`、`Content-Type`），Value 列 `input[name="value"]`（placeholder `Value`），带「新增」按钮（`cxd-Combo-addBtn`）可增删行。实测填 `X-Test`/`abc` 后表单内对象为 `{"X-Test":"abc"}`。label 提示含 `headers` 说明。 | `APIControl.tsx:705-784` |
| `data` | 发送数据 | `switch` + 开启后展开 `combo`（`name="data"`, `multiple: true`, `renderLabel: false`） | 开关 pipeIn `!!value`、pipeOut `value ? {"&": "$$"} : null`（开默认带一行 **`{"&": "$$"}`** 保留默认数据，关写 `null`）；最终落库为**对象映射** `{ [key]: valueTpl }` | Key 为 `input[name="key"]`（placeholder `Key`，required unique），Value 为 `DataPickerControl`（placeholder `Value`）；下方大段 help-block 说明白名单语义与 `__undefined` 删除字段：「当没开启数据映射时…开启后白名单模式…如：`{"a": "${a}", "b": 2}`…先添加 Key 为 `&` Value 为 `$$`…当值为 `__undefined` 时表示删除对应字段」。 | `APIControl.tsx:785-856` |
| `requestAdaptor` | 发送适配器 | `ae-apiAdaptorControl` 自定义控件（`.ae-ApiAdaptorControl`）：行内开关（内部字段 `name="__editorSwitch_requestAdaptor"`）+ 右侧 `editor-help` 问号提示 + 开启后展开 **`ae-functionEditorControl` 代码编辑器** | 开关 on：写入 **`defaultCode`**（未配 `defaultCode` 则写 `value \|\| ""`）并展开代码编辑器；开关 off：写入**空字符串 `""`** | 代码编辑器 `params: ['api', 'context']`（源码标注参数 `api, context`），`editorDesc`：**「必须将修改好的 api 对象 return 出去。」** 子开关名是编辑器内部键 `__editorSwitch_requestAdaptor`，不是落库键。 | `APIControl.tsx:857`、`APIAdaptorControl.tsx:135-185, 374-399` |
| `responseData` | 返回数据 | `switch` + 开启后展开 `combo`（`name="responseData"`, `multiple: true`） | 开关 pipeIn `!!value`、pipeOut `value ? {"&": "$$"} : null`；combo pipeOut 同 headers：转普通对象并对 value 尝试 `JSON.parse` | 展开行 Key 与 Value 均为普通 `input-text`（placeholder `Key` / `Value`，与 `data` 的 DataPickerControl 不同），附说明文案。 | `APIControl.tsx:859-928` |
| `adaptor` | 返回适配器 | `ae-apiAdaptorControl`（同 `requestAdaptor` 结构，内部开关 `__editorSwitch_adaptor`） | 开写 `defaultCode` 或 `value \|\| ""`，关写 `""` | 代码编辑器 `params` 为 `payload, response, api, context`（与 Vamis `runResponseAdaptor` 参数签名一致，见 §9.5.5） | `APIControl.tsx:929-931`、`APIAdaptorControl.tsx:401-434` |

#### 9.5.4 「提示信息」页签字段明细（`APIControl.tsx:935-958`）

- 外层行 label：**「默认提示文案」**，`amis-name="messages"`，控件是 **`combo`**（`mode: 'normal'`, `multiLine: true`），写回 Schema 的键是 **`messages`** 对象。
- 内部两个纵向 `input-text`（默认均为空字符串/未填写，placeholder 空）：
  - label **「请求成功」**，`name="success"` → 写 **`messages.success`**；
  - label **「请求失败」**，`name="failed"` → 写 **`messages.failed`**。
- 源码 key 就是 **`success` / `failed`**（**不是** `fetchSuccess` / `fetchFailed`）。实测未填提示信息直接提交时得到 `messages: {}`（干净对象版本为空对象）。

#### 9.5.5 Vamis 弹窗现状与运行时消费矩阵（精确到文件:行号）

**Vamis `ApiConfigControl.vue` 弹窗现状**（`packages/vamis-editor/src/ApiConfigControl.vue`）：

- 接入入口：`packages/vamis-editor/src/panel-special-controls.ts:16-29` `apiConfigField()` 生成 `{ type: 'api-config-control', name, label, panelCustomControl: true }`，`:33-41` `registerRenderer` 注册渲染器 `ApiConfigControl.vue`。接入位置：Page `initApi`（`packages/vamis-editor/src/builtins.ts:204`）、Form 4 个接口字段 `initApi/api/initAsyncApi/asyncApi`（`packages/vamis-editor/src/panel-metadata.ts:289-292`）、CRUD 3 个接口字段（`panel-metadata.ts:417-420` `api/quickSaveApi/quickSaveItemApi`）。改这一个文件会同时影响所有入口。
- 面板行 DOM：`[data-panel-control="api-config-control"][data-name="initApi"]`，左侧 URL `<input data-field="url" placeholder="http://">` + 右侧 `button[aria-label="配置接口"]`。
- 弹窗外壳：使用 `vamis-ui` 的 Dialog（reka-ui），标题 **`接口配置`**（`ApiConfigControl.vue:210`），实测 `rect: {x:512, y:60, width:576, height:538}`（`max-w-xl` 576px），**无页签（`hasTabs: false`）**，只有纵向 5 个字段：「接口地址」input、「请求方法」**原生 `<select>`**（`ApiConfigControl.vue:230-233` 仅 `get`/`post`/`put`/`delete` 四个 `<option>`，**缺 `PATCH`**）、「请求参数 data」「请求头 headers」「URL参数 qs」三个 JSON `<textarea>`。底部按钮 **`取消` / `确定`**（另有右上角关闭 ×）。ESC 关闭正常，焦点圈定在弹窗内循环正常（连按 12 次 Tab 均在 `[role="dialog"]` 内）。
- 确认逻辑 `confirmDialog()`（`ApiConfigControl.vue:138-159`）：
  - 校验三个 textarea 必须是合法 JSON 对象，非法时行内红字提示、不关闭、不写 Schema（这点是好的，需保留）；
  - 当 `method === 'get'` 且 `data`/`headers`/`qs` 三个 JSON 都为空时，把字段值写成**纯字符串 url**（`:147-148`）；否则写 **`const obj = { url, method }` 再附 `data?`/`headers?`/`qs?`（`:150-154`）整体覆盖 `initApi` 对象**，**完全没有读取/合并 `props` 里原有的 `initApi` 其他键**——原先手写的 `sendOn`、`cache`、`responseType`、`replaceData`、`requestAdaptor`、`adaptor`、`silent`、`messages` 等只要不在弹窗里，点一次「确定」全部丢失！
  - **`qs` 是死键 bug**：`:101` 读 `obj.qs` 回显、`:153` 写 `obj.qs = qsResult.value`，但 Vamis 运行时 `packages/vamis-core/src/utils/api.ts` **从不读取 `api.qs`**——`:471-475` 只消费 **`api.query`**，GET 请求在 `api.ts:495-516` 把 `built.data` 合并进 `built.query` 后 `appendQuery` 到 URL。因此弹窗里配的「URL参数 qs」保存进了 schema，发请求时完全不生效。

**`investigationA_api.vamisRuntimeApiMatrix` 完整 16 行整理表**（行顺序与 JSON 一致；「initApi 生效」列对应 JSON 的 `vamisEffectiveForPageInitApi`）：

| Amis 字段（Amis 源码位置） | Vamis 是否消费 | Page `initApi` 直接生效 | Schema 值形态 | Vamis 消费位置（源码证据） | 条件限制与暴露进弹窗前的前置条件 |
|------------------------------|----------------|------------------------|---------------|----------------------------|----------------------------------|
| `url`（`APIControl.tsx:575-582`） | ✅ 是 | ✅ 是 | `string`（支持 `${}` 模板） | `packages/vamis-core/src/utils/api.ts:321-331`（`normalizeApi` `filterTpl(api.url)`）、`:295-309`（`isEffectiveApi` 要求非空 url） | 直接支持；另支持字符串简写 `"post:/api/..."`（`api.ts:205-206, 314-320`）。可直接暴露必填 `url` 输入。 |
| `method`（`:545-573`） | ✅ 是 | ✅ 是 | 小写 `string`：`get`/`post`/`put`/`patch`/`delete`（另支持 `jsonp`/`js`） | `packages/vamis-core/src/types.ts:99`；`api.ts:327, 477, 691` | Vamis 支持 `patch`，但现有弹窗原生 select 漏了 `<option value="patch">`；改为五档按钮组写小写即可直接生效。 |
| `sendOn`（`:584-591`） | ✅ 是 | ✅ 是 | 表达式 `string` | `types.ts:106`；`api.ts:305` `if (typeof api.sendOn === "string" && !evalExpression(api.sendOn, data)) return false` | `packages/vamis/src/renderers/Page.vue:270-271` 在 initial 时调 `isEffectiveApi(initApi, ..., initFetch, initFetchOn)`，`initApi.sendOn` 直接生效。可直接暴露。 |
| `dataType`（`:594-614`） | ✅ 是 | ✅ 是 | `"json"` / `"form"` / `"form-data"` | `types.ts:104`；`api.ts:700-710` `defaultFetcher` + `api.ts:267-290` `toFormBody` | 仅非 GET/HEAD 请求体使用（`api.ts:692, 699`），GET 走 query 拼接；未写时默认按有无 File 选 `form-data` 或 `json`。三档与 Amis 完全对齐；弹窗需允许「不强制选中」（删键）状态。 |
| `silent`（`:615-628`） | ⚠️ 部分（按消费者区分） | ❌ **否** | `boolean` | `types.ts:114`；动作 ajax 在 `packages/vamis-core/src/actions/run.ts:858-860, 894-903` 消费 `api.silent` 屏蔽成功/失败 toast | **Page `initApi` 未消费**：`Page.vue:274, 297-310, 377` 只看 `options.silent`（轮询时取 `schema.silentPolling`，`Page.vue:263`），未读 `initApi.silent`。**弹窗暴露前置条件**：在 `Page.vue` `fetchInit` 把 `options.silent \|\| initApi.silent === true` 同时用于错误 `env.notify` 与 `silentLoading`（`:275, 294, 312`），并补单测，否则是假开关。 |
| `cache`（`:629-649`） | ✅ 是 | ✅ 是 | `number`（缓存毫秒数，`>0` 生效） | `types.ts:107`；`api.ts:558-565`（内存 `apiCache` Map，按 `expires` 命中直接返回结果） | 与 Amis 开关 pipeOut（开 `3000`、关 `undefined`）天然匹配，可直接做开关 + 时长数字框（min 0, step 500）。 |
| `responseType`（`:650-659`） | ✅ 是 | ✅ 是 | `"blob"` / `"text"`（下载对应 `"blob"`） | `types.ts:105`；`api.ts:712-719`（`responseType === "blob"` 走 `response.blob()` 并解析 `Content-Disposition` 文件名 + `api.downloadFileName`）、`:723`（text） | 开关 pipeOut `"blob"` / `undefined` 可直接被 `defaultFetcher` 消费。可直接暴露。 |
| `replaceData`（`:660-666`） | ✅ 是 | ✅ 是 | `boolean` | `types.ts:111`；`api.ts:616`（`ApiResult.replaceData`）、`api.ts:440-448` `mergeApiData`；`Page.vue:283` `scope.value?.merge(result.data, result.replaceData ? "override" : "merge")` | Page `initApi` 直接消费，开启后覆盖当前数据域而非合并。可直接暴露。 |
| `headers`（`:705-784`） | ✅ 是 | ✅ 是 | **普通对象** `{ [key: string]: any }`（**不是** `[{key,value}]` 数组） | `types.ts:103` `headers?: Record<string, string>`；`api.ts:330`（`dataMapping` 支持模板变量）与 `api.ts:695` `headers: { ...(api.headers \|\| {}) }` | Amis 弹窗 combo 中间态是 `{key,value}[]` 数组，落库前必须经 pipeOut 转成对象；若 key-value 编辑器中间态是数组，落库/回显须做双向转换，不可直接把数组落进 schema。 |
| `data`（`:785-856`） | ✅ 是 | ✅ 是 | 对象映射 `{ [key]: tpl }`，支持 `"&": "$$"` 合并默认数据 | `api.ts:211-213` `hasCustomData`（`!!api.data`）、`api.ts:476-477` `dataMapping(built.data, ...)`；`packages/vamis-core/src/utils/data-mapping.ts:35, 67-86` 支持 `&` 与 `$$` | `hasCustomData` 只看 `api.data` 非空后整体走 `dataMapping`：配 `{"&":"$$"}` 时与 Amis 默认合并行为一致；不配 `&` 时只发白名单字段。Key-Value 编辑后必须写成对象。 |
| `requestAdaptor`（`:857`、`APIAdaptorControl.tsx:374-399`） | ✅ 是 | ✅ 是 | 函数字符串（或函数） | `types.ts:108`；`api.ts:60-73` `runRequestAdaptor`、`api.ts:519` 调用 | **必须满足 `env.trusted === true` 才执行字符串函数体**（`api.ts:68`）；参数名 `["api", "context"]`、调用传 `(api, ctx.data)`（`api.ts:69`），约定 `return api`。Amis 开关 off 写 `""`，Vamis 对空串自动跳过（`api.ts:66` `if (!adaptor)`）。弹窗须提示 trusted 限制并补预览/非 trusted 降级说明。 |
| `responseData`（`:859-928`） | ✅ 是 | ✅ 是 | 对象映射 `PlainObject` | `types.ts:110`；`api.ts:604-610` `dataMapping(api.responseData, createObject({ api }, normalizeApiResponseData(payload.data)), api.convertKeyToPath)` | 运行时已支持；开关 pipeOut `{"&":"$$"}`，写回时转对象。 |
| `adaptor`（`:929-931`、`APIAdaptorControl.tsx:401-434`） | ✅ 是 | ✅ 是 | 函数字符串（或函数） | `types.ts:109`；`api.ts:75-90` `runResponseAdaptor`（args `["payload", "response", "api", "context"]`）、`api.ts:602` | 同样要求 **`env.trusted === true`** 才执行字符串函数体（`api.ts:85`）；参数变量名需与编辑器提示一致（含 `payload`/`response`/`api`/`context`）。 |
| `messages`（`:935-958`： `messages.success` / `messages.failed`） | ⚠️ 部分（按消费者区分） | ❌ **否** | `{ success?: string; failed?: string }` | `types.ts:122`；`api.ts:620-625` `apiMessage` 与 `api.ts:641-672` `resolveActionMessage`（`api?.messages?.[kind]`，kind 为 `"success"`/`"failed"`，支持模板 `filterTpl`）供 ajax / CRUD / 表单等动作使用 | **Page `initApi` 未消费**：`Page.vue:297-312` 失败提示直接写死 `payload.msg \|\| "初始化失败"`，成功也不读 `messages.success`（未调 `resolveActionMessage`）。字段名与 Vamis 结构一致；**弹窗暴露前置条件**：在 `Page.vue` `fetchInit` 改用 `resolveActionMessage` / `apiMessage` 解析 `messages.success`/`messages.failed`（注意 `messages: {}` 空对象不应误弹空文案）并补单测。 |
| `interval` / `silentPolling` / `stopAutoRefreshWhen`（`:668-699`） | ❌ 在 api 对象内不消费 | ❌ 否 | `api.interval` number / `api.silentPolling` boolean / `api.stopAutoRefreshWhen` string | `packages/vamis/src/renderers/Page.vue:256-264` 读取的是 **`props.schema.interval`**、**`props.schema.stopAutoRefreshWhen`**、**`props.schema.silentPolling`**（**Page 顶层 schema 字段**），而不是 `initApi.interval` 等 api 内字段 | Amis 弹窗内这组字段默认也隐藏（`interval` `visibleOn` 要求 `typeof this.interval === "number"`）。**本次不放进 Page `initApi` 弹窗**，避免写出运行时读不到的假键；Page 定时刷新应在 Page 面板顶层对应字段维护。 |
| `qs`（Vamis 现有弹窗自造字段，Amis `APIControl` 无此字段） | ❌ 否（死键） | ❌ 否 | 对象 | 全 `packages/vamis-core/src/utils/api.ts` 无 `api.qs` 读取；`:471-475` 只消费 **`api.query`**，GET 由 `api.ts:495-516` 把 `built.data` 合并进 `built.query` 并 `appendQuery` 到 url | **必须去掉 `qs` 死键**；如需 URL 查询参数能力应改绑 **`query`**（`api.ts:471-475` 消费的 query 对象/映射），并同步核对 `normalizeApi` 与 GET `data`/`query` 合并逻辑及旧 `qs` 数据迁移提示。 |

补充执行要点（`ED-NP0-04` / `ED-NP0-05` 边界）：
- `ED-NP0-04` 负责外壳（标题「高级设置」、800px 宽、三页签骨架「接口设置 / HTTP配置 / 提示信息」、底部「取消 / 确认」、`closeOnEsc: true` 且对齐 `closeOnOutside` 语义）、「接口设置」页签 8 个字段、合并写回工具（以原 `api` 对象为基础深合并，允许显式删除键）和修掉 `qs`（改 `query` 或移除）及补 `PATCH`。
- `ED-NP0-05` 负责「HTTP配置」5 项（`headers`/`data`/`responseData` 数组中间态与对象落库的 `pipeIn`/`pipeOut`、value `JSON.parse` 容错、`{"&":"$$"}` 默认值、requestAdaptor/adaptor 代码编辑器与空串关闭语义）、「提示信息」`messages.success`/`messages.failed`、适配器 `env.trusted` 提示，以及 **`Page.vue` `fetchInit` 对 `initApi.silent` 与 `initApi.messages` 的运行时消费补齐 + 单测**（在补齐前不要在弹窗把 `silent`/`messages` 当已对 `initApi` 生效交付）。

### 9.6 remark「控件提示」开关与高级设置、表单项双提示（`ED-NP0-06`、`ED-NP0-07`）

来源：`panel-dialogs/report.json` 的 `investigationB_remark`。源码基准：`BaseControl.ts` 指 `../amis/packages/amis-editor/src/component/BaseControl.ts`，`SwitchMoreControl.tsx` 指 `../amis/packages/amis-editor/src/renderer/SwitchMoreControl.tsx`。

#### 9.6.1 Amis 行控件 `ae-switch-more` 开关与「设置」入口

- 开关绑定的是 **`remark` 键本身**（`name: "remark"`, `bulk: false`, `formType: "dialog"`），不是 `remark.show` 也不是独立布尔字段（`BaseControl.ts:390-512` `remarkTpl()` 返回 `type: "ae-switch-more"`）。
- 勾选判定条件（`SwitchMoreControl.tsx:137-139`）：`data[name] != null && data[name] !== false`（即 `remark` 非 null 且不为 false 即视为开，对象 `{}` 也算开）。
- 开启时默认值（`SwitchMoreControl.tsx:259-275` `getInitTureValue()` 浅拷贝 `defaultData`；`BaseControl.ts:405-410` 定义）：
  ```json
  { "icon": "fa fa-question-circle", "trigger": ["hover"], "className": "Remark--warning", "placement": "top" }
  ```
- 关闭时（`handleSwitchChange` `SwitchMoreControl.tsx:189-238`）：`remark` 键从 Schema **整个删除**（写 `undefined`，实测 `hasRemark: false`）。开关变更经 form `pipeOut` 有防抖延迟，实测点击后约 **500–1000ms** 落盘到 `editorStore`（自动化断言需等待同步完成，勿在点击后立刻读）。
- 「设置」入口（`SwitchMoreControl.tsx:431-446` `renderDialogMore` / `:315-317` `if (!form || !checked || disabled) return null`、`:495-520` `render`；SubForm 点击逻辑 `packages/amis/src/renderers/Form/InputSubForm.tsx:142-151` `defaultLabel`、`:545-585` `editSingle`）：
  - **仅在开关开启（`checked === true`）时渲染** `.ae-SwitchMore-actions`；关闭时**直接不渲染消失**（不是 disabled 置灰），只剩开关。
  - 「设置」可点击元素是 `<div class="cxd-SubForm-value">`（不是 `<button>`，onClick 挂在 div 的 `editSingle`），内部文本 `<span class="cxd-SubForm-valueLabel">设置</span>` + 铅笔小图标（`icon-pencil`），带 `data-tooltip="编辑详情"`、`data-position="bottom"`，与右侧 switch 之间有 `<hr>` 分隔。
  - 已知实测怪癖（如实记录，复现断言需注意）：预置 `remark` 对象再 `setSchema` 首次加载时，`SwitchMore` 内部 `initState` 时机问题一度让开关初始渲染为未勾选，交互一次后正常显示「设置」。
  - 实测副作用（`meta.notes` 与 row 源码链记录）：若 Page schema 初始未显式写 `regions` 数组，切换 `remark` 开关触发表单 `pipeOut` 后 `schema.regions` 变成了 `["body"]`（导致 Page 标题栏区域临时不渲染，`schema.title` 字符串仍在）；预先写 `regions: ["header", "body"]` 时不受影响。`ED-NP0-06` 写测试或修 `pipeOut` 时应覆盖「不意外改写 `regions`」断言。

#### 9.6.2 Amis「设置」弹窗字段与写回

- 弹窗标题：直接取 `this.props.label`（`SwitchMoreControl.tsx:440` `form.title = this.props.label`）——因为 label 是 `tipedLabel(...)` React 节点，header 内渲染 `<div class="cxd-TooltipWrapper">…控件提示…</div>` 而没有 `.cxd-Modal-title` 类，header `textContent` 精确为 **`控件提示`**（`remark`）或 **`标题提示`**（`labelRemark`）。
- 尺寸与布局：`size: "md"`（宽 **800px**，实测 `liveRect` `{x:400, y:60, width:800, height:388}`）；两列 Grid（`.cxd-Grid.pt-4.right-panel-pop`，两列各 `md: 6`）：**左列「提示标题 + 内容」，右列「弹出位置 + 图标 + CSS 类名 + 触发方式 (+ 条件 rootClose)」**（`BaseControl.ts:420-509`）。底部按钮：**`取消` / `确认`**。实测弹窗点「确认」写回干净样例（`remarkWriteback.afterDialogConfirmClean`）：

```json
{ "icon": "fa fa-question-circle", "trigger": ["hover"], "className": "Remark--warning", "placement": "right", "title": "提示A", "content": "内容B" }
```

（操作路径：开开关 → 点「设置」→ `title` 填「提示A」、`content` 填「内容B」、`placement` 点「右」→ 点「确认」；再关掉开关后 `schema.remark` 整个被删除。）

| 字段（写回 `remark.<key>` 或 `labelRemark.<key>`） | label | 控件类型 | 默认值 | 选项 / placeholder / 条件与转换规则 | 源码位置 |
|----------------------------------------------------|-------|----------|--------|---------------------------------------|----------|
| `title` | 提示标题 | `input-text` | `""` | placeholder **`请输入提示标题`**；非必填；写字符串 `remark.title` | `BaseControl.ts:428-433` |
| `content` | 内容 | `textarea`（实测行高约 67px） | `""` | 无 placeholder；写字符串 `remark.content`（支持模板内容） | `BaseControl.ts:434-438` |
| `placement` | 弹出位置 | `button-group-select`（`size: "md"`） | `top`（默认选中「上」，蓝色 `cxd-Button--primary`） | 四档：`上/top`、`下/bottom`、`左/left`、`右/right`；写 `remark.placement` | `BaseControl.ts:444-468` |
| `icon` | 图标 | `icon-picker`（`getSchemaTpl("icon")`，`.cxd-IconPickerControl`） | `fa fa-question-circle` | 框内显示 `<i class="fa fa-question-circle">` + 文本 `fa fa-question-circle`，可清除（`clearable: true`）；点击在下方内联展开常用图标宫格（非全屏对话框），也可输入搜索；写字符串 `remark.icon` | `BaseControl.ts:469`、`packages/amis-editor/src/tpl/common.tsx:441-449` |
| `className` | CSS 类名 | **`input-text` 普通文本输入框（不是 select 下拉）** | **`Remark--warning`** | 实测 DOM 为 `<input type="text" name="className" value="Remark--warning">`，无下拉选项；label 带问号提示（tooltip 含样式说明外链）；作者可填任意类名；写 `remark.className` | `BaseControl.ts:470-477` |
| `trigger` | 触发方式 | `select`（`multiple: true` 多选标签 `.cxd-Select--multi`） | `["hover"]`（显示单个可删除标签「鼠标悬停」） | 完整选项仅 2 项：**`鼠标悬停` (`hover`)**、**`点击` (`click`)**；pipeIn 数组 `join(",")` 成逗号串，pipeOut 非空串 `split(",")` 成数组、空值兜底 `["hover"]`；写 `remark.trigger`（字符串数组）。label 提示「浮层触发方式默认值为鼠标悬停」。 | `BaseControl.ts:478-497` |
| `rootClose` | 点击空白关闭 | `switch`（`mode: "row"`） | 未设置（运行时默认行为见下） | **条件显示** `visibleOn: ~this.trigger.indexOf("click")`——即 **`trigger` 数组包含 `click` 时显示**，仅 `hover` 时隐藏。注：实测脚本打开下拉多选时因 pipeIn/pipeOut 转换未成功把「点击」标签保留进 DOM，故该项以源码 `BaseControl.ts:498-505` 为准确认规则，现场 DOM count 为 0（已如实记录，不作假截图断言）。 | `BaseControl.ts:498-505` |

#### 9.6.3 分布范围与 Amis 运行时消费（决定 `labelRemark` vs `remark` 落点）

- 面板分布（`investigationB_remark.amis.applicability` 实测）：
  - **Page**：只有 `remark`（行 label 实测为 **「控件提示」**）。原因：`packages/amis-editor/src/plugin/Page.tsx:201-205` 传的是 `getSchemaTpl('remark', { label: '标题提示', hiddenOn: ... })`，但 `packages/amis-editor/src/tpl/remark.tsx:4-11` 的 `setSchemaTpl("remark", () => remarkTpl({ name: "remark", label: "控件提示", ... }))` **回调忽略 patch 参数**（`amis-editor-core/src/tpl.tsx:11-26` 对函数直接 `tpl(patch)` 语义被此处闭包忽略），所以 label 固定为「控件提示」。
  - **Form（`type: "form"`）**：属性面板**既没有 `remark` 也没有 `labelRemark`**（实测 `formHints: []`；`plugin/Form/Form.tsx` 未引用这两个 `getSchemaTpl`）。不要给 Form 本体面板误加。
  - **`input-text` 等表单项**：在「属性」tab 同时有两行 **`labelRemark`（label「标题提示」）** 和 **`remark`（label「控件提示」）**（`inputHints_属性` 实测两条都在，class 均 `ae-switch-more-flex`；「外观」tab `inputHints_外观` 均为 `[]`）。两者弹窗字段、默认值、布局完全相同，仅弹窗标题/行 label 不同（`labelRemark` 弹窗标题是「标题提示」，写 `schema.labelRemark`；`remark` 弹窗标题是「控件提示」，写 `schema.remark`）。来源：`BaseControl.ts:231-232` 通用表单项配置同时插入两者，另有 `InputText.tsx:398-399`、`Item.tsx:147`、`Select.tsx:256` 等约 30 个表单类 plugin 复用 `getSchemaTpl("remark")`；`labelRemark` 模板注册在 `tpl/remark.tsx:13-19`。
- Amis 运行时为何平铺 `title` 能显示：`packages/amis/src/renderers/Page.tsx:890-895` 把 Page 的 `remark` 对象整体塞进子 `remark` 组件的 **`tooltip` 属性**里：`{ type: "remark", tooltip: remark, placement: remarkPlacement || "bottom" }`；随后 `packages/amis/src/renderers/Remark.tsx:131-159` 调 `filterContents(tooltip || content, data)`（`:37-45`）提取 `{ title, content }` 交给内部 `TooltipWrapper` 的 `tooltip`，同时 `icon` 取 `tooltip?.icon ?? icon`、`className` 取 `tooltip?.className || className || "Remark--warning"`、`placement` 取 `tooltip?.placement || placement`、`trigger` 取 `tooltip?.trigger || trigger`（defaultProps `["hover", "focus"]`）。因此 Amis 落库结构就是**平铺 `{ title, content, placement, icon, ... }`**，不需要作者写成嵌套 `tooltip`；注意 Amis 编辑器画布内 `.cxd-Remark` 受编辑器选中遮罩/指针事件拦截，鼠标悬停不弹预览浮层（实测 body 无 tooltip 节点），验证运行时浮层需在非编辑态/关闭编辑遮罩环境测。

#### 9.6.4 Vamis 现状与运行时矩阵实测（`vamisEditorAndRuntime`）

- 面板现状：`packages/vamis-editor/src/builtins.ts:158-163` 的 `pagePanel()` 把 `remark` 写成了普通文本输入 `{ type: 'input-text', name: 'remark', label: '控件提示', hiddenOn: '!title || (regions && !ARRAYINCLUDES(regions, \'header\'))' }`。实测行内只有 `<input type="text" name="remark">`，**无开关、无「设置」按钮**；键盘输入「简单提示」直接把 `schema.remark` 写成**字符串 `"简单提示"`**。全 `packages/vamis-editor` 非测试源码里**没有 `labelRemark` 面板字段**（只有 Page 的 `remark` 与 `palette.ts:182` 物料「备注」`type: "remark"` 展示组件 `packages/vamis/src/renderers/rest/Remark.vue`，后者是独立组件不是表单项属性）。
- 运行时消费矩阵（`remark.runtimeMatrix` 12 项实测汇总）：

| 键 / 能力 | Vamis 是否支持 | 实测行为与限制 | 源码位置（已复核行号） |
|-----------|----------------|----------------|------------------------|
| 字符串简写 `remark: "文本"` | ✅ | Page 转成 `{ type: "remark", content: remark, placement }`；FormItem `labelRemark: "文本"` 转成 `{ type: "remark", content: raw }`（默认 placement top） | `packages/vamis/src/renderers/Page.vue:183-184`；`packages/vamis/src/renderers/FormItem.vue:305` |
| `content` 正文 | ✅ | 读 `rec.tooltip ?? rec.content`；字符串经 `filterTpl` 后作为 `content`；实测注入 `{content: "内容B", ...}` 浮层显示「内容B」 | `packages/vamis-core/src/utils/remark.ts:100-109`（`remarkFilterContents`） |
| **`title`（平铺 `remark.title`）** | ❌ **仅嵌套 `tooltip.title` 支持，平铺丢失** | `const tooltip = rec.tooltip ?? rec.content`（`:105`）只在 `rec.tooltip` 是对象的分支里读 `tip.title`（`:112`）；平铺 `{ title: "提示A", content: "内容B" }` 使 `tooltip` 变成字符串 `"内容B"`，走 `:106-109` 字符串分支只返回 `{ content: "内容B" }`，**`title` 被丢弃**。根因叠加：`Page.vue:186-188` 对象分支用 `{ type: 'remark', placement, ...remark }` **平铺展开**而不是像 Amis 包 `{ tooltip: remark }`，`FormItem.vue:307` 对 `labelRemark` 也是 `{ type: 'remark', ...rec }` 平铺展开。实测 hover 浮层文字精确为 **`"内容B"`，无标题「提示A」** | `packages/vamis-core/src/utils/remark.ts:105-117`；`Page.vue:180-189`（关键 `:182` 默认 placement 与 `:187` 平铺）；`FormItem.vue:302-310` |
| `placement` | ✅ | 支持 `top`/`bottom`/`left`/`right`，非法值回退 `top`；Page 顶层 `schema.remarkPlacement` 兜底默认 `"bottom"`（对象自带 placement 优先） | `remark.ts:47-50`；`tooltip-wrapper.ts:13, 26-29`；`Page.vue:182, 187`（实测注入 `"right"` 后浮层类含 `vamis-tooltip--right`） |
| `icon` | ✅ | 读 `overlay.icon ?? schema.icon`；`fa fa-question-circle` 经 `resolveIcon` 渲染 `<i class="fa fa-question-circle">`；缺省画 Vamis 问号 SVG（`<text>？</text>`） | `remark.ts:28-31`；`rest/Remark.vue:48-52, 165-166` |
| `className` | ✅ | 读 `overlay.className ?? schema.className` 并 `resolveClassName` 加到宿主 `.vamis-remark`（实测 DOM `class="vamis-remark Remark--warning"`）；注意它作用在触发图标宿主而非浮层体（浮层类名另有 `tooltipClassName`） | `remark.ts:53, 146-149`；`rest/Remark.vue:53, 152-153` |
| `trigger` | ✅ | 支持数组或单字符串，白名单 `hover`/`click`/`focus`（Amis 弹窗的 `hover`/`click` 均在白名单内），非空生效，缺省兜底 `["hover", "focus"]`；移动端 `mobileUI` 下忽略 hover/focus、点击直接弹 Dialog | `remark.ts:19, 52-58`；`rest/Remark.vue:98-138`（`onEnter`/`onClick`/`onFocus` 分支）、`:119-124`（mobileUI 分支） |
| `rootClose` | ✅ | 读 `overlay.rootClose ?? schema.rootClose`，默认 `true`（`tooltipRootClose` 实现为 `!== false`） | `remark.ts:60-64`；`rest/Remark.vue:140-142`；`tooltip-wrapper.ts:44-46` |
| `label` / `shape` / `iconVendor` 与主题/偏移/箭头/延时 | ✅ | 文本 label、`circle`/`square` shape、`iconVendor`、`tooltipTheme`（light/dark）、`offset`、`showArrow`（默认 true）、`enterable`（默认 true）、`tooltipClassName`/`tooltipBodyClassName` 等浮层键均支持（主要读 `tooltip.*` 或顶层兼容字段） | `remark.ts:33-45, 49-50, 66-97, 127-144`；`tooltip-wrapper.ts:31-75, 110-121` |
| Page 顶层 `remarkPlacement` | ✅ | 作 placement 兜底，默认 `"bottom"`；注意若开关开启默认对象带 `placement: "top"`，会与 Amis 一致地覆盖 `remarkPlacement` | `Page.vue:182`；`remark.ts:47-50` |
| FormItem 消费 `schema.remark`（表单项控件提示） | ❌ **完全不消费** | `FormItem.vue` 只计算并渲染 `labelRemark`（`:302-310` 定义、`:340` `<SchemaRenderer v-if="labelRemark" :schema="labelRemark" :extra-data="itemData" />`）；全 `packages/vamis/src` grep `props.schema.remark` 只命中 `Page.vue`。实测同时给 FormItem 注入 `labelRemark: {title:"标签标题",content:"标签内容"}` 与 `remark: {content:"控件提示内容"}`：`labelRemark` 渲染出 1 个问号图标（`labelRemarkDomCount: 1`），而 **`schema.remark` 渲染出的图标数为 0（`formItemSchemaRemarkRendered: false`）**，两者目前无法并存 | `packages/vamis/src/renderers/FormItem.vue:302-310, 340` |

**实现落点提示（供 `ED-NP0-06` / `ED-NP0-07` 编码子代理直接采用）**：

1. `ED-NP0-06`：把 Page `builtins.ts:158-163` 换成 `ae-switch-more` 等价的面板自定义控件（开关 + 仅开启时显示的「设置」入口），开写默认对象 `{ icon: 'fa fa-question-circle', trigger: ['hover'], className: 'Remark--warning', placement: 'top' }`、关删 `remark`；弹窗按 §9.6.2 八项字段做两列布局（`title` 平铺写 `remark.title`，不要写成嵌套 `tooltip` 骗运行时）、标题「控件提示」。同时**修运行时平铺 `title`**：推荐在 `remarkFilterContents`（`packages/vamis-core/src/utils/remark.ts:105`）让 `const tooltip = rec.tooltip ?? (rec.title != null ? rec : rec.content)`（即平铺对象有 `title` 时把 `rec` 自身当作 `tooltip` 解析），这样 Page 和 `labelRemark` 的手写 `{title, content}` JSON 也能一并兼容，且无需改变导出 Schema 形状。另外把 Page 面板 `regions` 显式数组场景加回归测试，防止切换开关 `pipeOut` 把 `regions` 改写为 `["body"]` 的同类副作用。
2. `ED-NP0-07`：表单项面板在「属性」页提供 `labelRemark`（label「标题提示」、弹窗标题「标题提示」）与 `remark`（label「控件提示」、弹窗标题「控件提示」）两行，共用同一 SwitchMore 弹窗控件（弹窗标题取字段 label）；同时改 `packages/vamis/src/renderers/FormItem.vue`：① `labelRemark` 支持平铺 title（随 `remark.ts` 一并修好）；② 新增消费 `props.schema.remark` 并在表单控件旁渲染第二个提示图标（与 `labelRemark` 并存，注意 `labelRemark` 在 label 内、`remark` 在控件旁的位置区分，移动端 Dialog 分支同样生效），补 core 纯函数与 SDK 运行时单测。

### 9.7 扩展点位真实点击发现（非 Page 专项）

来源主要为 `/tmp/editor-v2-audit/extra-spots/report.json`（`items` 7 大项 24 个子检查）与 `report-pin-color.json` 的取色器部分。以下按主题归纳，均用真实鼠标/键盘取得；所有新待办编号严格对应 TODO LIST 第 9 节。

#### 9.7.1 上下文数据弹窗（`ED-NP1-03`；回退旧勾选 `ED-P1-03`）

- **Amis 实测**（`extra-spots` 子检查 `1a-context-data-modal`）：
  - 工具条第一个按钮 `icon: fa fa-bug`（`packages/amis-editor-core/src/plugin/DataDebug.tsx:35-41`，`order: -1000`），`data-tooltip="上下文数据"`、`data-position="bottom"`，在 button / input-text / form / tpl 上均为首按钮。
  - 点击弹出 Modal（class 含 `ae-scaffoldForm-Modal`），内容框 `.cxd-Modal-content` 实测 **`800×443`**（`x=400, y=60`），标题「上下文数据」，右上角关闭 X，DOM 中 `<pre>` 数量为 **0**。
  - 弹窗主体是 `.aeDataChain` 左右结构：左侧 `.aeDataChain-aside` 宽 **60px**（样式 `packages/amis-editor-core/scss/_data-chain.scss:1-31`），列出 **「当前 / 上层 / 上2层 / 上3层」** 四个层级项（「当前」带 `is-active`）；右侧是 `react-json-view` 语法高亮只读树（`JsonView` 配置 **`collapsed={2}`、`enableClipboard={false}`**，方框折叠图标，默认只显示 3 个自身业务字段如 `pageVar="p-val"`、`shared="fromPage"`、`$$id`，无 `onEdit` 故单击和双击字符串值后树内 `input/textarea` 数量均为 **0**，不可编辑）。
  - 层级切换真实生效：真实鼠标点击左侧「上层」`li` 后 active 索引变为 1，右侧树变为原型链上一层的 `{ "__query": {}, "__params": undefined }`。拆层源码 `DataDebug.tsx:53-64`：`while (Object.getPrototypeOf(start) !== Object.prototype)` 沿原型链把父作用域拆成 `stacks` 数组，因此每层只含自身键，不把 `__super` 展开混进当前层。
  - 只读不写回：底部按钮从左到右为 **「确认」（`cxd-Button--primary` 蓝底）/「取消」（白底）**（`packages/amis-editor-core/src/component/ScaffoldModal.tsx:216-307` footer 顺序确认在前）；点击「确认」后弹窗关闭（`modalOpen=false`），页面数据完全未变（`pageVar` 仍为 `"p-val"`），因为 `openDebugForm`（`DataDebug.tsx:45-95, 97-111`）调 `manager.scaffold({title:'上下文数据', dataViewer...})` 且不消费 resolve 值，「确认」只是关闭弹窗。
- **Vamis 现状**（`1a-context-data-modal.vamisFacts` 及源码）：
  - 工具条首按钮 `data-id="context-data"` 存在，点击弹出 shadcn Dialog（`[data-context-data-dialog]`），实测宽 **512px**（`max-w-lg`）、高 **648px**，标题「上下文数据」，右上角关闭 X。
  - 主体是**单个 `<pre data-context-data-json>` 纯文本块**（`packages/vamis-editor/src/VamisEditor.vue:1322-1328` 模板、`:369-399` `contextDataJson` computed），**无层级列表（无「当前/上层」切换）、不可折叠、无语法高亮**。
  - `<pre>` 内容严重受内部字段污染：首屏前几十行是 `"__super": { "__super": {}, "__prev": {}, "__changeReason": ... }`、`"__prev": {}`、`"__scoped": { "components": [{"name":"u:ve-root"}] }` 等内部结构，业务字段 `pageVar` 排在第 8 行之后，大段篇幅被 `__scoped` 组件引用树占据（循环引用显示为 `[Circular]`）。底部只有一个与右上角 X 重复的「关闭」按钮（同样不写回，这点行为正确）。
  - 根因：Amis 父数据域在原型链上，而 Vamis 渲染上下文把 `__super`/`__scoped` 等内部字段作为**自有可枚举键**放在同一 store 对象上；`packages/vamis-editor/src/context-data.ts:32-46`（`findContextDataFromElement` 沿 Vue 组件实例链取 `props.data`）与 `:48-67`（`safeStringifyContextData` 只过滤 `key.startsWith('$$')` 和函数——过滤的是 **`$$` 开头**而非 `__` 开头，没滤掉 `__super`/`__prev`/`__changeReason`/`__scoped`，也没拆层）直接 `JSON.stringify` 整棵对象（WeakSet 遇重引用记为 `[Circular]`）。
- **改造方向（`ED-NP1-03`）**：构建「当前 / 上层 / 上 N 层」层级列表（拆 `__super` 链或沿原型链，过滤 `__super`/`__prev`/`__changeReason`/`__scoped` 与 `$$`/`$` 内部键，默认展示当前层纯业务键），右侧用只读可折叠 JSON 树（默认折叠到 2 层、语法高亮、无写回）替换 `<pre>`，保持只读不写回；旧勾选 `ED-P1-03` 回退原因见 §9.8 表 1。

#### 9.7.2 选中工具条（`toolbarPopover`）：实例 label、child tip、tooltip 与位置遮挡（`ED-NP1-14`、`ED-NP2-07`）

来源：`1b-toolbar-nav-tips` 与 `1c-toolbar-buttons-offset-tooltip`（子检查 `5a-tpl-edit-entry` 补充编辑按钮分布）。

| 子项 | Amis 6.13 实测 | Vamis 实测与源码位置 | 对应待办 |
|------|----------------|----------------------|----------|
| 当前段文字取值 | 显示 `node.label`（`Preview.tsx:749` `title={node.label}`，`HighlightBox.tsx:283-305` 渲染 `.ae-Editor-tip.current`）：button 设 `label: "按钮甲"` 时工具条实测显示 **「按钮甲」**；input-text 显示「文本框」、tpl 显示「文字」 | `packages/vamis-editor/src/EditorNodeToolbar.vue:263` `<span class="vamis-editor-toolbar-current">{{ node.info?.name \|\| node.label }}</span>` 优先取插件名：button `label="按钮甲"` 实测只显示 **「按钮」**。面包屑（`VamisEditor.vue:1138`）与右键「选中」首项（`builtins.ts:619`）同样存在 `node.info?.name \|\| node.label` 取值顺序问题 | `ED-NP1-14`（统一实例 `node.label` 优先取值函数并同步面包屑） |
| 导航段三段 vs 两段 | `.ae-Editor-nav` 对容器节点实测有**三段**：`div.ae-Editor-tip.parent`（显示 `node.host.label`，如实测「页面」/「表单」，**无「选中父级：」前缀、无 title 属性**，点击 `setActiveId(node.host.id)`）、`.current`（实例 label）、**`div.ae-Editor-tip.child`**（显示 `node.firstChild.label`，如选中 Form 时第三段为「文本框」，真实点击后 `activeId` 切到第一个子节点 `input-text`；`Preview.tsx:462-465` `handleNavSwitch`）。配色：父段背景 `rgb(32,93,217)` 实蓝、当前段 `rgba(32,93,217,0.8)` 半透蓝白字 | `EditorNodeToolbar.vue:253-264` 只有两段：父级 `<button class="vamis-editor-toolbar-parent" :title="\`选中父级：...\`">`（多了原生 `title`），当前为 span，**无 child 段**；配色为父按钮 `rgba(255,255,255,0.1)` 半透明白、当前段透明。点击父级同样调 `manager.setActiveId(node.parent.id)` | `ED-NP1-14`（补 `firstChild` 可点击 child 段） |
| 按钮集合与顺序 | button 与 input-text 均 5 枚：`[上下文数据, 向前插入组件, 向后插入组件, 删除, 更多]`（宽 188、高 24）；form 6 枚插入锤子 build（在向后插入与删除之间），tooltip「快速构建「表单」」，宽 **200**、高 24；tpl 6 枚插入 `fa fa-pencil` edit（同位置），宽 200、高 24。button 与 input-text 均无 edit（无 `popOverBody`） | 按钮 title 列表与顺序与 Amis **完全一致**（`packages/vamis-editor/src/builtins.ts:498-561` BasicToolbar 按钮定义、`:533-541` 按 `popOverBody` 加 edit、`builtins.ts:427` 仅 tpl 设 `popOverBody`）；宽度实测 button 186、input-text 198、form 206、tpl 206（与 Amis 差 2–12px）。蓝色背景同为 `rgb(32,93,217)`、高 24、圆角 0 | 顺序已对齐；宽度微调与图标可随 `ED-NP1-14` 核对 |
| 按钮 tooltip | 按钮 DOM **无 `title` 属性**，用 `data-tooltip` + `data-position="bottom"`（`HighlightBox.tsx:313-332`）；真实鼠标 hover 立即弹黑底白字自定义气泡「上下文数据」（页面 DOM 内出现 tooltip 节点） | 按钮用原生 `:title="item.tooltip \|\| item.label"`（同时设 `aria-label`，`EditorNodeToolbar.vue:274`），DOM 无 `data-tooltip`；hover 600ms 页面内自定义 tooltip 节点数为 **0**，截图只有浏览器原生提示 | `ED-NP2-07`（工具条与左轨自定义黑色 tooltip 替代原生 `title`） |
| 位置与遮挡上方文字 | `position: absolute` 挂在 `.ae-Editor-hlbox` 内部，CSS `top: -24px; left: -2px; height: 24px`（`packages/amis-editor-core/scss/editor.scss:483-500`）；实测相对高亮框 `relLeft=0`、`relTop=-22`——工具条底边与高亮框顶边**重叠约 2px**，贴在高亮框上边线上，不额外遮挡高亮框内文字 | `position: fixed` + Teleport 到 `body`，`computeToolbarPlacement` 计算 `aboveTop = rect.top - height`（`packages/vamis-editor/src/interactions.ts:30-49`；`EditorNodeToolbar.vue:35-40, 145-155, 267-279`），按**组件 DOM 矩形顶边**对齐（实测工具条底边与节点 DOM 顶边 `gap=0`），上方空间不足时翻 bottom；在 input-text 包装框（hlbox 61px 高含 label 与输入框）与非 hlbox 框结构下位置基准与 Amis 高亮框不一致；拖拽时更因 `editor?.select()` 在拖拽途中弹出工具条横在两个表单项中间（见 §9.7.5） | `ED-NP1-14`（对齐高亮框锚定、避免遮挡上方文字） |

`tpl` 编辑入口存在性本身一致（`5a-tpl-edit-entry`）：tpl 工具条 edit 位于「向后插入组件」之后、「删除」之前，button 与 input-text 均无 edit，右键主菜单也无独立「编辑」一级项；差异在点开后的弹层形态（见 §9.7.4）。

#### 9.7.3 右键剪贴板细节与「选中层级」（`ED-NP1-15`、`ED-NP2-05`）

**内部剪贴板核心语义一致（不重做）**：如 §9.1 边界 2 所述，内部剪贴板、`粘贴配置` = 替换目标节点、`重复一份` = 紧邻原节点插入副本（button 与 Form 均实测正确）在两站完全一致；`manager.paste`（Vamis `packages/vamis-editor/src/manager.ts:988-996`）本身就有 `if (region) return this.addChild(id, region, schema)` 与 `replaceChild(id, schema)` 的正确分流。差异仅在以下周边闭环：

- **复制/剪切/空剪贴板反馈与禁用条件**（子检查 `2b-clipboard-semantics`）：
  - Amis 实测：点击「复制配置」弹 `toast.info` 文本 **「配置项已复制」**（`.cxd-Toast`），点击「剪切配置」后目标节点立即从 Form.body 移除并弹 toast **「配置项已剪切」**（`packages/amis-editor-core/src/manager.ts:1633-1671`）。
  - Amis 空剪贴板：`粘贴配置` 菜单项 **`disabled = false`（不看剪贴板是否为空）**，可点击；`paste` 开头有 `if (!this.clipboardData) { alert("剪切板内容为空"); return; }`（`manager.ts:1654-1655`；自动化点该项时 alert 未捕获到、菜单未关闭，该 alert 分支以源码佐证如实标注）。`粘贴配置` disabled 条件为 `!Array.isArray(parent) || !node.parent || typeMutable === false || !replaceable`（`BasicToolbar.tsx:474-496`）。
  - 额外焦点守卫一致点：若上一次左键点击进入控件内联编辑使 `store.activeElement` 非空，`handleContextMenu` 直接 return 不弹自定义右键菜单（`Editor.tsx:472-496`），两站均如此（`1a-input-inner-click` 实测）。
  - Vamis 缺口：
    1. `copy` / `cut`（`packages/vamis-editor/src/manager.ts:975-986`）**无任何 toast 调用**，用户得不到复制/剪切确认；
    2. 空剪贴板时「粘贴配置」同样 `disabled=false` 可点，点击后菜单立即关闭（实测 `contextMenuAfterClick=false`）、`manager.ts:989` `if (!this.clipboardData) return null` **静默返回无任何提示**；
    3. `builtins.ts:680-685` 的 `paste-config` disabled 漏了 **`!Array.isArray(parent)`**（当前只判 `!node.parent || !node.replaceable || node.info?.typeMutable === false`），非数组父属性挂载的子节点也会被允许替换。
- **大纲区域右键「粘贴」入口可达性相反**（子检查 `2c-region-paste-vs-node-paste`，`ED-NP1-15`）：
  - Amis 有两种粘贴菜单：节点菜单的「粘贴配置」（替换节点）与区域菜单的「粘贴」（`addChild` 插入该区域成为新子节点，`BasicToolbar.tsx:336-368` 前三项精确为 **`插入组件 / 清空 / 粘贴`**，且 `粘贴` **无 disabled**、空剪贴板也可点走提示）。
  - Amis 画布右键时 `Editor.tsx:480-521` 的 `region` 初始化恒为 `""`（只有命中带 `data-node-id` 的大纲行才读 `data-node-region`），所以 **Amis 画布上右键组件/区域永远弹节点菜单，不弹区域菜单**；区域「粘贴」菜单在大纲/视图结构面板右键行可达（实测右键 `data-node-region="body"` 行弹出 `插入组件/清空/粘贴`）。
  - 闭环实测：复制/剪切 `textarea` 后在大纲 `body` 区域行点「粘贴」，目标容器不被替换、原兄弟全保留，schema `body` 长度 `6 → 7`、末尾新增独立 `{type:"textarea", label:"多行文本甲"}`（`manager.ts:1658-1662`）。
  - Vamis 入口正好相反：
    - 大纲 `SchemaTreeNav.vue:21, 49-52, 99, 124` 右键只 `emit('contextmenu', node.path, event)` 不传 region；`VamisEditor.vue:681-696`（`openContextMenu`）固定调 `manager.openContextMenu(node.id, '', ...)`（region 恒空），`VamisEditor.vue:1048` 绑定 `@contextmenu="openContextMenu"`——因此**在大纲里右键任何区域行永远只弹节点菜单（粘贴配置），永远无法触发区域「粘贴」**。
    - Vamis 反而在画布右键加了 `[data-editor-region]` 分支（`VamisEditor.vue:696-731` `onCanvasContextMenu`）优先弹区域菜单（`builtins.ts:591-614`），把 `target` 覆盖为 `regionEl`（后续「选中层级」等基于 target 的计算也会受影响）；页面上带 `data-editor-region` 的主要是 aside/toolbar 的灰占位框，用户必须右键特定灰占位才能碰到区域「粘贴」，而且它会抢占画布子节点的普通右键路径。
    - Vamis 区域菜单的「粘贴」还绑了 `disabled: !manager.hasClipboard`（`builtins.ts:610`），空剪贴板直接置灰（Amis 可点并给提示）。
  - `ED-NP1-15` 修复要求：`SchemaTreeNav` 区域行右键 emit `region` 并让 `openContextMenu` 传真实 `region` 打开「插入组件/清空/粘贴」；画布 `[data-editor-region]` 分支收敛到区域占位提示框自身、不抢占普通子节点右键；复制/剪切补 toast（「配置项已复制」「配置项已剪切」），空剪贴板补明确提示（toast 或提示弹窗，禁用与点击提示策略对齐 Amis），`paste-config` disabled 补 `!Array.isArray(parent)`。

**「选中层级」子菜单**（子检查 `2d-select-level-submenu` → **`ED-NP2-05`**）：

- Amis：`BasicToolbar.tsx:256-278, 383-401` `getElementsFromPoint(clientX, clientY)` 取点击坐标 `elementsFromPoint` 命中的**所有**带 `data-editor-id` 且可编辑的节点（顺序为最上层/自身在前、外层容器在后），label 直接用 `node.label`。实测右键按钮（label「按钮甲」）hover「选中层级」，子菜单可见项精确为 **`[按钮甲, 页面]`**，点击子项 `setActiveId` 跳选。
- Vamis：`packages/vamis-editor/src/builtins.ts:624-637` `levelChildren` 的 label 用 `item.info?.name || item.label`，实测子菜单项为 **`[按钮, 页面]`**（第 1 项丢了实例名「甲」；同类型多个按钮堆叠时会出现一排同名「按钮」无法区分）。`packages/vamis-editor/src/interactions.ts:128-161` `collectPointerChain` 虽然调了 `targetDoc.elementsFromPoint(clientX, clientY)`，但**只取第一个最深候选节点**（`:149-155` `break`），随后 `:160` `return ancestorChain(deepest)` 只返回纯祖先链——若光标处有与目标非父子关系的重叠浮层节点，Amis 会列出而 Vamis 漏掉。两站常规嵌套下顺序都是从内到外且点击跳选正常。

#### 9.7.4 快速构建四类向导与 tpl 编辑弹层（`ED-NP1-04`–`ED-NP1-08`）

**先立边界（防造假 Schema）**：旧项 `ED-P1-08`（快速构建能重建 `body`/`columns` 数组）**保留 `[x]` 但加窄口径备注**——它只证明了现有通用列表编辑器增删改 label/name 后确认能重建字段/列数组（`builtins.ts:298-393` 的 `listItemsField` + `pipeIn`/`pipeOut`），不证明下列 Amis 向导已对齐。新增实现向导时，**运行时未消费的 `feat` / `dsType` 不得伪持久化进导出 Schema**（Form 的 `feat`「使用场景」与 `dsType`/DSBuilder 选择属于向导/面板内部状态或必须映射为真实 `api`/`initApi`/`body` 等运行时字段；CRUD 的 `__features` 7 项勾选在确认生成时必须转换成真实的 `filter`/`bulkActions`/`itemActions`/`headerToolbar`/`api` 等 CRUD Schema 配置，不能把 `__features` 原样留在导出 JSON 里充当功能开关）。底部按钮顺序 Amis `ScaffoldModal` 统一是**「确认」（primary）在左、「取消」在右**（`ScaffoldModal.tsx:216-307`），Vamis 现有 scaffold Dialog 是反的（取消左、确认右，`VamisEditor.vue:1303-1312`），四类向导应对齐 Amis 顺序。

##### 9.7.4.1 Form「表单创建向导」（`ED-NP1-04`）

- **Amis 实测**（`3a-form-scaffold`）：
  - 入口：选中 Form 工具条锤子 tooltip `快速构建「表单」` 或右键底部同名项（工具条走 `manager.reScaffoldV2`，右键走 `manager.reScaffold`，`BasicToolbar.tsx:245-253, 664-679`，最终同一个 `scaffoldForm`）。
  - 弹窗标题 **`表单创建向导`**，Modal 实测 **`700×479px`**，横向标签表单 `mode="horizontal"`、`leftFixed: sm`；`stepsBody: false`，**无 Steps 步骤条**、无「跳过向导」「下一步」按钮。
  - 一级可见字段 5 个（源码 `packages/amis-editor/src/plugin/Form/Form.tsx:457-582`）：
    1. **「使用场景」**：`radios` 单选，选项实测 **`新增 / 编辑 / 查看 / API接口`**（`name="feat"`）；
    2. **「数据来源」**：DSBuilder 数据源选择器（`dsManager.getDSSelectorSchema`），默认 **`API接口`**；
    3. **「接口」**：专用 **`.ae-ApiControl`** 接口配置控件（输入框 + 右侧齿轮设置按钮，非普通文本框）；
    4. **「字段」**：字段设置 **`input-table`** 表格（列含字段名称 `input[name=name]`、字段标题 `input[placeholder=字段标题]`、**字段类型 `cxd-Select` 下拉**，行内新增/删除，表格下方「添加字段」按钮）；
    5. **「操作」**：`checkboxes` 多选，选项 **`重置 / 提交 / 取消`**（默认勾选「提交」，确认后映射成真实操作区按钮 `operators`/`actions`）。
  - 底部按钮从左到右：**「确认」（primary，x=973）在左、「取消」（x=1053）在右**；取消后原 schema `body` 完全不变。
- **Vamis 现状**（`builtins.ts:321-355`、`VamisEditor.vue:1303-1312`）：
  - 入口文案与 Amis 相同，但弹窗标题直接是 **`快速构建「表单」`**；Dialog 固定 `max-w-lg` 宽 **512px**、实测高 **396px**，垂直表单（label 在上）。
  - 6 个字段：标题、表单名称、提交按钮名称、展示模式（select 上下布局）、保存接口（**普通 `input-text` 非 API 控件**）、表单项列表 `vamis-list-items-editor`（每行只有「标签」和「字段名」两个文本框 + ↑↓删除，下方「+ 添加表单项」）。**缺使用场景、数据来源、字段类型下拉、操作勾选**，多出 Amis 向导没有的独立「表单名称」「提交按钮名称」。
  - `builtins.ts:324` 虽写了 `canSkip: true`，但 `VamisEditor.vue:1303-1312` 弹窗模板只渲染单一 `SchemaControls` + 「取消/确认」，**根本不读 `stepsBody` 和 `canSkip`**；footer 也是「取消」在左（x=903）、「确认」在右（x=983）。
  - 注：旧 `ED-P0-03` 标题中提到的 Form「使用场景 / 数据源」面板入口也未交付；向导里的使用场景/数据来源由 `ED-NP1-04` 与 DSBuilder 边界统一处理（不伪造导出键）。

##### 9.7.4.2 CRUD「增删改查快速开始-CRUD」（`ED-NP1-05`）

- **Amis 实测**（`3b-crud-classic-scaffold`）：
  - 插件 `CRUDPlugin` 的 `name` 是 **「增删改查」**，所以工具条构建 tooltip 为 **`快速构建「增删改查」`**（不是「快速构建「CRUD」」），右键菜单同文案。
  - 弹窗标题 **`增删改查快速开始-CRUD`**，Modal 实测 **`800×475px`**，无 Steps、无跳过。内容（`packages/amis-editor/src/plugin/CRUD.tsx:567-700`）：
    - **「接口地址」**：带 `</>` 标记与右侧齿轮设置图标的专用 `cxd-ApiControl`（占满整行）+ 下方紧挨的白底按钮 **`格式校验并自动生成列配置`**（点击会真实请求接口并把返回字段填进列配置）；
    - **「启用功能」**：**7 个 checkbox**——**`新增`、`查询`、`批量删除`、`批量修改`、`操作栏-编辑`、`操作栏-查看详情`、`操作栏-删除`**（`__features` + `filterEnabledList` 配置生成对应 CRUD 能力）；
    - **列配置 `input-table`**：表头为 **`标题 | 绑定字段名 | 类型 | 操作`**，其中「类型」是 `cxd-Select` 下拉（默认 **「纯文本」**），「操作」列是行内 `+` 加号与 `-` 减号小图标按钮；表格左下方有蓝底 **`+ 新增`** 按钮。
  - 底部「确认」（x=1023）在左、「取消」（x=1103）在右。
- **Vamis 现状**（`builtins.ts:357-392`）：
  - 工具条 tooltip 与弹窗标题都写成了 **`快速构建「CRUD」`**；Dialog 宽 512px，字段为标题、数据接口（普通 input-text）、每页条数（`input-number` 默认 10，Amis 此弹窗没有这一项）、表格列列表（每行只有列名/字段两文本 + ↑↓删除 + 「+ 添加列」）。
  - 缺 API 控件、缺「格式校验并自动生成列配置」、缺「启用功能」7 项勾选、缺列「类型」下拉，按钮顺序相反。

##### 9.7.4.3 crud2 两步 `stepsBody` 向导与 `stepsBody` 状态机（`ED-NP1-06`）

- **Amis 实测**（`3c-crud2-steps-wizard`）：
  - `type: "crud2"` 插件 `TableCRUDPlugin`（显示名 **「表格2.0」**）继承 `BaseCRUDPlugin`（`packages/amis-editor/src/plugin/CRUD2/CRUDTable.tsx:18-40`），其 `scaffoldForm`（`packages/amis-editor/src/plugin/CRUD2/BaseCRUD.tsx:172-270`）配置为 `title: "表格2.0创建向导"`、**`stepsBody: true`、`canSkip: true`、`canRebuild: true`**。
  - 选中「表格2.0」工具条有锤子「快速构建」，点击打开标题 **「表格2.0创建向导」** 弹窗，顶部居中渲染真实 **Steps 步骤条**（`.cxd-Steps` / `.ae-Steps`），两个步骤文本为 **`1 数据配置`**、**`2 功能配置`**（步骤间横线连接，第 1 步蓝色实心圆激活态）。
  - 第 1 步「数据配置」字段（`BaseCRUD.tsx:172-238`）：「数据来源」（radio 数据源类型，默认 API接口）、「接口」（输入框 + 右侧设置图标 API 控件）、「字段」可编辑表格（表头 `序号 / 字段名称 / 标题 / 输入类型 / 操作`，行内 input 与「新增 删除」文字链接，表格左下「+ 添加字段」、右下蓝字链接 **「基于接口自动生成字段」**）、「主键」（input 默认 **`id`**）。底部按钮从左到右：**「跳过向导」（白底 x=941）、「下一步」（蓝底 primary x=1023）、「取消」（白底 x=1103）**。
  - 真实鼠标点「下一步」后进入第 2 步（未确认不污染画布）：分组 label 变为 **「工具栏」「条件查询」「数据操作」** 等多选配置（`BaseCRUD.tsx:239-270`），底部按钮变为 **「上一步」「确认」「取消」**。
  - 状态机源码（`packages/amis-editor-core/src/component/ScaffoldModal.tsx:46-88, 141-167, 271-306`）：`stepsBody` 数组组装成 `type: 'steps'` + 按 **`__step`** 显隐的分组容器；`goToNextStep` / `goToPrevStep` 先保存当前步表单数据（步间数据暂存不丢）再切 `__step`；footer 按当前步索引与 `canSkip` 渲染跳过/上一步/下一步/确认/取消。
- **Vamis 现状**：
  - `packages/vamis-editor/src/palette.ts:66` 有 `crud2`（label「表格2.0」）物料，但选中插入后的 `crud2` 节点工具条 **`buildCount = 0`（无构建锤子）**，右键菜单也没有快速构建项——根因是 `scaffoldFormForType`（`builtins.ts:357-393`）只匹配 `form` / `crud` / `input-table`，对 `crud2` 直接落到末尾 `return undefined`。
  - 即使补上配置，现有 `VamisEditor.vue:1303-1312` scaffold Dialog 也没有 Steps 步骤条 UI、没有 `store.scaffoldFormStep` / `__step` 步数状态、没有「跳过向导/上一步/下一步」分支和步间数据暂存；`packages/vamis-editor/src/manager.ts:832-845` 的 `completeScaffold`/`cancelScaffold`/`reScaffold` 只有单步流程。`ED-NP1-06` 需要**同时**实现通用 `stepsBody`/`canSkip`/`__step` 状态机（供 Form/crud2 等复用）与 crud2 两步配置及入口。

##### 9.7.4.4 普通 table「快速构建表格」（`ED-NP1-07`）

- **Amis 实测**（`3d-table-scaffold-missing`）：
  - `type: "table"` 在 Amis 6.13 的插件显示名是 **「原子表格」**（`TablePlugin`），工具条锤子 tooltip 为 **`快速构建「原子表格」`**，右键菜单底部也是 `快速构建「原子表格」`（实测 `buildCount=1`）。
  - 弹窗标题 **`快速构建表格`**，Modal 实测 **`800×215px`**；主体**没有一级「表单项 label」外框**，而是一个横向多行 **`combo`（`.cxd-Combo--multi`）**：每行并排 3 个控件——「标题」文本输入（placeholder `标题`）、「绑定字段名」文本输入（placeholder `绑定字段名`）、「类型」下拉 `cxd-Select`（默认「纯文本」，选项含 **纯文本 / 模板 / 图片 / 日期 / 进度 / 状态 / 映射 / 操作列** 等），行下方左侧按钮文字 **`新增一列`**（`packages/amis-editor/src/plugin/Table.tsx:101-167`）。底部「确认」（x=1023）左、「取消」（x=1103）右。
- **Vamis 现状**：选中普通 `table` 节点工具条 **`buildCount=0`**、右键无构建菜单项（`ctxBuildLabels=[]`）；`scaffoldFormForType`（`builtins.ts:357-392`）只处理了 **`input-table`**（标题「快速构建「表格编辑框」」，列行也只有 label/name 无类型 select），普通 `table` 返回 `undefined`。

##### 9.7.4.5 tpl「编辑」改锚定非模态 PopOver（`ED-NP1-08`；`ED-D10` 保留窄口径备注）

旧项 `ED-D10`（选中工具条 `toolbarPopover` 与前/后插入抽屉，含 tpl 补「编辑」按钮）保留 `[x]` 窄口径备注：只证明了工具条按钮/前插后插抽屉和「点开弹层能实时改 `tpl`」；弹层形态差距如下（`5b-tpl-popover-form-shape`）：

- **Amis 实测**：
  - 形态：**Overlay + PopOver 锚定气泡**，DOM class 为 `cxd-PopOver ae-Editor-popOverForm cxd-PopOver--leftBottomLeftTop cxd-PopOver--v-top`（`packages/amis-editor-core/src/component/PopOverForm.tsx:27-88`：`Overlay target=hlbox placement="left-bottom-left-top"` + `PopOver` + `Form submitOnChange: true`）。**不是 Modal，背景无全屏灰遮罩**，打开时可以直接点击画布其他组件继续操作。
  - 位置与外观：实测宽 **445px**、高 **336px**；出现在目标节点下方偏左——目标节点 `bottom=539.6`，气泡 `top=543.6`（间距约 4px），左对齐节点 `x=405`；白底、阴影 `rgba(0,0,0,0.15) 0px 8px 16px`。
  - **无标题栏、无底部确认/完成/取消按钮**（`headerTitle=null`，弹层内没有任何确认/完成动作按钮；DOM 里查到的「文件/编辑/视图…」文字全是内嵌 TinyMCE 富文本的菜单项）。
  - **实时写回（`submitOnChange`）**：点击弹层内「文字格式」下拉（`.cxd-Select`）选「段落」后，无需任何确认，`schema.wrapperComponent` 立即变为 **`"p"`**，画布中该节点 DOM 标签立即变成 **`<P>`**，且弹层保持打开（`popoverStillOpen=true`）；点击弹层外部（如画布空白）立即关闭，按 Escape 也关闭（`manager.ts:2145-2167` `openNodePopOverForm`：`callback = this.panelChangeValue`，target 取 `[data-hlbox-id]`）。
  - 字段与联动（`packages/amis-editor/src/plugin/Tpl.tsx:13-75, 292-296`）：`popOverBody` 三项组合——
    - 「内容」富文本：默认 `wrapperComponent` 未设置（`rich-text` 模式）时显示 **`input-rich-text` TinyMCE** 编辑器（`.tox-edit-area__iframe` 实测 **401×54px**，带段落/粗斜体/下划线/对齐/链接/图片/表格/全屏工具栏，编辑 `name="tpl"`；另有一个 `0×0` 隐藏 textarea 作值载体），其 `visibleOn` 为 `wrapperComponent === undefined` 类条件；
    - 「文字内容」`tpl:content`（`textareaFormulaControl` 公式文本域，`name="tpl"`）：当 `wrapperComponent` 被设为具体标签（如 `"p"`）时显示（`visibleOn: this.wrapperComponent === undefined` 的互补分支）；
    - 「文字格式」下拉（`name="wrapperComponent"`）：`select` 选项含 **普通文字、段落（`p`）** 等，`pipeIn` 默认 `'rich-text'`，`pipeOut` 当值为 `'rich-text'` 时写回 **`undefined`**（不污染导出 Schema）。切换不同格式时切换主编辑控件（富文本 vs 公式文本域）。
- **Vamis 现状**（`VamisEditor.vue:1314-1320`、`builtins.ts:427`、`VamisEditor.vue:815-817`）：
  - 模板用居中 `Dialog`（`DialogContent class="max-w-lg"`），`position: fixed` 居中于视口，实测 `x=544, y=60, 宽 512, 高 128`，**背后带全屏半透明遮罩**，弹窗打开时无法点击/拖拽画布其他组件对照布局。
  - 有标题栏（`DialogTitle` 写死取插件名 **「文字」**）、右上角 X，底部有 **「完成」按钮**（实时写回后「完成」只是关闭弹窗的冗余确认）。
  - 字段只有 1 个：`builtins.ts:427` 写死的 `popOverBody = [{ type: 'textarea', name: 'tpl', label: '内容' }]`，一个普通 `<textarea>`，**无富文本工具栏、无 `wrapperComponent` 文字格式下拉**。
  - 一致点（保留）：`@patch` → `patchQuickEdit` → `manager.updateField` 的**实时写回已实现且正确**（textarea 输入「新值」后 `schema.tpl` 立即更新且弹窗仍开），改造时只需把承载容器从 Modal 换成锚定非模态 PopOver（锚定选中 hlbox、点外/Escape 关闭）并替换字段集。

#### 9.7.5 拖拽插入视觉反馈与左栏联动（`ED-NP1-09`、`ED-NP1-10`）

来源：`4a-palette-drag-feedback` 与 `4b-canvas-internal-reorder`（拖拽全程在 `mouse.up` 前抓 DOM/computed style/`dataTransfer`/截图，再松手核对 schema）。

| 子项 | Amis 6.13 实测 | Vamis 实测与根因 | 对应待办 |
|------|----------------|------------------|----------|
| 物料拖入时的插入指示线 | DOM 中出现 **`div.ae-DragGhost.is-ghost.use-indicator`** 作为占位节点插入目标容器内部：实测 `rect: {x:497, y:176, width:96, height:3}`（**高 3px 纯蓝线**，计算背景 `rgb(32, 93, 217)`，`position: absolute, z-index: 5`），精确贴在「按钮甲」正下方边缘，明确标出插入位置 | `.ae-DragGhost` 数量为 **0**，容器内**无插入线/占位块撑开间隙**。`VamisEditor.vue:635-679` `onCanvasDragOver` 只把 `dropPath` 设为光标下 `closest("[data-editor-path]")`；光标在按钮下方空白处时命中根 Page（`path=""`），给根节点叠加 `ring-2 ring-dashed ring-primary`（`SchemaRenderer.vue:448`，`ring-dashed` 无效类导致 box-shadow 仍是与选中态一样的实线蓝环），完全看不出插到哪个位置/前后 | `ED-NP1-09` |
| 目标区域高亮 | 容器 `.cxd-Page-body` 加 **`is-dragenter`** 类；外层 rhlbox 同时带 **`is-dragenter is-highlight`**（蓝框 + 顶部蓝色「内容区」区域标签可见；`packages/amis-editor-core/src/dnd/index.ts:623-653`） | 无区域级 `is-dragenter` / rhlbox 联动，只有共享根路径的节点 ring 变化 | `ED-NP1-09` / `ED-NP0-08` |
| 拖拽时左栏自动联动 | **拖拽进行中左侧面板自动从物料列表切到「视图结构」面板**：顶部标题「视图结构」+ 蓝色 pin，tabs「组件大纲」「弹窗列表」，绿色提示文字 **「可拖入以下区域固定拖入容器」**，下列专用投放行 **「(页面)内容区」「(页面)边栏」「(页面)工具栏」** | **左栏没有任何联动切换**，一直停留在组件物料列表，也没有「可拖入以下区域」区域投放行。源码对照：Amis `packages/amis-editor-core/src/store/editor.ts:493-497` `getLeftPanelKey(): if (this.dragging) return "outline"`；`Outline.tsx:361` 附近渲染投放提示 | `ED-NP1-10` |
| MIME 与 `effectAllowed` / 拖拽影子 | 物料拖拽 `dataTransfer.types` 为自定义类型 **`["dnd-dom/[data-id=\"2_...\"]"]`**，`effectAllowed="copy"`；物料拖拽走 HTML5 原生 `dragImage`（`.ae-DragImage` 为 null，画布节点拖拽才创建 `.ae-DragImage`）。松手后 `schema.body` 插入 `input-text`（默认 label **「文本」**），不弹编辑窗 | `packages/vamis-editor/src/VamisEditor.vue:543-546` `onPaletteDragStart` 只 `setData` 不设 `effectAllowed` → 实测 types 为 **`["text/plain", "application/x-vamis-type"]`**（`PALETTE_MIME`），`effectAllowed="all"`。松手后插入功能本身通（body 变为 `[button, input-text]` 插在按钮后），但默认生成 label 是 **「字段」** 而非「文本」 | `ED-NP1-10`（MIME/`effectAllowed` 对齐，含拖拽 MIME 解析兼容） |
| 画布内排序拖拽源与手柄 | 选中节点后**组件目标 DOM 自身 `draggable="true"`**（`HighlightBox.tsx:227-243, 273-275`；实测在表单项 label 按下启动拖拽的 draggable 元素就是 `div.cxd-Form-item` 本身），**无额外常驻手柄按钮**。拖到「字段第一」顶部时插入宽 **929px**、高 **3px** 蓝色横线（`x=350, y=192`，`rgb(32,93,217)`），被拖原节点加 class **`.ae-is-draging`**（`packages/amis-editor-core/scss/editor.scss:1276-1285`：`pointer-events: none` 且 `:before` 为 `1px dashed` 虚线边框 + 半透明灰底，呈现**原位置虚框占位**）。拖动中 schema 不变（`["first","second"]`），松手后变 **`["second","first"]`** 且 `activeId` 保持被拖节点 | `.vamis-node` 全部带 `draggable`（`SchemaRenderer.vue:436` 与 `:302-311` `onEditorDragStart`，写 MIME `application/x-vamis-tree-path`），松手后排序也正确（body 变 `["second","first"]`）。但：① 悬停只有目标整框 2px 蓝实线 ring，**无上下插入线**（代码到松手时才在 `VamisEditor.vue:555-570, 671-674` 用 `event.clientY < rect.top + height/2` 判 before/after）；② 原位置节点**完整原样显示、无虚线/半透明占位**；③ `onEditorDragStart` 里调用了 `editor?.select()`（`SchemaRenderer.vue:302-311`），导致蓝色选中工具条在**拖拽途中弹出并横在两个表单项中间遮挡视线**；④ 每个节点左上角常驻渲染蓝底白字小方块按钮 **`button[aria-label="拖动节点"]`（字符 `⋮`，class `absolute -start-1 top-1 ... h-4 w-3 bg-primary`，`SchemaRenderer.vue:459-468`）**，未选中/未悬停也一直存在、侵入节点左边界；⑤ 实测**拖那个常驻 `⋮` 手柄排序未生效**：拖完 body 仍为 `["first","second"]`，悬停 ring 落在根节点 `path=""` 而非兄弟表单项 | `ED-NP1-09`（3px 插入线、原节点虚框、拖拽时隐藏工具条与去 select 副作用、移除常驻 `⋮` 手柄） |

Amis 插入线与拖拽样式源码补充：`packages/amis-editor-core/src/dnd/default.ts:70-108`（DefaultDNDMode `enter`/`over` 插入 `ghost.use-indicator` 并 `updateIndicator` 定位）与 `editor.scss:1684-1722`（`.ae-DragGhost` `--ae-DragGhost-size: 3px` 及 `use-indicator` 蓝底）。

#### 9.7.6 外观页 Theme 样式控件、取色器与 `formatStyle` 对象规则（`ED-NP1-11`–`ED-NP1-13`、`ED-NP1-16`、`ED-NP1-18`、`ED-NP2-10`）

##### 9.7.6.1 外观页分组与专用控件形态对比（`6a`–`6d`）

- **Amis `input-text`「外观」页**（`6a-input-text-appearance`；`packages/amis-editor/src/plugin/Form/InputText.tsx:485-540`、`packages/amis-editor/src/renderer/style-control/helper.tsx:122-232` `inputStateTpl`、`packages/amis-editor/src/tpl/style.tsx:1049-1104`）：
  - 4 个默认展开分组：**表单项、标题样式、输入框样式、自定义样式**。
  - 「表单项」：隐藏标题 `__label` 为 **`cxd-Switch`**；宽度 `__size` 为 **`col-size` / `theme-select` 专用宽度控件**（档位/单位选择，不是手输 `auto / 100%`）。
  - 「标题样式」：位置 `labelAlign`（select）、宽度 `labelWidth`（theme-select）、文字 **`Theme-FontEditor`**（字号 token 下拉、字重 Regular(400)、行高、字体与颜色选择器，写 `themeCss.labelClassName.font`）、边距 **`Theme-PaddingAndMargin`**。
  - 「输入框样式」：首项是**「状态」下拉**（`name=__editorStatethemeCss.inputControlClassName`，选项 **`常规 / 悬浮 / 选中 / 禁用`**），切换状态分别配置下面 5 个专用控件：**文字 `Theme-FontEditor`、背景 `Theme-ColorPicker--input`（带色块 + token/色值下拉，支持渐变和背景图）、边框 `Theme-Border`（四向边框位置点选 + 线型 select「实线」+ 宽度输入 + 色块）、边距 `Theme-PaddingAndMargin`（外边距/内边距 + 4 向数值 + 分别配置）、圆角 `Theme-Radius`（统一/自定义四角切换 + 数值）**。
  - 「自定义样式」：**5 个 `ae-SingleThemeCssCode` 块**（表单项基本样式、标题样式、文本框基本样式、输入框外层样式、输入框样式），每个内嵌 **Monaco 代码编辑器（`.cxd-MonacoEditor`）直接写标准 CSS**。
- **Amis `button`「外观」页**（`6b-button-appearance`；`packages/amis-editor/src/plugin/Button.tsx:314` 起、`helper.tsx:234-281` `buttonStateFunc`）：
  - 3 个分组：**基本**（样式 `level` select 显示「主色」、块状显示 `block` switch、尺寸 `size` **4 档分段按钮组「极小 / 小 / 中 / 大」**）；**基本样式**（`__editorState` 状态下拉默认「常规」+ 当前状态下的文字/背景/边框/边距/圆角/图标尺寸 `theme-select` 如「极大(0.875rem)」）；**自定义样式**（按钮基本样式 `.cxd-Button` 与按钮内容样式 `span` 两个 Monaco CSS 块）。
- **Amis `panel`「外观」页**（`6c-panel-appearance`；`packages/amis-editor/src/plugin/Panel.tsx:140` 起）：
  - 分组：**基本样式、标题区样式、内容区样式、底部区样式、自定义样式**（另有 **动画**、**CSS 类名** 分组）。各区域组用 `Theme-Border`（`themeCss.baseControlClassName.border`）、`Theme-Radius`、`Theme-PaddingAndMargin`、`Theme-ColorPicker` 色块、`Theme-ShadowEditor` 阴影编辑器（阴影开关 + 偏移/模糊参数），标题区另有 `Theme-FontEditor`（`themeCss.titleControlClassName.font`）。`className`/`headerClassName` 等是带右侧选类按钮的 `.cxd-TextControl--withAddOn` 组合输入框（可弹样式类选择器，不是纯手输文本框）。
- **Amis `page`「外观」页**（`6d-page-appearance`；`packages/amis-editor/src/plugin/Page.tsx:325` 起）：
  - 分组：**基本样式、内容区样式、标题栏样式、工具栏样式、边栏样式、动画、自定义样式**。基本/内容区首项是**「状态」select**（`__editorStatebaseControlClassName` / `__editorStatebodyControlClassName`），下面按状态写 **`themeCss.baseControlClassName.border:default`** 这类带 `:default` / `:hover` / `:active` 后缀的键（`Theme-Border`、`Theme-Radius`、`Theme-PaddingAndMargin`、`Theme-ColorPicker`、`Theme-ShadowEditor`）；各标题/工具/边栏区同理组合；自定义样式用「选择器 + Monaco CSS」直接编写 CSS 规则。

**Vamis 外观现状（全部核实源码）**：

- 通用表单项外观：`packages/vamis-editor/src/panel-metadata.ts:99-109` `formItemAppearance()` 只有 1 组「基本样式」5 个 `text(...)`（`input-text`），经 `:240-242` `appearanceBody()` 被 Form 等大量面板复用：`className`（CSS 类名）、`style.width`、`style.height`、`style.background`、`style.color`。颜色靠手敲 hex、无字号/边框/圆角/边距/状态切换/Monaco CSS；且 `style.background`/`style.color` 写的是**外层 wrapper 内联 style**，不是 Amis 的 `themeCss.inputControlClassName.*` 控件皮肤变量（用户在「背景」里填色改的是包裹 div 底色而非输入框底色）。
- button 外观：走 `builtins.ts:64-82` fallback 默认外观同样 5 个 `input-text`，Amis 外观页的 `level`（主色等）、`block`、`size` 尺寸分段按钮、状态切换、图标尺寸全都不在「外观」页。
- Panel 外观：`panel-metadata.ts:1333-1365` `buildPanelPanel()` 的 `appearance` 虽有基本/标题区/内容区/底部区/按钮区 5 个分组，但 **16 个字段全部是 `input-text`**（`themeCss.*.background/color` 与 `*ClassName` 裸文本），无色块/阴影/圆角/边框/边距/字体/类名选择器。
- Page 外观：`packages/vamis-editor/src/builtins.ts:226-256` 外观分组为 基本样式/标题栏样式/内容区样式/工具栏样式/边栏样式/自定义样式（**缺 Amis 的「动画」组**），前 15 个字段全是 `input-text`（部分 `themeCss.*.background` 名字写对了但仍是裸文本 + placeholder「如 #f8fafc」），最后「自定义样式」组是 **`{ type: 'json', name: 'css', label: '自定义 CSS（JSON）', placeholder: '{"h1":{"color":"#1d4ed8"}}' }`**（`builtins.ts:255`），在 SchemaControls 中渲染成一个普通 textarea，要求用户手写 CSS 的 JSON 字典。
- **Page `css` 运行时消费方式（已核实源码，避免误判）**：`packages/vamis/src/renderers/Page.vue:191` `const cssText = computed(() => buildCssBlock(props.schema.css))`，`:409` 用 `<component :is="'style'" v-if="cssText">{{ cssText }}</component>` 注入 `<style>`。而 **`buildCssBlock`（`packages/vamis-core/src/style.ts:318-342`）只接受普通对象** `{ [selector]: { [prop]: value } }`——`:319` 明确 `if (!rules || typeof rules !== 'object' || Array.isArray(rules)) return ''`！因此 **Amis 标准 CSS 字符串形式的 `page.css` 传给当前 Vamis 运行时会直接返回空串、完全不生效**。这正是 `ED-NP1-12` 名称里强调「并补运行时标准 CSS 支持」的原因：不能只把编辑器换成 CSS 代码框，必须同步改 `buildCssBlock`（或 Page 对字符串 `css` 的消费分支）支持标准 CSS 字符串规则，并做危险 CSS 过滤与回归测试（保留或兼容现有对象形式的策略需写清）。

- **用户补充的区域级集成证据（2026-12-25 11:26，附件 `AIR_Screenshot_2026-12-25_11-26-38.png`）**：截图直接显示 Amis Page 的「基本样式 / 内容区样式 / 标题栏样式」等区域组反复使用同一套「状态 / 边框 / 圆角 / 边距 / 背景 / 阴影」控件，Vamis 对应组仍是 CSS 类名、宽高和背景/文字颜色文本框。Amis 源码 `Page.tsx:329-387` 将基本、内容区、标题栏、工具栏、边栏分别绑定 `baseControlClassName` / `bodyControlClassName` / `headerControlClassName` / `toolbarControlClassName` / `asideControlClassName`，标题栏额外配置 `themeCss.titleControlClassName.font`，各区域按 `regions` 条件显隐；`tpl/style.tsx:1131-1285` 的 `theme:base` 默认提供常规、悬浮、点击三态，并按 `border:<state>` → `radius:<state>` → `padding-and-margin:<state>` → `background:<state>` → `boxShadow:<state>` 排列字段。`Shadow.tsx:180-269,282-450` 支持预设与自定义多层内外阴影，写完整 `box-shadow` 字符串。Vamis `builtins.ts:229-256` 的区域组没有共享构建器，基本组的 `style.background`/`style.color` 还只写外层 inline style。由此新增 `ED-NP1-18` 做跨 Page / Panel / Form 的集成验收；`ED-P2-01` 保留勾选但只证区域分组名与默认颜色写回，不再被解释为完整外观面板已对齐。

##### 9.7.6.2 Vamis 现有 `formatStyle` 对象规则位置与规则细节（`ED-NP1-11`、`ED-NP1-13`、`ED-NP1-16` 直接对接依据）

文件：`packages/vamis-core/src/custom-style.ts`（单测 `packages/vamis-core/__tests__/custom-style.test.ts:83-225`；`formatStyle` 已从 `@maxid-open/vamis-core` 导出，编辑器测试 `packages/vamis-editor/src/theme-and-order.test.ts:57-58` 已在用）。关键规则（行号均已核实）：

1. **入口签名**：`formatStyle(themeCss, classNames, id?, defaultData?, data?)` 在 **`custom-style.ts:190`**（返回 `{ value, origin }`）；`themeCss` 结构为 `{ [classKey]: { [propOrStateKey]: value } }`，`classNames` 为各渲染器声明的 `CustomStyleClassName[]`（含 `key` 与按状态分的 `weights: { important, parent, pre, suf, inner }`）。生成类名为 `${item.key}-${id.replace('u:', '')}`（`themeCss` 含 `${...}` 表达式且 `data.index` 为数字时追加 `-${data.index}`）。
2. **状态后缀拆分（`custom-style.ts:214-238`）**：遍历 `body` 键——含 `:default` / `:hover` / `:active` / `:focused` / `:disabled` 的键剥掉该后缀后归入对应状态桶（如 **`background:default` → `default` 状态桶下的 `background`**），无后缀键也归入 `default`；跳过 `$$id` 与 falsy 值。随后 `handleInheritData`（`inheritValueMap` 在 `:51`）处理 `inherit` 数据继承。
3. **选择器与伪类（`custom-style.ts:177-183` `STATUS_PSEUDO`、`:281-289`）**：生成 `${parent} .${cx + pseudo} ${inner}{ ... }`，其中 `cx = (weights.pre||'') + className + (weights.suf||'')`，`weights.important` 给声明加 ` !important`。`STATUS_PSEUDO` 精确映射：`default: ''`、`hover: ':hover'`、`active: ':hover:active'`、`focused: ''`、`disabled: ''`。**注意 `focused` 和 `disabled` 在 `STATUS_PSEUDO` 里也是空串**——这一点与 Amis 完全一致（Amis `packages/amis-core/src/utils/style-helper.ts:181-186` `status2string` 同样 `focused: ''`, `disabled: ''`，`:288` 附近有注释 `// TODO:切换状态暂时先不改变组件的样式`，状态类名靠 `weights[status]` 的 `parent`/`suf`/`pre` 等补全）。因此 `ED-NP1-13` 做多状态 `themeCss` 联动时，**要核对各目标组件的 `classNames` 配置是否带齐 5 种状态的 `weights`**，而不是想当然只改 `STATUS_PSEUDO`。
4. **值与嵌套对象扁平化规则（`valueMap` 在 `custom-style.ts:25-48`，扁平化逻辑在 `:243-280`）**：
   - 标量值：CSS 属性名取 `valueMap[key] || key`，非 `--` 开头的自定义属性做 kebabCase；`valueMap` 已内置 `marginTop/marginRight/marginBottom/marginLeft` → `margin-*`、`paddingTop/...` → `padding-*`、`top-border-width` → `border-top-width`（及 `right/bottom/left-border-width`、`top/bottom/left/right-border-style` 与 `-color` 全套四向边框属性）、`fontSize` → `font-size`、`fontWeight` → `font-weight`、`lineHeight` → `line-height`。
   - **对象值**：`key === 'radius'` 时特殊拼成四角 `border-radius`：`[style['top-left-border-radius'] || 0, style['top-right-border-radius'] || 0, style['bottom-right-border-radius'] || 0, style['bottom-left-border-radius'] || 0].join(' ')`；其它对象（如 `font:default` 的 `{color, fontSize, fontWeight, lineHeight}` 或 `padding-and-margin:default` 的 `{marginTop, paddingLeft}`）遍历其 `subKey` 逐个 `fn(subKey, value)` 压平成对应 CSS 声明（注意只压平一层）。
   - `iconSize` 特殊同时输出 `width`、`height`、`font-size`。
   - 单测实证可写格式（`custom-style.test.ts:85-109`）：`'font:default': { color: 'red', fontSize: '14px', fontWeight: 700 }`、`'padding-and-margin:default': { marginTop: '4px', paddingLeft: '8px' }`、`'background:default': '#fff'`；`:177-187` 实证 `'radius:default': { 'top-left-border-radius': '4px', 'top-right-border-radius': '4px' }` 输出 `border-radius: 4px 4px 0 0;`。边框对象按 `valueMap` 对应写 `{ 'top-border-width': '1px', 'top-border-style': 'solid', 'top-border-color': '...' }` 等键。
   - `manager.updateField`（`packages/vamis-editor/src/manager.ts:690-699`）对带点字段名用 `setByPathCopy` 写嵌套路径；`SchemaControls.vue:165-203` 通过 `provideData` + `provideValueHost` 把字段值透传并 `emit('patch', name, value)` → `VamisEditor.vue:811-813` `patchPanel` 写回，字符串原样透传（`convertPanelWriteValue` 仅把空串转 `undefined`）。

##### 9.7.6.3 Theme 取色器实测与复用边界（`ED-NP1-11`、`ED-NP2-10`）

来源：`/tmp/editor-v2-audit/extra-spots/report-pin-color.json` 的 `themeColorPicker`（全部 `page.mouse.click` / `keyboard.type` 实测）与 `6a`–`6d` 面板截图。

- **触发器不是 `<input>`**：
  - 以输入框背景为例，外层 `data-amis-name="themeCss.inputControlClassName.background:default"`（**注意冒号属于末段键名的一部分**：落库是 `themeCss.inputControlClassName` 对象的 **`"background:default"`** 键，源码 `helper.tsx:197-208` `inputStateFunc` 背景字段 `name` 为 ``themeCss.inputControlClassName[`background:${state}`]``、`labelMode: "input"`、`needGradient: true`、`needImage: true`；模板 `tpl/style.tsx:1061-1070` `theme:colorPicker` → `type: 'amis-theme-color-picker'`）。
  - 触发器 DOM 为 `div.Theme-ColorPicker.Theme-ColorPicker--input`（**DIV，非 input**，实测 `256×32` 于 `x=1332, y=841`），内部依次是：22×22 色块 `.Theme-ColorPicker-label`（初始背景 `rgb(255,255,255)`）、**只读文本 div** `.Theme-ColorPicker-input`（显示如「纯白填充-#ffffff」，也是 DIV 不是文本框）、右侧箭头 `.Theme-ColorPicker-arrow`（`icon-right-bold` SVG）；触发器内部真实 `<input>` 数量 **`realInputCountInsideTrigger: 0`**。
- **弹层与四页签**：
  - 点击触发器在触发器**左侧**弹出 `cxd-PopOver.cxd-PopOver--left`，实测 `rect: {x:1090, y:559, w:242, h:441}`。
  - 固定 **4 个页签**：**`主题颜色`（默认 active）/ `自定义颜色` / `渐变` / `图片`**（对应源码 `tabMap` 的 `ThemeColorList` / `CustomColor` / `GradientColor` / `ImageInput`）。
- **「主题颜色」页（默认）**：
  - 共 **43 个可见色块** `.ThemeColorList-content-label`（外层点击区 > `.ThemeColorList-content-label-inner` 色块），分组构成精确为：**通用 2**（「透明」与「无」无红色斜杠项）+ **品牌色 4 + 文字 5 + 填充 4 + 线条 4 + 失败色 4 + 警告色 4 + 成功色 4 + 链接色 4 + 提示色 4 + 其他色 4**（`2+4+5+4+4+4+4+4+4+4+4 = 43`）。
  - 默认页输入框**只有 1 个 `type="text"` 搜索框**（`SearchBox`，placeholder **`输入色值或名称搜索`**），没有 hex 值输入框（`ColorPicker.tsx:118-200`）。
  - 写回实测：点通用「透明」→ 写 **`"transparent"`**（触发器文本变「透明」，弹层保持打开）；点「品牌色」第 1 个色块（计算色块背景 `rgb(36,104,242)`）→ 写 **`"var(--colors-brand-5)"`**（CSS 变量字符串，**不是 hex 也不是 rgb()**）到 `themeCss.inputControlClassName["background:default"]`，触发器文本显示「常规-#2468f2」（`findColor` 把 `var()` 映射成 label + realValue 显示，色块用 realValue 渲染），弹层保持打开。
  - 底部「常用颜色」预设区 `.Theme-ColorSelect-PresetColors`：标题「常用颜色」，初始 `localStorage.presetColors` 为空时显示占位文案 **`点击上方颜色添加`**（色块数 0）；选中颜色后 `colorOnChange` 调 `setPresetColor` **自动加入常用颜色（最多 8 个）**（`ColorPicker.tsx:932-1122` 读 `localStorage.presetColors`）。
- **「自定义颜色」页**：
  - DOM：`.Theme-CustomColor` 内嵌 `react-color` **`SketchPicker`**（宽 216px，含 HSV 色板、色相/透明度滑条与 5 个输入框：hex 初始 `2468F2`（**不带 `#`**）、`R=36`、`G=104`、`B=242`、`A=100`；`SketchPicker` 配 `presetColors={[]}` 自身无预设格）。
  - 写回实测：hex 输入 `FF0000` → 写 **`"#ff0000"`**（小写带 `#` hex）；点击饱和度区 → 写 **`"#b42525"`**；源码规则（`ColorPicker.tsx:279-301` `onChangeComplete`）：**`alpha === 1` 时 `onChange(value.hex)`，否则 `onChange(\`rgba(${r}, ${g}, ${b}, ${a})\`)`**。
- 源码总位置（Amis `packages/amis-theme-editor-helper/src/renderers/ColorPicker.tsx`）：`labelMode` 与 `needGradient/needImage` `:37-39`；`findColor` `:96-116`；`ThemeColorList` 通用色与 SearchBox `:118-200`、分组色板点击 `setColor(color.value)` `:206-261`；`CustomColor` `:279-301`；`PresetColors` `:932-1122`；`ColorSelect` Overlay 四页签 `tabMap` 切换 `:1125-1256`；触发器 `div.Theme-ColorPicker--input` 色块/文本/清除叉/箭头 `:1300-1383`；`ColorPickerControl` 注册 `:1388-1415`。

**Vamis 可复用资产与差异（决定怎么实现而不重造轮子）**：

- `@maxid-open/vamis-ui` **没有 ColorPicker 原语**（`src/ui/` 无 `color-picker` 目录、`src/index.ts` 无导出）。
- 已有完整 `input-color` 渲染器：`packages/vamis/src/renderers/form/InputColor.vue`（内部子组件 `ColorSketch.vue` 未从包入口导出），在 `packages/vamis/src/extras/form.ts:19` 注册 `type: "input-color"`、`register.ts:64` 默认引入。
  - 功能已具备：触发器为 `button.vamis-color-picker__preview` 色块 + 可编辑色值 input + 清除按钮；弹层 `ColorSketch` 含色板、色相/alpha 滑条、hex/RGBA 通道输入与 presets 色板；支持 `schema.presetColors`（字符串数组或 `{color,title}` 对象数组）自定义色板。
  - 与 Amis 的差异/坑：
    1. 默认 `format` 是 `"hex"`（`packages/vamis-core/src/utils/color.ts:30-33` `colorFormatOf`），`INPUT_COLOR_PRESETS`（`color.ts:12-28`）**全是 hex 字面量**（如 `#D0021B`），不含 `var(--colors-*)` 主题 token；且 `format` 为 `hex`/`rgb` 时 `InputColor.vue` 默认隐藏 alpha（`showAlpha`）。
    2. 若把 `presetColors` 传 `var(--colors-brand-5)` 字符串：`pickPreset` 对 `parseColor` 解析不了的字符串会原样写回该字符串本身，因此**写回 `var(...)` 可行**；但 `previewStyle` 因 `parseColor`（只解析 hex/rgb/hsl 字面量）失败会把预览色块回落成灰色 `rgb(204,204,204)`，除非用浏览器 canvas/CSS 解析 `var()`——`ED-NP1-11` 必须处理主题变量色块的预览显示，不能出现一堆灰块。
    3. `input-color` 触发器是「色块 + 可编辑 input」标准表单控件样式，而 Amis `labelMode: "input"` 是「色块 + 只读标签 div + 右箭头」；且 `input-color` 没有主题 token 分组色板/搜索、渐变与图片页签。
  - 写回链路已验证可通：`SchemaControls` 对 `{ type: "input-color", name: "themeCss.inputControlClassName.background:default" }` 会通过 `manager.updateField` 的点路径 `setByPathCopy` 写到 `themeCss.inputControlClassName` 下的 `"background:default"` 键（键名中 `:` 不影响按 `.` 分段）。

**各新待办对应关系汇总**：

- **`ED-NP1-11`**：外观颜色字段统一升级为色块触发器（色块 + 文本/标签 + 箭头/清除），支持主题变量 `var(--colors-*)` 与自定义色（hex / rgba），兼容并正确写入 `themeCss.<ctrl>["background:default"]` 键（`formatStyle` 已能正确消费该键名，见 `custom-style.ts:224-225`）。
- **`ED-NP1-12`**：外观「自定义样式」由 JSON 文本域改为带选择器的 Monaco 标准 CSS 代码编辑（多 selector 块对齐 Amis `ae-SingleThemeCssCode`），并同步补运行时标准 CSS 字符串支持（修 `Page.vue:191` + `style.ts:318` `buildCssBlock` 对 string 返回 `''` 的问题，核清 `themeCss` 与自定义 CSS 的样式注入职责，补 XSS/CSS 注入安全过滤与单测）。
- **`ED-NP1-13`**：外观组实现「状态」切换 select（常规/悬浮/选中/禁用等按组件映射到 default/hover/active/focused/disabled），各状态控件读写 `themeCss.<ctrl>` 下带 `:default`、`:hover`、`:active`、`:focused`、`:disabled` 后缀的键，并核对组件 `classNames` 的 5 状态 `weights` 使 `formatStyle` 输出对应选择器与预览样式联动。
- **`ED-NP1-16`**：边框（四向点选 + 线型 + 宽度 + 颜色 → `top/right/bottom/left-border-width/style/color` 键）、圆角（统一/四角 → `radius:default` 的 `top-left-border-radius` 等四角对象）、边距（外/内边距 4 向数值 → `padding-and-margin:default` 或对应对象键 `marginTop`/`paddingLeft` 等）结构化编辑器，严格按 §9.7.6.2 的 `formatStyle` 对象规则与 `valueMap` 对接，不另造不被消费的键名。
- **`ED-NP1-18`**：用共享区域外观 Schema builder 将 Page、Panel、Form 及其他使用 `theme:base` 的区域组统一为 Amis 的控件集合与顺序，复用 `ED-NP1-11` / `ED-NP1-13` / `ED-NP1-16`，补背景、阴影和标题文字扩展；逐组核对 `regions` 显隐、状态键、精确 Schema 写回和真实区域计算样式，避免子控件交付后整页仍不对标。
- **`ED-NP2-10`**：在 `ED-NP1-11` 基础上补齐取色器「渐变 / 图片」两个页签、「主题颜色」页的分组主题 token 色板（`var(--colors-*)`）与 SearchBox 搜索（placeholder「输入色值或名称搜索」）、以及 localStorage 持久化的「常用颜色」预设（最多 8 个，空态文案「点击上方颜色添加」）。

#### 9.7.7 顶栏、快捷键、源码、面包屑、移动预览（`ED-NP2-02`–`ED-NP2-05`、`ED-NP2-08`）

来源：`extra-spots` item 7 的 `7a`–`7e` 子检查（干净 localStorage 下真实鼠标点击顶栏入口）。

##### 9.7.7.1 顶栏减法与「当前可用快捷键」弹窗（`ED-NP2-02`）

| 位置/控件 | Amis 实测 | Vamis 实测与源码位置 |
|-----------|-----------|----------------------|
| 外层 48px 顶栏左侧 | `.Editor-header`（`#headerBar`）高 **48px**（`y=0..48`）白底；左侧仅 `.Editor-title` 文字「amis 可视化编辑器」+ demo 链接「面板模版」，**不拼接当前节点路径** | 中心列第一行 `div.h-12`（高 48px，`VamisEditor.vue:1108-1125`）左侧写 **`Vamis 可视化编辑器 / 页面`**——把品牌文字与当前选中节点名（且取 `selected.info?.name \|\| selected.label` 插件名，选中按钮时显示「/ 按钮」而非「按钮甲」）拼在一起 |
| 撤销 / 重做 | Amis 顶栏 **DOM 中撤销/重做按钮数量为 0**（`undoRedoInDom=0`） | 顶栏右侧有文本字符按钮 **`↶`**（title=撤销）和 **`↷`**（title=重做）——用 Unicode 字符当图标而非 SVG（`VamisEditor.vue:1114` 附近） |
| 中间模式切换 | 居中 `.Editor-view-mode-group` 两个纯图标块（PC `pc-preview` / 手机 `h5-preview` 内嵌 SVG，DOM 无文字标签），激活项浅灰圆角底 + 蓝图标 | 有 `pc-preview`/`h5-preview` 图标按钮，但外框套了灰色 `bg-muted` 底槽（细节差异） |
| 尺寸文本 / 源码按钮 | PC 模式下**没有 px 尺寸文本、没有「自适应」字样或按钮**，**没有「源码」按钮** | 顶栏右侧有纯文本 span「自适应」（`canvasSizeLabel`，`title="画布尺寸（可拖拽右侧 / 底部 / 右下角手柄）"`）和 **`</> 源码`** 按钮（`VamisEditor.vue:1118-1123`）——加上左轨 `mt-auto` 的源码按钮，Vamis 有**两个源码入口** |
| 快捷键入口 | 预览按钮左边有键盘图标按钮 **`.shortcut-icon-btn`**（自定义 `editor-tooltip="点击查看当前可用快捷键"`），Amis 右侧 `.Editor-header-actions` 只有该快捷键按钮与「预览」按钮 | **无快捷键帮助按钮**，全组件无「当前可用快捷键」说明弹窗（DOM 无 `shortcut-icon-btn`） |
| 「预览」按钮 | `div.header-action-btn` 实测 **72×32px**（`x=1504, y=7.5` 紧贴右端），蓝底 `rgb(36,104,242)` 白字（`packages/amis-editor/examples/Editor.tsx:744, 778-785`） | 蓝底 `<Button>预览</Button>`（高度约 30px） |

**Amis「当前可用快捷键」弹窗实测（子检查 `7b-shortcut-modal`；源码 `packages/amis-editor-core/src/component/base/ShortcutKey.tsx:101-177`）**：

- 点击 `.shortcut-icon-btn` 弹出标题 **`当前可用快捷键`** 的小尺寸 Modal（`size: "xs"`，带右上角关闭 X），内共 **11 条** `.shortcut-item`（每项左中文名、右按键块，Mac 环境显示 `⌘`）：
  1. 复制 `⌘c`　2. 粘贴 `⌘v`　3. 剪切 `⌘x`　4. 撤销 `⌘z`　5. 重做 `⌘Shiftz`　6. 保存 `⌘s`　7. 预览/编辑 `⌘p`　8. 删除 `Delete`　9. 删除 `Backspace`　10. 向上移动 `⌘↑`　11. 向下移动 `⌘↓`。
- `ED-NP2-02` 除做快捷键弹窗外，还要落实顶栏减法（去 `↶`/`↷` 字符撤销重做、去 PC 尺寸文本「自适应」与顶栏「</> 源码」按钮、左侧品牌文字不拼当前选中节点名、PC/移动纯图标组居中、快捷键按钮放预览左侧）。

##### 9.7.7.2 面包屑（`ED-NP2-03`；`ED-P1-04` 保留窄口径备注）

旧项 `ED-P1-04`（画布上方可点击祖先面包屑）保留 `[x]` 窄口径：只证明祖先链按钮可点、`setActiveId` 跳选正确且右面板同步；以下形态差异归 `ED-NP2-03`（子检查 `7a-topbar-layout`、`1b`）：

- **Amis**：编辑器内第二行 `.ae-Header` 位于 **`y=48`、高仅 `23px`**，左侧只渲染 `.ae-Breadcrumb`（`Editor.tsx:666-675`），右侧预留容器 `#aeHeaderRightContainer` 默认 `children = 0` 完全空置。面包屑显示 `item.label`（`Breadcrumb.tsx:204-266`）：选中按钮 `label="按钮甲"` 时实测显示 **`页面 > 按钮甲`**；**每级项在同级兄弟多于 1 个时带隐藏下拉列表 `ul.hoverShowScrollBar`**，hover 展开可选兄弟节点快速切换。
- **Vamis**：第二行独立面包屑 `.vamis-editor-breadcrumb` 为 `h-8`（**高 32px**，比 Amis 23px 高 9px，y=175.5 随外层页面偏移，`VamisEditor.vue:1127-1142`），且顶栏左侧已重复显示一遍 `/ 当前节点`。面包屑文字用 `node.info?.name || node.label`（`:1138`）显示 **`页面 > 按钮`** 而非「按钮甲」；只是平铺 `<button>` + `>` 分隔符，**没有同级兄弟悬停下拉菜单**。

##### 9.7.7.3 源码面板作用域与入口位置（`ED-NP2-04`；`ED-P1-09` 保留窄口径备注）

旧项 `ED-P1-09`（左侧「源码」由居中 Modal 改为左面板内嵌 Monaco 实时编辑）保留 `[x]` 窄口径：只证明了内嵌 Monaco 无遮罩、编辑合法文本能更新画布、非法文本保留上一份有效 Schema。下列规则差异归 `ED-NP2-04`（子检查 `7d-source-entry-and-editor`）：

- **Amis**：
  - 入口：左轨第 4 个图标（`ae-Editor-codePane`，图标 `editor-code`、tooltip「代码」，位置紧跟「大纲」下方 `x=0, y=248, 48×48`，不是 `mt-auto` 沉底）。插件显示有明确条件（`packages/amis-editor-core/src/plugin/Code.tsx:22-38`）：**仅 `store.jsonSchemaUri` 存在且当前无多选（`selections.length === 0`）时才 push 该 panel**；demo 配了 `$schemaUrl` 故显示。
  - 面板头部与编辑器：左面板头部标题为 **「源码」+ 右上角 pin 固定图标**；主体 `AMisCodeEditor`（Monaco，带 `$schema`/`$schemaUrl` JSON Schema 校验提示，**只有 JSON 源码、无 YAML/JSON 页签**；`CodeEditorPanel.tsx:5-46`）。
  - **数据源是当前选中节点**：`store.valueWithoutHiddenProps`（`packages/amis-editor-core/src/store/editor.ts:599-614`）取 **`JSONGetById(self.schema, self.activeId)`** 并用 `JSONPipeOut` 过滤隐藏 props（`$$id` 滤除，保留 schema 自身 `id` 如 `u:...`）；面板**随选中组件切换编辑对象**（截图时为选中 Page 的 JSON，选中 Form 时应为 Form 的 JSON）。编辑 `onChange` 调 `manager.patchSchema(true)` 写回当前节点（粘贴时额外 `reGenerateNodeDuplicateID` 重生成重复节点 id）。
- **Vamis 现状**：
  - 入口 2 处：左轨 `mt-auto` 沉底按钮（`VamisEditor.vue:939-945`）+ 顶栏 `</> 源码` 按钮（`:1123`）。源码面板顶部不是「源码 + pin」，而是左侧「← 组件」蓝色链接 + 右侧「规范化为 IR」链接按钮（`:1073-1095`），编辑区顶部有 **YAML / JSON 双 Tab**（`packages/vamis-editor/src/EditorSourcePanel.vue:102-103`）。
  - **数据源是整棵根 Schema**：`onSourceUpdate`（`VamisEditor.vue:504-514`）解析后执行 **`manager.setSchema(parsed.root, true)`**——不分当前选中节点，编辑和替换的都是整个页面根 Schema（不随选中切换、不做隐藏 props 过滤，也没有多选禁用逻辑）。
- **`ED-NP2-04` 改造要点**：源码面板绑定当前选中节点（`activeId` 变化时切换编辑目标；无选中回退策略写清）、JSONPipeOut 过滤隐藏 props 后用节点级 patch 写回（保留粘贴时 ID 去重语义）、补多选（`selections.length > 0`）与无 schema URI 时的禁用/隐藏规则（Amis 是 `jsonSchemaUri && !selections.length` 决定 code 页签 push 条件，面板内多选禁用规则以 Amis 当前选中态实测为准）、左轨第 4 枚位置与「代码」tooltip 对齐（配合 `ED-NP1-01`），顶栏「源码」按钮去留归 `ED-NP2-02`。

##### 9.7.7.4 移动预览真实尺寸标签与机型工具条（`ED-NP2-08`）

来源：子检查 `7e-mobile-device-toolbar`（真实点击顶栏 h5 图标后实测）。

- **Amis 实测**：
  - 干净状态点顶栏第 2 个 `.Editor-view-mode-btn`（h5 图标）进入移动编辑模式：**未自动进入 preview**（header 右侧按钮仍是「预览」），面包屑 `.ae-Header` 仍在，左右面板都保留显示；画布为黑色圆角手机外框内嵌 1 个 iframe。
  - **手机外框上方居中有完整设备调试工具条 `MobileDevTool`**（`packages/amis-editor-core/src/component/Editor.tsx:676-688` `isMobile` 时渲染，`onChangeScale -> store.setScale(scale/100)`；切换入口 `examples/Editor.tsx:725-739` `handleTypeChange(EditorType.MOBILE)` 只改 `type` 不改 `preview`），包含：**「尺寸:」文字 + 机型下拉（`cxd-Select`，默认显示 `iPhone SE`）+ 分辨率文本 `375 × 667` + 缩放下拉（默认 `100%`，可改缩放触发 `setScale`）+「自适应」按钮 + 最右侧横竖屏旋转图标按钮**。默认机型标准视口为 **iPhone SE `375×667`**（手机外框边框另算）。截图 `/tmp/editor-v2-audit/extra-spots/amis-7-mobile-clean-edit.png`。
- **Vamis 实测**：
  - 一致点：点击 `aria-label="移动"` 按钮后同样保留左面板（260px）、右面板（280px）、面包屑，画布也有黑色圆角手机外框 + 同源 `iframe.vamis-editor-frame` 隔离渲染（`setMobile` 在 `VamisEditor.vue:748-750` 切 `internalMobile`）。
  - 差异 1（缺设备调试工具条）：手机外框上方**没有居中 `MobileDevTool` 横条**——无机型下拉（无 iPhone SE 等预设）、无「100%」缩放下拉（不支持画布缩放预览 `store.setScale`）、无横竖屏切换按钮（`Editor.tsx:676-688` 对应物）。
  - 差异 2（尺寸标签数值不准）：顶栏右侧只显示静态纯文本 **`395px × 812px`**，但实测内部 `<iframe>` 元素的 boundingBox 是 **`width=375, height=792`**——宽差 20（395→375）、高差 20（812→792），标签把外手机壳尺寸当成了视口尺寸；且 iframe 高度 `792` 与标准机型 `375×667` 也不一致。根因：`VamisEditor.vue:161-179` 移动默认 `canvasWidth=395, canvasHeight=812`，`canvasSizeLabel` 直接用该状态拼 `` `${width}px × ${height}px` ``（`:1118-1122` 渲染），未量 iframe 真实内容视口尺寸。截图 `/tmp/editor-v2-audit/extra-spots/vamis-7-mobile-mode.png`。
  - 注：这与 §9.3 桌面预览退出高度塌陷无关（移动模式另走 `canvasWidth`/`canvasHeight` 固定宽高分支，见 `VamisEditor.vue:161-169`）。

### 9.8 旧勾选回退、窄口径边界与进度校准结论

#### 9.8.1 表 1：回退 5 项旧 `[x]` → `[ ]` 的依据与新待办映射

以下 5 项在 TODO LIST 中原状态从 `- [x]` 改为 **`- [ ]`**（保留原条目内容与执行历史，在其后追加二次复核回退说明与新编号链接；具体文案格式与 TODO LIST 第 9 节保持统一）。

| 回退编号与原条目主题 | 新待办映射 | 原验收错在哪（为什么原来能通过窄口径检查） | 二次复核实测证伪证据位置 |
|----------------------|------------|----------------------------------------------|--------------------------|
| **`ED-D06`**（Page 全屏画布与默认四区、区域显隐实时联动） | `ED-NP0-01`、`ED-NP0-02`（关联 `ED-NP2-06`） | 原验收把「设计态 Page **默认显示**标题栏/工具栏/边栏/内容区并渲染占位」本身当成了对齐目标，且只验证了「注入假占位不污染业务 Schema 导出值」与「区域展示 `joinValues:false` 取消 `body` 能隐藏正文可撤销」。它没有验证 Amis 真实规则是 **`regions` 未含 aside/toolbar 且 Page 未激活时 toolbar/aside DOM 根本不挂载，仅选中/drop 命中注入 dummy 才临时挂载**；也没检查画布节点 ring class、根 `dropPath=''` 冲突、空 `selectedPath` 回退 `''`、占位共享父 path 被描边。 | Amis 选中 Page vs 未选中/选中 Form 的 toolbar/aside DOM 有无与 Form 宽 `1235/955 ↔ 795px`（`box-region/report.json` `partA.amis.s2_page`/`s3_form`/`s5_none`，`sourceRefs.amis` `Page.tsx:913,1044-1046`、`ContainerWrapper.tsx:78-122`）；Vamis 四态与无选中态 toolbar/aside 假占位常驻、Form 恒宽 760、根 Page 恒 `ring-2 ring-dashed ring-primary` 或无选中 `ring-2 ring-primary ring-offset-1`、占位 `wrapperCls` 带 `ring-2`（`partA.vamis`、`summary.vamisDeviations`）。根因源码：`VamisEditor.vue:86, 134-137, 152-156`、`preview.ts:16, 45-55, 74-86`、`SchemaRenderer.vue:259-271, 447-448`。截图 `amis-s2-page.png` vs `vamis-s2-page.png`、`amis-s5-none-real.png` vs `vamis-s5-none-real.png`。 |
| **`ED-D09`**（Form / Panel 区域与画布空区域占位补齐） | `ED-NP0-08`、`ED-NP0-01`（关联 `ED-NP1-17`、`ED-NP2-06`） | 原验收只证明了 `Form.vue`/`Panel.vue` 运行时已消费 `schema.actions`、右键「插入组件」子层有 `表单集合/操作区`/`内容区/按钮组` label，以及往 `actions` 等数组手动塞值后有占位显示。它误把「插件声明了 `actions` region 且运行时能消费」当成「画布空区域占位补齐」——实际 `injectRegionPlaceholders` 的 `PLACEHOLDER_REGIONS` 根本不含 `actions`，Form 激活时画布里**连「操作区」占位都没注入，默认提交按钮也没被替换**；而空容器常驻占位与 Tabs toolbar 激活占位规则也整体验错。 | `box-region/report.json` `partA.vamis.s3_form`（选中 Form 无「操作区」可见占位、仍显示默认提交按钮，Form 高 249.38 vs Amis 351.38 且出现「操作区」929×23 占位、恢复默认 submit 规则见 `partA.amis.s4_input`）；`partC.panel`（Panel 空 actions 两站都不显示占位，原条「Panel 空 actions 显示占位补齐」方向过头）；`partC.tabs`（Amis 选中 Tabs 有「工具栏」904×34 占位，Vamis 无）。源码：`preview.ts:14, 99-101`（`PLACEHOLDER_REGIONS` 缺 `actions`）、`builtins.ts:27-55`。 |
| **`ED-P0-03`**（接口字段使用 API 配置弹层（ApiControl）与 Form「使用场景 / 数据源」选择入口） | `ED-NP0-04`、`ED-NP0-05`（原条目附带的 Form「使用场景 / 数据源」入口缺口另见 `ED-NP1-04`） | 原验收标准定得太低：只要求「点齿轮弹出 `role="dialog"` 可见、改 URL 和 method 确认后 schema 写成合法值、非法 JSON 有提示不破坏原值」。实测虽然弹了窗、写了 URL/method、非法 JSON 拦住了，但弹窗只有「接口配置」576px 单页（Amis 是 800px「高级设置」三页签），method 缺 `PATCH`、自造了运行时从不读的 `qs` 死键、确认时**整体覆盖** `initApi` 丢掉未编辑键，且标题承诺的 Form「使用场景 / 数据源」入口根本没实现（`dsType/feat` 保持未接）。更没核对运行时：`silent`/`messages` 对 Page `initApi` 根本未消费。 | `panel-dialogs/report.json` `investigationA_api.vamisEditor`（`dialogLive` 576×538 无页签、select 4 项缺 patch、`confirmDialog` 整体覆盖逻辑）与 `investigationA_api.amis`（800px「高级设置」三页签、五档 method 默认 GET、`dataType` 初始不强制选中、`cache`/`responseType` pipeIn·pipeOut、`APIControl.tsx:315-344` 合并写回、`initApiWritebackObserved`）；`vamisRuntimeApiMatrix` 第 5/15/16 行（`silent`、`messages` 对 `initApi` 为 false，`qs` 为 false 死键）。截图 `amis-api-dialog-full.png` vs `vamis-api-dialog.png`。 |
| **`ED-P1-03`**（工具条补「上下文数据」按钮与数据查看弹窗（DataDebug）） | `ED-NP1-03` | 原验收只断言了「工具条首按钮 `title` 为上下文数据 + 弹出的 `<pre>` JSON 里 `includes` 能找到 `ctxUser: "张三数据域"` + 能关闭」。`JSON.stringify` 整棵数据域当然会包含 `ctxUser`——但它在第 8 行之后、被 `__super`/`__prev`/`__changeReason`/`__scoped` 和 `[Circular]` 包围，且没有 Amis `DataDebug` 的「当前/上层/上 N 层」原型链层级列表、没有可折叠只读 JSON 树。以「JSON 字符串包含某业务值」当 DataDebug 对齐是典型断言过宽。 | `extra-spots/report.json` `items[0].subChecks[0]`（`1a-context-data-modal`）：Amis Modal `800×443`、`.aeDataChain` 左侧 60px `当前/上层/上2层/上3层` + 右侧 `react-json-view` `collapsed=2` 只读树、点「上层」切到原型层 `{__query:{},__params:undefined}`、底部「确认/取消」只关闭不写回；Vamis `512×648` Dialog + 单个 `<pre>`、首屏内部键淹没、`context-data.ts:32-67` 只滤 `$$` 不滤 `__`。截图 `amis-1-context-data-modal.png` vs `vamis-1-context-data-modal.png`。 |
| **`ED-P1-05`**（区域高亮蓝框与「区域名 + 一键清空」蓝色胶囊（RegionHLBox）） | `ED-NP0-08`（关联 `ED-NP0-01`、`ED-NP0-02`） | 原验收标准写「选中 Page 时内容区/工具栏/边栏出现区域高亮与对应中文蓝标签；点清空数组变空」，实测 Vamis 点清空确实把数组清空了——但 Amis `RegionHLBox` 的真实行为是 **`activeRegion=''` 时选中多区域容器全部 rhlbox 隐藏**、只有 `isOnlyChildRegion` 或 `activeRegion`/hover/drop 命中具体区域才 `is-highlight` 显示。原验收把「任何时候选中都常亮画蓝框胶囊」误当成 Amis 行为复刻，方向本身相反；也没检查蓝框矩形是否套准区域（「操作区」套了整个 Form）。 | `box-region/report.json` `partA.amis.s2_page`（Page 选中 `activeRegion:''` 时 3 个 rhlbox 全部 `visibility:hidden`）与 `s3_form`（Form 选中 2 个 rhlbox 全 `hidden`）对比 `s1_initial`（`activeRegion:'body'` 时仅 `body` `is-highlight` `1px solid rgb(50,107,225)`）；`partA.vamis.s3_form`/`s4_input` `vamisOverlays.regionBoxes`（选中 Form 叠 3 个常亮框、「操作区」框 `760×249.38` 套整个 Form；选中 input 仍框出 `734×139` 表单区域大框）。源码：`EditorRegionHighlight.vue:42-70, 89-117`、`editor.css:1027` vs Amis `Preview.tsx:755-772`、`RegionHLBox.tsx:54`、`store/editor.ts:364-385`。 |

#### 9.8.2 表 2：保留 `[x]` 但补窄口径边界备注的 7 项

以下 7 项保留 `- [x]`（已交付部分真实存在、单测/回归通过），但必须在条目末尾补充「窄口径边界备注」，写明**只证明了什么、不含什么（对应新编号）**，防止后续据此宣称 Amis 对应模块已完整对齐。

| 保留编号与原条目主题 | 保留 `[x]` 已证明的范围 | 明确**不包含**的范围（对应新编号） |
|----------------------|------------------------|-------------------------------------|
| **`ED-D07`**（占位浅灰色精确对齐） | 单个已渲染占位元素 `.vamis-editor-region-placeholder` 的计算样式颜色/边框对齐 Amis：`color: rgb(184,186,191)`、`background: rgba(10,19,37,0.05)`、`border: 1px dashed rgb(206,208,211)`，及工具栏占位 23px 高、深色可读覆盖。 | 不含占位**何时显示/隐藏与区域是否挂载**（Page toolbar/aside 假占位四态常驻是错的 → `ED-NP0-01`）；不含 Form 激活「操作区」占位与提交按钮互斥、Tabs toolbar 激活占位（→ `ED-NP0-08`、`ED-NP1-17`）；不含 flex 占位英文 `items` 36px 宽度塌陷与各容器占位高度差（→ `ED-NP2-06`）；不含占位 wrapper 共享 path 被加 `ring-2`（→ `ED-NP0-02`）。 |
| **`ED-P1-08`**（快速构建向导能真正按配置生成表单项 / 列结构） | `scaffoldFormForType` 对 Form / CRUD / `input-table` 的通用列表编辑器能预填现有 `body`/`columns`，真实鼠标增删行、改 label/name 后点「确认」能同时更新 `title` 与重建后的 `body`/`columns` 数组且保留原项额外键（`canRebuild` 基础数据通路）。 | 不含 Form「表单创建向导」的使用场景/数据来源/API 控件/字段类型下拉/操作勾选（→ `ED-NP1-04`）；不含 CRUD「增删改查快速开始-CRUD」的 API 控件/格式校验自动生成列/7 项启用功能/列类型（→ `ED-NP1-05`）；不含 crud2 `stepsBody` 两步向导与入口（→ `ED-NP1-06`）；不含普通 table「快速构建表格」入口与类型下拉（→ `ED-NP1-07`）；不含 footer 确认/取消顺序（确认左取消右）。 |
| **`ED-P2-01`**（外观页区域级样式分组与 `themeCss`） | Page / Form / Panel 等已按区域建立外观分组，默认背景/文字色能写入对应 `themeCss` 字段，画布预览克隆体通过确定性 `id` 让区域颜色实时生效。 | 不含完整区域级外观构建器：Amis 每组统一的状态、边框、圆角、边距、背景、阴影与标题文字扩展，以及按 `regions` 显隐、逐组字段顺序和背景/阴影运行时效果，均由 `ED-NP1-18` 集成验收；子控件分别见 `ED-NP1-11`–`ED-NP1-13`、`ED-NP1-16`、`ED-NP2-10`。用户补充截图 `AIR_Screenshot_2026-12-25_11-26-38.png` 证明仅凭分组名和颜色写回不能判定外观页已对齐。 |
| **`ED-P2-02`**（物料 `description` 与 `docLink` 文案丰富度） | 113 项系统物料与 14 个预设的数据层 `description` 已是 Amis 同源中文功能说明，`docLink` 指向本站存在的 `/components/...` 路由；在插入/替换选择抽屉卡片上已渲染描述文本与 `target="_blank"` 的本站「详情」链接（数据可复用，链接文案安全）。 | 不含左侧物料卡 hover 时在右侧露出 `16×16` `editor-help` 问号图标，也不含 hover 该图标才在右侧弹出的白底富提示（标题 + 描述 + 可交互「详情」链接 + `previewSchema` 预览）——Vamis 左栏物料卡仍只有原生 `title`（→ `ED-NP1-02`）。 |
| **`ED-D10`**（选中工具条 `toolbarPopover` 与前/后插入抽屉） | 24px 蓝色工具条能贴合节点边缘显示（上方不足自动下翻）、父级按钮可点击跳一级父节点；「向前/向后插入组件」打开左侧 500px「选中组件插入到」抽屉并按 `beforeId` 正确插入；`tpl` 有「编辑」按钮、`input-text`/`button` 无编辑按钮，点开弹层改 `tpl` 能通过 `patchQuickEdit` 实时写回 Schema；「更多」打开标准右键菜单。 | 不含 `tpl` 编辑应为**锚定非模态 PopOver**（无遮罩、无标题/底部按钮、TinyMCE 富文本 + `wrapperComponent` 文字格式下拉切换 `input-rich-text`/公式文本域）——当前仍是居中模态 Dialog + 单 textarea + 「完成」按钮（→ `ED-NP1-08`）；不含工具条当前段取实例 `label`（按钮显示「按钮甲」而非「按钮」）、第三段 child tip、避免遮挡上方文字（→ `ED-NP1-14`）与自定义黑色 tooltip（→ `ED-NP2-07`）。 |
| **`ED-P1-09`**（左侧「源码」由居中 Modal 改为左面板内嵌 Monaco 实时编辑） | 左轨入口切到左侧 260px 面板内嵌 `.monaco-editor`（无全屏 Modal 遮罩，实测约 `241×728`），真实剪贴板粘贴合法 JSON 后画布标题实时更新，输入非法 YAML/JSON 显示错误并保留上一份有效 Schema（`EditorSourcePanel` 内嵌承载能力）。 | 不含源码面板编辑对象是当前选中节点而非整棵根 Schema（当前 `onSourceUpdate` 走 `manager.setSchema(parsed.root, true)` 整根替换，无 `valueWithoutHiddenProps` 过滤、不随选中节点切换）、不含多选时禁用/隐藏规则与 `$schema` JSON 校验/纯 JSON 无 YAML Tab 形态（→ `ED-NP2-04`）；不含左轨第 4 枚紧跟大纲下方纯 SVG `editor-code` 图标（当前 `mt-auto` 沉底且为 `</>` 文字）与顶栏「</> 源码」按钮减法（→ `ED-NP1-01`、`ED-NP2-02`）。 |
| **`ED-P1-04`**（画布上方可点击祖先面包屑） | 画布上方存在祖先链面包屑（`data-editor-breadcrumb`），在 `Page > Form > input-text` 下真实鼠标点击「表单」或「页面」按钮能 `manager.setActiveId` 正确切换选中节点并同步右侧属性面板（跳选功能链路打通）。 | 不含面包屑高度对齐 Amis **23px**（当前 `h-8` 32px）、标签取实例 `node.label`（按钮应显示「按钮甲」而非插件名「按钮」）、同级兄弟多于 1 个时的 hover 下拉菜单 `ul.hoverShowScrollBar`（→ `ED-NP2-03`）；不含去掉顶栏左侧重复的 `/ 当前节点` 拼接（→ `ED-NP2-02`）。 |

#### 9.8.3 进度回校准结论（80% → **70% 进行中**）

1. **checkbox 精确账目**：TODO LIST 原有 **39** 项勾选（第 3 节 `ED-D01`–`ED-D14` 14 项 + 第 4–6 节 `ED-P0-*` 7 项、`ED-P1-*` 13 项、`ED-P2-*` 5 项共 25 项），此前全部为 `[x]`。本轮回退 5 项后：
   - 第 3 节剩 `14 − 2（ED-D06、ED-D09）= 12` 项 `[x]`，第 4–6 节剩 `25 − 3（ED-P0-03、ED-P1-03、ED-P1-05）= 22` 项 `[x]`（净保留 `12 + 22 = 34`，与「39 项旧勾选 − 5 项回退」一致）；
   - 未勾选 `[ ]` = 回退 5 项（`ED-D06`、`ED-D09`、`ED-P0-03`、`ED-P1-03`、`ED-P1-05`）+ 新增第 9 节 36 项（`ED-NP0-01`–`ED-NP2-10`，初始全部 `- [ ]`）= **41 项**。
   - 因此全文 checkbox 精确为 **34 项 `[x]` / 41 项 `[ ]`**（共 75 个 checkbox），净勾选率由 `39/39 = 100%`（在旧待办集内）回落为 `34/75 ≈ 45.3%`（旧新合并 backlog 口径），这正是 backlog 补齐后的真实剩余工作量。
2. **为什么 99 项脚本审计的漂亮指标推不出 80%**：§8.5 报告里 `选中 99/99`、`Vamis 回写 99/99`、`工具条上下文数据 99/99`、`右键菜单非空 99/99` 四项指标确实都是真的，但它们只证明了三件事：
   - **点选命中**：脚本用真实鼠标点击画布目标（含 13 次 Amis / 21 次 Vamis **大纲回退**才点中的条目——大纲回退比例不同本身就说明画布内直接点选并非 99/99）后 `activeId` 切到了目标节点；
   - **面板字段采集与单字段可写**：脚本读取右面板渲染出的字段标签列表，并挑可写字段做一次输入看 schema 是否变化。它**既不比对弹层内部表单结构与字段语义**（如 API 弹窗里 `qs` 死键、整体覆盖丢键，`method` 缺 `PATCH` 也照样能写回 `url`/`method` 通过），也**不检查选中框是独立 overlay 还是共享 path 的 box-shadow ring、Page 假 aside 是否把 Form 从 1235px 挤到 760px、rhlbox 是否该隐藏**；
   - **按钮/菜单入口存在**：工具条首按钮叫「上下文数据」且菜单项数组非空即通过，至于点开后是「原型链分层只读树」还是「被 `__super`/`__scoped` 淹没的 `<pre>`」、大纲右键有没有区域「粘贴」，脚本一概不检查。
   更直接的是，§8.5 自己实测的外层页签完全一致率只有 **`51/99`**、共同外层页签字段标签重合率只有 **`26.3%`（468/1780）**、首个属性页标签重合率只有 **`32%`（385/1205）**；上一轮却只拿 4 个 100% 指标把进度推到 80%，忽略了低重合率指标和画布设计态视觉模型。同时 §9.1 边界 1 已说明「条件」（`cond-ds`）探针脚本本身报错无报告，那部分也不在已证实范围内。
3. **为什么定 70% 而不是更高或更低**：Vamis 编辑器现有的工作区骨架、SchemaRenderer 自驱面板、113 项物料与 14 预设、属性状态/校验组、KV/列表编辑、CRUD 五页签与列点选、移动 iframe 隔离与业务弹层入壳、插入/替换抽屉、内嵌 Monaco 等底座是真实可用的（这点支撑 70% 基线，不低于 §7 的 70%）；但画布设计态最核心的**视觉语言模型**（Page 可缺省区域平时隐藏/选中挂载、独立 overlay 选中与 hover 框、`rhlbox` 按需高亮）、关键属性弹层（API 高级设置三页签与合并写回、remark 开关与 `title` 平铺消费）、**四类快速构建向导**、**拖拽投放反馈与左栏联动**、**Theme 取色器与多状态/标准 CSS 样式构建器**仍存在系统性差距（本轮一口气细化出 36 项新待办即为证明）。在这种差距下宣称 80% 会误导后续排期与验收预期，因此**回校准为 70% 进行中**（不虚抬、也不全盘否定已交付底座）。
4. **后续升档规则**：必须真实执行完 `ED-NP0-*` 全部 8 项 P0 底座修复，并在真实鼠标双站截图与可重跑脚本下验收通过 `ED-NP1` / `ED-NP2` 中对应模块后，才重新评估是否进入 **80%**；**未满足验收一律不勾选，不凭脚本指标或窄口径单测提前把进度改回 80% / 100%**。

> 执行后续（2026-12-25）：上述升档条件已按真实鼠标/键盘双站定向验收执行完毕（含 `ED-NP2-04` 被后续用户新反馈更新的默认 YAML + JSON 口径），5 个回退旧项与 36 个新项已全部改为 `[x]`，TODO 为 **75 `[x]` / 0 `[ ]`**，编辑器进度据此调整为 **80% 进行中**（非 100%，未接项与真实差异见 §10.5）。本节上方 §9.8.3 的 34/41、70% 数字保留作当时校准历史记录。


---

## 10. 第三轮执行收口与后续新反馈验证（2026-12-25）

本节记录 §9 列出的回退 5 项与新增 36 项的实际执行验收，以及此后用户补充的新反馈落地结果，是当前编辑器对标进度与证据真源。§8 的「39 `[x]` / 0 `[ ]`、80%」与 §9 的「34 `[x]` / 41 `[ ]`、70% 进行中」均为当时历史结论，保留原文与原始证据不改。

### 10.1 验收方法、进度结论与旧回退项覆盖

- **验收方法**：沿用 §9 的真实鼠标/键盘纪律（`page.mouse.move/down/up/click`、`locator.click`、`pressSequentially`、`keyboard.press`、真实剪贴板 `Meta+V`，拖拽在 `mouse.up` 前抓过程 DOM/计算样式/截图）；`setSchema`/`setActivePath` 只作前置准备。Amis 基准为本地 6.13.0（`http://127.0.0.1:8888/packages/amis-editor/`），Vamis 为 `http://127.0.0.1:5173/editor`。源码与 JSON 报告只落 `/tmp`，不入库。
- **最终勾选**：TODO LIST 全文 **75 项 `- [x]` / 0 项 `- [ ]`**（第 3 节 14 + 第 4–6 节 25 + 第 9 节 36），36 个 `ED-NP*` 编号在 TODO 中各出现一次、无重复无缺号。41 个本轮改勾条目（5 个回退恢复项 + 36 个新项）每条下方均有「执行验收复核（2026-12-25）」一句记录真实结果与证据路径。
- **进度 70% → 80% 进行中**：本次升档依据是设计态画布规则、独立 overlay、区域激活占位、API/remark 弹层与运行时消费、四类向导、拖拽反馈、Theme 样式构建器、工作区 P2 细节和后续新反馈均有定向实测证据；不是沿用 §8 单字段回写指标。仍标 **进行中**、不宣称完整 Amis Editor / 100%，原因见 §10.5。

5 个二次复核回退旧项的覆盖关系（回退原文保留在各 TODO 条目内作历史校准记录）：

| 回退旧项（现已恢复 `[x]`） | 覆盖它的新项（均已验收 `[x]`） | 覆盖结论与证据 |
|--------------------------|--------------------------------|----------------|
| `ED-D06` | `ED-NP0-01`、`ED-NP0-02`（协同 `ED-NP2-06`） | Page 未激活/选 Form/input 时无 `toolbar`/`aside` DOM 与假占位，选中 Page 才临时挂载；取消选中无根蓝环；「区域展示」取消内容区隐藏且保留 `body` 数据的原有效结论保留。证据 `/tmp/editor-p0-dual-verify/report.json` **29/29** |
| `ED-D09` | `ED-NP0-08`、`ED-NP0-01`（协同 `ED-NP1-17`、`ED-NP2-06`） | Form 激活注入「操作区」占位并替换默认 submit，点选子项恢复提交；Panel 空按钮组两站均不显示假占位（纠正原「空 actions 必显示虚线占位」过宽口径）；区域插入中文标签正确。证据 P0 报告 **29/29** 与 `/tmp/editor-p1-remaining/report.json` **6/6** |
| `ED-P0-03` | `ED-NP0-04`、`ED-NP0-05`（场景/来源草稿协同 `ED-NP1-04`） | 接口弹层升级为 800px「高级设置」三页签、合并写回不丢未编辑键、去 `qs` 死键，Page `initApi` 已消费 `silent`/`messages`（`/tmp/editor-p0-dual-verify/report.json` 与 `packages/vamis-sdk/__tests__/page-init-api-messages-ui.test.ts`）；「使用场景/数据来源」在表单创建向导内以面板草稿提供并映射真实 `api`/`body`/`actions`（`ED-NP1-04` 通过），完整 DSBuilder 拖拽数据源仍未接（§10.5） |
| `ED-P1-03` | `ED-NP1-03` | 800px 弹窗内 60px「当前/上层/上 N 层」数据链列表 + 默认折叠 2 层只读 JSON 树替换旧 512px `<pre>`，过滤 `__super` 等内部键且只读不写回，`/tmp/editor-np1-verify/result.json` `ED-NP1-03` **19/19** |
| `ED-P1-05` | `ED-NP0-08`、`ED-NP0-02`（协同 `ED-NP1-17`） | 区域高亮改为命中/唯一子区域规则而非选中容器常亮，去掉父区域混入与整 `ownerRoot` 兜底大框，选中框为独立 2px overlay，区域清空能力保留。证据 P0 报告 **29/29** 与 `packages/vamis-editor/src/region-highlight.test.ts` |

### 10.2 36 个 `ED-NP*` 新项定向验收索引

所有报告均已读取核对汇总字段；`/tmp` 被清理时需按脚本重跑。括号内为对应报告段或单测文件。

| 批次 / 报告证据 | 新项 ID 与实测结果 |
|-----------------|--------------------|
| `/tmp/editor-p0-dual-verify/report.json`（`summary`: passed **29** / failed **0**，`errors: {}`，同目录 `pair-*.png`） | `ED-NP0-01`（Page 未选 aside/toolbar 不挂载、选 Page 挂载且 Form 920↔760px 对齐 Amis 955↔795px）、`ED-NP0-02`（独立 `2px solid rgb(32,93,217)` overlay，根/占位误描边修复，另 `selection-overlay.test.ts`）、`ED-NP0-03`（两轮退出预览高度恢复与新 viewport ResizeObserver 重绑，另 `stage-viewport.test.ts`）、`ED-NP0-04`（800px 三页签、PATCH 五档、接口设置字段与保留未编辑键写回，`api-config-control.test.ts`）、`ED-NP0-05`（HTTP 5 组/`messages`/合并写回 + `Page.vue` `initApi` `silent`/`messages` 消费，另 `page-init-api-messages-ui.test.ts`）、`ED-NP0-06`（Page remark 开关默认对象、800px 弹窗精确写回与平铺 `title` 运行时显示，`remark-switch-control.test.ts`）、`ED-NP0-07`（表单项 `labelRemark`/`remark` 双行分写、FormItem 双图标并存运行时生效，另 `form-item-remark-ui.test.ts`）、`ED-NP0-08`（rhlbox 命中规则、Form「操作区」占位与提交按钮互斥恢复，`region-highlight.test.ts`） |
| `/tmp/editor-np1-verify/result.json`（`failures: []`，按段 pass 相加 **116/116**） | `ED-NP1-01`（21 pass：4 枚纯 SVG 左轨、静态 import 同源 `global-var` path、60px pitch、黑底 tooltip）、`ED-NP1-02`（16 pass：16×16 帮助问号图标、右侧宽 220–328px 白底可交互富提示与本站详情链接）、`ED-NP1-03`（19 pass：分层列表 + 默认折叠 2 层只读 JSON 树、无 `<pre>`/无内部键污染）、`ED-NP1-08`（15 pass：445px 锚定非模态 PopOver、`wrapperComponent` 实时改 `<p>`、外点/Esc 关）、`ED-NP1-09`（16 pass：拖拽 3px 蓝插入线、原节点虚框、拖拽藏工具条、去常驻 `⋮` 手柄）、`ED-NP1-10`（13 pass：拖拽切视图结构投放区、MIME/`effectAllowed` 对齐）、`ED-NP1-14`（13 pass，另 `ED-NP1-14-MOBILE` 3 pass：实例 label、child tip 与不遮挡上方文字；后续新反馈进一步校准见 §10.3） |
| `/tmp/editor-p1-remaining/report.json`（`summary`: total **6** / pass **6** / fail **0**，`allOk: true`）与 `extra-runtime-report.json`（`allOk: true`，7 个运行时步骤全过） | `ED-NP1-04`（「表单创建向导」700px、场景 4 项、数据来源草稿 API/静态显隐、齿轮 API、字段类型下拉与操作按钮生成，无草稿键泄漏）、`ED-NP1-05`（「增删改查快速开始-CRUD」800px、自动生成列前不污染画布、7 项启用功能与类型下拉、真实 CRUD 按钮）、`ED-NP1-06`（crud2 锤子入口与「表格2.0创建向导」两步 `stepsBody`、跨步草稿保留、「货号」列渲染）、`ED-NP1-07`（普通 table「快速构建表格」与「新增一列」，生成 3 列保持 `type: 'table'`）、`ED-NP1-15`（大纲区域右键「粘贴」插入、复制/剪切 toast、空剪贴板「剪切板内容为空」提示、非数组父属性禁用）、`ED-NP1-17`（Tabs `toolbar` 激活占位显隐、无英文 `tabs` 前缀胶囊、插入落当前激活 `tabs[N].body`） |
| `/tmp/theme-e2e/report.json`（`summary`: total **5** / passed **5** / failed **0**，`errors: []`）与 `/tmp/vamis-theme-audit/result.json`（`pageErrors`/`consoleErrors` 均 `[]`） | `ED-NP1-11`（色块 DIV 触发器 0 input、242px 左弹主题色盘、`var(--colors-brand-5)` 写 `background:default` 且输入框 computed 为 `rgb(36,104,242)`）、`ED-NP1-12`（Monaco 标准 CSS 写 `wrapperCustomStyle` 选择器块，`buildCssBlock` 支持字符串并做 `isUnsafeCss` 过滤，computed 与撤销通过，另 `css-code.test.ts`/`css-code-editor.test.ts`）、`ED-NP1-13`（状态 select 与 `:default`/`:hover` 等后缀键隔离写回、面板状态键不进 Schema，Page body hover `rgb(254,243,199)`↔`rgb(253,230,138)`，另 `theme-css-keys.test.ts`）、`ED-NP1-16`（边框/圆角/边距对象子键编译为正确 CSS，实测 `2px solid`、`20px/12px` 圆角、`8px` padding、`6px` margin，`theme-box-model.test.ts`）、`ED-NP1-18`（Page/Panel/Form 共用 `theme:base` builder 与背景/阴影/字体/区域显隐实测，另 `/tmp/theme-panel-audit/final3/report.json` 27 项 PASS；动画组后续变化见 §10.3）、`ED-NP2-06`（flex 占位「子节点集合」920×23 且外层高 34、container 内容区高 34、panel/tabs 高 23，`placeholder-size.test.ts`）、`ED-NP2-10`（取色四页签、主题色搜索 43→4 再恢复、`presetColors` 上限 8 去重与编辑删除、渐变与 `url(...)` 写回及 computed `backgroundImage`、图片不入预设） |
| `/tmp/editor-p2-verify/vamis-report.json`（8 场景全部 `ok: true`、`failures: []`）与对照 `amis-report.json` | `ED-NP2-01`（场景 01：顶栏 48px 保留、原按钮原地「预览/编辑」72×32 切换、无「退出预览」浮钮、预览可交互与高度恢复）、`ED-NP2-02`（场景 02：顶栏减法、无 PC 尺寸/自适应文本、快捷键弹窗所列快捷键真实按键生效）、`ED-NP2-03`（场景 03：23px 面包屑、实例 label、hover 兄弟下拉切换；后续新反馈路径分工另由 16 组工具条报告确认）、`ED-NP2-04`（场景 04 验证当前节点局部替换、非法保留上一份、多选隐藏代码页签与撤销；源码格式与页签口径由后续新反馈覆盖，见 `yaml-source-report.json` 与 §10.3）、`ED-NP2-05`（场景 05：`elementsFromPoint` 全命中 z 序与实例 label、非父子重叠项和移动 iframe 坐标）、`ED-NP2-07`（场景 07：无原生 `title`、`data-tooltip` bottom 单例黑底气泡 `rgba(7,12,20,0.85)`）、`ED-NP2-08`（场景 08：默认 iPhone SE iframe 375×667、XR 414×896、50% 视觉缩放而 `innerWidth` 仍 414、旋转与自定义尺寸不改 Schema）、`ED-NP2-09`（场景 09：16×16 图钉、面板 fixed 悬浮而 48px 左轨占位不变、主区左移扩宽、二次点击恢复且不进撤销栈） |

源码面板最新格式口径专项证据 `/tmp/editor-p2-verify/yaml-source-report.json`：`ok: true`、`failures: []`、`errors: []`；`defaultYaml` 确认初始 `language: "yaml"` 且 YAML 页签 active，改 YAML 后仅目标按钮 `label0` 变化（`label1` 与根 `title` 不变、撤销步数 1、内部 id 保留），YAML→JSON→YAML 切换同步文本且切换不触发额外写入，切节点自动刷新并清错误，重新打开默认 YAML，两种格式撤销/重做均过，多选时代码轨隐藏且左面板回到 `components`，移动 iframe 内修改 YAML 同步画布文字；截图见同目录 `vamis-yaml-default-first.png`、`vamis-yaml-failure.png`、`vamis-json-synced-tab.png`、`vamis-source-mobile-iframe.png`。该结果覆盖 `ED-NP2-04` 原文中「没有 YAML / JSON 两个 Tab」的旧预期，原因与范围见 §10.3。

### 10.3 后续新反馈契约与实测证据（逐项）

1. **抽屉与编辑器浮层层级统一由 overlay 控制**
   - 实现：`packages/vamis-editor/src/editor-overlay.ts` 的 `EditorOverlayLayerController` 监听 `body` 下 `[data-slot="dialog-overlay"][data-state="open"]` 与 `[data-slot="sheet-overlay"][data-state="open"]`，存在模态 overlay 时给 `body` 加 `vamis-editor-modal-open`。`editor.css:1023-1033` 在该类下把选中工具条、更多菜单、右键菜单及子层、快捷编辑 PopOver、悬浮左面板、面板折叠手柄、深色 tooltip 的 `z-index` 统一降到 `var(--z-fixed, 1200) !important` 并设 `pointer-events: none`，抽屉/Dialog 关闭后自动移除该类恢复。
   - 实测：`/tmp/verify-overlay-zindex/report.json` `summary` 为 `total: 30, passed: 30, failed: 0`（覆盖双站插入/替换抽屉打开时工具条与区域 tip 不可命中、关闭后选中 id 保留且工具条恢复、连续插入抽屉仍开、移动 iframe 抽屉、业务 Dialog 与快捷 PopOver 层级），代表截图 `pair-insert-open.png`、`pair-replace-open.png`、`vamis-insert-continuous-open.png`。

2. **工具条默认标签只显示当前组件类型 / 按钮实例 label，完整路径在面包屑**
   - 契约：`toolbarPopover` 当前段默认只显示类型 label（`页面`、`表单`、`文本框`、`文字`）或按钮实例 `label`（`按钮甲`、`提交`），不把整条祖先链塞进浮动工具条；完整祖先路径由画布上方 23px 面包屑承担（如 `页面 > 表单 > 文本框`、`页面 > 表单 > 按钮甲`）。
   - 实测：`/tmp/vamis-toolbar-verify/results.json` 共 **16 组**（`desktop` 8 项、`mobile-device` 4 项、`mobile-390` 4 项）逐组比对 `vamisHeader` 与 `vamisBreadcrumb`，例如 `button` 为 header=`按钮甲` / crumb=`页面 > 表单 > 按钮甲`，`input-text` 为 header=`文本框` / crumb=`页面 > 表单 > 文本框`，`submit-default` 显示 `提交`；工具条高 24px。截图含双站 `amis-*.png`/`vamis-desktop-*.png`、黑色 tooltip `vamis-desktop-black-tooltip.png`、右键选中层级 `vamis-desktop-context-menu-hierarchy.png` 及移动截图。

3. **事件面板与动作弹窗重写**
   - 重写 `EventEditor.vue`：全宽 12px 蓝框无箭头添加事件按钮（空态云朵插画 + 引导文案），下拉只列真实派发事件、已添加禁用并提示「您已添加该事件」；事件条目头 32px / `rgb(242,242,244)` / `1px solid rgb(212,214,217)`，右侧 4 个同源 16×16 SVG 图标（添加/删除事件/事件配置/展开收起），事件配置弹窗（标题 `<事件名>-事件配置`、宽 500px）集中编辑 `debounce.wait`（number 120）与 `track.id`/`track.name`，确认一次性写回。
   - 新增 `EventActionDialog.vue` + `EventSchemaForm.vue`：动作弹窗标题「动作配置」，内容宽 **800px**（高 562 vs Amis 563，1px 边框差）、内面板 **750×420**；左栏 183–191px「执行动作」搜索框 + 5 组可折叠树（选中浅蓝底 + 对勾 SVG），标题行支持 localStorage `common-use-actions` 使用频次前 5 的「常用动作：」标签；右栏依次为 `动作说明`、`动作描述`（512 字计数）、`基础设置`（按 `actionType` 切换参数，无参数显示「无配置内容」空态）与 `高级设置`（`ignoreError` 三态分段按钮、`stopPropagation`、`expression`），未选动作显示「请选择执行动作」，footer 从左到右 `取消` / `确认`，未选动作确认有校验提示不写 Schema。
   - 真实 Schema 与运行时：`event-actions.ts` 按组件真实派发事件列目录，`ACTION_OPTIONS` 由旧 17 种补齐为 **18 种真实动作**（补 `download` 下载文件）；修正 toast 参数到 `args.*` 或运行时兼容顶层、`confirmDialog` 到 `args.msg`/`args.title`，删除 `copy.componentId` 等假字段；导出 `onEvent` 剥净 `$$id` 与 `__*` 私有键。`event-runtime.test.ts` 用真实 `runOnEvent` 验证 toast、`confirmDialog` 取消拦截、`expression`/`confirmText` 条件、`debounce.wait` 去抖、`track` 埋点回调及 `onEvent` 撤销/重做。
   - 双站实测与补测说明：`/tmp/event-audit/final/results.json` 与报告 `/tmp/event-audit/event-panel-diff-report.md`（§四）记录 Vamis 侧 button **14/14**、其余 4 类各 **13/13** 面板步骤全过、0 页面错误，动作弹窗左右栏分界 x=609 与标签/控件起点均与 Amis 对齐；预览点击按钮弹出条件确认后的右上角 toast。原始 JSON 中 `input-text` 的 `runtimePreview` 步骤因脚本对 checkbox 选择器执行 `.fill` 报 `Error: Input of type "checkbox" cannot be filled`，Amis 侧 5 个组件在该单轮脚本中有 5 个 `action*`/`eventSetting*` 步骤因 modal 定位超时记入 `stepErrors`；这些点已由报告列出的补测覆盖（`/tmp/event-audit/fixup/results.json`、`/tmp/event-audit/last/amis-setting-results.json`、`two-amis-setting.json`，以及 Vamis 输入变化提示截图 `/tmp/event-audit/last/vamis-input-text-change-toast.png`、常用动作截图 `vamis-button-common-actions-dialog.png`），本文保留原始字段不篡改。

4. **外观面板二次逐组对齐**
   - 统一布局与复合控件：复合样式字段改为 Amis 的「上方 12px 标签 + 下方全宽 256px 控件」白底行，组头 31px；边框为 72×72 十字定位器 + 宽度/线型下拉 + 32px 色块，圆角为 64×32 双方框图标切换，边距为图标切换 + 外/内边距并列下拉与图示盒，阴影默认收起为「阴影」头 + 棋盘预览块 + 预设下拉（齿轮/自定义才展开阴影层），字体含 `font-family`/斜体/下划线/删除线/对齐 senior 区与 `1.5` 无单位倍数行高。
   - 分组与状态差异修正：Page/Panel/Form 用统一 `theme-base-builder.ts`，按 Amis `needState`（如 Panel/Form 区域无状态下拉且 Schema 键无 `:default` 后缀）、`hideBorder/hideRadius/hideMargin/hideBackground/hideShadow` 控制各组子集；补齐 `input-text` 的「表单项（隐藏标题/宽度）」「标题样式」「输入框样式（文字→背景→边框→边距→圆角，状态 `常规/悬浮/选中/禁用`）」及条件「描述样式」「AddOn样式」，Button 补「基本」外观组（`level`/`activeLevel`/`block`/`size`）与「图标尺寸」，自定义 CSS 按 `wrapperCustomStyle` 多选择器块组织；边框/字体/阴影色块弹层改为 `主题颜色 / 自定义颜色` 两页签主题色盘。
   - 实测：`/tmp/theme-panel-audit/final3/report.json` 与 `/tmp/theme-panel-audit/REPORT.md` 记录 **27 项终验全部 PASS**（含 5 组件分组/默认展开态、状态下拉选项、无状态组核对、边框两页签色盘与 `#12ab34` 写回 computed `rgb(18,171,52)`、行高 `1.5` 与色值 `#8a1e3c` computed、Monaco CSS 写 `wrapperCustomStyle` 后 computed 生效、`隐藏标题` 写 `label:false` 且无临时键、窄栏 260px 下拉/色盘不越界与纵向可滚到底、768px 窄视口正常滚动），双站 `errors.amis`/`errors.vamis` 均 `[]`；15 个外观测试文件 100/100 通过；pair 截图 `pair-*-top.png`/`pair-*-focus.png`/`pair-*-bottom.png` 等均已目检。**时点说明**：final3 采集时面板尚含 Amis 对照用的「动画」组标题，随后按用户新反馈移除了假 `animations` 开关/组，最终面板形态以 `wrapup-report.json` 为准（见下条）。

5. **源码面板默认 YAML + JSON 切换、当前节点局部写回**
   - 最终契约（后续用户反馈，覆盖 §9 对 `ED-NP2-04` 的纯 JSON 预期）：左轨第 4 枚「代码」图标进入左侧内嵌源码面板，**默认激活 YAML 页签**，提供 **JSON** 页签切换，两格式双向同步且单纯切 Tab 不改 Schema；数据源是**当前选中节点**而非整棵根 Schema（过滤 `$$` 私有字段显示，写回时保留节点内部 `$$id`/`id` 身份），写回走节点局部替换而不是 `manager.setSchema` 整根替换；非法 YAML/JSON 显示错误条并保留上一份有效 Schema；切换选中节点自动刷新源码；多选时隐藏左轨代码页签并自动退出源码面板；移动 iframe 内同样按节点写回。Amis 自身源码面板仍为纯 JSON（`amis-report.json` `code.yamlTabs: 0`），YAML 默认 + 双格式切换是 Vamis 按用户要求保留的增强。

6. **`description` / `addOn` / `iconSize` / `wrapperCustomStyle` 运行时消费补齐**
   - 外观二次报告 §四第 2 点当时标记的 4 个渲染器挂载缺口，随后已在渲染器侧补齐并实测：`FormItem.vue` 的 `useCustomStyle` 补入 `descriptionClassName`、`addOnClassName` 等 class key 并接入 `wrapperCustomStyle`（label/输入框选择器生效），`Action.vue` 的自定义样式 classNames 补 `iconClassName` 使 `themeCss.iconClassName.iconSize:<state>` 落到图标元素。
   - 实测 `/tmp/theme-panel-runtime/report.json` **11/11 检查全过、`errs: []`**：`descriptionClassName` 字体色写 `#1a73e8` 后画布描述文字 computed 由 `rgb(132,135,140)` 变 `rgb(26,115,232)`；AddOn 写 `#d93025` 变 `rgb(217,48,37)` 且键盘 undo/redo 正确恢复；`wrapperCustomStyle` 自定义「标题样式」使 label computed color 为 `rgb(18,171,52)`；Button「图标尺寸」`24px` 写 `iconSize:default` 后左右两枚图标 computed `width/height/font-size` 均为 `24px`；移动 375px iframe 内继承上述桌面样式且 iframe 内右侧面板写入 + undo/redo 同样生效。对应 SDK 测试文件 `packages/vamis-sdk/__tests__/theme-panel-consumption-ui.test.ts`、`page-form-theme-boxshadow-ui.test.ts` 已落盘。

7. **移除 `animations` 假开关、普通宽度用 `size`、`labelOverflow` 真实生效**
   - `animations` 假开关移除：Page/Panel/Form/`input-text`/`button` 外观组列表均不含「动画」组，DOM 中 `[data-name^="animations"]` 为 0，导出 Schema 无 `animations` 字段；完整动画引擎仍未接，列入 §10.5 未接子系统，不放假配置。
   - 普通宽度用 `size`：表单项外观「表单项」暴露运行时真实消费的 `size` 宽度控件（`colSizeCount: 0`、`sizeCount: 1`）；选「小」写 `schema.size = "sm"`（无 `colSize`）且控件计算宽 `160px`，选「占满」写 `schema.size = "full"` 并挂 `vamis-control--full`（宽 772px），清除后删除 `size` 键回到 fluid。Amis `Form mode: flex` 下的 `colSize` 体系未接，不在普通模式伪造 `colSize`。
   - `labelOverflow` 真实生效：Form 面板「文本超出处理」选「溢出隐藏」写 `schema.labelOverflow = "ellipsis"`，`FormItem.vue`（亦支持继承 Form 值）加 `vamis-form-item__label--ellipsis`，实测 `overflow: hidden`、`text-overflow: ellipsis`、`white-space: nowrap` 且 `clientW: 80 < scrollW: 252` 真实截断；切回「默认」移除省略类并恢复 `overflow: visible`；键盘 undo/redo、移动 iframe 内截断均生效。
   - 证据：`/tmp/theme-panel-runtime/wrapup-report.json` `checks` 数组 **16 条全部 `ok: true`**（5 个组件的组列表无假动画检查在循环内生成 5 条 + 其余 11 条功能/Schema/iframe/零错误检查），外加 `appearanceReport` 对 5 个组件逐组复核（对应 **17 项 wrapup** 核对口径），`errs: []`，截图 `05-no-animation-panel.png`–`08-input-size-field.png`。

### 10.4 编辑器 UI 控件架构原则与实测审计

- **优先 `SchemaRenderer` / Vamis 渲染器 / `vamis-ui`**：面板与弹窗内的表单控件优先交给 `SchemaControls` / `SchemaRenderer`（如 `EventSchemaForm.vue` 内用 `SchemaRenderer` 渲染动作参数 schema），按钮、输入框、下拉、开关、Tabs、Dialog/Sheet/HoverCard 等原子件用 `@maxid-open/vamis-ui`。新增可交互原语（HoverCard）在 `vamis-ui` 内基于其自有 `reka-ui` 依赖封装并导出，编辑器包不引入未声明依赖，也不直接裸写原生 `<select>` / `<input type="color">`。
- **专用能力用 `registerRenderer` + `ValueHost`**：API 高级设置、remark 开关弹窗、主题取色/边框/圆角/边距/阴影/字体、事件 JSON 字段等专用控件在 `panel-special-controls.ts` / `event-controls.ts` 用 `registerRenderer` 注册（`panelCustomControl: true` 或 `isFormItem: true` 按面板契约），控件内部用 `provideValueHost` / `useValueHost` 通过 `ValueHost.setValue` 写回字段值，不在外层重复跑 `pipeIn`/`pipeOut`（避免 `SchemaControls` 与自定义控件双跑转换）。
- **审计证据**：`/tmp/vamis-theme-audit/result.json` 的 `nativeAudit` 为 `nativeSelectCount: 0`、`nativeColorInputCount: 0`、`nonVamisNonRangeInputs: 0`，且 `pageErrors: []`、`consoleErrors: []`；该审计还实测了阴影预设与自定义多层（`rgba(1,2,3,0.5) 3px 4px 9px 1px`）、hover 状态独立规则（`.baseControlClassName-ve-root:hover`）与 Monaco CSS 生效。事件 5 个相关 `.vue` 模板中原生 `<input>/<select>/<option>/<textarea>` 数量为 **0**（事件报告 §二自查）。包边界 `package-boundary.test.ts` 10/10 通过，`vamis-ui` 仍不依赖 `vamis-core`。

### 10.5 最终门禁数字（全仓 `pnpm test` 非全绿，如实记录）

| 检查项 | 最终记录 | 基线/范围说明 |
|--------|----------|---------------|
| `pnpm typecheck` | **0 错误（exit 0）** | 全仓根 `tsconfig.json` `vue-tsc --noEmit` 门禁 |
| `pnpm --filter @maxid-open/vamis-editor test` | **56 个测试文件、333/333 通过（0 失败）** | 含 `node-source`、`EditorSourcePanel`、`api-config-control`、`remark-switch-control`、主题 builder/控件、拖拽、事件等新增与更新用例 |
| `vamis-formula` 测试 | **185/185 通过** | 0 失败 |
| `vamis-core` 全量（此前一轮实跑记录） | **1370/1376 通过**（6 失败） | 6 条均为本任务前已存在的失败：`button-group`、`group`、`mock-brand`（`group.md:305`）、`spec-layout`（根 spec 白名单）、`style`（width helpers）、`transfer`；未改这些文档基线去凑绿 |
| `vamis-core` 本轮相关定向测试 | **78/78 通过** | `package-boundary`、`custom-style`、`style-system`、`editor`、`remark` 定向测试集合 |
| `vamis-sdk` 全量 | **1019/1021 通过**（2 失败） | 仅既有 `i18n.test.ts`（dayjs `Yesterday` 相对时间）与 `input-table-highlight` 测试（`extraName` 读取空数组）失败，非本轮引入 |
| 外观二次定向 vitest（阶段记录） | **15 文件、100/100 通过** | 文件清单见 `/tmp/theme-panel-audit/REPORT.md` §二.6 |
| 事件阶段定向 vitest（阶段记录） | **6 文件、54/54 通过** | `event-actions`/`EventEditor`/`event-runtime`/`SchemaControls`/`crud-appearance`/`panels` 与包边界 10/10（事件报告 §三） |

- 根 `pnpm test` 串行链在 core 上述 6 条既有失败处提前停止，且 SDK 另有上述 2 条既有失败，因此**全仓 `pnpm test` 不是全绿**，本规格与 TODO 均不作「全仓测试全绿」声明。

### 10.6 仍未接子系统与剩余真实差异（不虚报完整对齐）

- **明确未接的子系统（后续迭代的真实候选范围）**：
  1. **完整 `animations` 动画引擎**：进入/强调/悬浮/退出动画配置到运行时关键帧/过渡类的完整执行链路未接（面板假开关已移除）。
  2. **Form `mode: flex` 与 `colSize`**：flex 表单布局模式及按 `colSize` 分配列宽未接；普通表单项宽度目前用已消费的 `size`。
  3. **完整 DSBuilder 可视化拖拽数据源构建器**：未做拖拽字段/接口映射生成完整页面数据的 DSBuilder；`dsType`/`feat` 仅作向导内部草稿或映射真实 `api`/`initApi`，不持久化进导出 Schema。
  4. **可视化校验规则构建器与 `validateTrigger`**：多规则可视化条件构建器与 `validateTrigger` 枚举未接（运行时消费 `required`/`validateApi`/`validateOnChange`）。
  5. **动作组件树与公式构建器等运行时/编辑器缺口**：动作弹窗 `componentId` 为文本输入而非跨组件树 `tree-select`；`执行条件`/`阻断条件` 为表达式文本框而非公式弹窗构建器；未接运行时契约的其余 Amis 动作类型不在目录内。
  6. **选择抽屉 `RendererThumb` 实时缩略预览**：当前为静态图标卡片 + 描述 + 本站「详情」链接，未同时挂载上百个真实组件实例做缩略预览。
  7. **React 专用扩展**：`renderMethod` / VNode `RegionWrapper`、`beforeResolveJsonSchema` / `afterResolveJsonSchema` 等 React 宿主扩展点，以及外部 `$schemaUrl` JSON Schema 提示源接入（Vamis 内置源码能力不依赖外部 URI 才显示）。
  8. **插件市场 / 多人协作**：在线插件市场、协同编辑/冲突合并及可视化逻辑编排平台能力均未接。
- **EVENT 面板剩余真实差异（来源 `/tmp/event-audit/event-panel-diff-report.md` §五）**：
  - **动作目录数量**：Vamis 列运行时已核实的 **18 种**动作，Amis `actionTree` 有 5 组约 **26 个**（`组件可见性`、`组件可用性`、`组件展示态`、`清空表单`、`校验表单`、`校验表单项`、`组件特性动作`、`刷新页面`、`回退页面` 等未在 Vamis 动作目录中提供，需先核 `run.ts` 处理器再扩）。
  - **参数 Schema 与 `ignoreError` 语义**：Vamis toast 写顶层 `level`/`msg` + `args` 附加项，不带 Amis `__title`/`__actionDesc`/`__statusType` 编辑器字段（Vamis 运行时兼容 Amis 导出的 `args.msgType`/`args.msg` 等）；Vamis `ignoreError` 只在动作抛错/失败时忽略，不完全覆盖 Amis「找不到目标组件也忽略」的所有分支。
  - **事件目录与运行时事件语义**：`input-text` 下拉不含由 Form 派发而非字段自身派发的 `formItemValidateSucc/Error`；CRUD 下拉不含 Vamis CRUD 未派发的 `fetchInited`/`research`/`columnSort` 等（也不伪造 Amis 演示全局事件 A/B）；`form.submit` 在 Vamis 触发回调但不按 Amis 语义阻止默认校验/提交，因此未放「配置该事件后将不会触发默认提交」的 `strongDesc` 警告。
  - **交互细节**：已添加禁用提示用原生 `title`（Amis 为左侧 TooltipWrapper）；动作卡保留第 3 个复制图标（Amis 为 2 图标），排序用 HTML5 拖拽支持同一事件内重排，未实现 Amis Sortable 跨事件 `group` 拖动；动作摘要保留参数摘要文本而未加 Amis 的蓝色 `提示` 小标签样式；`panel`/`flex`/`divider` 在 Vamis 仍保留第三「事件」页签（Amis 只有属性/外观）。
- **外观面板剩余真实差异（来源 `/tmp/theme-panel-audit/REPORT.md` §四与后续运行时验收更新）**：
  - **Panel 内容区 `subFormHorizontal` 结构差（bodyH 490 vs Amis 726.9）**：Amis `styleStateFunc` 用状态表达式覆盖 `extra` 的 `visibleOn`，使 `subFormHorizontalMode` 与同 `name: subFormHorizontal` 的 combo 双控件在继承态也强显；Vamis 为避免同绑一个 key 的 pipeOut 冲突，只保留单一 `表单展示模式`（`subFormMode`）模型，未复刻同名双控件强显。
  - **宿主外层与 demo 默认上下文差异**：Vamis `/editor` 位于 Playground 页面内，外层容器有 16px 外边距（右栏右界 x=1583 vs Amis 1600）且 tab 上方有页面工具栏（外观 tab y=175.5 vs Amis 46）；Amis demo 默认 `ctx.regions = ['body']` 导致未显式写 `regions` 时只显示内容区组，Vamis 未注入该 demo `ctx`（显式写 `schema.regions` 后区域组显隐一致）。
  - **自定义 CSS / 字体 token 提示 / Form 布局文案细节**：自定义 CSS 选择器 key 用 Vamis 真实类名（`.vamis-page__body` 等）而非 `.cxd-*`，编辑载体为内联 Monaco（带选择器代码头）而非 Amis Ace 的 `{ }` 包裹页脚与右上角 expand 弹层；字体下拉占位是通用省略文案，未接 Amis `editorValueToken` 的默认 token 提示文案；Form「布局」`mode`/`labelAlign` 选项文案保留 Vamis 面板契约（未改成 Amis「网格/内联/水平/垂直」全套文案）。
  - **390px 移动视口三栏宿主布局**：右栏 aside 在 390 视口下位于 `x=325, w=260`（右缘 585 超出视口）且左组件抽屉同开；右栏内部 `ctrlsSw == ctrlsCw`（259==259）无横向溢出，260px 窄栏与 768px 视口滚动/弹层均已实测正常，该现象属于外层三栏移动壳布局而非本批面板控件问题。
  - **动画与源码格式有意差异**：Amis 外观有「动画」配置组，Vamis 在动画引擎未接前移除假开关组（后续接运行时后再恢复真实组）；源码面板默认 YAML + JSON 切换是用户指定增强，区别于 Amis 纯 JSON Monaco（见 §10.3 第 5 条）。
