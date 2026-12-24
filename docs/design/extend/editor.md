# 编辑器设计

> 状态：**进行中 80%** · Amis 核对：Amis 6.13.0 `amis-editor` / `amis-editor-core` 源码 + 本地 6.13.0 编辑器浏览器实测 · 对应站点：`/editor` · 使用文档：[website/src/extend/editor.md](../../../website/src/extend/editor.md) · 验证与对标：[验证规格 §5–§8](../../superpowers/specs/2026-12-23-editor-panels-events-iframe-verify.md)、[对标 TODO LIST](../../superpowers/plans/2026-12-25-vamis-editor-alignment-todo.md)

## 0. 设计结论

编辑器按 Amis Editor 的插件协议主路径增量实现：**schema 是唯一真源**，面板只读写 schema 字段；外壳复用独立 `@maxid-open/vamis-ui`，属性 / 外观 / 事件面板由 Vamis `SchemaRenderer` 自驱。完整内置面板库与插件市场不冒充已复刻。

## 1. 边界与优先级

1. **真源**：schema 是唯一真源；编辑器内部 `$$id` / `__editorPath` / 占位标记只存在于编辑态克隆体。
2. **字段名**：与 Amis 一致；不发明平行配置。
3. **点选/拖拽**：画布选中同步树/属性；拖拽改层级；空区域占位可点击选中父节点、可接收拖入。
4. **YAML/JSON**：运行时二者同源；源码在左侧内容面板内嵌 Monaco（YAML / JSON 双 Tab 实时同步），不弹居中遮罩窗；非法输入保留上一份有效 Schema。
5. **包边界**：`@maxid-open/vamis-editor` 依赖 core / ui / vamis；`@maxid-open/vamis-ui` 不依赖 `vamis-core`；编辑器外壳与样式只在 editor 包（渲染器/编辑器组件不带 `<style>` 块，样式归 `editor.css` / `panel.css` 或 Tailwind 类）。
6. **不伪造未接能力**：面板与菜单只暴露运行时真实消费的字段；`validateTrigger`（运行时不消费）、`dsType` / `feat`（DSBuilder 插件状态）、多状态 `themeCss` 与动画面板、规则构建器等未接项不做假开关。

## 2. 本刀实现

- **专用面板与通用元数据回退**：[panels.ts](../../../packages/vamis-editor/src/panels.ts) / [panel-metadata.ts](../../../packages/vamis-editor/src/panel-metadata.ts) 提供 `formPanelBody` / `crudPanelBody` / `panelBodyForType` / `commonStateGroup`；[SchemaControls.vue](../../../packages/vamis-editor/src/SchemaControls.vue) 用 Vamis `SchemaRenderer` 渲染面板并通过 `ValueHost.setValue` → `convertPanelWriteValue`（`pipeOut` / JSON 容错）→ `manager.updateField` 即时写回。外层页签由当前面板顶层 `tabs` 动态驱动：CRUD 外层为「常规 / 接口 / 外观 / 事件 / 其他」，常规组件默认「属性 / 外观 / 事件」。未进物料架和专属列表的运行时类型由 [fallback-plugin.ts](../../../packages/vamis-editor/src/fallback-plugin.ts)（`order: 100000` 排最后、不上物料架）提供兜底真实标量字段 + 状态组面板。
- **属性状态/校验组与专用面板控件**：属性页通用「状态」组（`visible` 布尔映射、`visibleOn` 表达式、适用的 `disabled`）；表单项「校验」组（`required`、`validateApi`、`validateOnChange`）。面板内自定义控件以 `panelCustomControl: true` 注册并通过 `SchemaControls` 的 `ValueHost` 写回：`ApiConfigControl.vue`（URL/method/data/headers/qs 弹窗，非法 JSON 不写入）、`KvDataEditor.vue`（键值对增删，过滤内部 `$$id`、无变化不压历史）、`ListItemsEditor.vue`（`options`/`tabs`/`columns`/`buttons` 增删排序编辑）。列节点用 `__table-column` / `TableColumnPlugin` 提供列面板，`<th>` 点击映射到 `columns.N`；`Table.vue` 与 `CRUD.vue` 共用 `table/column-style.ts` 保证数字字符串宽度补 `px` 且 CRUD 列宽/对齐生效。
- **外观 `themeCss` 预览**：运行时保持 Amis「显式 `schema.id` 才注入 `themeCss`/`wrapperCustomStyle`」契约；`Page.vue` 与 `Form.vue` 补齐 `useCustomStyle` 映射（与既有 `Panel`/`Container`/`Tabs` 一致）。编辑器只在画布预览克隆体 `previewWidget` 上调用 `ensurePreviewNodeIds` 按 `path` 生成确定性 `id: "u:ve-*"`，不写入业务 Schema。Page 另支持 `css`（`buildCssBlock` 编译为 `<style>`）。
- **事件动作设计器**：[event-actions.ts](../../../packages/vamis-editor/src/event-actions.ts) 与 [EventEditor.vue](../../../packages/vamis-editor/src/EventEditor.vue)：空态全宽「添加事件」下拉与引导文案，已添加事件禁用；事件条目折叠展示（防重 `debounce.wait`、埋点 `track`），动作以摘要行展示，「添加动作 / 编辑」打开单动作弹窗按 `actionType` 切换参数 Schema，「确定」一次性写回 `onEvent`、「取消」丢弃草稿。
- **快速构建**：[builtins.ts](../../../packages/vamis-editor/src/builtins.ts) `scaffoldFormForType` 的 Form `body` 与 CRUD/`input-table` `columns` 用列表编辑器预填现有清单，确认后 `pipeOut` 同时重建 `title` 与 `body` / `columns` 并保留原项额外键。
- **左轨四面板与源码**：左轨按钮为「组件」「全局变量」（第 2 枚，映射根 `schema.data`，由 `SchemaRenderer` 对 `schema.data` 做响应式增量合并供 `${name}` 实时解析且不覆盖表单手输值）「大纲」（标题「视图结构」，含「组件大纲 / 弹窗列表」页签与 `查询页面元素` 搜索、中文名与虚拟区域行）以及底部「源码」（左侧内嵌 `EditorSourcePanel` Monaco，无 Modal 遮罩）。系统物料 113 项（Amis 109 基础物料前缀顺序 + 4 个 Vamis 补充物料）+ 自定义 14 布局预设，宿主插件按 `isBaseComponent` 互斥分流并按 `tags` 跨组展示；描述与 `docLink` 使用真实中文说明和本站文档路由。
- **工作区交互**：工具条首枚「上下文数据」（读取当前节点渲染器 `props.data` 展示只读 JSON 弹窗）；画布上方祖先面包屑；Shift/Cmd 多选高亮与右键「取消多选」；区域高亮蓝框与「区域名 + 清空」胶囊（`EditorRegionHighlight.vue`，清空调 `emptyRegion`、不抢选中、可撤销）；插入抽屉（417px）与选择抽屉（500px）按目标区域 `accept`/`preferTag` 取候选（普通区域与左侧顺序一致、`preferTag` 区域推荐组置顶，多 tags 跨组、key `${group.title}:${item.id}`，过渡 0.3s）。右键「更多」与右键菜单一致，子菜单坐标实时按锚点 DOM 计算。设计态在 `previewEnv.jumpTo` 加守卫（非预览态不执行跳转、预览态透传；因 `Nav`/`Breadcrumb` 子项直接调 `env.jumpTo` 走 `location.assign`，且 `onCanvasClick` 按既有契约不用 `preventDefault`/`stopPropagation` 拦截冒泡）。
- **区域占位与 `wrap:false` 选择包装**：[preview.ts](../../../packages/vamis-editor/src/preview.ts) 的 `injectRegionPlaceholders` 只改预览克隆体，为空的 `body` / `items` / `buttons` 区域注入占位节点；点选与拖入按父节点与区域处理。`SchemaRenderer` 在运行时保持 `wrap: false` 裸渲染，在编辑器态为可见 `wrap: false` 节点补 `.vamis-node` 选择包装使其可点选（不可见的 `hidden` 由大纲选中）。
- **iframe 移动隔离与业务弹层入手机壳**：[EditorFrame.vue](../../../packages/vamis-editor/src/EditorFrame.vue) 在移动模式把 Vamis 挂到同源 iframe 文档，复制宿主样式与主题类、监听主题变化，注入 `mobileUI` / `getModalContainer`，并把 iframe 内点击 / 右键 / 拖拽 / 快捷键转回编辑器。手机壳 395×812（内容 375），10px `#222` 边框与 30px 圆角对齐 Amis。`ModalPortalTargetKey` 把 vamis-ui Dialog/Sheet 的 `DialogPortal` 指向 iframe `body`（编辑器壳层弹窗仍挂宿主 body）；因 reka `useBodyScrollLock` 会误把宿主 `document.body` 锁为 `pointer-events: none` 导致 `<iframe>` 鼠标穿透，`iframe-body-lock.ts` 在 iframe 模态锁期间给宿主 `body` 临时注入 `pointer-events: auto !important` 豁免并在关闭/卸载时移除。
- **拖拽改尺寸**：画布右侧 / 底部 / 右下角手柄改宽、高、宽高；工具条显示尺寸并可「自适应」重置；左右面板分隔条可拖拽，右侧 260–600、默认 280。
- **示例**：[EditorView.vue](../../../playground/src/views/EditorView.vue) 提供「表单页面」与「Form / CRUD / 事件动作」示例切换；新增 [editor-showcase.yaml](../../../playground/src/examples/editor-showcase.yaml) 覆盖专用面板、事件防重/埋点、空容器占位与 CRUD。

## 3. 与 Amis 的差异

| 差异 | Vamis | Amis 6.13.0 / 源码依据 |
|------|-------|------------------------|
| 外壳 | shadcn 壳层；左面板 48 + 260、右 280，可拖 | `WidthDraggableBtn.tsx` 最小 260；`_leftPanel.scss` 308；`_rightPanel.scss` 280 / max 600 |
| CRUD 面板层级 | 外层「常规 / 接口 / 外观 / 事件 / 其他」五页签；页内为折叠组，「状态」组在「其他」页签 | `plugin/CRUD.tsx` 外层同为这五页签，但页内为平铺字段与 `divider` 分隔线（无折叠组） |
| 事件动作编辑 | 紧凑「添加事件」下拉 + 折叠事件条目 + 单动作配置弹窗；旧版「配置动作」入口未复刻 | `renderer/event-control/index.tsx` / `action-config-dialog.tsx` 弹窗式，另有旧版入口 |
| 移动 iframe 浮层 | 业务 Dialog / Drawer / Sheet 已 portal 进 iframe `body`，矩形落在手机壳内，关闭按钮与 `closeOnEsc: true` 的 Escape 均可用，关闭后宿主指针恢复；弹层拖拽定位读取宿主 window/document | `component/IFramePreview.tsx` 在 iframe 文档内整树挂载；Vamis 弹层定位仍部分读宿主 window |
| 画布尺寸 | 画布宽/高拖拽与自适应重置（Vamis 扩展） | Amis 只有左右面板宽度拖拽，无画布尺寸拖拽 |
| 移动壳高度 | 395×812 固定外框 | `scss/editor.scss` `.ae-Preview-body.is-mobile` 随预览区高度伸缩 |
| 面板覆盖 | 覆盖常用属性/外观/状态/校验/列表编辑与 API 弹层及区域默认态 `themeCss` 颜色，只放运行时消费字段 | Amis 完整面板库另含 DSBuilder 数据源向导、规则构建器、多状态 `themeCss` 构建器与动画面板 |
| 全局变量与校验触发 | 全局变量绑定根 `schema.data`；校验触发用 `validateOnChange` 开关 | Amis 用独立 `globalVariables` 注册表与 `validateTrigger` 枚举 |
| 物料与选择抽屉缩略图 | 系统物料 113 项（Amis 109 基础物料 + 4 个 Vamis 补充）；选择抽屉用静态图标卡片而非实时缩略图 | Amis 侧栏含 demo `my-renderer`；选择抽屉用 `<RendererThumb>` 实时缩略预览 |

## 4. 验收与证据

- 单测与门禁：最新测试计数、包边界、`pnpm typecheck` 0、SDK 与 core 既有基线失败区分见 [验证规格 §5–§8](../../superpowers/specs/2026-12-23-editor-panels-events-iframe-verify.md)。
- 扩面审计与物料冒烟：可一键重跑的 `scripts/audit-editor-components.mjs` + `scripts/editor-audit-specs.json`（99 项离线规格，双站采集页签/分组/标签/工具条/右键/回写并生成并排截图）与 127 项物料点击插入冒烟结果见验证规格 §8.5。
- 真实浏览器双站对比截图、计算样式与实测数值见验证规格 §5–§8。进度口径：**80% 进行中**（主路径与 P0–P2 对标项闭环已交付，DSBuilder 数据源向导、规则构建器、多状态 `themeCss` 样式构建器与动画面板等高级子系统未接）。

## 5. 验收清单（已核对）

- [x] Form / CRUD 专用面板与未覆盖运行时类型兜底元数据面板（外层页签动态驱动）
- [x] 属性通用「状态」组、表单项「校验」组、API 齿轮弹层、KV 编辑器、选项/标签页/列列表编辑与列点选
- [x] 事件紧凑下拉、已添加事件条目折叠与单动作配置弹窗
- [x] 113 项系统物料与 14 预设、描述/详情链接、自定义插件多 tags 跨组
- [x] 左轨全局变量、视图结构大纲（组件大纲/弹窗列表/搜索/虚拟区域）与左侧内嵌 Monaco 源码
- [x] 上下文数据弹窗、祖先面包屑、多选、区域蓝框胶囊、快速构建字段/列重建
- [x] 移动 iframe 隔离与画布内业务 Dialog/Drawer portal 入手机壳、关闭与指针恢复
- [x] 区域占位可点选父节点、可拖入，插入/替换抽屉区域候选与多 tags 跨组
- [x] 画布宽高与左右面板宽度拖拽、左右侧栏收缩手柄
- [x] 单测、`pnpm typecheck` 0、文档与差异表同步
- [ ] DSBuilder 数据源向导、可视化校验规则构建器、多状态 `themeCss` 样式构建器与动画面板、选择抽屉实时缩略图、外部 `$schemaUrl` 提示源、插件市场与协作（保持未接）
