# 编辑器设计

> 状态：**进行中 70%** · Amis 核对：Amis 6.13.0 `amis-editor` / `amis-editor-core` 源码 + 官方 6.11.0 编辑器 demo 浏览器实测 · 对应站点：`/editor` · 源码：[website/src/extend/editor.md](../../../website/src/extend/editor.md)

## 0. 设计结论

编辑器按 Amis Editor 的插件协议主路径增量实现：**schema 是唯一真源**，面板只读写 schema 字段；外壳复用独立 `@maxid-open/vamis-ui`，属性 / 外观 / 事件面板由 Vamis `SchemaRenderer` 自驱。完整内置面板库与插件市场不冒充已复刻。

## 1. 边界与优先级

1. **真源**：schema 是唯一真源；编辑器内部 `$$id` / `__editorPath` / 占位标记只存在于编辑态克隆体。
2. **字段名**：与 Amis 一致；不发明平行配置。
3. **点选/拖拽**：画布选中同步树/属性；拖拽改层级；空区域占位可点击选中父节点、可接收拖入。
4. **YAML/JSON**：运行时二者同源；源码弹窗 YAML / JSON 双 Tab 实时同步。
5. **包边界**：`@maxid-open/vamis-editor` 依赖 core / ui / vamis；`@maxid-open/vamis-ui` 仍不依赖任何 workspace 包；编辑器外壳与样式只在 editor 包。
6. **未实现**：插件市场、协作、完整撤销栈、代码生成、完整内置面板库。

## 2. 本刀实现

- **Form / CRUD 专用面板**：[panels.ts](../../../packages/vamis-editor/src/panels.ts) 导出 `formPanelBody` / `crudPanelBody` / `panelBodyForType`；[builtins.ts](../../../packages/vamis-editor/src/builtins.ts) 的 `panelFor` 优先使用专用 schema。Form 按「数据源 / 基本 / 提交设置 / 组合校验 / 高级」分组；CRUD 把「常规 / 操作列 / 接口 / 其他」收进编辑器固定的属性页，外观与事件独立成页。控件只使用 `SchemaControls` 已支持集合；`type: 'json'` 在 [SchemaControls.vue](../../../packages/vamis-editor/src/SchemaControls.vue) 解析回写，非法 JSON 不落库。
- **事件动作设计器**：[event-actions.ts](../../../packages/vamis-editor/src/event-actions.ts) 保存事件/动作目录与纯函数；[EventEditor.vue](../../../packages/vamis-editor/src/EventEditor.vue) 支持按组件类型列出事件、事件防重（`debounce.wait`）与埋点（`track.id` / `track.name`）、18 种动作的参数表单、公共 `expression` / `confirmText`、JSON 实时校验、增删复制与上下排序；[EventEditorRenderer.vue](../../../packages/vamis-editor/src/EventEditorRenderer.vue) 从面板数据读取当前 `type`。
- **区域占位**：[preview.ts](../../../packages/vamis-editor/src/preview.ts) 的 `injectRegionPlaceholders` 只改预览克隆体，为空的 `body` / `items` / `buttons` 区域注入占位节点；占位节点带父路径与区域 key，点选与拖入由 [VamisEditor.vue](../../../packages/vamis-editor/src/VamisEditor.vue) 按父节点处理。新增组件优先进入 `body` / `items` / `buttons`，多区域容器在工具条提供插入区域选择器。
- **iframe 移动隔离**：[EditorFrame.vue](../../../packages/vamis-editor/src/EditorFrame.vue) 在移动模式把 Vamis 挂到同源 iframe 文档，复制宿主样式与主题类、监听主题变化，注入 `mobileUI` / `getModalContainer`，并把 iframe 内点击 / 右键 / 拖拽 / 快捷键转回编辑器。手机壳 395×812（内容 375），10px `#222` 边框与 30px 圆角对齐 Amis。
- **拖拽改尺寸**：画布右侧 / 底部 / 右下角手柄改宽、高、宽高；工具条显示尺寸并可「自适应」重置；左右面板分隔条可拖拽，右侧 260–600、默认 280。
- **示例**：[EditorView.vue](../../../playground/src/views/EditorView.vue) 提供「表单页面」与「Form / CRUD / 事件动作」示例切换；新增 [editor-showcase.yaml](../../../playground/src/examples/editor-showcase.yaml) 覆盖专用面板、事件防重/埋点、空容器占位与 CRUD。

## 3. 与 Amis 的差异

| 差异 | Vamis | Amis 6.13.0 / 源码依据 |
|------|-------|------------------------|
| 外壳 | shadcn 壳层；左面板 48 + 260、右 280，可拖 | `WidthDraggableBtn.tsx` 最小 260；`_leftPanel.scss` 308；`_rightPanel.scss` 280 / max 600 |
| CRUD 面板层级 | 外层「属性 / 外观 / 事件」；属性页分组「常规 / 操作列 / 接口 / 其他」 | `plugin/CRUD.tsx` 为「常规 / 接口 / 外观 / 事件 / 其他」；Vamis 外层三页是现有工作区架构 |
| 事件动作编辑 | 行内卡片 + 参数表单 | `renderer/event-control/index.tsx` / `action-config-dialog.tsx` 弹窗式；未逐项复刻 |
| 移动 iframe 浮层 | 主内容隔离；`@maxid-open/vamis-ui` Dialog/Sheet 仍 Teleport 到宿主文档 | `component/IFramePreview.tsx` 在 iframe 文档内挂载；Vamis 只透传 `env.getModalContainer` 给 Vamis 浮层 |
| 画布尺寸 | 画布宽/高拖拽与自适应重置（Vamis 扩展） | Amis 只有左右面板宽度拖拽，无画布尺寸拖拽 |
| 移动壳高度 | 395×812 固定外框 | `scss/editor.scss` `.ae-Preview-body.is-mobile` 随预览区高度伸缩 |
| 面板覆盖 | Form / CRUD 只列运行时已消费且控件可表达的字段 | Amis 完整面板库含 API 配置弹层、`themeCss` 可视化等 |

## 4. 验收与证据

- 回归测试：[panels.test.ts](../../../packages/vamis-editor/src/panels.test.ts) 5 条、[event-actions.test.ts](../../../packages/vamis-editor/src/event-actions.test.ts) 5 条、[preview.test.ts](../../../packages/vamis-editor/src/preview.test.ts) 5 条、既有 [manager.test.ts](../../../packages/vamis-editor/src/manager.test.ts) 8 条。
- 真实浏览器双站对比（Vamis `/editor` vs Amis 官方编辑器 demo 6.11.0，同 schema；Amis 6.13.0 源码核对）与截图 / 计算样式证据见 [验证规格](../../superpowers/specs/2026-12-23-editor-panels-events-iframe-verify.md)。**未达 80%+**：完整面板库、弹窗式动作配置与逐项像素对齐仍缺。

## 5. 验收清单（已核对）

- [x] Form / CRUD 专用面板覆盖已支持字段与控件
- [x] 事件动作设计器：事件、防重/埋点、动作参数、排序
- [x] 区域占位可点选父节点、可拖入，插入区域可选
- [x] 移动 iframe 隔离（主内容 / 样式 / 主题 / 交互转发）
- [x] 画布宽高与左右面板宽度拖拽
- [x] 单测、活示例、文档与差异表
- [ ] 完整内置面板库与插件市场（保持未接）
