# JsonSchema 远程 schema / 公式字段 / 提示键输入 / 校验 80% 收口验证规格

> 日期：2026-12-29 · 类型：`json-schema`（接续 [2026-12-23 重型输入控件验证](./2026-12-23-heavy-input-todo-verify.md) 的 60% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/JSONSchema.tsx`、`amis-ui/src/components/json-schema/{index,Item,Object,Array}.tsx`、`InputBoxWithSuggestion.tsx`、`amis-ui/scss/components/_json-schema.scss`、文档 `json-schema.md`）
> Vamis：`http://127.0.0.1:5173/components/form/json-schema`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/json-schema`
> 证据目录：`.gstack/json-schema-completion-verify-2026-12-29/`（`report.json`、`dark-mobile/report.json`、截图、脚本与 compare 日志，gitignored）

## 1. 本批实现

- `packages/vamis/src/renderers/form/JsonSchema.vue`
  - schema 解析：对象、`${}` 表达式（对象直接用/字符串继续）、JSON 文本字符串；其余字符串视为远程 URL/API，经 core `requestApi`（GET，带 data/env）拉取；`data-loading` 标记、seq 丢弃过期响应、失败/非对象回退 `{ type:'object', properties:{} }`；`jsonSchema` 兼容别名保留。
  - `formula` 透传到 Field；非法键计数上下文（`reactive(Map)`）汇总递归 ObjectField 上报；注册 scoped API（name/getValue/getData/`validateControl`），`validateControl` 在非法键 >0 时返回 `env.translate('JSONSchema.key_invalid')`，否则 true。
- `packages/vamis/src/renderers/form/jsonschema/`
  - `Field.vue`：object → ObjectField、array → ArrayField、非 object/array 且有 `formula` → JsonSchemaFormulaField（Amis Item 顺序），否则 boolean/enum/string/number/integer/null。
  - `ObjectField.vue`：传递 `formula`；required 静态标签；非 required 键编辑：`allowInput` 且存在已知属性 → 提示式输入（失焦显示标题、聚焦显示字段名、本地下拉建议排除已占用键，mousedown 选键）；`additionalProperties:false` → 原生 select 仅列出 `memberKeyOptions`（排除其他成员占用），无选项回退 Input；新增空白成员 invalid='key'；`watchEffect` 向 ValidationKey 上报非法键数并在卸载 dispose；删除按钮 32×32 带边框圆角。
  - `ArrayField.vue`：传递 `formula`；minContains/maxContains/增删/折叠保持既有行为。
  - `JsonSchemaFormulaField.vue`（新增）：`provideQuickEditDraft` 隔离字段值，内部渲染 `InputFormula`；映射 `formula.mode → inputMode`（默认 input-group）、`mixedMode`（默认 true）、variables/functions/inputSettings；schema 类型 number/integer → inputSettings.type=number、placeholder `JsonSchema.runtime.numberPlaceholder`（请输入数字 / Please enter a number，可被 formula.placeholder/schema.description 覆盖）；纯数字输入 coercion 为 number（integer 截断），`${...}` 表达式保留字符串；外部 modelValue 变化同步 draft（syncing 防回环）。
  - `context.ts`（新增）：`JsonSchemaValidationKey` 注入契约。
- `packages/vamis/src/renderers/form/InputFormula.vue`
  - `inputSettings.type === 'number' | 'integer'`（以及 boolean 占位）时 `<Input :type="inputType">`；placeholder 回退 `inputSettings.placeholder`。
- `packages/vamis/src/renderers/form/JsonSchema.meta.ts` / `JsonSchema.locale.ts`
  - 新增契约属性 `formula`（object/custom，中文/英文标签与说明）；移除 NON_PROPERTY 中 formula；更新 schema 说明（对象/JSON 字符串/表达式/远程 URL）；runtime 文案新增 `JsonSchema.runtime.numberPlaceholder`、`JSONSchema.key_invalid`（字段名格式错误 / Invalid field name）；属性 37→**38**，locale 78→**81**。
- `packages/vamis-ui/src/styles.css`
  - `.vamis-json-schema-member__suggest` + 绝对定位建议浮层/选项；键输入/Select `is-error` 边框 `--destructive`；删除按钮 32×32 边框圆角卡片底+hover primary；添加按钮 22 高/12px/2×4 padding（对齐 Amis）；Formula wrapper 内层 FormItem `margin:0; padding-block:0;` 及移动 padding 清零（修复移动公式行 48→33 高）。
- `packages/vamis-editor/src/panel-metadata.ts`
  - `buildJsonSchemaPanel` Schema & value 组新增 `contractPropRef('formula', { customField: { type: 'json' } })`。
- 测试
  - 新增 `packages/vamis-sdk/__tests__/json-schema-enhancements-ui.test.ts` **4 条**：远程 schema 经 fetcher 加载并写值；JSON 字符串不触发 fetcher；formula input-group 渲染（数字 type/placeholder、弹窗变量、输入 number coercion、普通文本、确认写入 `${1 + 2}`）；提示键输入失焦标题/聚焦字段名、additionalProperties:false 筛选 Select、新增空白键触发 `validateControl='字段名格式错误'` 并改键后恢复 true。
  - 更新 `b-builder-runtime-i18n.test.ts`（键标题改从 suggestion input value 断言）、`b-builder-contracts.test.ts`（38 属性/12 custom/81 locale keys/JSON fields 含 formula/OWN_SPECS）、`b-builder-pure-locales.test.ts`（81）、`b-builder-roundtrip.test.ts`（38/37）。

## 2. 自动化与门禁

- SDK 定向：新增 4 条 + `heavy-input-batch-ui` 22 + `b-builder-runtime-contract` 7 + `b-builder-runtime-i18n` 3 + `primitive-recipes-ui` 6 = **42/42** 通过。
- 编辑器定向：`b-builder-contracts`(8) + `b-builder-pure-locales`(1) + `b-builder-editor-writeback`(4) + `b-builder-roundtrip`(3) + `b-builder-i18n`(2) = **18/18** 通过。
- SDK 全量（当前工作区）：**287 文件 1798 测试，286 文件 1797 测试通过**；唯一失败为并行工作区 `pro-renderers-bridge.test.ts`（`proCore` 缺 `createScope`），与本组件无关。
- `pnpm typecheck` → **0**（全仓 vue-tsc）。
- `pnpm contract:plan` / `pnpm contract:plan:check` → 通过（属性 **4857**，JsonSchema 38 项）。
- `git diff --check` 通过。
- 注：当前并行工作区 `packages/vamis-pro/src/renderers/pro-admin.ts` 引用 `evalExpression` 未导出，导致 `pnpm sdk:build` 在最后的 `build-pro-renderers` 步骤失败；主 `vite build` 已产出更新后的 `dist/sdk.js`/`sdk.css`，随后 compare 已使用新产物通过。合入前需并行修复后重跑 `pnpm sdk:build`。

## 3. 桌面浅色双站 4 示例（1350×1000，`report.json` / 截图）

两站 `pageerror: []`；文档 4 示例逐章交互并拦截 POST `/api/mock2/form/saveForm` 的 `value` 比对：

| 示例 | 双站实测 | 结论 |
|---|---|---|
| 基本用法 | 成员 3；键标题 `["ID","名称","描述"]`（Amis 内层 input 128×22 位于 150×32 包装，Vamis input 150×32）；填 id=12/name=Vamis/description=描述值 → 提交 `{id:12,name:"Vamis",description:"描述值"}`；添加属性键 `extra` 值 `x` → 提交追加 `extra:"x"`（含表单续 `id:1`）；删除 extra 后成员回 3 | 一致 |
| 复杂 case | 成员 5；键标签 `["* ID","* 名称","描述","日期","个人标签"]`；无「添加属性」按钮（additionalProperties:false）；展开日期 3 个数字输入填 `2024/2025/2026`；展开个人标签初始 2 项（minContains 2），填 `t1/t2` 后添加第 3 项填 `t3`；提交 `{date:{year:2024,month:2025,day:2026},tag:["t1","t2","t3"]}` | 一致 |
| 搭配公式使用 | FormulaPicker input-group 3 个 / toggler 3 个；数字 placeholder `请输入数字`；填 id=5、name=hello → 提交 `{id:5,name:"hello"}`（Vamis 原生 number 输入回写 number 5）；点 description fx 打开弹窗：两站弹窗均 **1100×604 @(125,60)**；Amis 文案为公式编辑器/函数列表，Vamis 含函数分组 + 变量（表单字段→文章名/作者/售价/出版时间/版本号/出版社、流程字段）、取消/确认/关闭；取消后值不变 | 一致（弹窗内部文案/编辑控件差异记录） |
| 远程获取 schema | 等待 `/api/mock2/json-schema` 加载后成员 3、键标题 `["ID","名称","描述"]`；Vamis 无加载错误；debug JSON 折叠文本两站均 `1 item value 2 items`（表单无 api，提交不发请求） | 一致 |

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面**（`dark-mobile/report.json`，4 示例，两站 `errors: []`）：根/成员数 3/5/5/3、成员高 32/33/33/32、桌面宽 736 vs 738；Amis 深色输入透明底/浅边框 `rgb(247,248,250)`，Vamis 深色输入 `oklab(... /0.3)` 底 / `rgb(70,83,106)` 边框（token 差）；formula 示例输入（InputFormula）透明底；截图保存。
- **375 移动**（两站 `errors: []`，无横向溢出 `scrollW == innerWidth`）：
  - Amis iframe 365×490 / Vamis 375×812；成员数 3/5/5/3 一致；首成员高 32/33/33/32 一致（修复 Vamis formula wrapper 移动 padding 后）；
  - 宽度：Vamis 223.9 vs Amis 239.8（全局移动表单值区差）；首输入：Amis 24/32 内高 vs Vamis 32；formula picker 3 一致；Vamis 公式首输入 72×30 @(236,152) vs Amis 79.9×24 @(234.1,128)（宿主/原生控件差）；无溢出、无报错。
- **SDK compare**：`pnpm compare --page json-schema` → **4/4 · pass 4 · fail 0 · p0-fail 0**；`--mobile` → **4/4 · pass 4 · fail 0 · p0-fail 0**（日志 `js-compare-*-final.log`；报告已覆盖为移动 4/4）。

## 5. 与 Amis 的差异（可数）

1. 键提示输入：Vamis 单层 150×32 Input（值失焦显标题/聚焦显字段名）+ 本地下拉建议；Amis InputBoxWithSuggestion 外层 150×32 边框盒 + 内层 128×22 无边框输入 + caret/PopOver。`additionalProperties:false` Vamis 用原生 `<select>`（选项已筛选），Amis 为自定义 Select。
2. formula：Vamis 原生 input（inputSettings.type=number 时 type=number）+ InputFormula toggler，弹窗复用 Vamis FormulaEditor（函数分组、源码/运行开关、变量列表，几何 1100×604 一致）；Amis 数字字段 NumberInput、文本字段 CodeMirror 单行，弹窗内部文案更少。
3. 远程 schema：Vamis `requestApi` GET + `data-loading`，无 spinner/错误条；Amis `withRemoteConfig`；失败回退空对象。
4. 校验：Vamis 递归非法键计数 + `validateControl` 返回 `JSONSchema.key_invalid`（FormItem 集成、输入标红）；Amis Object.validate 仅直接 members invalid key；两站均无深层 required 运行时校验。
5. 扩展：Vamis enum 原生 Select/null 占位为额外能力（Amis Item 无 enum 分支）；非文档 React props（renderKey/renderValue/autoCreateMembers/addButtonText/popOverContainer）未消费；`themeCss`/`wrapperCustomStyle` 未接；`jsonSchema`/`value` 为 Vamis 兼容/播种。
6. 几何/皮肤：桌面宿主 736 vs 738、移动 223.9 vs 239.8；深色输入 background/border token 差；删除 32×32/添加 56×22/成员高 32–33 已对齐；表单 debug JSON 头部 `{0 项}` vs `{} 0 items` 为全局 JSON 组件差。

## 6. 结论与进度

- **60% → 80%**：文档 4 示例（含远程 schema 与 formula 公式字段）桌面双站逐章一致、交互提交值逐项相同；提示键输入、筛选 Select、非法键校验、公式弹窗 1100×604、远程加载全部落地并有回归；深色/375 移动无报错无溢出；SDK compare 桌面/移动 4/4。剩余为可数差异（键输入内外盒/原生 Select、formula 编辑控件、远程 loading UI、React 扩展 props、themeCss、token/宿主差）。
- 进度统计：TODO ≥80 **148→149**、数据输入 ≥80 **68→69**、均值 **86.3%→86.4%**（86.3806）。
