# Editor 代码编辑器 · `editor` 设计

> 状态：**进行中 85%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/form/editor) · Amis：`/zh-CN/components/form/editor`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Editor 是 Monaco 的容器：语言/值/主题/主题切换、全屏、schema 智能提示、挂载钩子 `editorDidMount`、事件与组件 API。它不直接处理网络；Monaco 通过 `code-highlight` 动态挂载。核心风险是 **value ↔ editor session 同步、editorDidMount 信任边界与清理、dispose、主题 observer、language 推断、intellisense schema**。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **值同步**：`fieldApi.getValue(name)` 优先，schema.value 兜底；无 name 不写；外部 setValue 要同步 editor model，不能只改 Monaco 不写表单。
2. **初始化 seed**：仅当字段值 undefined 且 schema.value 非空时写一次；不能覆盖已有值。
3. **language**：`type` 后缀（js-editor/ts-editor/xxx-editor）优先于 `language`；`language` 支持 `$` 变量；未知语言要有兜底。
4. **主题**：跟随 `.dark` MutationObserver；`editorTheme` 显式优先；卸载断开 observer，不泄漏。
5. **Monaco 生命周期**：mount 一次，dispose 时销毁 session/layout；全屏切换只改布局，不重建。
6. **editorDidMount**：Monaco 创建、初始值载入并完成主题/诊断配置后，以 `(editor, monaco)` 调用一次；函数值直接调用，字符串函数体仅在 `env.trusted === true` 时按 `new Function('editor', 'monaco', body)` 编译（Amis 6.13.0 `Editor.tsx:255-275` 无条件编译，这里故意收紧）。可同步返回清理函数，卸载或 session 重建时在 `editor.dispose()` 之前调用一次；非函数返回值忽略；回调抛错写 `env.onDiagnostic`（`type: 'renderer'`）且不破坏挂载。
7. **智能提示**：`intellisense: schema` 按组件树/JSON Schema 提供提示；不要把整个 schema 塞进 model。
8. **包边界**：无 `<style>`；Monaco 按需加载；不直接 fetch。

### 1.2 边界用例

- 空值 / schema.value / 已有字段值 / 外部 setValue
- js/ts/json/yaml language，变量 language
- 暗色切换、编辑器主题覆盖
- 全屏切换/尺寸变化/卸载
- disabled/readOnly、hideButtons、size: full
- schema 智能提示（有/无 renderer 定义）
- 事件 change/focus/blur
- editorDidMount：函数值 / trusted 字符串 / 非 trusted 忽略并诊断 / 语法错误 / 抛错 / 返回清理 / 重建清理
- D7 动作（clear / reset / focus / setValue）已接
- 窄屏、长文本

### 1.3 优先级

1. 值双向同步/seed
2. language/主题
3. Monaco dispose/全屏/布局
4. 智能提示
5. 事件/动作/样式

## 2. 复杂度

- 等级：**XL 特重**（Amis `Form/Editor.tsx` 455 行；Vamis 283 行 + Monaco）
- 依赖：`Monaco`、`FormItem`、`code-highlight`、`schema-type-catalogs`
- 风险：Monaco 外部依赖 + 值/主题/布局生命周期

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'editor'`；变体 `js-editor` / `ts-editor` / `*-editor`
- Amis 渲染器：`packages/amis/src/renderers/Form/Editor.tsx`
- 在线文档：[Vamis `/components/form/editor`](/components/form/editor)

### 3.2 核心属性（摘要）

| 属性 | 语义 | 现状 |
|---|---|---|
| `name` / `value` | 字段/初始值 | 已接 |
| `language` | 语言 | 已接，含变量 |
| `editorTheme` | 主题 | 已接；默认 vs/vs-dark |
| `options` | Monaco options | 已接 |
| `height` | 高度 | 已接 |
| `hideButtons` | 隐藏按钮 | 已接 |
| `size: full` | 全屏 | 已接 |
| `intellisense: schema` | schema 提示 | 已接 |
| `editorDidMount` | 挂载回调，支持 `(editor, monaco)` 与返回清理函数；字符串函数体需 `env.trusted` | 已接 |
| 动作 | clear / reset / focus / setValue | 已接（D7；共享 RendererApi + 统一动作入口，componentId / target 均可） |

### 3.3 事件/API

已接：`change`、`focus`、`blur`（经注入的 `RendererApi.dispatch` 走 `onEvent`）。组件 API 已注册（`clear` / `reset` / `focus` / `setValue`）。`editorDidMount(editor, monaco)` 经 `compileEditorDidMount(raw, env.trusted === true)` 解析后传入 `mountFormEditor`，在 Monaco 创建后调用；返回函数登记在共享 session，`dispose()` 时先于 `editor.dispose()` 调用一次。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`form/Editor.vue`](../../../../packages/vamis/src/renderers/form/Editor.vue) | 值/语言/主题/全屏/挂载/事件 |
| [`display/code-highlight.ts`](../../../../packages/vamis/src/renderers/display/code-highlight.ts) | Monaco 动态加载、`createFormEditorSession` / `mountFormEditor`、editorDidMount 调用与清理、主题、高度、值 normalize |
| [`utils/editor.ts`](../../../../packages/vamis-core/src/utils/editor.ts) | `compileEditorDidMount`：函数值直通 / `env.trusted` 下编译字符串函数体（`editor`, `monaco`） |
| [`schema-type-catalogs.ts`](../../../../packages/vamis-core/src/schema-type-catalogs.ts) | schema 智能提示数据 |
| [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue) | label/校验/静态/错误 |

### 4.2 状态

```text
field value / schema.value → normalizeEditorValue → Monaco model
Monaco create → applyEditorTheme / typo / jsonDefaults → editorDidMount(editor, monaco) → 登记返回清理
Monaco change → emit/change → fieldApi.setValue
dark class MutationObserver → editorTheme
size: full → CSS 全屏（不重建）
dispose / 重建 → 调用返回清理一次 → editor.dispose / model.dispose
```

- seed 仅一次；外部值变化 watch 同步 model（避免回环）。
- dispose 时先调用 `editorDidMount` 返回的清理函数（重复 dispose 幂等；清理异常 catch 后继续销毁），再销毁 session / Monaco、断开 observer、释放 layout。

## 5. 样式与边界

- 编辑器容器高度/全屏/按钮走 token；无 `<style>`。
- Monaco 主题 vs/vs-dark；作者覆盖 `editorTheme`。
- 窄屏宽度/全屏按钮、深色单独核。

## 6. 当前状态与缺口

- 已接：Monaco、language、值 seed/同步、主题、全屏、hideButtons、intellisense schema、change/focus/blur、`editorDidMount`（函数 / trusted 字符串 / 清理 / 诊断）。D7 组件动作已接，双站桌面 / 375 × 浅 / 深实测见 [D7 验证规格](../../../superpowers/specs/2026-12-23-renderer-api-d7-verify.md) 与 [editorDidMount 验证规格](../../../superpowers/specs/component/form/2026-12-24-editor-did-mount-verify.md)。
- 未接：部分布局/错误态、`themeCss` / `wrapperCustomStyle`（全局管道）。
- 对照：TODO 85%；本轮未重跑 compare。

## 7. 验收计划与完成度

### 验收清单（文档核对：4 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis Editor / code-highlight 已定位
- [x] 复杂度、依赖、集成面已盘点
- [ ] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作 / editorDidMount 逐项核对（动作已接；editorDidMount 参数、时机、trusted 边界与清理已双站核）
- [ ] 边界用例逐项核对
- [ ] 组件页活示例运行、无 console error
- [ ] `pnpm test`（Editor 相关）
- [ ] `pnpm typecheck` 0
- [ ] `pnpm compare --page editor` 桌面
- [ ] `pnpm compare --page editor --mobile`
- [ ] 深色 / 375px 窄屏

## 8. 后续

1. 补错误态与布局余项（Monaco 自动高度与 cxd 皮肤既有差异入验证规格）。
2. 深色/全屏/窄屏专项复核。
3. `themeCss` / `wrapperCustomStyle` 全局管道。

---

返回 [组件设计索引](../README.md)
