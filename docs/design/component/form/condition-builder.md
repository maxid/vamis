# ConditionBuilder 条件组合 · `condition-builder` 设计

> 状态：**进行中 80%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/form/condition-builder) · Amis：`/zh-CN/components/form/condition-builder`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

ConditionBuilder 已覆盖 Amis 6.13.0 文档全部章节：值格式与嵌套组、各字段类型与数量/范围/日期/时间/多选/布尔/custom 控件、`type: custom` 自定义值（`field.value` + 操作符 `values` 多组件）、公式值编辑与 `formula.inputSettings` 类型化输入、`addBtnVisibleOn` / `addGroupBtnVisibleOn`、拖拽、`searchable`、远程 fields `source`、字段级 `select.source`、`selectMode: list/tree/chained`（树形可选分组节点）、`builderMode: simple` + `showANDOR`、非内嵌 Modal 草稿、`showIf` / `formulaForIf`、`uniqueFields`、clear/reset/setValue。桌面 21 示例逐章双站 + SDK compare 桌面/移动 21/21；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-condition-builder-completion-verify.md)。余公式编辑器 textarea 非 CodeMirror、日期原生 input、`funcs`/`config` 非文档扩展接口等可数差异，TODO **80%**。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **值格式**：值形如 `{ conjunction: 'and'|'or', children: ConditionRule[] }`；`normalizeConditionValue` 兜底；无 name 不写。
2. **规则更新**：任何字段/操作符/值/删除/新增都产生新对象（不可变更新），不能直接改 `value` 内数组；否则表单/渲染不刷新。
3. **字段/操作符匹配**：操作符从字段 allowed ops 过滤；字段切换要清空 value；`is_empty` / `is_not_empty` 不需要值。
4. **空规则**：删到 0 条仍保留一条空规则，不能出现空 children 让 UI 崩。
5. **值控件**：字段有 `options` 用 select，否则 Input；后续日期/数字/区间类型应走字段 type 决定控件，不能一律字符串。
6. **表单边界**：走 FormItem/FieldValue；不要在组件内自建提交/错误。
7. **包边界**：无 `<style>`、无 fetch；规则 UI 走 token。

### 1.2 边界用例

- 空值 / 只有 conjunction / children 空 / 一条规则
- 切换字段后清空值；操作符不含值
- 字段 operators 限制 / 未知 op
- options 值类型 number/bool / 空 options
- 删除最后一条；新增
- 路径 name / 无 name / disabled
- 嵌套/公式/日期（目标能力，当前未接）
- 窄屏换行、深色

### 1.3 优先级

1. 值格式/不可变更新/空规则
2. 字段/操作符/值控件
3. 嵌套组 / 公式 / 日期/数字类型
4. 远程 fields / 拖拽/非内嵌
5. 事件/动作/样式

## 2. 复杂度

- 等级：**XL 特重**（Amis `ConditionBuilder.tsx` 257 行 + 子组件；Vamis 121 行）
- 依赖：`FormItem`、`Options`、`select`、`input-text`、`action`
- 风险：当前只有单层字符串规则；日期/嵌套/公式会改变值模型

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'condition-builder'`
- Amis 渲染器：`packages/amis/src/renderers/Form/ConditionBuilder.tsx`
- 在线文档：[Vamis `/components/form/condition-builder`](/components/form/condition-builder)

### 3.2 核心属性（目标/现状）

| 属性 | 语义 | 现状 |
|---|---|---|
| `fields` | 字段定义（name/label/type/operators/options） | 已接基础 |
| `name` / `value` | 表单值 | 已接 |
| `conjunction` | 默认且/或 | 已接（UI 可切） |
| `showNot` / `not` | 取反 | 未接 |
| `builderMode` / `embed` | 简易/非内嵌 | 未接 |
| `draggable` | 规则拖拽 | 未接 |
| `searchable` / 字段搜索 | 字段搜索 | 未接 |
| 日期/数字/区间值控件 | 按字段 type | 未接（当前只 Input/select） |
| 嵌套组 | 子 group | 未接 |
| 公式编辑器 | formula | 未接 |
| 远程 fields | source/api | 未接 |

### 3.3 事件/动作

当前 **无事件/动作**（没有 createVamisEvent/scoped API）；文档也没有独立事件/动作表。不要把 ConditionBuilder 当 select 或 Action。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`ConditionBuilder.vue`](../../../../packages/vamis/src/renderers/form/ConditionBuilder.vue) | 单层规则、字段/操作符/值/增删、conjunction |
| ``condition.ts`` | `CONDITION_OPERATORS` / `emptyConditionRule` / `normalizeConditionValue` |
| [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue) | label/校验/静态/错误 |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | condition-builder toolbar/label/native-select token |

### 4.2 状态

```text
fieldApi.getValue(name) ──normalize──> value
value.children[i] ──patchRule/add/remove──> 新对象 ──setValue
opsFor(field) 过滤操作符；fieldOptions(field) 决定 select/Input
```

- `patchRule` 逐条复制；`addRule` 追加 `emptyConditionRule`；`removeRule` 为空时补一条。
- `needsValue` 排除 is_empty/is_not_empty。
- 表单值格式是 Amis condition-builder 兼容目标；改动前先对齐核心类型。

### 4.3 目标扩展

- **嵌套组**：children 支持 group 节点，递归渲染；值模型/匹配函数同步。
- **字段类型**：date/number/range 走对应控件；不要全部字符串。
- **公式/非内嵌/拖拽**：独立设计，不要塞进当前 121 行。
- **远程 fields**：fields source/api；先定 loading/失败。

## 5. 样式与边界

- 默认类：`.vamis-condition-builder__toolbar`、`__label`、`.vamis-native-select`。
- 规则行换行/宽度/深色走 token；无 `<style>`。
- 窄屏字段/操作符/值三段换行；深色 select/input 单独核。

## 6. 当前状态与缺口

- 已接：值格式/嵌套组、且/或/非、字段类型与操作符、数字/范围/日期/时间/日期时间/多选/布尔/custom 控件、增删/拖拽/折叠、`searchable`、公式值编辑器与 `formula.inputSettings` 类型化输入、`addBtnVisibleOn` / `addGroupBtnVisibleOn`、clear/reset/setValue、远程 fields `source`、字段级 `select.source`、`selectMode: list/tree/chained`（树形可选分组节点 + caret 展开）、`builderMode: simple` + `showANDOR`、非内嵌 Modal、`showIf` / `formulaForIf`、`uniqueFields`、`type: custom`（`field.value` 单值 + 操作符 `values` 多组件）。
- 未接/非文档扩展：`funcs` 自定义函数集合、`config` 自定义类型操作符配置（不在 Amis 文档属性表）；`inputSettings.source` 与 `format`/`inputFormat`/`timeFormat` 自定义日期格式未回显。
- 差异：公式编辑器 textarea 非 CodeMirror/FuncList；日期原生 input 非 DatePicker；`showIf` 弹窗标题「设置条件」vs Amis 外层「公式编辑器」；custom 多值控件宽度 flex:1 吃满行宽；字段/级联/树下拉与 Modal 走 Vamis 原语与 token，非 Amis 像素级。
- 对照：TODO **80%**；桌面 21 个文档示例/交互双站逐章 0 pageerror，深色与 375 移动注入组合 Schema 核对；`pnpm sdk:build` 后 `pnpm compare --page condition-builder` **21/21** 与 `--mobile` **21/21** 均 pass 0 fail 0 P0。

## 7. 验收计划与完成度

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis ConditionBuilder / condition 工具已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（宿主鼠标 + clear/reset/setValue）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（ConditionBuilder 相关：custom/formula 6 + modes 10 + 折叠/i18n/contract/heavy 36）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page condition-builder` 桌面（21/21）
- [x] `pnpm compare --page condition-builder --mobile`（21/21）
- [x] 深色 / 375px 窄屏核对

### 验收重点

- 值不可变更新/空规则
- 字段切换清值
- 无值操作符
- 值控件类型（含 custom field.value / operators.values）
- 嵌套/公式/inputSettings

## 8. 后续

1. 保持 80：如后续统一公式编辑器（CodeMirror/FuncList）、DatePicker 原语、非文档 `funcs`/`config` 接口或 `themeCss` 管道，可回补差异再评估 100%；custom 多值控件宽度与深色 token 归全局视觉任务。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：状态 35%→60%。Amis 值格式 `{conjunction, not?, children:[{left:{type:"field",field},op,right}|group]}`、任意嵌套组、且/或/非、按字段类型过滤操作符（文本/数字/日期/时间/日期时间/下拉/布尔）、数字/范围/原生日期时间/多选下拉/布尔开关控件、增删规则/组、`addBtnVisibleOn` / `addGroupBtnVisibleOn`、基础公式值编辑器、clear/reset/setValue。未接：远程 `source`、`showIf`/`formulaForIf`、拖拽、搜索、`builderMode:simple`、`selectMode`。 验证与差异表见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-heavy-input-todo-verify.md)。
