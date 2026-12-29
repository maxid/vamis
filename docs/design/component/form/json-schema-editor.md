# JsonSchema Editor · `json-schema-editor` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/form/json-schema-editor) · Amis：`/zh-CN/components/form/json-schema-editor`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

独立 `JsonSchemaEditor` 渲染器：对象/数组/标量结构化编辑（key/title/type/required 增删改、嵌套 object properties、array items 递归、definitions 预设类型、disabledTypes），根类型默认隐藏并可 `rootTypeMutable`/`showRootInfo` 打开；`enableAdvancedSetting` + `advancedSettings` 高级设置弹窗与 `mini` 模式添加/编辑详情弹窗复用 `SchemaEditorAdvancedDialog`（500px Modal、字段名*/是否必填/类型*/名称/描述/默认值/按类型渲染的 SchemaRenderer 自定义字段）；`placeholder` 自定义五种占位（显式空串保留）。桌面 6 示例交互/提交值、深色/375 移动、SDK compare 桌面/移动 **6/6**。

## 1. 边界与优先级（先读）

1. **值**：可为对象或 JSON 字符串；对象成员写 `properties` + `required`，非法/空/重复 key 不写入 properties；数组 `items` 保持对象/递归；`definitions` 选项选中时合并定义并写 `$ref`。
2. **类型**：默认类型 string/number/integer/boolean/null/object/array；`disabledTypes` 缺省 `['null']`（覆盖时按列表过滤）；definitions 标题+合法 type 追加选项并按 `$ref` 展开。
3. **根类型**：`rootTypeMutable` 默认 false（根类型下拉禁用）；`showRootInfo` 默认 false（对象/数组根不显示头部），标量根始终显示头部。
4. **高级设置**：仅 `enableAdvancedSetting` 或 `mini` 显示入口（`$ref` 字段禁用）；弹窗编辑 key/required（仅对象成员）、名称/描述/默认值、按 `currentType` 取 `advancedSettings[type]` 字段；自定义字段通过隔离 `provideQuickEditDraft` + `SchemaRenderer` 渲染，确认合并进 schema（空值删除字段）。
5. **Mini**：根对象渲染成员列表；每行紧凑显示“标题+类型”+编辑/删除链接按钮；添加按钮全宽 300/216×30；添加/编辑弹窗带字段类型 Select（复用 definitions 展开/array items 规则）与重复/空 key 校验；嵌套对象/数组在 mini 行内不展开子项。
6. **占位**：`placeholder` 对象覆盖 key/title/description/default/empty；未提供的键回退 `JsonSchemaEditor.runtime.*`/`placeholder.empty`；显式 `''` 保留为空占位。
7. **包边界**：无 `<style>`、无 fetch；样式在 `packages/vamis-ui/src/styles.css`；编辑器面板在 `panel-metadata.ts`；事件仅 3 宿主鼠标。

### 边界用例

- 空 schema/对象 properties 空态/标量根/数组根/对象嵌套/数组 items 递归
- 新增空 key（invalid 标红且不写入）、重复 key（弹窗校验提示）、删除成员、required 勾选写 required 数组
- definitions 预设类型选择（`$ref` + 合并 properties/title）、disabledTypes 过滤（含 typo 忽略）、rootTypeMutable 切换数组
- enableAdvancedSetting：字符串 maxLength / 数字 max 字段按类型切换；标题/描述/默认值/空值删除
- mini：初始全宽按钮、添加、重复键拒绝、编辑改类型、删除；移动 216 宽按钮
- placeholder 自定义 + 显式空 default；disabled；深色；375 移动；外部 setValue

## 2. 复杂度

- 等级：**M 中**（Amis `JSONSchemaEditor.tsx` 156 行 + `schema-editor/*` 1547 行；Vamis `JsonSchemaEditor.vue` + `schemaeditor/{Field,ObjectEditor,SchemaEditorAdvancedDialog}.vue` 约 800 行）。
- 依赖：`FormItem`、`Input`/`Textarea`/`Checkbox`、`Dialog`、`SchemaRenderer`、`provideQuickEditDraft`。

## 3. 契约

| 属性 / 能力 | 语义 | 现状 |
|---|---|---|
| `name` / `value` | 字段名 / schema 值（对象或 JSON 字符串解析） | 已接 |
| `definitions` | 预设类型（title+type+properties 等）→ 选项与 `$ref` 合并展开 | 已接 |
| `rootTypeMutable` / `showRootInfo` | 根类型可改 / 显示根头部 | 已接（默认 false） |
| `disabledTypes` | 隐藏类型列表，缺省 `['null']` | 已接 |
| `enableAdvancedSetting` | 每字段设置按钮与编辑详情弹窗 | 已接（false 默认） |
| `advancedSettings` | `{ [type]: SchemaObject[] }` 高级弹窗附加字段 | 已接（SchemaRenderer） |
| `mini` | 紧凑模式（行信息 + 全宽添加 + 详情弹窗） | 已接（false 默认） |
| `placeholder` | `{key,title,description,default,empty}` 占位合并 | 已接（显式空串保留） |
| 宿主鼠标事件 | click / mouseenter / mouseleave | SchemaRenderer 宿主派发 |
| `themeCss` / `wrapperCustomStyle` | 全局 CustomStyle 管道 | 未接（STYLES=[]） |
| 非文档扩展 | formMode / renderExtraProps / addButtonText / popOverContainer | 不消费（差异记录） |

契约：`JSON_SCHEMA_EDITOR_PROPERTIES` **44** 项（G4 35 + 自有 9：value/definitions/rootTypeMutable/showRootInfo/disabledTypes/mini/enableAdvancedSetting/advancedSettings/placeholder）；locale **110** 键；事件 3 宿主鼠标；样式 0。编辑器 `buildJsonSchemaEditorPanel` Schema 组含 value/definitions/disabledTypes/advancedSettings/placeholder（JSON custom），Type options 组含 rootTypeMutable/showRootInfo/mini/enableAdvancedSetting。

## 4. 架构

- [`form/JsonSchemaEditor.vue`](../../../../packages/vamis/src/renderers/form/JsonSchemaEditor.vue)：value 解析、definitions/disabledTypes 类型列表、placeholder 合并、mini/enableAdvancedSetting/advancedSettings 透传、根 showHeader/typeMutable。
- [`form/schemaeditor/Field.vue`](../../../../packages/vamis/src/renderers/form/schemaeditor/Field.vue)：行头（普通/ mini）、类型切换、required、advanced/mini 编辑按钮、对象/数组递归渲染（mini 仅根展开成员，数组不展开 items）、弹窗确认写回。
- [`form/schemaeditor/ObjectEditor.vue`](../../../../packages/vamis/src/renderers/form/schemaeditor/ObjectEditor.vue)：成员构建/同步、pipeOut 过滤非法键、required 数组、空占位、普通立即添加 / mini 打开添加弹窗。
- [`form/schemaeditor/SchemaEditorAdvancedDialog.vue`](../../../../packages/vamis/src/renderers/form/schemaeditor/SchemaEditorAdvancedDialog.vue)：500px Dialog，key/required/type/名称/描述/默认值 + 按类型高级字段（快速草稿 + SchemaRenderer），重复/空 key 校验，类型切换 definitions/array 规则。
- [`ui/styles.css`](../../../../packages/vamis-ui/src/styles.css)：`.vamis-schema-editor*` 基础布局、mini 信息行/链接按钮/全宽添加、高级/编辑/删除 32px 按钮、弹窗 500px 与字段 24px 间距/73px 文本域/复选框 30px 高。
- [`panel-metadata.ts`](../../../../packages/vamis-editor/src/panel-metadata.ts)：`buildJsonSchemaEditorPanel`。

### 数据流

```text
value (object | JSON 字符串)
Field 行头：key/title/type/required/advanced 或 mini info + edit/remove
  ├─ type change → definitions 合并/array items → emit update:value
  ├─ advanced/edit click → SchemaEditorAdvancedDialog
  │      draft: key/required([对象成员])、title/description/default、advancedSettings[type]
  │      confirm → update:key/required + update:value(合并/空值删除)
  ├─ object → ObjectEditor: members → properties/required; 非法 key 过滤; mini add 弹窗
  └─ array  → items Field 递归（非 mini）
```

## 5. 样式 / 盒模型

- 编辑器根宽 100% 字号 `--fontSizeSm`；行内 flex wrap gap 4；key/title flex1 max200 min80；类型 select min70 max200 h32；required checkbox 16；删除/高级按钮 32×32（边框圆角）；mini 行信息 label+type gap8，操作按钮 24×28 透明；mini 添加全宽 30 高描边按钮；空态行高 21、添加按钮 margin-top4（基础空态总高 47、mini 空态 55 对齐 Amis）。
- 高级/添加弹窗：`.vamis-schema-editor-dialog` 宽 500px、top 60px、padding 24 0、圆角 6；字段 margin-bottom 24、label 21/8、textarea min-height 73、复选框行 30；footer 0 24 padding gap8 按钮 min-width72；自定义字段 FormItem 移动 padding 清零（`.vamis-schema-editor-dialog__advanced .vamis-form-item` margin-bottom24 / padding-block0 / display block）。

## 6. 当前状态与差异

- **已验证**：桌面 6 示例双站逐章：ex0 新增必填 id 提交 schema 一致；ex1 根切数组提交 `{type:"array",items:{type:"string"}}` 一致；ex2 选项 `字符串/数字/整数/对象/数组/用户` 一致并选用户渲染 6 行；ex3 高级弹窗 500×661 vs 669.5、字段/占位一致、确认写 maxLength 重开回填 10；ex4 mini 初始全宽 300×30/文字/移动 216×30 一致、弹窗字段顺序 500×746 vs 754.5、Vamis 提交 `fieldB{type:string,title:字段B,maxLength:"5"}`；ex5 `<空>`/暂无字段/自定义 key/title/desc 占位与显式空 default 一致。
- 深色 6 例 0 error；375 移动 6 例 0 error 无横向溢出、添加按钮 56×22 / mini 216×30 尺寸一致（宿主全局宽差）；SDK compare 桌面/移动 **6/6**；新增 SDK 3 条 + 相关 SDK 35 条 + 编辑器 B-Builder 16/18 条通过；`pnpm typecheck` 0；`contract:plan:check` 通过（属性 4861）。
- **可数差异**：① 原生 `<select>` vs Amis 自定义 Select（选项/值/切换一致）；② 弹窗高度 Vamis 少约 8.5px、星号位置/关闭 sr-only 文案、Mini Amis 探针自动填高级字段未落库（Vamis 写入正确）；③ 非文档扩展 formMode/renderExtraProps 未接；themeCss/wrapperCustomStyle 未接；④ 宿主 736 vs 738、移动 223.9 vs 239.8、深色 mini 添加按钮底色 token 差、表单 debug JSON 头部排版全局差。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-json-schema-editor-completion-verify.md)；证据 `.gstack/json-schema-editor-completion-verify-2026-12-29/`。

## 7. 验收

- 空态/添加/必填/删除/类型/definitions/disabledTypes/rootType 切换/高级设置弹窗字段读写/Mini 添加编辑删除与重复键/placeholder/移动/深色。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（6 示例；JSONSchemaEditor.tsx + schema-editor 5 文件）
- [x] Vamis JsonSchemaEditor / schemaeditor 子件 / 样式 / 编辑器面板已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（40→44：新增 mini/enableAdvancedSetting/advancedSettings/placeholder）
- [x] 事件 / 动作逐项核对（仅 3 宿主鼠标；无组件动作）
- [x] 边界用例逐项核对（空态/非法键/重复键/definitions/高级字段/Mini/placeholder/对照类型）
- [x] 组件页活示例运行、无 console error（浅/深/375，6 示例）
- [x] `pnpm test`（新增 SDK 3 条 + 相关 SDK 35 条 + 编辑器 B-Builder 测试通过；SDK 全量见验证规格）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page json-schema-editor` 桌面 6/6
- [x] `pnpm compare --page json-schema-editor --mobile` 移动 6/6
- [x] 深色 / 375px 窄屏核对

## 8. 后续

- 可选：高级设置弹窗再压 8.5px 高度差、自定义 Select 视觉对齐、支持 formMode 子表单模式、`themeCss`/`wrapperCustomStyle` 管道。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：状态 30%→55%。独立 `JsonSchemaEditor` 渲染器（object/array/scalar、definitions、disabledTypes、rootType 信息隐藏）；见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-heavy-input-todo-verify.md)。
>
> 2026-12-29 收口 55%→80%：`enableAdvancedSetting`+`advancedSettings` 高级设置弹窗（500px 对齐 Amis、SchemaRenderer 自定义字段）、`mini` 紧凑模式/全宽添加/添加编辑详情弹窗（类型 select + 重复键校验）、`placeholder` 五占位合并（显式空保留）、definitions/disabledTypes/根类型切换验证；新增 SDK 3 条 + 编辑器面板/契约/测试同步；桌面 6 示例、深色/375 移动、compare 桌面/移动 6/6；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-json-schema-editor-completion-verify.md)。
