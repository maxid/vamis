# Definitions 类型设计

> 状态：**已完成 100%** · Amis 核对：引用语义 + Vamis 源码 / 递归活示例 · 对应站点：`/types/definitions` · 源码：[website/src/types/definitions.md](../../../website/src/types/definitions.md)

## 0. 设计结论

Definitions 已按实际渲染节点浅解析 `$ref`：顶级 definitions 提供注册表，本地字段覆盖定义字段；递归引用只在实际展开时继续，未知引用进入诊断。

## 1. 边界与优先级

1. **顶级限定（当前运行时契约）**：`definitions` 在根节点声明并生效；`VamisRoot.vue` 只把根 widget 的 `definitions` 经 `provideDefinitions` 提供，`SchemaRenderer.vue` 用同一个 `useDefinitions()` 上下文解析 `$ref`。当前代码**没有多级就近 definitions 上下文链**：子节点即使写了 `definitions` 也不会成为局部注册表（也不是 Amis 之外已实现的局部覆盖能力）。100% 状态仅指 Amis 顶级 `definitions` 契约对齐。
   - **Pro 目标与生成禁令（Pro §4.5）**：多页后台/应用编译目标要求页面级 `definitions` **就近优先、缺项回退根定义、切页不污染兄弟页**。由于该就近覆盖链尚未实现，**AI/Pro 编译器在 core 补齐并通过隔离测试前，禁止生成依赖局部 `definitions` 覆盖的页面**（Pro-01a `NAV-03`「不同页同名 `$ref` 不串用」前置条件）。这是比 Amis 顶级契约更强的多页隔离要求，不把本条写成当前已支持。
2. **引用**：`$ref` 字符串；解析后是完整 SchemaNode；不允许函数。
3. **递归**：按实际节点的展开条件继续；无条件自引用不是可用配置，当前不做静态循环依赖图检测。
4. **覆盖**：本地字段覆盖定义字段；删除 `$ref` 后交给正常渲染器。
5. **作者态**：YAML/JSON 同等；不引入 `$defs` 第二套。
6. **诊断**：未知引用不渲染该节点，并通过 `env.onDiagnostic` 报告。

## 2. 内容契约

- 首段明确顶级注册、浅解析与本地覆盖。
- 最小引用和 Combo 递归示例均为活示例。
- 写明递归终止条件、非顶级无效与未知 ref 诊断。
- 与 schema/SchemaNode 页互链。
- 不复制 Amis 全量 definitions 文档。

## 3. 实现

- [SchemaRenderer](../../../packages/vamis-core/src/SchemaRenderer.vue)：实际节点浅解析与诊断。
- [引用纯函数](../../../packages/vamis-core/src/utils/definitions.ts)：定义读取与本地覆盖。
- [Form](../../../packages/vamis/src/renderers/Form.vue) / [Combo](../../../packages/vamis/src/renderers/form/Combo.vue)：默认收集与行默认值。
- [schema 类型](../../../packages/vamis-core/src/types.ts)：SchemaObject。
- [站点页面](../../../website/src/types/definitions.md)：契约清单。

## 4. 边界余项

- 引用、递归展开、未知诊断与本地覆盖（覆盖定义字段的本地节点字段）均已实现。
- **多级就近 definitions 注册表未实现（Pro §4.5）**：当前只有根级注入的单一 `definitions` 上下文（`useDefinitions`），页面级 `definitions` 就近覆盖、向根回退与页签间上下文隔离尚未实现；补齐前 AI/Pro 禁止生成依赖局部 `definitions` 的页面（见 §1 第 1 条）。
- 静态循环依赖图检测不在当前范围；递归示例必须有明确的停止条件。AI/Pro 多页清单/共享片段编译（AI §5.2）须在编译期做循环引用与循环依赖图检查，不能依赖运行时按需展开兜底。

## 5. 验收清单（已核对）

- [x] 引用/顶级/循环边界已盘点
- [x] 解析点与类型已定位
- [x] 基本 / 递归示例均在真实 SDK 与浏览器跑通
- [x] 递归边界 / 未知 ref 诊断已核
- [x] 本地覆盖策略已定稿并回归
- [x] 与 SchemaNode 互链
- [x] 文档与运行时同为已完成（Amis 顶级 definitions 口径）

### 多页后台局部覆盖目标验收（Pro §4.5 / `NAV-03`，core 未实现前保持 `[ ]`）

- [ ] 根 `definitions` 与子页面级 `definitions` 同时声明同名键时，该页面内就近定义生效，缺失键回退根定义；切换到兄弟页再切回，兄弟页仍只用自己的就近定义与根定义，互不污染缓存与 `$ref` 解析结果。
- [ ] `NAV-03` 关联：不同路由页面声明同名 `$ref`（不同定义内容）时并发/快速来回切换，每个页面解析到的都是本页就近或根定义，不出现 A 页 `$ref` 被 B 页同名定义替换。
- [ ] 未知 `$ref` 或循环引用在交付前静态检查阶段被定位到作者态文件与 JSON Pointer 并阻止交付；仅在运行时渲染期遇到未知引用时维持现有 `env.onDiagnostic` 且不白屏的兼容行为。
