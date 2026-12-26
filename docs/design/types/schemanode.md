# SchemaNode 类型设计

> 状态：**已完成 92%** · Amis 核对：类型主路径 + Vamis 源码 / 活示例 · 对应站点：`/types/schemanode` · 源码：[website/src/types/schemanode.md](../../../website/src/types/schemanode.md)

## 0. 设计结论

SchemaNode 定义节点四态：模板字符串 / Schema 对象 / SchemaArray / false。字符串按 `tpl`，对象必须有 `type`，数组由容器展开，false 不渲染。

## 1. 边界与优先级

1. **四态**：string→tpl、object→renderer、array→展开、false→null。
2. **type**：对象至少要有 type；缺 type 进诊断。
3. **数组**：容器决定展开位置；空数组不占位。
4. **模板**：字符串默认转义；raw 只在可信内容。
5. **类型宽**：TS `SchemaObject` 宽松；不承诺穷尽联合。
6. **与 definitions**：顶级 `$ref` 已接；根定义覆盖、未知引用诊断与递归按需展开见 Definitions（页面级局部 `definitions` 覆盖未实现，见该页 Pro 门禁）。
7. **区域种类不可混同遍历（AI §3 结构约束）**：`body`（组件子树）、表格列 `columns`、表单选项 `options`、动作参数 `args`/`data` 等属于不同结构区域（内容种类、基数、可接受子项与上下文限制不同），**不能统一当作组件树递归遍历或互相套用字段约束**。组件属性/区域/事件的合法值域以目标构建组件契约为准；AI 生成用 JSON Schema（建议 2020-12）作候选输出约束时，模型不支持的关键字仍须由本地校验器执行，且生成视图可以比兼容读取更严格、旧配置读取必须无损。
8. **节点身份与作者元数据外置（AI §7 / Pro §6）**：业务 Schema 中作者显式写的组件 `id` 是跨保存定位的首选依据，但必须保证在解析区域内唯一；编辑器内部 `$$id` 只是会话内映射且被 `JSONPipeOut` 剥离，**不是跨保存身份**。AI 协同修改所需的稳定节点索引、来源映射（节点 ↔ 模式字段/资源字段）、模式版本与生成基线**另存在业务 Schema 之外**，不注入 `$$id`、不污染兼容字段；复制节点分配新身份、移动保持身份，重载后定位不唯一返回冲突（禁止按数组下标猜测）。补丁必须保留未知字段、显式空值（`null`/`false`/`''`/`0`）、模板、自定义动作与非目标区域。

## 2. 内容契约

- 四态各一个最小例，并给组合例。
- 明确 `body`/`items` 等容器如何展开数组。
- 失败态：缺 type、false、空数组、非对象。
- 与 schema/template 页互链。

## 3. 实现

- [SchemaRenderer](../../../packages/vamis-core/src/SchemaRenderer.vue)：分派。
- [types.ts](../../../packages/vamis-core/src/types.ts)：SchemaNode/SchemaObject。
- [SchemaRenderer tests](../../../packages/vamis-core/__tests__)：分派用例。

## 4. 缺口

- TS 类型宽松，无法编译期穷尽；字段约束、条件必填/互斥、区域基数与结构白名单需由组件契约派生的本地校验器执行（AI §3/§6 提案，未实现）。
- `$ref` 已接；Definitions 的静态循环图检测与页面级局部 `definitions` 覆盖不在当前实现内（后者是 AI/Pro 局部定义的生成禁令，见 Definitions）。
- **作者层稳定节点索引与来源映射未实现（AI-04 / Pro-03 提案）**：当前只有编辑器会话内 `$$id` 与左栏源码对选中 `id` 的定位；跨保存节点身份注册表、复制/移动身份规则、基于 `baseRevision` 的区域锚点操作与多文件冲突回滚均未落地（在此之前已有应用只输出候选 Schema 与 Diff，不自动回写，AI §10）。

## 5. 验收清单（已核对）

- [x] 四态/容器分派已盘点
- [x] SchemaRenderer/types 已定位
- [x] 四态示例可运行
- [x] 缺 type/false/空数组失败态可复现
- [x] 与 schema/template 互链
- [x] 桌面/移动可读
- [x] 不承诺未实现类型
- [x] 编辑器导出/面板回写剥离内部 `$$id`（`JSONPipeOut` 已核源码与现有导出链）

### AI / Pro 节点身份与区域约束目标验收（AI-03/04、Pro-03，未实现前保持 `[ ]`）

- [ ] 无显式 `id` 的 Schema 经作者层分配持久节点索引后，保存→重开 YAML/JSON→AI 执行插入/改值/移动/删除仍能定位同一逻辑节点，且导出的业务 Schema 不含 `$$id`、`__editor` 或索引私有键；显式重复 `id` 或重载后索引解析到多个候选时整批拒绝并返回冲突，不按数组下标修改。
- [ ] 复制节点获得新身份（不复用原节点身份），移动节点保持原身份；来源映射能把展开后的节点定位回模式输入路径（如 `list.filters`）与资源字段（如 `Order.status`），且该映射文件/存储不污染业务 Schema。
- [ ] 补丁只改目标区域：列 `columns`、筛选表单字段、`options` 列表与动作参数 `args` 各自按白名单结构校验，不把动作参数对象当组件节点插入 `body`；非目标区域、人工修改的列宽、未知字段与显式 `null`/`false` 逐字节/深度保持，一次接受对应一次撤销与重做。
