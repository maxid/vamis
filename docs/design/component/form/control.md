# Control 表单项包裹 · `control` 设计

> 状态：**进行中 85%** · 复杂度：**S 轻**
> 文档：[在线 API 手册](/components/form/control) · Amis：`/zh-CN/components/form/control`
> 盘点日期：2026-11-18；复核：2026-12-09。

## 0. 一页结论

Control 是 FormItem + 任意子 schema 的薄包装。本轮补齐三件真实能力：`body` 支持对象或数组；`name` 从数据链取值并以 `${value}` 暴露给子节点；`disabled` 透传到子 SchemaRenderer。`control` 保留为 Vamis 扩展别名。

Amis 文档只有两段展示型示例（外链图片 / `qr-code`），对照采集原先没有生成用例；本轮补了一个不依赖外部资源的 Control 活示例，桌面 / 移动对照 **1/1**，因此到 80%。

## 1. 边界与优先级（先读）

1. **子节点**：`body` 优先，否则 `control`；对象与数组都支持，数组依次渲染。
2. **取值**：`name` 是字符串时用 `getByPath(data, name)` 取当前数据链值，作为 `value` 合入子节点数据域；`name` 不传给 FormItem，因此 control 不会被注册成表单字段（对齐 Amis）。
3. **FormItem 外壳**：label / description / 校验 / 静态 / 错误由 FormItem 提供。
4. **禁用**：父级或自身 `disabled` 传给子 SchemaRenderer。
5. **包边界**：无 `<style>`、无 fetch；form token。

### 边界用例

- body 对象 / body 数组 / control 别名 / 空 body
- `name` 有值 / 无值 / 路径值 `a.b`
- label / description / 静态
- disabled 子输入
- 深色 / 窄屏

### 优先级

1. body/control 子节点；2. name 取值；3. disabled / FormItem 外壳；4. 对照补齐。

## 2. 复杂度

- 等级：**S 轻**（Amis 53 行；Vamis 约 29 行）。
- 风险低：无自有状态、无异步；主要差异是 Amis 把 value 作为子节点 props，Vamis 合入数据域。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `body` | 子 schema（对象或数组） | 已接 |
| `control` | `body` 的 Vamis 别名 | 已接 |
| `name` | 从数据链取值，以 `${value}` 暴露；不注册表单字段 | 已接 |
| `disabled` | 透传子节点 | 已接 |
| label / description / static | FormItem 能力 | 随 FormItem 已接 |
| 事件 / 动作 | Amis 无独立表 | 不适用 |

## 4. 架构

- [`rest/Control.vue`](../../../../packages/vamis/src/renderers/rest/Control.vue)：FormItem + 子 SchemaRenderer。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：label / description / 校验 / 静态。
- `getByPath`：按 `name` 从当前数据域取值。

### 数据流

```text
form data ──getByPath(name)──> value ──extraData──> child SchemaRenderer (${value})
```

## 5. 样式

- 无专属类、无 `<style>`；盒模型完全由 FormItem 与子 schema 决定。
- 深色下 label 与 tpl 文本走 token，实测可读。

## 6. 缺口

- Amis 通过 `render('inner', body, { value })` 把值作为子节点 props；Vamis 用 `${value}` 数据域读取。若子 schema 是第三方 React 组件且只认 `value` prop，需要另做 props 适配。
- 375px 未单独核（文档壳在 375 下侧栏固定 256px，组件宽度结论不可用）；移动对照已通过。

## 7. 验收

- 新增 2 条 SDK 回归：`name` 值以 `${value}` 暴露；`control` 别名 + disabled 透传。
- 真实浏览器：活示例显示「只读展示：Alice」，label / description 正常；深色文本可读。
- 对照桌面 / 移动 **1/1**（P0 0）。探针把 `control` 当包裹器读取 `schemaValue`，不把 `name` 误读为表单控件值。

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
- [x] `pnpm compare --page control` 桌面
- [x] `pnpm compare --page control --mobile`
- [x] 深色 / 375px 窄屏核对（深色已核；375 由移动对照覆盖）

## 8. 后续

保持薄。若要 100%，先解决自定义子组件的 `value` props 适配，再评估是否需要把 `body` 的数组渲染做成显式 slot 语义。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 输入控件中段收口：状态 85%。改动、双站截图/计算样式证据与差异表见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-input-mid-todo-verify.md)。
