# 编辑器设计

> 状态：**进行中 80%** · Amis 核对：Amis 6.13.0 `amis-editor` / `amis-editor-core` 源码 + 本地 6.13.0 编辑器浏览器实测 · 对应站点：`/editor` · 使用文档：[website/src/extend/editor.md](../../../website/src/extend/editor.md) · 验证与对标：[验证规格 §5–§9](../../superpowers/specs/2026-12-23-editor-panels-events-iframe-verify.md)、[对标 TODO LIST（收口见第 10 节）](../../superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md) · 组件契约实验：[单一真源设计规格](../../superpowers/specs/2026-12-25-vamis-component-contract-single-source.md)

## 0. 设计结论

编辑器按 Amis Editor 的插件协议主路径实现：**Schema 是唯一真源**，面板只读写 Schema 字段；外壳使用独立的 `@maxid-open/vamis-ui`，属性 / 外观 / 事件面板与快速构建向导由 Vamis `SchemaRenderer` 自驱。第二轮对标 TODO 的 P0/P1/P2 细化项（36 项）与 5 项旧回退项已全部完成，合计关闭此前未勾的 41 项待办（收口证据见[对标 TODO 第 10 节](../../superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md)）。

整体进度定为 **80% 进行中**：画布设计态模型、API / `remark` / 事件 / 外观主路径构建器、四类快速构建向导与核心工作区交互已可用且经运行时消费验证，但完整 `animations` 动画引擎、DSBuilder 拖拽建表、规则构建器等高级子系统仍未接入，**不宣称完整复刻 amis-editor**。

## 1. 边界与优先级

1. **Schema 唯一真源**：选中、拖拽、面板、事件与外观修改都落到当前 Schema 的 Amis 字段名。`$$id`、`__editorPath` 只存在于编辑态内部节点；区域占位节点、预览确定性 id（`u:ve-*`）只注入画布克隆体 `previewWidget`，导出、复制配置与源码文本均剥离内部键。
2. **不发明平行配置键**：接口查询参数写 `api.query`（运行时消费键），旧数据中的 `api.qs` 读入时迁移进 `query` 并删除 `qs`；外观多状态写 `themeCss.*.<prop>:<state>`，行高写无单位字符串；快速构建草稿键（`__step`、`__features`、`feat`、`dsType` 等）在 `pipeOut` 中清除，不污染业务 Schema。
3. **点选 / 高亮 / 占位分离**：选中与 hover 由独立固定定位 overlay 绘制，不修改组件外层 DOM 的 `ring` / `border`；区域高亮（rhlbox）只在区域命中时出现；可缺省区域占位（Page `toolbar`/`aside`、Form `actions`、Tabs `toolbar`）只在容器激活或拖入命中时注入克隆体，普通空 `body` / `items` 保留中文占位。
4. **源码双格式、当前节点局部回写**：左轨第 4 枚纯 SVG 图标进入左侧面板内嵌 Monaco（由 Vamis `yaml-editor` / `json-editor` 渲染器承载）。默认 YAML 1.2 Core，保留 JSON Tab 双格式同步；只编辑当前选中节点并通过 `manager.panelChangeValue` 局部回写，支持撤销重做；多选时禁用入口并退出已打开的源码面板；非法 YAML/JSON 或缺少 `type` 保留上一份有效 Schema 并显示错误条。
5. **包边界**：`@maxid-open/vamis-editor` 依赖 core / ui / vamis；`@maxid-open/vamis-ui` 不依赖 `vamis-core`。编辑器组件不带 `<style>` 块，样式集中在 `editor.css`、`panel.css`、`api-config.css`、`theme-builder.css`、`event-editor.css`、`remark-control.css` 或 Tailwind 类。
6. **编辑器界面实现硬约束（优先 SchemaRenderer / vamis-ui）**：面板、弹窗、下拉与表单字段优先使用 Vamis `SchemaRenderer` / 渲染器和 `@maxid-open/vamis-ui` 原语（`Dialog`、`Tabs`、`Select`、`Input`、`Textarea`、`VamisSwitch`、`Button`、`HoverCard` 等）。专用复合控件必须通过 `registerRenderer` 注册为渲染器（标记 `panelCustomControl: true` 时跳过字段级自动 label 包装）并通过 `useValueHost().setValue` 写回，不再用临时裸 HTML 文本框 / 原生 `<select>` / 原生 checkbox 拼装表单。仅色相/透明度色带滑杆等专用绘制部件使用原生 `type="range"` 滑杆。
7. **不伪造未接能力**：未接子系统（完整动画引擎、`validateTrigger`、DSBuilder 拖拽状态机、运行时未支持的动作与事件、未消费的 CRUD `itemActions`）一律不摆假开关或假选项。`requestAdaptor` / `adaptor` 字符串代码体只在 `env.trusted === true` 执行并在弹窗明示。

## 2. 实现结构

### 2.1 工作区、画布选中模型与浮层层级

- **主壳与状态**：[VamisEditor.vue](../../../packages/vamis-editor/src/VamisEditor.vue) 管理左右面板宽度（右栏 260–600、默认 280）与 16×50 收缩手柄、左面板悬浮图钉（`position: fixed` 浮层 + 画布扩宽）、多选（Shift / Ctrl / Cmd）、抽屉开关与面包屑状态。[manager.ts](../../../packages/vamis-editor/src/manager.ts) 维护 Schema 节点树、`$$id` 映射、内部 `clipboardData`、撤销重做栈与 `panelChangeValue` / `updateField` / `emptyRegion` 等方法；[plugin.ts](../../../packages/vamis-editor/src/plugin.ts) 定义 `BasePlugin`、`RegionConfig`、`ScaffoldForm` / `ScaffoldStep`、`ToolbarItem` 等协议。
- **独立选中 / hover / 多选 overlay**：[EditorSelectionOverlay.vue](../../../packages/vamis-editor/src/EditorSelectionOverlay.vue) + [selection-overlay.ts](../../../packages/vamis-editor/src/selection-overlay.ts) 在宿主固定定位层绘制 `.vamis-editor-hlbox-selected`（`2px solid rgb(32, 93, 217)` + 5% 底色）与 `.vamis-editor-hlbox-hover`（`1px dashed rgba(32, 93, 217, 0.75)`）。`findOverlayNodeElement` 跳过共享父 path 的占位 wrapper，`toHostViewportRect` 处理 iframe 缩放与偏移，浮层 `pointer-events: none`。
- **区域高亮与占位**：[region-highlight.ts](../../../packages/vamis-editor/src/region-highlight.ts) + [EditorRegionHighlight.vue](../../../packages/vamis-editor/src/EditorRegionHighlight.vue) 按 `activeRegion` / `hoverRegion` / `dropRegion` 命中生成区域框与可清空胶囊，无整 owner 兜底、不混入父区域。[preview.ts](../../../packages/vamis-editor/src/preview.ts) 的 `applyActivePageRegionPlaceholders`（只在激活时补 `toolbar`/`aside` 空占位和空标题占位，不强写 `regions`）、`shouldInjectFormActionsPlaceholder`（选中且 `actions` 为空、`wrapWithPanel !== false`、`submitText !== ''` 时注入「操作区」占位替换默认 submit）、`shouldInjectTabsToolbarPlaceholder`（激活时 34px toolbar 占位）与 `injectRegionPlaceholders`（普通 `body`/`items` 中文占位）共同只改克隆体。
- **预览与舞台尺寸**：顶栏保留 48px，按钮「预览 / 编辑」原地切换；[stage-viewport.ts](../../../packages/vamis-editor/src/stage-viewport.ts) 配合 `ResizeObserver` 跟踪当前舞台 DOM，进出预览高度稳定恢复。画布宽高拖拽与「自适应」为 Vamis 扩展。
- **模态浮层降级**：[editor-overlay.ts](../../../packages/vamis-editor/src/editor-overlay.ts) 的 `EditorOverlayLayerController` 用 `MutationObserver` 监听 Dialog / Sheet overlay，在模态打开时给 `body` 加 `.vamis-editor-modal-open`，将选中工具条、右键/更多菜单、快速配置 PopOver、悬浮左面板与收缩手柄等压到 `var(--z-fixed, 1200)` 层级，修复抽屉遮罩被编辑器浮层穿透的问题。
- **自定义 tooltip**：[editor-tooltip.ts](../../../packages/vamis-editor/src/editor-tooltip.ts)（`EditorTooltipController`）接管 `[data-tooltip]` 元素，渲染自定义黑色浮层并避让视口边缘，替代原生 `title`（事件下拉禁用项等少数位置仍用 `title` 辅助提示）。

### 2.2 面板管线、API 与 remark 专用控件

- **面板管线**：[panels.ts](../../../packages/vamis-editor/src/panels.ts) 与 [panel-metadata.ts](../../../packages/vamis-editor/src/panel-metadata.ts) 提供 `formPanelBody` / `crudPanelBody` / `panelBodyForType` / `commonStateGroup`；外层页签读插件顶层 `tabs`（默认「属性 / 外观 / 事件」，CRUD 为「常规 / 接口 / 外观 / 事件 / 其他」）。未覆盖类型由 [fallback-plugin.ts](../../../packages/vamis-editor/src/fallback-plugin.ts) 提供通用标量字段与状态组。[SchemaControls.vue](../../../packages/vamis-editor/src/SchemaControls.vue) 内嵌 `SchemaRenderer` + `ValueHost`，`setValue` 后走 `pipeOut` / JSON 解析与点路径 `setByPathCopy` 写回当前节点。
- **专用控件注册表**：[panel-special-controls.ts](../../../packages/vamis-editor/src/panel-special-controls.ts) 统一通过 `registerRenderer` 注册 `kv-data-editor`、`api-config-control`、`remark-switch-control`、`theme-color-control`、`theme-border-control`、`theme-radius-control`、`theme-padding-control`、`theme-shadow-control`、`theme-font-control`、`theme-base-fields`、`scaffold-fetch-columns`、`css-code-editor`；列表字段经 [list-items-control.ts](../../../packages/vamis-editor/src/list-items-control.ts) 注册 `list-items-editor`。
- **接口「高级设置」**：[ApiConfigControl.vue](../../../packages/vamis-editor/src/ApiConfigControl.vue) + [api-config.ts](../../../packages/vamis-editor/src/api-config.ts)（配 [ApiConfigKvGroup.vue](../../../packages/vamis-editor/src/ApiConfigKvGroup.vue) 键值/JSON 双模式组与 [ApiConfigAdaptorGroup.vue](../../../packages/vamis-editor/src/ApiConfigAdaptorGroup.vue) 适配器组）实现 800px `Dialog` 与「接口设置 / HTTP配置 / 提示信息」三页签。`buildConfirmedApi` 先克隆规范化原值（`migrateLegacyQs` 将 `qs` 并入 `query`），再合并 `method`（五档含 `patch`）、`url`、`sendOn`、`dataType`、`silent`、`cache`（默认 3000ms，可改）、`responseType`、`replaceData`、KV 组与 `messages.success` / `messages.failed`，保留未编辑键。校验失败定位对应页签、不关闭弹窗。运行时 `Page.vue` 的 `initApi` 已消费 `silent` 与 `messages`。
- **remark 开关 + 设置弹窗**：[RemarkSwitchControl.vue](../../../packages/vamis-editor/src/RemarkSwitchControl.vue) + [remark-control.ts](../../../packages/vamis-editor/src/remark-control.ts) 用 vamis-ui `VamisSwitch`、`Dialog`、`Input`、`Textarea`、`Checkbox`、`Button` 实现开关与「设置」弹窗（`title`、`content`、`placement`、`icon`、`className`、`trigger` 多选、`rootClose`）。Page `remark` 与表单项 `labelRemark` / `remark` 双行均使用该控件。运行时 `remark.ts` 的 `remarkFilterContents` 兼容平铺 `{ title, content }` 与嵌套 `tooltip` 对象；`FormItem.vue` 并存渲染标题提示与控件提示（`schema.remark`），`Page.vue` 渲染 `remarkSchema`。
- **KV / 列表 / 列面板**：[KvDataEditor.vue](../../../packages/vamis-editor/src/KvDataEditor.vue) 过滤 `$` 内部键，配合 `SchemaRenderer` 数据域增量合并不覆盖已输入表单值；[ListItemsEditor.vue](../../../packages/vamis-editor/src/ListItemsEditor.vue) 处理 `options` / `tabs` / `columns` / `buttons`；`Table` / `CRUD` 表头点击映射 `columns.M` 专用列节点并使用统一列样式转换（数字宽补 `px`）。

### 2.3 外观主题构建器与运行时消费

- **字段构建与键规则**：[theme-base-builder.ts](../../../packages/vamis-editor/src/theme-base-builder.ts) 组合 `themeBaseFieldsSchema`（`theme-base-fields`）、`appearanceGroup`、`customCssGroup` / `singleCssGroup` 与 `cssCodeField`；[theme-css-keys.ts](../../../packages/vamis-editor/src/theme-css-keys.ts) 管理状态后缀（`default` / `hover` / `active` / `focused` / `disabled`）与 `needState: false` 裸键切换。Page / Panel / Form / `input-text` / Button 的分组名称、顺序、`hide*` 裁剪、`needState` 与条件显隐（`description`、`addOn`、`wrapWithPanel`、`schema.regions`）按 Amis `theme:base` 对齐；不输出无消费者的「动画」假开关组。
- **颜色**：[ThemeColorControl.vue](../../../packages/vamis-editor/src/ThemeColorControl.vue) + [theme-color.ts](../../../packages/vamis-editor/src/theme-color.ts) + [theme-color-tokens.ts](../../../packages/vamis-editor/src/theme-color-tokens.ts) 提供色块触发器与主题颜色（搜索 + 常用预设 + `var(--colors-*)` 变量）/ 自定义颜色 / 渐变 / 图片四页签（`visibleTabs` 支持按场景收敛为两页签）。
- **盒模型、阴影与字体**：[ThemeBoxModelControl.vue](../../../packages/vamis-editor/src/ThemeBoxModelControl.vue) + [theme-box-model.ts](../../../packages/vamis-editor/src/theme-box-model.ts) 处理四向边框 / 圆角 / 边距；[ThemeShadowControl.vue](../../../packages/vamis-editor/src/ThemeShadowControl.vue) + [theme-shadow.ts](../../../packages/vamis-editor/src/theme-shadow.ts) 处理预设与多层外/内阴影；[ThemeFontControl.vue](../../../packages/vamis-editor/src/ThemeFontControl.vue) 处理字体对象（含无单位行高）。
- **标准 CSS 代码编辑**：[CssCodeEditor.vue](../../../packages/vamis-editor/src/CssCodeEditor.vue) + [css-code.ts](../../../packages/vamis-editor/src/css-code.ts) 用内嵌 Monaco（Vamis Editor 渲染器）与 Textarea 回退编辑 CSS 声明，防抖写回 `wrapperCustomStyle[选择器]` 对象或 `css` 字符串。样式集中在 [theme-builder.css](../../../packages/vamis-editor/src/theme-builder.css)。
- **运行时消费**：
  - [custom-style.ts](../../../packages/vamis-core/src/custom-style.ts) 消费 `themeCss` 状态后缀、`boxShadow:<state>`、`background:<state>`、`iconSize` 等并生成 CSS 规则；[style.ts](../../../packages/vamis-core/src/style.ts) 的 `buildCssBlock` 支持安全 CSS 字符串与对象映射（拦截 `@import`、`expression`、`<script>` 等）。
  - 预览克隆体 `ensurePreviewNodeIds` 提供确定性 `u:ve-*` id，业务 Schema 不变。
  - 组件侧 `useCustomStyle` 挂载已补齐：`Page.vue`、`Form.vue`、`Panel.vue` 等容器与区域 key，[FormItem.vue](../../../packages/vamis/src/renderers/FormItem.vue) 挂载 `descriptionClassName`，[InputText.vue](../../../packages/vamis/src/renderers/form/InputText.vue) 挂载 `addOnClassName`，[Action.vue](../../../packages/vamis/src/renderers/Action.vue) 挂载 `iconClassName` 并联动 `iconSize`。

### 2.4 事件动作设计器

- **事件面板**：[EventEditor.vue](../../../packages/vamis-editor/src/EventEditor.vue) + [event-actions.ts](../../../packages/vamis-editor/src/event-actions.ts) + [event-editor.css](../../../packages/vamis-editor/src/event-editor.css)：去除外层「事件动作」Collapse，实现云朵空态、无箭头 12px 蓝框下拉（`eventsForType` 按组件真实派发事件过滤）、已添加禁用、32px `#f2f2f4` 事件头四图标、动作卡摘要 / 拖拽手柄 / 设置·复制·删除图标与同事件内拖拽排序。`button` 在 `onEvent === undefined` 时本地预置 `click` 条目但不提前写 Schema；读写均剥除 `$$id`。
- **事件配置弹窗**：500px `${label}-事件配置`（无 X，`取消` / `确认`），`debounce.wait`（0–10000 number）与 `track.id` / `track.name` 校验通过后才一次性写回。
- **动作配置弹窗**：[EventActionDialog.vue](../../../packages/vamis-editor/src/EventActionDialog.vue) 为 800px 无页签「动作配置」弹窗（内面板 750×420、左栏 183px）：左侧 5 组 18 个真实运行时动作的搜索分组树；右侧「动作说明 / 动作描述（512 计数）/ 基础设置 / 高级设置（`ignoreError` 三档、`stopPropagation`、`expression`、`confirmText`）」、未选动作与无配置空态、`localStorage` `common-use-actions` 前 5 常用动作标签、footer `取消` / `确认` 与必填校验。
- **参数表单载体**：[EventSchemaForm.vue](../../../packages/vamis-editor/src/EventSchemaForm.vue) 用 `SchemaRenderer` + `ValueHost` 渲染参数；[EventJsonFieldControl.vue](../../../packages/vamis-editor/src/EventJsonFieldControl.vue) 经 [event-controls.ts](../../../packages/vamis-editor/src/event-controls.ts) 注册 `event-json-field` 自定义渲染器写回 JSON 参数。参数映射到运行时真实读取的路径（`confirmDialog` 写 `args.msg` / `args.title`，toast 支持顶层 `level`/`msg` 与 `args`），落库不含 `__*` 私有字段。

### 2.5 快速构建、快速配置、物料与数据链

- **四类快速构建向导**：[scaffold-forms.ts](../../../packages/vamis-editor/src/scaffold-forms.ts) 的 `scaffoldFormForType` 为 `form`、`crud`、`crud2`、`table`（外加 `input-table`）生成 `ScaffoldForm`；[scaffold-steps.ts](../../../packages/vamis-editor/src/scaffold-steps.ts) 实现 `stepsBody` / `steps` 读取、步骤裁剪、当前步必填校验与底部按钮状态机（`skip` / `prev` / `next` / `confirm` / `cancel`）；[scaffold-api.ts](../../../packages/vamis-editor/src/scaffold-api.ts) 与 [ScaffoldFetchColumns.vue](../../../packages/vamis-editor/src/ScaffoldFetchColumns.vue)（注册为 `scaffold-fetch-columns` 渲染器）支持接口格式校验后拉取列配置。[EditorScaffoldDialog.vue](../../../packages/vamis-editor/src/EditorScaffoldDialog.vue) 用 `SchemaRenderer` 渲染各步表单并在提交时清理草稿键。
- **锚定快速配置**：[EditorQuickEditPopover.vue](../../../packages/vamis-editor/src/EditorQuickEditPopover.vue) 为非模态锚定 PopOver（无标题/底部按钮，`aria-modal="false"`），rAF + `ResizeObserver` 跟随选中节点位置（兼容 iframe 坐标），`tpl` 修改实时写回 `tpl` 与 `wrapperComponent`，支持 `wrapperComponent` 格式下拉与 B/I/`<p>` 包裹按钮。
- **物料与左轨**：[interactions.ts](../../../packages/vamis-editor/src/interactions.ts) 的 `EDITOR_LEFT_RAIL_ITEMS` 固定四枚纯 SVG（`editor-renderer` / `global-var` / `editor-outline` / `editor-code`），48×48 无小字；图标 SVG 集中在 `src/icons/`，由 [renderer-icons.ts](../../../packages/vamis-editor/src/renderer-icons.ts) 解析。系统物料 113 项、中文描述与 `docLink` 在 [builtins.ts](../../../packages/vamis-editor/src/builtins.ts) / [palette.ts](../../../packages/vamis-editor/src/palette.ts) / [palette-descriptions.ts](../../../packages/vamis-editor/src/palette-descriptions.ts)；[EditorPaletteItem.vue](../../../packages/vamis-editor/src/EditorPaletteItem.vue) 用 vamis-ui `HoverCard` 展示 `editor-help` 问号、标题、描述、详情链接与可选 `previewSchema` 实时静态预览。全局变量面板 [GlobalVariablesPanel.vue](../../../packages/vamis-editor/src/GlobalVariablesPanel.vue) 绑定根 `schema.data`。
- **大纲、拖拽投放与上下文数据**：[SchemaTreeNav.vue](../../../packages/vamis-editor/src/SchemaTreeNav.vue) 支持组件/弹窗页签、搜索与区域行右键传 `region`；拖拽激活时左栏强制显示 [EditorOutlineDrop.vue](../../../packages/vamis-editor/src/EditorOutlineDrop.vue) 区域投放列表并绘制 3px 蓝线指示器，隐藏工具条与源码面板，自定义 MIME 与 `effectAllowed` 分离。上下文数据由 [ContextDataDialog.vue](../../../packages/vamis-editor/src/ContextDataDialog.vue)（800px）+ [context-data.ts](../../../packages/vamis-editor/src/context-data.ts) + [ContextJsonTree.vue](../../../packages/vamis-editor/src/ContextJsonTree.vue) / [ContextJsonTreeNode.vue](../../../packages/vamis-editor/src/ContextJsonTreeNode.vue) 提供「当前 / 上层 / 上 N 层」切换与去噪可折叠只读树。

### 2.6 顶栏、面包屑、重叠层级与移动 iframe

- **顶栏与快捷键**：品牌名居左、PC/移动纯图标组居中（`data-tooltip`），右侧快捷键按钮 + 72×32 预览按钮；[shortcut-items.ts](../../../packages/vamis-editor/src/shortcut-items.ts) 提供快捷键数据，弹窗标题「当前可用快捷键」。
- **23px 面包屑与工具条标签**：`.vamis-editor-breadcrumb` 高 23px，使用 `toolbarNodeLabel` 显示当前路径标签并支持点击跳选；`breadcrumbSiblings` 提供同级兄弟 `HoverCard` 下拉切换。工具条本身通过 `toolbarNodeLabel` 默认只显示当前组件名，面包屑承担完整路径展示。`interactions.ts` 用 `elementsFromPoint` 收集指针点命中节点栈（含重叠非祖先节点并去重）实现「选中层级」子菜单。
- **剪贴板反馈**：`manager.ts` 复制 / 剪切 / 空剪贴板分支通过 `pushToast` 发出「配置项已复制」「配置项已剪切」「剪切板内容为空」提示，`paste-config` 禁用条件含父容器数组检查；「粘贴」（区域 `addChild`）与「粘贴配置」（`replaceChild`）分离。
- **移动 iframe 与设备工具条**：[EditorFrame.vue](../../../packages/vamis-editor/src/EditorFrame.vue) 挂同源 iframe 子应用，通过 vamis-ui 的 `ModalPortalTargetKey`（[portal-target.ts](../../../packages/vamis-ui/src/lib/portal-target.ts)）让画布业务 Dialog / Drawer / Sheet portal 到 iframe `body`；[iframe-body-lock.ts](../../../packages/vamis-editor/src/iframe-body-lock.ts) 豁免宿主 body 锁导致的 iframe 指针穿透。[MobileDeviceToolbar.vue](../../../packages/vamis-editor/src/MobileDeviceToolbar.vue) + [MobileDeviceToolbarControl.vue](../../../packages/vamis-editor/src/MobileDeviceToolbarControl.vue) + [mobile-device.ts](../../../packages/vamis-editor/src/mobile-device.ts) 提供机型预设、真实宽高标签与自定义尺寸、缩放比例与自适应缩放（控件用 vamis-ui `Select` / `Input` / `Button`，经 `ValueHost` 回写）。
- **源码面板**：[EditorSourcePanel.vue](../../../packages/vamis-editor/src/EditorSourcePanel.vue) 在 `VamisRoot` 内用 Vamis `Editor` 渲染器（`yaml-editor` / `json-editor`）与 vamis-ui `Tabs` 实现内嵌 Monaco；[node-source.ts](../../../packages/vamis-editor/src/node-source.ts) 负责 YAML 1.2 Core / JSON 双格式序列化、`$$` / `__editor` 键清理、300ms 防抖补丁解析与稳定内部 `$$id` 保留；`VamisEditor` 的 `onSourcePatch` 只对目标节点 `id` 调用 `manager.panelChangeValue`。进入源码强制重置为 YAML，多选禁用并自动退出源码面板。

## 3. 与 Amis 的差异（当前仍成立）

第二轮复核中已修复的画布选中/区域占位、API 与 `remark` 弹窗、事件与外观面板、快速构建向导、拖拽与快速配置、顶栏与源码作用域等项目不再列为差异；已完成项与证据见 [对标 TODO 第 10 节](../../superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md)。

| 差异点 | Vamis 当前实现 | Amis 6.13.0 |
|--------|----------------|-------------|
| 外壳与渲染底座 | Vue 3 响应式状态 + vamis-ui + `SchemaRenderer`；画布支持宽/高/宽高拖拽与自适应（扩展） | React + MST；只拖拽左右面板宽度，无画布尺寸拖拽手柄 |
| 物料数量与自定义预设 | 系统 113 项（Amis 109 + 4 个 Vamis 补充类型）+ 自定义页签 14 个布局预设，不含 demo `my-renderer` | 基础物料 109 项；demo 工程另注入 `my-renderer` |
| 全局变量作用域 | 左轨全局变量面板读写根 `schema.data`，直接并入页面数据链 | 独立 `globalVariables` 注册表与变量级作用域声明 |
| 选择抽屉缩略图 | 静态图标 + 中文描述 + 本站「详情」链接，不挂载实时组件实例 | `<RendererThumb>` 实时渲染组件缩略图 |
| CRUD 页内结构与小命名 | CRUD 五页签内部用 Collapse 折叠组，「状态」在「其他」页；`table` 名为「表格」；`panel`/`flex`/`divider` 保留「事件」页签 | 页内平铺字段 + `divider`；`table` 名「原子表格」；上述三类仅「属性 / 外观」两页签 |
| 动作目录与卡片交互 | 18 种运行时支持动作；动作卡多一枚复制图标（共 3 枚），拖拽限同一事件内排序 | 约 26 个动作；2 枚图标（设置、删除），SortableJS 跨事件组拖动 |
| 动作参数落库形态 | 干净运行时键（如 toast 顶层 `level`/`msg` + `args`），不写 `__title` 等字段；兼容读取 Amis `args.msgType` | `args` 集中参数 + `__title` / `__actionDesc` / `__statusType` 编辑器元数据（导出时清理） |
| 事件下拉边界与表达式控件 | 只列实际派发事件（无 input-text 校验事件、部分 CRUD 事件与 demo 全局 A/B），`form.submit` 不显示「阻止默认提交」`strongDesc`（因运行时未阻止默认提交）；`componentId` 为文本输入，表达式为文本输入 | 列出插件声明的全部事件及 `strongDesc`；`componentId` 用组件树 `tree-select`，条件用公式弹窗构建器 |
| 校验规则与触发方式 | `rules` JSON 编辑 + `validateOnChange` 开关，不放 `validateTrigger` 下拉 | 图形化 `rules` 规则构建器与 `validateTrigger` 枚举 |
| Form 布局与 DSBuilder | `mode` 下拉为 `normal` / `horizontal` / `inline`（普通宽度 `size` 已接）；无 `mode:flex` / `colSize` 字段与完整 DSBuilder 拖拽建表工作台 | 有 `flex` 模式、`colSize` 与基于 `feat`/`dsType` 的 DSBuilder 拖拽生成器 |
| `tpl` 快速配置富文本 | 锚定非模态 PopOver 已接；富文本模式用 Textarea + B/I/`<p>` 包裹按钮 | 使用 `input-rich-text` 富文本编辑器 |
| 外观细节差异 | `wrapperCustomStyle` 用 `.vamis-*` 类名键 + 内嵌 Monaco（非 Ace `{ }` 包裹页脚 / expand 弹层）；字体下拉占位无 `editorValueToken` token 提示；Panel 内容区 `subFormHorizontal` 只保留单一模型，不照搬同名双控件强显；未注入 Amis demo 宿主 `ctx.regions=['body']` 默认值 | Amis Ace 代码块与 token 提示；`styleStateFunc` 覆盖 extra `visibleOn` 导致同名 `subFormHorizontal` 控件强显；demo 默认只显「内容区样式」组 |
| `animations` 动画面板 | 完整动画引擎未接，外观无「动画」假开关组 | `theme:animations` 提供进入 / 强调 / 悬浮 / 退出动画选择 |
| 移动 iframe 实现机制 | 同源 iframe 子应用 + `ModalPortalTargetKey` + 宿主指针豁免；部分弹层拖拽坐标计算仍读取宿主 window/document | `react-frame-component` 在 iframe 内整树渲染 |

事件与外观残余细节的本地补充审计（不入库，仅作定位索引）：`/tmp/event-audit/event-panel-diff-report.md`、`/tmp/theme-panel-audit/REPORT.md`。

## 4. 验收与证据

### 4.1 仓库内收口清单

- **TODO 收口口径**：第二轮 P0 8 项、P1 18 项、P2 10 项共 36 项细化待办，加上二次复核回退的 5 项旧勾选（`ED-D06`、`ED-D09`、`ED-P0-03`、`ED-P1-03`、`ED-P1-05`），合计 **41 项全部完成**。勾选与逐项证据以 [对标 TODO 第 10 节](../../superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md) 为准；TODO 第 9 节与验证规格 §9 保留的是二次复核时的历史基线（当时尚有 41 项未勾的旧快照），不代表现状。
- **测试与类型门禁**（本次文档收尾前对当前工作区实测）：
  - `pnpm --filter @maxid-open/vamis-editor test`：**56 个测试文件、333 个用例全部通过**（覆盖 `api-config-control`、`remark-switch-control`、`theme-*`、`css-code`、`event-*` / `EventEditor`、`scaffold-*` / `scaffold-dialog`、`quick-edit-popover`、`drag-and-quick-edit`、`editor-overlay`、`selection-overlay`、`region-highlight`、`preview`、`stage-viewport`、`EditorSourcePanel` / `node-source`、`editor-node-toolbar`、`editor-tooltip`、`palette-help-hover`、`mobile-device`、`select-level-and-shortcuts`、`context-json-tree` 等）。
  - `pnpm typecheck`：根 `vue-tsc --noEmit` **0 错误**。
  - `pnpm --filter @maxid-open/vamis-core exec vitest run __tests__/package-boundary.test.ts`：**10 / 10 通过**。
  - SDK 运行时消费定向测试：`page-init-api-messages-ui.test.ts`、`form-item-remark-ui.test.ts`、`theme-panel-consumption-ui.test.ts`、`page-panel-form-theme-boxshadow-ui.test.ts` 共 4 个文件 **21 / 21 通过**（Page `initApi.silent`/`messages`、FormItem `labelRemark` + `remark` 并存、Page/Panel/Form `boxShadow` 与外观面板主题/盒模型写入均在画布 DOM 计算样式上验证）。
- **双站实测报告**：事件面板与外观面板经 Playwright 真实鼠标/键盘双站验收（事件 5 类目标组件全流程与 800px 动作弹窗几何、外观 27 项终验与多组计算样式命中），局部结论已并入本文第 2、3 节；早期全量 99 项离线审计与 127 项物料冒烟历史数据见验证规格 §8。

## 5. 验收清单（已核对）

以下 `[x]` 均对应当前代码与实测成立的完整能力，不再以「窄口径勾选」冒充模块完成；仍缺的高级子系统保留 `[ ]`。

- [x] 面板、构建向导、事件与动作弹窗优先使用 Vamis `SchemaRenderer` / 渲染器与 vamis-ui 原语；专用复合控件经 `registerRenderer` 注册并用 `ValueHost` 写回
- [x] Form / CRUD / 通用元数据面板与外层动态页签（CRUD 五页签），属性「状态」组、表单项「校验」组（`required` / `validateApi` / `validateOnChange`）与 KV / 列表 / 列点选编辑可用
- [x] API「高级设置」800px 三页签（接口设置 / HTTP配置 / 提示信息）、五档 method、`api.query` 与旧 `qs` 迁移、合并写回保留未编辑键；Page `initApi` 消费 `silent` 与 `messages`；适配器提示 `env.trusted` 边界
- [x] Page `remark` 与表单项 `labelRemark` / `remark` 开关 + 设置弹窗，运行时平铺 `title`/`content` 与 `schema.remark` 并存渲染生效
- [x] 完整外观主路径构建器：主题颜色四页签（搜索 / 常用预设 / 主题变量）、边框 / 圆角 / 边距、多状态后缀联动、阴影多层编辑、字体对象、Monaco 标准 CSS 编辑与运行时消费，以及 `descriptionClassName` / `addOnClassName` / `iconClassName.iconSize` 运行时挂载；无假「动画」开关
- [x] 事件面板按真实派发事件列出选项、空态插画与事件头四图标、500px 防重/埋点配置弹窗、800px 左树右栏「动作配置」弹窗（5 组 18 真实动作、常用动作标签、基础/高级设置、必填校验与干净落库）
- [x] Page / Form 激活区域占位（toolbar / aside、操作区与默认 submit 互斥恢复）、Tabs toolbar 激活占位、普通中文占位；独立选中 / hover / 多选 overlay 与 rhlbox 命中高亮规则
- [x] Form、CRUD、`crud2`（`stepsBody` 两步状态机与跳过/上下步）、普通 `table` 四类快速构建向导及 `input-table` 入口，草稿键不进入导出 Schema
- [x] 左轨四枚 48×48 纯 SVG 图标与黑色 tooltip、物料 `editor-help` HoverCard（含 `previewSchema` 预览）、左面板悬浮模式图钉
- [x] 顶栏减法与「预览 ↔ 编辑」原地切换、退出预览高度恢复、「当前可用快捷键」弹窗、23px 实例路径面包屑与兄弟节点下拉、工具条只显当前组件名
- [x] 当前节点源码（默认 YAML、JSON Tab 双格式同步、`panelChangeValue` 局部回写与撤销重做、多选禁用与退出、错误保留有效树、内部键剥离）
- [x] 上下文数据 800px 层级链 + 可折叠去噪只读 JSON 树、`tpl` 锚定非模态快速配置 PopOver、拖拽 3px 指示线与左栏视图结构投放联动、按 `elementsFromPoint` 的重叠层级子菜单、剪贴板 toast 与大纲区域粘贴入口
- [x] 抽屉遮罩层级（`.vamis-editor-modal-open` 压低编辑器浮层）、移动 iframe 业务弹层入手机壳与宿主指针豁免、`MobileDeviceToolbar` 真实尺寸 / 机型 / 缩放工具条
- [x] 编辑器 333/333 单测、core 包边界 10/10 与根 `pnpm typecheck` 0 通过；用户文档与设计文档差异表已去除已修复旧差距并统一为 **80% 进行中**
- [ ] 完整 `animations` 动画引擎（保持未接，不放面板假开关）
- [ ] Form `mode: 'flex'` 与 `colSize` 面板编辑（普通宽度 `size` 已接）
- [ ] 完整 DSBuilder 拖拽建表状态机、可视化校验规则构建器与 `validateTrigger`
- [ ] 动作目标组件树选择器 / 公式构建器、运行时未支持的更多动作与跨事件动作拖动
- [ ] 选择抽屉 `<RendererThumb>` 实时缩略图
- [ ] React 专用扩展点（`renderMethod` / React VNode `RegionWrapper` 等）、JSON Schema 解析钩子与外部 `$schemaUrl` 远程提示源
- [ ] 插件市场、远程组件下发与多人实时协作
