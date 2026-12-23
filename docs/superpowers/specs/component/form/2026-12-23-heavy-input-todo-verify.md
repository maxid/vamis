# 重型输入控件 TODO 批（任务 29）双站验证规格

> 日期：2026-12-23 · 看板任务：`t-mxukpfau-xkdfib`（29｜低覆盖重型输入控件）
> 基准：Amis **6.13.0**（`../amis` commit `43a33ee06`）
> Vamis：`http://127.0.0.1:5173`；Amis：`http://127.0.0.1:8888`
> 证据目录：`.gstack/heavy-input-verify-2026-12-23/`（Playwright 截图 / metrics / interactions.json / analyze-all.txt，gitignored）

## 1. 范围与逐项依赖评估

覆盖 11 个低覆盖且非 `themeCss` 的输入控件：`nested-select`（含 `cascader-select` 变体）、`condition-builder`、`input-formula`、`input-excel`、`input-city`、`location-picker`、`matrix-checkboxes`、`input-signature`、`json-schema`、`json-schema-editor`、`input-verification-code`。本轮先逐项对照 Amis 6.13.0 源码 / 文档确认真实缺口与外部依赖，再补最低真实能力；未把占位或外部依赖未接写成完成。

| 控件 | Amis 6.13.0 对照源码 | Vamis 落点与真实能力 | 外部依赖 / 非目标 / 剩余缺口 | TODO |
|---|---|---|---|---|
| NestedSelect / cascader-select | `amis/src/renderers/Form/NestedSelect.tsx`（1118 行；`OptionsControl`；`handleCheck`/`handleOptionClick`） | `NestedSelect.vue` 重写：`useOptionsControl` 接 options/source/远程检索/unique/autoFill/change 载荷；single/multiple、onlyLeaf、withChildren、onlyChildren、cascade、checkAll、searchable 扁平检索；值格式用 `dumpOptionsValue`（joinValues 字符串 / extractValue 数组 / 对象数组）；列宽 `width/treeDepth`；`cascader-select` 注册复用同渲染器 | 移动端仍用桌面多列 Overlay（Amis 移动 PopUp/Cascader 滚轮未接）；`maxTagCount`/`overflowTagPopover`、键盘导航未接；Amis 6.13 无 `autoClose`，不伪造 | 48→75% |
| ConditionBuilder | `amis/src/renderers/Form/ConditionBuilder.tsx` + `amis-ui/condition-builder/{index,Group,GroupOrItem,Item,Value,config}.tsx` | `ConditionBuilder.vue` + `condition/ConditionGroup.vue` + `ConditionValue.vue` + `ConditionFormulaValue.vue`：Amis 值格式 `{conjunction,not?,children:[{left:{type,field},op,right}|group]}`；任意嵌套组/增删/且或非；字段树、类型操作符（text/number/date/time/datetime/select/boolean）；数字/范围/日期/时间/日期时间/多选下拉/布尔开关；`addBtnVisibleOn`/`addGroupBtnVisibleOn`；`formula` 配置值编辑器；clear/reset/setValue；`validateControl` required | 控件用原生 select/日期 input 而非 Amis Select/DatePicker/FormulaPicker CodeMirror；公式弹窗为 textarea；未接 `source` 远程 fields、`showIf`/`formulaForIf`、拖拽、`searchable`、`selectMode`、`builderMode:simple`、非内嵌弹窗、`uniqueFields` | 35→60% |
| InputFormula | `amis/src/renderers/Form/InputFormula.tsx` + `amis-ui/formula/{Picker,Input,Editor}.tsx` | `InputFormula.vue` 独立渲染器（`extras/rest.ts` 注册；Formula.vue 仍服务 `formula` 类型）：`inputMode: input-button|button|input-group`、`allowInput`、`btnLabel/title/level`；`evalMode`/`mixedMode` 值与 `${}` 互转；变量/函数插入、语法校验、run 预览、`validateControl`、disabled/locked | Amis 输入框 CodeMirror 高亮变量 token 未复刻（显示纯文本）；弹窗用 textarea 而非 CodeMirror/FuncList 面板；变量 tabs/tree 分组完整 UI、函数文档、移动 PopUp 未接 | 30→65% |
| InputExcel | `amis/src/renderers/Form/InputExcel.tsx`（975 行；动态 `exceljs` + `.xls` 用 `xlsx`） | `InputExcel.vue`：`exceljs` 真实解析 `.xlsx`，`parseMode: object|array`、`allSheets`、`includeEmpty`、`plainText`（富文本/公式/超链接/错误值）、`parseImage`/`imageDataURI` 代码路径、`multiple`/`maxLength`、非 api `autoFill`、change/clear/reset/setValue；dropzone/列表对齐 Amis | `.xls` 旧格式需 SheetJS `xlsx` 依赖（未安装）→ 明确报错「暂不支持（需要 xlsx 转换库）」；`autoFill.api` 未接；`parseImage` 仅代码路径、未纳入浏览器实测；Amis 的 JSON filter 空白格式差异见 §5 | 20→70% |
| InputCity | `amis/src/renderers/Form/InputCity.tsx` + `amis-ui/CityDB.ts` + `CityArea.tsx` | 移植 `CityDB.ts` 全国省市区街道数据到 `packages/vamis/src/data/cityData.ts`（3950 行，注明 Apache-2.0 来源）；`InputCity.vue` + `city/CitySelect.vue`：三级联动、searchable 过滤、allowCity/allowDistrict/allowStreet、extractValue/joinValues/delimiter 字符串编码/完整对象、change/clear/reset/setValue、静态 FormItem | 移动端未做 Amis `CityArea` 滚轮；可搜索 Select 宽比 Amis 窄约 20px；Amis 6.13 schema 无 `provinceField`/`cityField`，旧设计稿目标作废不实现 | 25→70% |
| LocationPicker | `amis/src/renderers/Form/LocationPicker.tsx` + `amis-ui/{LocationPicker,BaiduMapPicker,GaodeMapPicker}.tsx` | `LocationPicker.vue` 重写为 Amis 单输入框壳：地址值/placeholder/`getLocationPlaceholder`、clearable、focus/空格、change/clear/reset/setValue、FormItem 静态显示地址（`FormItem.vue` staticText 识别 location-picker.address）；值对象/旧字符串兼容 | **非目标 / 外部依赖**：Amis 依赖百度/高德地图 JS SDK + 用户 `ak` + 远端逆地理/搜索服务；仓库无地图 SDK、无可用 ak、离线验证不能加载外部地图脚本。未接地图弹层/选点/地址解析/搜索/定位/坐标转换/`staticSchema.embed`；不伪造地图占位 | 25→40% |
| MatrixCheckboxes | `amis/src/renderers/Form/MatrixCheckboxes.tsx`（587 行） | `MatrixCheckboxes.vue` 对齐 Amis 二维值 `value[x][y] = {...column,...row,checked}`（不再写 `row-col`）；multiple / singleSelectMode cell|row|column；xCheckAll/yCheckAll 及半选 header checkbox；行 description/desc；`source` 用 `requestApi` 拉 rows/columns；change/clear/reset/setValue/reload | 表格自动列宽/行高与 Amis 有 9–15px 差、Checkbox 容器 16×16 vs Amis 24×21；移动端专用布局未接；`source` 只在挂载/source 变化 reload（未随 data 全量 diff reload） | 40→70% |
| InputSignature | `amis/src/renderers/Form/InputSignature.tsx` + `amis-ui/Signature.tsx` + `smooth-signature` | `InputSignature.vue`：Pointer 事件 + DPR 缩放、二次曲线平滑笔画、撤销/清空/确认、color/bgColor/width/height、默认图标按钮与自定义文案、fullscreen 切换、embed 按钮/预览/清除/Dialog 确认取消；确认写 `dataURL`，清空写 `undefined` | 自实现笔画与 `smooth-signature` 算法不逐字节一致（dataURL 长度 Vamis 7926 vs Amis 约 8.7k，末次 8710）；`uploadApi` 上传映射、嵌入移动端自动全屏、旋转输出、自定义 icon 名未接；压感未接 | 35→65% |
| JsonSchema | `amis/src/renderers/Form/JSONSchema.tsx` + `amis-ui/InputJSONSchema.tsx` + `json-schema/{index,Item,Object,Array}.tsx` | `JsonSchema.vue` + `jsonschema/{Field,ObjectField,ArrayField}.vue`：递归 object/array/scalar；required 静态标签/星号；非 required 已知属性 title Select 外观（对齐 Amis suggestion 输入）+ 自由 Input；新增/删除/改名属性与 additionalProperties；嵌套 caret 折叠；数组 items 增删 + minContains/maxContains；string/number/integer/boolean switch/enum/null/default 写值 | 未接 `formula` 字段级公式选择器、`renderKey`/`renderValue` 自定义渲染、深层 required 运行时校验、`oneOf`/`anyOf`/`$ref`、`addButtonText`；Amis 6.13 `Item.tsx` 自身无 enum 分支（enum 为 Vamis 附加能力） | 30→60% |
| JsonSchemaEditor | `amis/src/renderers/Form/JSONSchemaEditor.tsx` + `amis-ui/schema-editor/*` | `JsonSchemaEditor.vue` + `schemaeditor/{Field,ObjectEditor}.vue`：从 `json-schema` 别名拆为独立注册渲染器（`schema-type-catalog.ts` 移除别名映射、补 catalog）；rootTypeMutable/showRootInfo 默认隐藏根类型；对象/数组/标量结构化编辑，key/title/type/required 增删改、嵌套递归、array items 递归、definitions 预设类型下拉、disabledTypes；输出标准 JSON Schema | 未接 `enableAdvancedSetting` 高级设置弹窗、`mini`、`formMode`、自定义 placeholder、description/default 行内编辑、完整 `$ref` 编辑器；删除按钮简化为垃圾桶图标 | 30→55% |
| InputVerificationCode | `amis/src/renderers/Form/InputVerificationCode.tsx` + `amis-ui/VerificationCode.tsx`（文档 `input-verification-code.md`） | `InputVerificationCode.vue` 重写：length 默认 6、masked password、separator 表达式（`filterTpl`，变量 index/character）、单格输入、粘贴填充、Backspace 前移删除、点击聚焦首空、填满失焦、`finish`/`change` 事件、disabled/readOnly、clear/reset/setValue；布局 35×31/4px gap 对齐 Amis | **发送验证码 / 校验 API 非目标**：Amis 6.13.0 源码与文档只有 length/masked/separator/finish/change，无 send button / verify prop——不伪造字段，业务通过 `onEvent.finish|change` 或 FormItem required 做校验；无内置倒计时/接口发送；颜色走 Vamis text token（非纯黑） | 50→75% |

## 2. 实现改动文件

- `packages/vamis/src/renderers/form/NestedSelect.vue`、`condition-builder` 渲染器与 `condition/{ConditionGroup,ConditionValue,ConditionFormulaValue}.vue`、`InputFormula.vue`、`InputExcel.vue`、`InputCity.vue`、`city/CitySelect.vue`、`LocationPicker.vue`、`MatrixCheckboxes.vue`、`InputSignature.vue`、`JsonSchema.vue`、`jsonschema/{Field,ObjectField,ArrayField}.vue`、`JsonSchemaEditor.vue`、`schemaeditor/{Field,ObjectEditor}.vue`、`InputVerificationCode.vue`、`FormItem.vue`（location-picker 静态地址）
- `packages/vamis/src/data/cityData.ts`（Amis UI `CityDB.ts` 全国数据移植）
- `packages/vamis/src/extras/rest.ts`（`input-formula` 改独立 `InputFormula`；`json-schema-editor` 拆独立注册）
- `packages/vamis/src/extras/form.ts`（`condition-builder` 已注册）
- `packages/vamis-core/src/form-extra.ts`（ConditionBuilder 归一化 / `ConditionNode` / `ConditionRule` / `ConditionGroup` / `operators`），`locale.ts`（新增 City/Excel/Signature/LocationPicker/Condition/FormulaEditor 文案），`schema-type-catalog.ts`（移除 `json-schema-editor` 别名），`schema-type-catalogs.ts`（JsonSchemaEditor catalog）
- `packages/vamis-ui/src/styles.css`（11 控件皮肤，走 token/标尺；无渲染器 `<style>`）
- `packages/vamis-sdk/__tests__/heavy-input-batch-ui.test.ts`（22 条新回归），以及更新 `classname-ui.test.ts` / `combo-ui.test.ts` / `type-alias-registration-ui.test.ts` 中 NestedSelect 旧 DOM / 父节点点击假设（schema 补 `onlyLeaf` 以测试多列导航）
- `packages/vamis-core/__tests__/package-boundary.test.ts`（InputCity 改用自定义 `CitySelect.vue` 后 shadcn Select 允许清单缩小），`form-extra.test.ts`（ConditionBuilder 新归一化形状）
- 文档：11 篇 `docs/design/component/form/*.md`、11 篇 `website/src/components/form/*.md`（进度 banner + 真实能力 + 与 Amis 的差异）、TODO 行与分类/汇总均同步；`CONTEXT.md` 最近交付 / 后续计划

## 3. 回归与命令

- `pnpm typecheck` = **0**
- 分包结果（2026-12-23 末次）：
  - `@vamis/formula` **185/185** 通过
  - `@vamis/core` **1288/1289** 通过；1 条既有 `spec-layout.test.ts` GLOBAL_SPECS 白名单缺 `2026-12-23-amis-upstream-3-commits-eval.md`（非本任务）
  - `@vamis/editor` **23/23** 通过
  - `@vamis/sdk` **843/845** 通过；2 条既有失败：`input-table-highlight-ui.test.ts`（extraName 行内时间输入，开工基线已复现）、`i18n.test.ts`（date shortcuts，开工基线已复现）；本任务新增 `heavy-input-batch-ui.test.ts` **22/22** 全过，并修复 NestedSelect 相关旧回归 `classname-ui` / `combo-ui` / `overlay-portal-ui` / `type-alias-registration-ui`。
  - 合计 **2339/2342** 通过，3 条既有失败与本任务无关；`pnpm typecheck` **0**。

## 4. 真实双站浏览器核对（强制证据）

**工具**：Playwright Chromium headless（`.gstack/heavy-input-verify-2026-12-23/lib.mjs` + `verify.mjs` + `scenarios.mjs`）。在 Amis 文档站与 Vamis 文档站的对应组件页用同一 schema 注入（Amis `.Playgroud-edit-btn` 编辑器；Vamis「编辑 Schema」编辑器），以第 i 个 form 为根采集；`interactions.mjs` 做同页真实交互。

**配置**：`desktop-light`（1350×1000 浅色）、`desktop-dark`（深色）、`mobile-light`（375×812 文档移动 iframe，浅色）、`mobile-dark`（深色）。Amis dark 用 `dark-*` class 前缀；Vamis 用 `data-vamis-theme` / `vamis-theme=dark`。

**采集范围**：11 页 × 25 个场景（NestedSelect 4、ConditionBuilder 2、InputFormula 2、InputExcel 2、InputCity 2、LocationPicker 2、MatrixCheckboxes 2、InputSignature 2、JsonSchema 2、JsonSchemaEditor 2、InputVerificationCode 3）× 4 配置 × 2 站 = **88 次运行 / 200 场景**；保存每例双站截图（含 NestedSelect 展开态全页截图）`shots/{config}-{site}-{page}-{scenario}.png`，以及逐目标 bounding box（相对/绝对）、计算样式 55 项、文本与 DOM 计数 `metrics/*.json`；`analyze-all.txt` 汇总盒差与样式差。**末次重跑：errors=0、fatals=0**（NestedSelect teardown 关闭展开层后 mobile-light/mobile-dark 也 0 error）。

**盒模型与计算样式实测汇总**：
- 采集可比较目标 **268** 项；目标盒差 ≤2.5px **94** 项、≤4.5px **8** 项；348 项样式差中深色/移动占绝大多数（见 `analyze-all.txt` 的风格差统计：`desktop-light` 141 / `desktop-dark` 226 / `mobile-light` 225 / `mobile-dark` 257，包含 Amis 移动字阶 16/24 vs Vamis 14/21、Amis dark token（`rgb(7,13,20)` / 边 `rgb(70,83,106)`）vs Vamis dark token（`rgb`/oklch 色板）、Input/Button 原语肤色等全局差异）。
- 桌面 1350×1000 双站（`desktop-light` / `desktop-dark`）可比较目标 140 项，其中 **94 项**在 2.5px 内（主要来自 2px 文档宿主宽差：Amis 预览 764、Vamis 762）。典型对齐：NestedSelect 根 764×32 vs 762×32、单值/占位高度 21、多列菜单列宽 382 vs 381；InputFormula 根 764×32 vs 762×32、按钮 44×32；InputExcel dropzone 高度 85 vs 85、文字基线 61 vs 61；LocationPicker 根 764×32 vs 762×32；Signature 根宽/工具栏 40 高、画布虚线边框、图标按钮与“确认”；VerificationCode 输入格 35×31 vs 35×31、0–1px；JsonSchema 根/Member 行高（6.6px 来自 Add 按钮行高/自定义转译）；JsonSchemaEditor root/item/props 高度相等。
- 仍超 2.5px 的桌面差异（全部入 §5 差异表或列为未接能力）：ConditionBuilder（原生 select/日期与 Amis 自定义 Select/DatePicker 的行列布局：root h 差 14px、field/value x 偏 24/120px）、MatrixCheckboxes（列宽自动分布差 15px、行高 9px、Checkbox 容器 16×21 vs 24×21）、InputCity 可搜索 Select 宽差 20px、JsonSchema value 区 +38px（删除钮放入 value 内）、JsonSchemaEditor add 行 +8px、LocationPicker value/clear 位置 8px（按钮宽/边距）、NestedSelect 搜索输入定位（`ns-search-open` 选择器探针取到页面隐藏处 `.vamis-switch__input`，非控件几何；控件实际输入框在 trigger 内）。
- 375px：Amis 移动 iframe 内容宽 365 vs Vamis 375（host 差 15.8px，且 Amis mobile 字阶 16/24 vs Vamis 14/21），因此目标盒整体按比例/宿主差偏移；Vamis 移动布局未崩、无水平溢出导致不可用，但 ConditionBuilder 在 375 仍横向溢出、InputCity 未切 Amis `CityArea` 移动 Picker、NestedSelect 未切 Amis `PopUp/Cascader` 移动形态、InputSignature 未按 Amis `embedMobile` 全屏（列为差异 / 未接）。
- 深色主题：`desktop-dark` / `mobile-dark` 均实跑 11 页；所有新增类走 Vamis token（`--input`/`--card`/`--text-color`/`--border`/`--colors-neutral-*` 等），深浅切换无结构差异；色值差为全局主题 token 既有差异（非本批新增），未新增 `.dark .vamis-xxx` 组件私有皮。`themeCss` / `wrapperCustomStyle` / JS `registerTheme` 归全局皮肤任务，本批不重复实现，也不因此标 80%+。

**真实交互（`interactions.mjs`，双站逐一；详见 `interactions.json` / `interactions.log`）**：
| # | 交互 | Amis 结果 | Vamis 结果 | 结论 |
|---|---|---|---|---|
| 1 | VerificationCode 输入 123 | `VC=123`，格值 `1,2,3,_,_,_` | 同 | 一致 |
| 2 | VerificationCode 退格 / 粘贴路径 | `VC=7`（输入第 3 格后 Backspace 同） | 同 | 一致（paste 走同 `commitText` 路径，单测覆盖分隔符/值） |
| 3 | NestedSelect 单选 hover + 选叶子 | 2 列展开，`B / B-1`，`NS=b-1`，关闭 | 同 | 一致（Vamis 父节点 onlyLeaf 也可点击展开，Amis 悬停展开；见差异表） |
| 4 | NestedSelect 多选 全选/取消 | `NS=a,b,c` → `NS=` | 同 | 一致（checkAll 整列/顶列） |
| 5 | NestedSelect searchable | 结果 `B / B-2`，选中 `NS=b-2` | 同 | 一致 |
| 6 | ConditionBuilder 改值 + 添加条件组 | 值 `left/op/right` 更新为 `newval`，children+1 嵌套组（Amis 带内部 id） | 同结构且无 id；嵌套组 `{conjunction:'and',children:[{left:{type:'field',field:''},op:'equal',right:''}]}` | 值语义一致（差异：Vamis 空规则显式带 left/op/right，Amis 仅 id） |
| 7 | ConditionBuilder formula 弹窗 | 打开到公式编辑器（CodeMirror/FuncList）、可取消 | 打开 textarea 公式编辑器（变量按钮/校验/取消） | 功能可用；UI/编辑器实现差异入表 |
| 8 | InputFormula 弹窗 | 修复 functions 形状后打开 CodeMirror 编辑器 | 打开 textarea + 变量/函数/运行/校验 | 功能可用；编辑器视觉差异入表 |
| 9 | InputExcel 上传 `.xlsx` 对象模式 | 已解析 sample.xlsx：`[{名称:vamis,网址:...,数量:2},{名称:百度,...}]` | 逐项相等（同 fixture） | 一致 |
| 10 | InputExcel 上传 `.xlsx` 数组 + allSheets | `Sheet1`/`Sheet2` 二维数组 | 同 | 一致 |
| 11 | InputCity 选择广东省 → 深圳市 | 值 `CITY="440300"`，三级 label 更新 | 同 | 一致 |
| 12 | LocationPicker clear | 地址清空、placeholder 显示、`LOC=""` | 同 | 一致 |
| 13 | MatrixCheckboxes 点单元格 + 列头全选 | cell: `[[true,false],[false,false]]`；列头点击后 `[[false,false],[false,false]]` | 同 | 一致（列头 partial 语义对齐） |
| 14 | InputSignature 拖动绘制 → 确认 → 清空 | `data:image/png;base64,...`；清空后 `SIG=` | 同（长度不同：Vamis 7926 vs Amis 8710） | 行为一致；笔迹/字节差异入表 |
| 15 | JsonSchema 键入 id/name | `{id:12,name:"Vamis"}` | 同 | 一致 |
| 16 | JsonSchemaEditor required + 添加属性 | required `["id","name"]`；空白新 key 不落入 properties | 同 | 一致 |

最终 `interactions.json` 全部 16 项双站 `pageErrors=[]`、无失败（NestedSelect mobile teardown 修正后重跑）。NestedSelect 单测级验证见 `heavy-input-batch-ui.test.ts`。

## 5. 与 Amis 的差异表

| # | 项 | Amis 6.13.0 实测 / 源码 | Vamis | 依据 / 归属 | 处理 |
|---|---|---|---|---|---|
| 1 | 宿主宽 / FormItem label / 移动字阶 | Amis 预览内容宽 764（桌面）/ 365（375 移动 iframe）、移动字号 16/24；Vamis 762 / 375、14/21 | 所有组件盒宽约 -2px、移动差约 15.8px | 现有文档壳与全局移动字阶（前序任务已记），非本批组件；所有宽差按此归一 | 记录；不据此改组件私有宽度 |
| 2 | 深色 token / focus glow | Amis dark 底 `rgb(7,13,20)` / 边 `rgb(70,83,106)`；Vamis dark 用自身 token 色阶与 focus glow | 结构/尺寸一致，颜色色值不同 | 全局主题任务（`themes.css`/`styles.css`），本批不重复 | 记录；不标 80%+ / 100% |
| 3 | NestedSelect 移动形态 | `NestedSelect.tsx:1080` 移动端走 `PopUp` + `Cascader` 滚轮 | 375px 仍桌面多列 `VamisOverlay` | 本批未接移动 PopUp；`VamisOverlay` 桌面已对齐 | 差异表；不虚标移动完整 |
| 4 | NestedSelect 父节点点击 | `handleOptionClick` 单选叶子逻辑：onlyLeaf 父节点点击 no-op、仅 hover 展开 | onlyLeaf 父节点点击也推进列（保持旧 Vamis cascader 测试/可用性）；单值/多选规则与 Amis 对齐 | Amis `NestedSelect.tsx:290-330`；Vamis 旧回归 `type-alias-registration-ui` / `combo-ui` 需点击父级展开 | 记录；行为增强不改变值语义 |
| 5 | NestedSelect `maxTagCount` / `overflowTagPopover` | Amis 文档属性 + ResultBox 折叠标签 | 未接（完整展示全部标签） | 本批未实现，TODO 已列 | 记缺口，不标完成 |
| 6 | ConditionBuilder 控件 UI / 日期显示 | Amis 用 `amis-ui/Select`、`DatePicker`、`FormulaPicker`（CodeMirror） | 原生 `<select>`、`<input type=date|time|datetime-local>`；公式弹窗 textarea；日期显示随浏览器 locale（en-US 显示 12/23/2026 vs Amis YYYY-MM-DD） | 本批为最低真实能力，非 Amis 原语；`ConditionBuilder` 值/操作符/组语义对齐 | 记差异；TODO 60%，不宣称像素对齐 |
| 7 | ConditionBuilder 空规则 node 与 id | Amis 新增空规则 `{id}`、组/规则均有 guid；无 `left/op/right` | Vamis 无 id；空规则 `{left:{type:'field',field:''},op:'equal',right:''}` | 对齐 Amis 文档值格式可缺失 id；空规则带显式字段以支持直接编辑 | 记录；行为/值语义兼容 |
| 8 | ConditionBuilder formula / 简单模式等 | Amis 支持 `source` 远程 fields、`showIf`/`formulaForIf`、drag、`selectMode`、`searchable`、simple 模式 | 未接 | 本批范围外，TODO 原因列明 | 记缺口 |
| 9 | InputFormula 输入高亮 / 编辑器 | Amis `FormulaInput` + CodeMirror 高亮变量/函数（截图 `A + B` 绿块）、Modal CodeMirror + FuncList | 纯文本 Input 值 `a + b`；textarea 弹窗（变量/函数插入、校验、运行预览） | `InputFormula.tsx` + `amis-ui/formula/*` | 记差异；功能可用，TODO 65% |
| 10 | InputExcel `.xls` | Amis `InputExcel.tsx:493-510` 动态 import `xlsx` 转 `.xlsx` 后 `exceljs` 解析 | 无 `xlsx` 依赖，`.xls` 显示明确不支持错误；`.xlsx` 解析/值对齐 | 外部依赖评估：不新增 SheetJS；`.xls` 非目标 | 写入 docs/差异表；TODO 70% |
| 11 | InputExcel `autoFill.api` / `parseImage` | Amis 支持 api 映射、worksheet images / imageDataURI | 非 api autoFill 已接；images 代码路径已写但未纳入实测、api autoFill 未接 | `InputExcel.tsx` 与仓库依赖（`exceljs` 已有） | 记缺口；解析主路径实测对齐 |
| 12 | InputCity 宽度 / 移动 Picker | Amis Select 自适应宽（可搜索 104px / 普通 84px），移动走 `CityArea` 滚轮 | Vamis 普通占位 84px 对齐，可搜索 84px（比 Amis -20px）；移动仍桌面三级 Select | `InputCity.tsx` + `CityArea.tsx` | 记差异；全量数据/值格式/事件动作对齐，TODO 70% |
| 13 | LocationPicker 地图 / 地址解析 | Amis 加载百度/高德 JS SDK（`ak`）做地图选点、地址搜索、逆地理；无 SDK/ak 无法真实工作 | 仅输入框壳/值/清空/事件/静态地址；无地图、无地址解析 | 外部依赖：无地图库、无用户 ak、离线环境；非目标不伪造 | 写入完成度 40% 与风险；请用户确认是否另立项带 SDK/ak |
| 14 | MatrixCheckboxes 表格度量 | Amis Table 自动布局：首列 350px、行高 th44/td49.5、Checkbox 外盒 24×21、td 字体 12/行高 18 | 首列 365px（+15）、行高 th43.5/td53.5、Checkbox 16×21、td 拉丁字体近似；值/勾选行为一致 | Amis `MatrixCheckboxes.tsx` + Table 原语；本批仅吸 padding/字重/行高 | 记差异；TODO 70% |
| 15 | InputSignature 笔迹算法 / 长度 / embed | `smooth-signature` 生成 dataURL 8566 chars | 自绘二次曲线 dataURL 7926 chars（Amis 约 8.7k）；确认/清空/撤销/颜色/按钮/Modal 行为一致 | 未引入外部 signature 库；Canvas API 自实现 | 记差异；TODO 65% |
| 16 | JsonSchema value 宽度 / 额外能力 | Amis Member value 566（删除按钮在其外），无 enum 分支 | Vamis value 区 584（含删除钮），enum 为附加能力；其余递归/required/键编辑/数组/折叠对齐 | `json-schema/Item.tsx`（无 enum）与 `Object.tsx` | 记差异；TODO 60% |
| 17 | JsonSchemaEditor 高度 / 高级能力 | Amis `add` 按钮行高 22、root 高 101；支持 `enableAdvancedSetting` 弹窗、mini 模式 | Vamis root 高 133（含尺寸/行高差 8px）、无高级设置/迷你模式；核心结构化编辑值一致 | `schema-editor/*` 源码；本批最低真实能力 | 记差异；TODO 55% |
| 18 | InputVerificationCode 颜色 / 发送校验 | Amis input 文字色纯黑 `rgb(0,0,0)`；无发送按钮/校验 API | 文字色 Vamis `--text-color`（rgb 21,27,38）；无发送按钮（与 Amis 一致，不伪造） | `VerificationCode.tsx` + 文档 | 记全局颜色差；发送/校验列为非目标说明 |
| 19 | `themeCss` / `wrapperCustomStyle` / `registerTheme` | Amis 各组件支持 themeCss（本批 UI 以外） | 归全局皮肤任务，本批不重复实现 | AGENTS + 全局皮肤任务边界 | 不据此标 80%+ / 100%；固定 4 配置截图已留 |

## 6. 结论与进度

- 11 项全部从占位/精简进入**可交互真实能力**：数据写入/事件/动作/主要文档属性可运行，双站行为脚本 16/16 对齐或记录差异；NestedSelect / ConditionBuilder / InputFormula / InputExcel / InputCity / MatrixCheckboxes / InputSignature / JsonSchema / JsonSchemaEditor / InputVerificationCode 的 TODO 行、设计文档与 website 文档已同步（见 §1 百分比，均未虚抬到 80%+）。
- 明确非目标：LocationPicker 真实地图/地址解析（外部地图 SDK/ak）、InputExcel `.xls`（SheetJS 依赖）、InputVerificationCode 的发送验证码/校验 API（Amis 6.13 源码无字段）；已在 `website` 与设计文档「与 Amis 的差异」写明。
- 剩余验收风险：桌面像素级未全量 0px（ConditionBuilder 原生控件、Matrix 选框度量、JsonSchema/Editor 少量行高）、375px Amis 移动专用 Picker/PopUp 与字阶差、InputFormula/ConditionBuilder 编辑器非 CodeMirror、LocationPicker/Excel `.xls` 外部依赖；请用户按优先级确认是否另立地图/Excel legacy/移动 PopUp 项。
- 本地 commit：见执行报告 / 看板评论（仅提交本任务改动，不推送远端）。
