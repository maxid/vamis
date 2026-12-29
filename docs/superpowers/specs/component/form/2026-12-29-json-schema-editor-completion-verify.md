# JsonSchemaEditor 高级设置 / Mini / Placeholder 80% 收口验证规格

> 日期：2026-12-29 · 类型：`json-schema-editor`（接续 [2026-12-23 重型输入控件验证](./2026-12-23-heavy-input-todo-verify.md) 的 55% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/JSONSchemaEditor.tsx`、`amis-ui/src/components/schema-editor/{index,Item,Object,Array,Common}.tsx`、`_json-schema-editor.scss`、文档 `json-schema-editor.md`）
> Vamis：`http://127.0.0.1:5173/components/form/json-schema-editor`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/json-schema-editor`
> 证据目录：`.gstack/json-schema-editor-completion-verify-2026-12-29/`（`report.json`、`dark-mobile/report.json`、截图、脚本与日志，gitignored）

## 1. 本批实现

- `packages/vamis/src/renderers/form/schemaeditor/SchemaEditorAdvancedDialog.vue`（新增）
  - 500px Dialog（`top:60px`、padding 24/0、圆角 6）：标题 `编辑详情` / `添加属性`；字段顺序：字段名*（Input，placeholder.key，required 校验）、是否必填 Checkbox、字段类型*（仅 mini/添加，options=types）、名称 Input、描述 Textarea、默认值 Input、按当前类型 `advancedSettings[type]` 的附加字段（隔离 `provideQuickEditDraft` + `SchemaRenderer`）、错误提示、取消/确认（72px 最小宽）。
  - 编辑/添加初始化当前 value（key/required/title/description/default/type/$ref）；类型切换按 definitions 合并 + `$ref` / array 自动 `items:{type:'string'}`；确认合并 title/description/default（未改数字默认值保持原值）与高级字段（空/空串删除）；重复/空 key 弹窗内报错不关闭（`字段名已经存在` / `请输入字段名`）。
- `schemaeditor/Field.vue`
  - 行头双模式：普通（key/title Input、类型 select、必填 Checkbox、`enableAdvancedSetting` 设置按钮、删除 32×32）；mini（标题+类型信息、编辑/删除链接按钮）。
  - `enableAdvancedSetting || mini` 入口打开 AdvancedDialog；`$ref`/disabled 禁用；确认回写 `update:key`/`update:required`/`update:value`。
  - mini 仅根对象展开成员（`expandMembers`），嵌套对象/数组行内不展开子项；数组 items 保留非 mini 递归；子成员不再继承根的 `typeMutable=false`（修复预设/普通成员类型下拉被禁用）。
  - placeholder 统一取解析后的 `{key,title,description,default,empty}`，未提供回退 runtime。
- `schemaeditor/ObjectEditor.vue`
  - 空态取 `placeholder.empty`；成员 Field 透传 mini/advancedSettings/placeholder/siblingKeys（重复键校验）；普通添加立即追加空成员，mini 添加打开 AdvancedDialog（type 默认 string，advancedSettings[string] 字段可见）；确认追加成员并 `pipeOut`；过滤非法/重复键写 properties + required。
- `JsonSchemaEditor.vue`
  - 计算 mini/enableAdvancedSetting/advancedSettings/placeholder（schema.placeholder 对象逐键覆盖，**显式空字符串保留**，缺键回退 runtime/`placeholder.empty`）；根 `typeMutable=rootTypeMutable`、`showHeader` 仅 showRootInfo 显式显示；子成员类型可改。
- `JsonSchemaEditor.meta.ts` / `JsonSchemaEditor.locale.ts`
  - 新增契约属性 `mini`(boolean default false)、`enableAdvancedSetting`(boolean default false)、`advancedSettings`(object custom)、`placeholder`(object custom)；移除对应 NON_PROPERTY；属性 40→**44**、locale 91→**110**；runtime 新增 editDetail/keyLabel/titleLabel/descriptionLabel/descriptionPlaceholder/defaultLabel/defaultPlaceholder/typeLabel/requiredFieldLabel/keyRequired/keyDuplicated 中英。
- `packages/vamis-editor/src/panel-metadata.ts`
  - `buildJsonSchemaEditorPanel` Schema 组新增 `advancedSettings` / `placeholder`（JSON custom 控件），Type options 组新增 `mini` / `enableAdvancedSetting`。
- `packages/vamis-ui/src/styles.css`
  - 空态行高/添加按钮间距对齐（普通空态高 47、mini 55）；`.vamis-schema-editor__advanced` 32×32 边框按钮；mini 信息行（label+type 8px 间距）/链接按钮 24×28/全宽添加 30 高描边按钮；弹窗 500px、字段 24px 间距、label 21/8、textarea min-height 73、checkbox 行 min-height 30、自定义字段 FormItem 移动 padding 清零；footer 间距/按钮 min-width 72。

## 2. 自动化与门禁

- 新增 `packages/vamis-sdk/__tests__/json-schema-editor-enhancements-ui.test.ts` **3 条**：高级设置弹窗编辑 title/description/default/maxLength 与数字类型 Max 字段写回；mini 初始按钮/添加弹窗/类型选项/提交 schema/紧凑行/重复键拒绝/编辑切换 number 类型/删除；placeholder 五键自定义（显式空 default 保留）、definitions+disabledTypes 选项、选用户合并 `$ref`。
- SDK 定向：新增 3 + `heavy-input-batch-ui` 22 + `b-builder-runtime-contract` 7 + `b-builder-runtime-i18n` 3 = **35/35**。
- 编辑器定向：`b-builder-contracts`(8) + `b-builder-pure-locales`(1) + `b-builder-editor-writeback`(4) + `b-builder-roundtrip`(3) + `b-builder-i18n`(2) = **18/18**。
- SDK 全量（当前工作区）：**291 文件 1820 测试，290 文件 1815 测试通过**；唯一失败文件为并行工作区 `pro-demo-benchmark-access-pro-ui.test.ts`（5 条 ProAccess 演示站测试，与本组件无关）。
- `pnpm sdk:build` → **通过**（并行 WIP 修复后；pro.css/pro-renderers 生成成功）。
- `pnpm contract:plan` / `pnpm contract:plan:check` → 通过（属性 **4861**，JsonSchemaEditor 44 项）。
- `pnpm typecheck`：本批完成时的全仓检查（含本组件与新增测试）为 **0**；随后并行工作区新增 `pro-demo-benchmark-access-pro-ui.test.ts` 的 `shellForMixed` 未定义导致后续全仓 typecheck 失败（非本组件文件）。

## 3. 桌面浅色双站 6 示例（1350×1000，`report.json`）

两站 `pageerror: []`。

| 示例 | 双站实测 | 结论 |
|---|---|---|
| 基本用法 | 初始 `<空>` + 添加按钮 56×22（Vamis 736 宿主/Amis 738）；添加行填 key=id/title=ID/勾选必填 → 提交 `{"schema":{"type":"object","properties":{"id":{"type":"string","title":"ID"}},"required":["id"]}}` | 一致 |
| 顶级类型可配置 | 初始根类型 select 显示对象且 Vamis caret/Amis caret 存在；根类型改数组：Vamis `{type:"array",items:{type:"string"}}` 提交与 Amis POST 完全相同；两边出现“成员类型” | 一致 |
| 预设类型 | 添加行类型选项两站均 `["字符串","数字","整数","对象","数组","用户"]`（disabledTypes null/interger/boolean 过滤）；选“用户”后两站均渲染 6 行嵌套成员（用户对象 properties 展开 + required 行） | 一致 |
| 开启高级配置 | 添加两行（string/number），编辑 string 行打开弹窗：两站 500px 宽 @x425,y60，Vamis 高 661 vs Amis 669.5；字段顺序/占位一致（字段名*/是否必填/名称/描述/默认值/Max Length，input 占位 字段名/名称/描述/默认值/空）；填 Max Length=10 确认后重开两站均回填 `"10"`；Vamis 弹窗多 `sr-only` 关闭文案、星号 `* 字段名` vs `字段名 *` | 一致（高度 8.5px/文案差异记录） |
| Mini 版本 | 初始：空态 `<空>`、添加按钮 300×30；Amis 表单提交基线（探针填 key/title/提交）为 `{fieldB:{type:"string",title:"字段B"}}`；Vamis 填 key=fieldB/title=字段B/Max Length=5 打开添加弹窗（500 @425,60，Vamis 高 746 vs Amis 754.5，字段顺序含字段类型*），提交 `{"schema":{"type":"object","properties":{"fieldB":{"type":"string","title":"字段B","maxLength":"5"}},"required":[]}}`；紧凑行显示 `字段B 字符串` + 编辑/删除按钮，初次点击编辑按钮存在 | Vamis 字段/几何/交互对齐；Amis 高级字段自动化提交未捕获（脚本交互限制，弹窗字段已核对） |
| 占位提示 | 空态两站均显示“暂无字段”；添加后 key 占位“请输入字段名称”、title 占位“请输入名称”；高级弹窗描述占位“请输入描述信息”、默认值占位显式为 `""`（两站一致） | 一致 |

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面**（`dark-mobile/report.json`，6 示例，两站 `errors: []`）：空态引号/占位一致（`<空>`、`暂无字段`）；添加按钮 56×22（mini 300×30）尺寸一致；链接色 `rgb(36,104,242)` 一致；mini 添加按钮 Vamis 透明底 vs Amis 深色 `rgb(7,13,20)`（按钮皮肤 token 差）；深色 Form debug `{0 项}` vs `{} 0 items` 全局差。
- **375 移动**（两站 `errors: []`，无横向溢出 `scrollW==innerWidth`）：Amis iframe 365×490 / Vamis 375×812；6 示例空态文本一致（`<空>`、`暂无字段`）；添加按钮 56×22（x 109.2/119.1 宿主差），mini 添加按钮两站均 **216×30**（Vamis x116、Amis x100）；根类型示例 Vamis 显示原生 select（原生 options 文本），Amis 显示对象。
- **SDK compare**：`pnpm sdk:build` 通过后 `pnpm compare --page json-schema-editor` → **6/6 · pass 6 · fail 0 · p0-fail 0**；`--mobile` → **6/6 · pass 6 · fail 0 · p0-fail 0**（日志 `jse-compare-*-final.log`）。

## 5. 与 Amis 的差异（可数）

1. 类型选择：Vamis 原生 `<select>`（选项/值/切换正确，文本直接可见 options），Amis 自定义 Select（显示当前值）。
2. 高级/Mini 弹窗：宽 500/x425/y60、字段顺序/占位一致；Vamis 高分别 661 vs 669.5、746 vs 754.5（约 8.5px 间距差），星号位置 `* 字段名` vs `字段名 *`，Vamis 保留 sr-only 关闭文案；自定义高级字段 Vamis 经 SchemaRenderer + quick draft，Amis 经内嵌 Form。
3. Mini 提交交互：Vamis 添加弹窗可写 maxLength 并落库；Amis 文档自动化在 250ms/1000ms 填值后仅捕获 fieldB/title（Max Length 已在弹窗字段列表，受 Amis 内嵌 Form 提交时机影响，未作为值等价断言）。
4. 非文档扩展：`formMode` 子表单分栏、`renderExtraProps`、`addButtonText`、`popOverContainer` 未接；`themeCss`/`wrapperCustomStyle` 未接；`themeCss`/`wrapperCustomStyle` 按既有约定 `STYLES=[]`。
5. 几何/深色：桌面宿主 736 vs 738、移动全局宽差 223.9 vs 239.8；mini 添加按钮深色底 token 差；表单 debug JSON 排版全局差。

## 6. 结论与进度

- **55% → 80%**：文档 6 示例全部有真实能力（高级设置弹窗、Mini 模式及添加编辑详情、placeholder 五占位、definitions/disabledTypes/rootType 切换、必填与重复键校验），桌面/深色/375 移动核对，SDK compare 桌面/移动 **6/6**，新增 SDK 3 条与编辑器 B-Builder 18 条回归通过；剩余为可数差异。
- 进度统计：TODO ≥80 **149→150**、数据输入 ≥80 **69→70**、均值 **86.4%→86.5%**（86.5419，数据输入分类均 86.639→表内 87%）。
