# JsonSchema 表单 · `json-schema` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/json-schema) · Amis：`/zh-CN/components/form/json-schema`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

递归 JSON Schema 表单（Amis 6.13.0 `InputJSONSchemaItem` 主路径）：对象属性/required 星号、提示式键编辑（标题/字段名切换 + 本地下拉建议；`additionalProperties:false` 时筛选 Select）、新增/改名/删除、嵌套 object/array 折叠展开、数组 items 增删与 minContains/maxContains、string/number/integer/boolean switch/enum/null/default 写入；`formula` 标量字段公式输入组（复用 `InputFormula` input-group + `FormulaEditor`，数字类型写 number/数字 placeholder）；`schema` 支持对象、JSON 字符串、`${}` 表达式与远程 URL（`requestApi`）；非法键通过递归校验上报 `validateControl()` 返回 `JSONSchema.key_invalid`。桌面 4 文档示例/提交值双站逐章一致、深色/375 移动核对、SDK compare 桌面/移动 **4/4**。

## 1. 边界与优先级（先读）

1. **值**：对象字段写回整个对象（只保留有名称且未 invalid 的成员）；标量根 schema 直接写标量；无 `name` 不写 store；`value` prop 在字段未设值时播种。
2. **schema 来源**：`schema` 优先、`jsonSchema` 兼容；字符串先按 `${}` 表达式解析（对象直接使用 / 字符串继续），再由 JSON 文本解析；非 JSON/表达式的字符串视为远程 URL/API，经 core `requestApi` GET（默认）拉取对象/JSON 文本，失败回退 `{ type: 'object', properties: {} }`；`data-loading` 标记加载中；竞态用 seq 忽略过期响应。
3. **类型映射**：object → ObjectField；array → ArrayField；scalar 且 `formula` → JsonSchemaFormulaField；boolean → `VamisSwitch`；enum → 原生 select（Vamis 扩展）；string/其他 → Input；number/integer → 原生 number Input 写 number/截断整数；null → `-`。
4. **键编辑**：required 字段静态标签（`*`）；非 required 已知属性展示标题（失焦）/字段名（聚焦）的提示输入；`additionalProperties:false` 用原生 select（选项排除其他成员已占用键）；未知属性输入；非法/重复/空键标红且不写入值。
5. **校验**：递归 ObjectField 通过 provide/inject 上报非法键数，JsonSchema 根注册 scoped `validateControl` 返回本地化 `JSONSchema.key_invalid`（对齐 Amis `Object.validate`）；不实现深层 required 运行时校验（Amis 同）。
6. **包边界**：无 `<style>`、无直接 fetch；远程加载经 core `requestApi`；样式在 `packages/vamis-ui/src/styles.css`；编辑器面板在 `panel-metadata.ts`。

### 边界用例

- 空 schema/空 properties/string/number/integer/boolean/enum/null/默认值
- object 嵌套/collapsable/附加属性/删除/改名/非法键校验
- array minContains/maxContains 初始长度、增删限制、items object/array 递归
- `formula`：mode input-group、mixedMode、variables/functions、数字类型 number 写回、公式弹窗确认/取消
- schema 字符串 JSON、`${}` 解析对象、远程 URL 成功/失败/加载态
- disabled、外部 setValue、nil/undefined 成员、深色、375 移动、FormulaField 移动嵌套 FormItem padding 清零

## 2. 复杂度

- 等级：**L 重**（Amis `JSONSchema.tsx` 77 行 + `InputJSONSchema/index/Item/Object/Array.tsx` 约 560 行；Vamis `JsonSchema.vue` 130 行 + `jsonschema/{Field,ObjectField,ArrayField,JsonSchemaFormulaField}.vue` + `context.ts` 约 650 行）。
- 依赖：`FormItem`、`Input`/`VamisSwitch`、`InputFormula`/`FormulaEditor`、`requestApi`、`useScoped`、provide/inject 校验上下文。

## 3. 契约

| 属性 / 能力 | 语义 | 现状 |
|---|---|---|
| `name` / `value` | 字段名 / 默认值播种 | 已接 |
| `schema` | 对象、JSON 字符串、表达式、远程 URL / API | 已接（`data-loading`） |
| `jsonSchema` | 兼容别名（编辑统一收敛 schema） | 已接（NON_PROPERTY 说明） |
| `formula` | 标量字段 InputFormula 配置（mode/mixedMode/variables/functions/inputSettings 等） | 已接（契约属性 + 专用面板 JSON 控件） |
| object/array/string/number/integer/boolean | 递归与类型映射 | 已接 |
| enum / null | 额外原生 select / 占位 | 已接（Amis 源无此分支，Vamis 扩展） |
| required | 静态标签/星号、不可删除 | 已接；深层 required 运行时校验未接（Amis 同） |
| `additionalProperties` | false 禁止新增/附加 + 键 Select；默认提示输入 | 已接 |
| `minContains` / `maxContains` | 数组初始最小长度、增删上限 | 已接 |
| 非法键校验 | `validateControl()` 返回 `JSONSchema.key_invalid` | 已接（FormItem 校验管线） |
| 宿主鼠标事件 | `click` / `mouseenter` / `mouseleave` | SchemaRenderer 宿主派发 |
| `themeCss` / `wrapperCustomStyle` | 全局 CustomStyle 管道 | 未接（`JSON_SCHEMA_STYLES=[]`） |
| React 扩展 props | `renderKey` / `renderValue` / `autoCreateMembers` / `addButtonText` / `popOverContainer` | 非文档扩展不消费（差异记录） |

契约：`JSON_SCHEMA_PROPERTIES` **38** 项（G4 35 + 自有 value/schema/formula）；`JSON_SCHEMA_LOCALES` 81 键；事件 3 宿主鼠标；样式 0。编辑器 `buildJsonSchemaPanel` Schema 组含 value/schema/formula（JSON custom 控件）。

## 4. 架构

- [`form/JsonSchema.vue`](../../../../packages/vamis/src/renderers/form/JsonSchema.vue)：schema 解析/表达式/远程加载、公式 prop 透传、非法键计数上下文、scoped API（getValue/getData/validateControl）。
- [`form/jsonschema/Field.vue`](../../../../packages/vamis/src/renderers/form/jsonschema/Field.vue)：kind 分流与 formula 分支。
- [`form/jsonschema/ObjectField.vue`](../../../../packages/vamis/src/renderers/form/jsonschema/ObjectField.vue)：成员构建/同步、键建议输入与筛选 Select、增删改名、校验上报。
- [`form/jsonschema/ArrayField.vue`](../../../../packages/vamis/src/renderers/form/jsonschema/ArrayField.vue)：items 渲染、min/maxContains、增删上限、折叠。
- [`form/jsonschema/JsonSchemaFormulaField.vue`](../../../../packages/vamis/src/renderers/form/jsonschema/JsonSchemaFormulaField.vue)：隔离 `provideQuickEditDraft` 承载 `InputFormula`，映射 mode→inputMode、mixedMode、inputSettings、数字 coercion 与 placeholder。
- [`form/jsonschema/context.ts`](../../../../packages/vamis/src/renderers/form/jsonschema/context.ts)：JsonSchemaValidationKey。
- [`form/InputFormula.vue`](../../../../packages/vamis/src/renderers/form/InputFormula.vue)：`inputSettings.type` 数字 input + placeholder 回退。
- [`ui/styles.css`](../../../../packages/vamis-ui/src/styles.css)：`.vamis-json-schema*` 成员/键/建议浮层/删除 32×32/添加 22 高/Formula wrapper 移动 padding 清零。

### 数据流

```text
schema: object | JSON 字符串 | ${表达式} | URL
  └─ JsonSchema.vue 解析 / requestApi(GET) → jsonSchema
Field kind 分流
  ├─ object → ObjectField: buildMembers(schema, value) → emitChange(过滤 invalid 的新对象)
  │            └─ 键建议输入/Select/删除/添加；非法键 → context.report → validateControl()
  ├─ array  → ArrayField: min/maxContains 构建 → 增删 emit 数组
  └─ scalar + formula → JsonSchemaFormulaField → quick draft ↔ InputFormula(input-group)
        ├─ 输入：纯数字 number coercion（integer 截断）/ 公式字符串保留
        └─ fx toggler → FormulaEditor 弹窗（1100×604）→ 确认写值
```

## 5. 样式 / 盒模型

- 根宽 100%；成员行 flex gap 8；键列 min 80 max 150 flex 1；值列 flex 1 gap 8；删除按钮 32×32 边框+圆角+卡片底；添加按钮 22 高/12px 字/2×4 padding（对齐 Amis）。
- 键建议浮层绝对定位下拉（卡片底/边框/阴影/最大 220 滚动）；`is-error` 边框 `--destructive`。
- Formula 包装内层 FormItem margin/padding-block 清零（含 ≤767 移动 padding），输入组/弹窗几何复用 InputFormula 对齐 Amis（1100×604 @ 125,60）。
- 折叠缩进 20px + 虚线连接线 + caret 旋转；深色输入/下拉使用 token（Amis 深色输入框透明底/浅色边框）。

## 6. 当前状态与差异

- **已验证**：桌面 4 文档示例双站逐章（见验证规格）：基本/复杂/远程提交值逐项相同（含 number 类型、额外属性/删除、嵌套 date/tag 增删、formula 数字 5 与文本 hello），formula 3 picker/3 toggler/弹窗 1100×604 一致，远程加载 3 成员；深色 4 例 0 error；375 移动 4 例无横向溢出、成员数/高度/公式 picker 一致；SDK compare 桌面/移动 **4/4**；新增 SDK 4 条 + 既有 json-schema 相关 42 条 + 编辑器 B-Builder 18 条通过；`pnpm typecheck` 0；`contract:plan:check` 通过（属性 4857）。
- **可数差异**：① 键提示输入 Vamis 单层 150×32 输入框 vs Amis 外层 150×32 + 内层 128×22 边框输入，无 caret；② additionalProperties:false 用原生 Select vs Amis 自定义 Select；③ formula 字段 Vamis 原生 input vs Amis NumberInput/CodeMirror 单行，公式弹窗内部文案比 Amis 多函数分组/标题（几何一致）；④ 远程加载无 spinner/错误条；⑤ 深层 required 运行时校验未接（Amis 同）；⑥ 非文档 React 扩展 props 未接；`themeCss`/`wrapperCustomStyle` 未接；⑦ 宿主宽 736 vs 738 / 移动 223.9 vs 239.8、深色输入 background token 差异、表单 debug JSON 排版全局差。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-json-schema-completion-verify.md)；证据 `.gstack/json-schema-completion-verify-2026-12-29/`。

## 7. 验收

- 顶层/嵌套 object、array min/max、各标量类型、键编辑建议/Select、非法键校验、formula input-group 与弹窗、远程 schema、disabled、深色、375 移动。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（4 文档示例 + InputJSONSchema 源码 5 文件）
- [x] Vamis JsonSchema / jsonschema 子件 / 样式 / 编辑器面板已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（36→38：新增 formula；jsonSchema 别名/非属性）
- [x] 事件 / 动作逐项核对（仅 3 宿主鼠标；无组件动作）
- [x] 边界用例逐项核对（空/嵌套/数组/枚举/非法键/formula/远程/字符串/disabled）
- [x] 组件页活示例运行、无 console error（浅/深/375，4 示例）
- [x] `pnpm test`（新增 SDK 4 条 + 相关 SDK 42 条 + 编辑器 18 条全过；SDK 全量见验证规格）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page json-schema` 桌面 4/4
- [x] `pnpm compare --page json-schema --mobile` 移动 4/4
- [x] 深色 / 375px 窄屏核对

## 8. 后续

- 可选：提示输入加 caret/浮层对齐 Amis PopOver；验证 remote loading/error 条；补 `renderKey/renderValue` Vue slot 等价能力；`themeCss`/`wrapperCustomStyle` 全局管道。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：状态 30%→60%。递归 JSON Schema 表单（object/array/scalar、required、键编辑、additionalProperties、min/maxContains、enum/default）；见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-heavy-input-todo-verify.md)。
>
> 2026-12-29 收口 60%→80%：远程 schema（requestApi）与 JSON 字符串/表达式、`formula` 字段公式输入组（InputFormula + FormulaEditor 1100×604、数字类型写回/padding 清零）、提示式键输入/筛选 Select、非法键 `validateControl` 校验、删除 32×32/添加 22/建议浮层样式对齐；新增 SDK 4 条与编辑器面板/契约计数更新；桌面 4 示例提交值一致、深色/375 移动、compare 桌面/移动 4/4；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-json-schema-completion-verify.md)。
