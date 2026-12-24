# ButtonToolbar 按钮工具栏 · `button-toolbar` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/form/button-toolbar) · Amis：`/zh-CN/components/form/button-toolbar`
> 盘点日期：2026-11-18；复核：2026-12-08。

## 0. 一页结论

ButtonToolbar 是**表单内按钮横向容器**：Amis 72 行，Vamis 19 行。主路径已对齐——`buttons` / `body` 别名、FormItem 标签与表单布局、`inline-flex` + 换行 + 垂直居中 + 左对齐、4px 负 margin 与子项 4px 间距、submit / reset / dialog 按钮行为、空数组不崩。

剩余差异只有包边界：`className` / `style` 在 Vamis 落 SchemaRenderer 宿主，Amis 的 `className` 落工具条自身、`style` 源码未消费；`body` 是 Vamis 扩展。Amis ButtonToolbar 源码没有 `themeCss`。

## 1. 边界与优先级（先读）

1. **子项**：`buttons` 优先，`body` 作为别名；逐项交给 SchemaRenderer；非数组按空处理。
2. **布局**：`inline-flex` + `flex-wrap: wrap` + `align-items: center` + `justify-content: flex-start`；容器 `-4px` 左 / 上 margin，直接子项补 `4px` 左 / 上 margin（对应 Amis `--gap-xs`）。
3. **表单**：注册 `isFormItem: true`，包 FormItem；未写 `label` 时保留标签列；表单 body 出现 button-toolbar 时不再注入默认提交栏。
4. **包边界**：无 `<style>`、无 fetch；按钮行为全部交给 action / button 渲染器。

### 边界用例

- 空数组 / 单按钮 / 多按钮 / submit / reset / dialog
- 窄屏换行；深色；工具栏宽度随内容收缩
- `buttons` 与 `body` 同时存在时 `buttons` 优先
- 非数组 `buttons`（如字符串）不崩、不渲染

### 优先级

1. 子项与表单包装；2. 工具条盒模型；3. 按钮行为；4. 包差异说明。

## 2. 复杂度

- 等级：**M 中**（Amis 72 行；Vamis 19 行）；依赖 action / container / FormItem。
- 风险低：无自有状态、无异步、无浮层；主要风险是容器级样式漂移。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `buttons` | 按钮数组 | 已接，逐项 SchemaRenderer |
| `body` | `buttons` 的 Vamis 别名 | 已接 |
| `label` / `labelRemark` 等 | FormItem 标签能力 | 随 FormItem 已接 |
| `className` / `style` | 宿主样式 | 落 SchemaRenderer 宿主，非工具条自身 |
| `themeCss` | — | Amis 源码没有，不计缺口 |
| 其他对齐 / 等宽 / 溢出属性 | — | Amis 源码没有，不造伪缺口 |

## 4. 架构

- [`ButtonToolbar.vue`](../../../../packages/vamis/src/renderers/ButtonToolbar.vue)：读取 `buttons || body`，FormItem 包裹，`inline-flex` 容器逐个渲染子 schema。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：标签 / 控件布局、normal / inline / horizontal 模式。
- [`Action`](../functional/action.md)：按钮的 submit / reset / dialog / ajax 等行为。

```mermaid
flowchart LR
  schema["button-toolbar schema"] --> toolbar["ButtonToolbar.vue"]
  toolbar --> formItem["FormItem（label / 控件列）"]
  formItem --> flex["inline-flex 容器"]
  flex --> child["SchemaRenderer × N"]
  child --> action["button / action 渲染器"]
```

## 5. 样式

- 工具条：`display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: flex-start`，宽度随按钮内容收缩。
- 间距：容器 `margin-left / margin-top: -4px`；直接子项（Button 或 ButtonGroup）`margin-left / margin-top: 4px`。因此首行 / 首列没有多余内边距，组与组之间仍是 4px。
- 对齐 Amis 计算样式：桌面 Playground 实测工具条 `174×36`，Amis `.cxd-ButtonToolbar` 同为 `inline-flex / wrap / center / flex-start`。
- 深色桌面复核通过；375px 由 `compare --mobile` 覆盖（文档壳在 375px 下侧栏固定 256px，不计入组件宽度结论）。

## 6. 缺口

- `className` / `style` 落点与 Amis 不同（宿主 vs 工具条）。要完全一致需要改 SchemaRenderer 的宿主样式分发，影响面大，暂不为一处工具条调整。
- 其余无：Amis 没有对齐 / 等宽 / 溢出 / themeCss 这类属性，不列为缺口。

## 7. 验收

- 已核：空 / 多按钮 / 换行 / 表单提交 / `body` 别名 / 深色桌面 / 桌面与移动对照。
- 未接不误标：`buttons` 非数组按空处理，不抛错。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page button-toolbar` 桌面
- [x] `pnpm compare --page button-toolbar --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

保持薄容器。若未来要 100%，先统一 `className` / `style` 的宿主落点策略，再评估是否把工具条盒模型收进 `@maxid-open/vamis-ui` 的 toolbar 类，避免 Tailwind utility 散落在渲染器里。

---

返回 [组件设计索引](../README.md)
