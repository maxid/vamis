# InputExcel Excel 解析 · `input-excel` 设计

> 状态：**进行中 80%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/form/input-excel) · Amis：`/zh-CN/components/form/input-excel`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

InputExcel 对齐 Amis 6.13.0 `InputExcel.tsx`：前端通过已安装 `exceljs` 真实解析 `.xlsx`（按需动态 import），支持对象数组 / 二维数组（`parseMode`）、多工作表（`allSheets`，跳过 hidden）、`includeEmpty`、`plainText`（富文本/公式/超链接/错误值转换）、`parseImage` / `imageDataURI`（单文件结果 `{data, images}`、多工作表每 sheet `images`、data URI 或裸 base64）、多文件 `multiple` / `maxLength`（多文件输出 `{fileName, data}` 列表、删除项重算、按剩余槽位截断）、`autoFill`（`${filename}` 与共享表单 `autoFill.api` 管线）、`change` 事件与 clear/reset/setValue；单文件 dropzone 与多文件列表盒模型对齐 Amis（dropzone 85 高、列表项 29 高、fill-8 背景、列表 66 高 / root 167）。配套 core `evalExpression` 补纯 JS `data.xxx` 兼容入口，使文档 `input-table visibleOn: "data.excel"` 联动示例生效；SDK compare 桌面/移动 **11/11**，TODO **80%**；剩余为可数差异（§6）。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **`.xlsx` 主路径**：动态 import `exceljs`，真实读取工作簿；对象模式首行作键、`parseMode:array` 保留行数组；`allSheets` 输出 `[{sheetName, data, images?}]` 并跳过 `state === 'hidden'` 的 sheet。
2. **`parseImage` 值形态**：单文件非 allSheets 时 Amis `file.data` 为 `{ data: rows, images: string[] }`，必须整对象写值（不能只写 rows）；`imageDataURI !== false` 时加 `data:image/<ext>;base64,` 前缀，`false` 时裸 base64；allSheets 时图片挂在对应 sheet 对象；`multiple` 时 `{fileName, data: sheets}` 内保留 images。
3. **多文件**：`multiple:true` 追加；`maxLength>0` 时只取剩余槽位（`remainingSlots`）并禁用超限选择；输出数组每项 `{fileName, data:[{sheetName, data, images?}]}`；删除列表项后写值重算（无 parsed 文件写 undefined）。
4. **事件/动作**：`change` 在解析完成/删除/无有效文件时派发（payload value + `[name]`，preventDefault 阻止写回与 autoFill）；clear 写空串、reset 写 resetValue 或初始值（不派发 change，与 Amis 一致）；setValue 直接写值（`doAction` 走共享动作入口）。`setData` 直写不派 change。外部值清空时清空文件列表。
5. **autoFill**：非 api 映射由 InputExcel 本地按 `filename`（单文件）或 `items/currentFile`（多文件）解析后批量写字段；`autoFill` 含 `api` 时本地跳过，由 Form/FormItem 共享 `scheduleAutoFill` / `runAutoFillRequest` 管线跟随值变化拉取并 `fillMapping` 写回（2026-12-29 单测确认）。
6. **安全/边界**：拒绝非 `.xlsx/.xls` 后缀与 `.xls`（需 SheetJS 依赖，不引入）；解析失败捕获 message 写错误状态；文件对象不写 DOM/日志；不直接 fetch（动作/请求走 core 管线）。无 `<style>`、样式归 `styles.css`。

### 1.2 边界用例

- 空文件 / 取消选择 / 非 Excel 后缀 / `.xls` / 损坏 xlsx / 解析中
- 对象/数组模式、全 sheet 含 hidden、空单元格 includeEmpty true/false
- plainText true/false：富文本、公式 result、超链接（含 mailto 去前缀）、错误值
- parseImage true + imageDataURI true/false；allSheets + parseImage；multiple + parseImage
- multiple 多选超 maxLength / 删除项 / 重选替换单文件
- autoFill `${filename}` / autoFill.api + fillMapping；change preventDefault；clear/reset/setValue；disabled/readOnly；窄屏/深色

### 1.3 优先级

1. `.xlsx` 真实解析与值形态（完成）
2. 多文件 / 图片 / 富文本 / 空单元格（完成）
3. 事件/动作/autoFill 管线（完成）
4. UI 盒模型对齐与 compare 探针（完成）
5. `.xls` 依赖/上传扩展（非目标，明确报错）

## 2. 复杂度

- 等级：**XL 特重**（Amis `InputExcel.tsx` 975 行；Vamis `InputExcel.vue` 约 470 行 + core 表达式 `data` 别名兼容 + styles.css `.vamis-excel-control*` 约 110 行）
- 依赖：`FormItem`、`DataMapping`、`exceljs`（动态 import）、`@maxid-open/vamis-core` 表达式/动作/事件、`VamisIcon`
- 风险：ExcelJS 数值/富文本/公式/超链接对象差异；图片 base64 体积；多文件结构易与 Amis 偏移；隐藏 sheet 过滤；core `data.xxx` 兼容不能影响 `${data.xxx}` 公式域语义

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'input-excel'`
- Amis 渲染器：`packages/amis/src/renderers/Form/InputExcel.tsx`（`ExcelControl extends React.PureComponent`）
- 在线文档：[Vamis `/components/form/input-excel`](/components/form/input-excel)

### 3.2 核心属性（目标/现状）

| 属性 | 语义 | 现状 |
|---|---|---|
| `parseMode` | `'object'`（默认）/ `'array'` | 已接（含 plainText 转换） |
| `allSheets` | 解析所有可见 sheet，结果带 `sheetName/data/images?` | 已接（hidden 跳过，双站一致） |
| `includeEmpty` | 对象模式为表头补空串 | 已接（true/false 双站一致） |
| `plainText` | true 纯文本（富文本拼接/公式 result/超链接/mailto 去前缀/错误空串），false 原始对象 | 已接（rich.xlsx 双站一致） |
| `parseImage` | 解析工作表图片 | 已接（单文件 `{data,images}`、allSheets 每 sheet、multiple 保留） |
| `imageDataURI` | 图片 data URI 前缀（默认 true） | 已接（false 裸 base64） |
| `multiple` / `maxLength` | 多文件追加与上限 | 已接（按剩余槽位截断、输出 `{fileName,data}`、删除重算） |
| `autoFill` | 解析后自动填充字段（`${filename}` 等）；`autoFill.api` 走共享表单管线 | 已接（单测覆盖 filename 与 api） |
| `placeholder` | dropzone 占位 | 已接（FormItem 属性 + 默认文案） |
| `accept` / `fileField` | 非消费/非本地解析字段 | 未接（meta NON_PROPERTY 说明；固定 `.xlsx,.xls`） |

### 3.3 事件/动作

- 事件：`change`（解析完成/删除/清空时派发；payload value + `[name]`；`preventDefault` 阻止写回与 autoFill）；宿主 click/mouseenter/mouseleave 由外层 `.vamis-node` 派发。
- 动作：`clear`（清空文件列表并写 `''`，不派 change）、`reset`（清空文件列表并写 `resetValue` 或初始值，不派 change）、`setValue`（写 `args.value/action.value`）；`doAction` 走共享动作入口，`setData` 直写不派 change。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`InputExcel.vue`](../../../../packages/vamis/src/renderers/form/InputExcel.vue) | dropzone/多文件列表 UI、文件输入与拖拽、ExcelJS 动态加载与解析（readWorksheet / readImages / parseWorkbook）、值形态与 multiple 列表、autoFill、change/动作/makeApi |
| [`InputExcel.meta.ts`](../../../../packages/vamis/src/renderers/form/InputExcel.meta.ts) | 契约属性（value/resetValue/allSheets/parseMode/includeEmpty/plainText/parseImage/imageDataURI/maxLength/multiple + FormItem 片段）、事件、动作、NON_PROPERTY |
| [`InputExcel.locale.ts`](../../../../packages/vamis/src/renderers/form/InputExcel.locale.ts) | 运行时文案（placeholder/parsed/parsing/parseError/unsupportedType/xlsUnsupported/dragDrop）与契约词条 |
| [`expr.ts`](../../../../packages/vamis-core/src/expr.ts) | `evalExpression`：裸表达式保留 Amis 纯 JS `data.xxx` 兼容入口（`visibleOn: "data.excel"`），`${...}` 公式仍用原数据域 |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | `.vamis-excel-control*`：dropzone（2px 虚线、padding 16、fill-10、85 高）、多文件列表（margin-top 16、项 padding 4×8、fill-8、无边框圆角、高 29）、清空按钮/进度/错误态 |

### 4.2 值/数据流

```text
选择/拖拽文件 → handleFiles（单文件替换 / 多文件按 maxLength 截断追加）
→ processExcelFile：后缀校验（非 xlsx/xls 报错；.xls 报不支持）→ arrayBuffer → import('exceljs') → workbook.xlsx.load
→ parseWorkbook：
   allSheets ? [{sheetName, data: readWorksheet(), images?: readImages()}...可见sheet]
             : parseImage ? {data: rows, images} : rows
→ currentFormValue：
   multiple ? parsed.map({fileName, data:[{sheetName, data, images?}]})
            : allSheets ? (Array→值 / 包成数组) : file.data（parseImage 时保留 {data, images}）
→ emitEvent('change', next) → prevended? 停止 : fieldApi.setValue(name, next) → syncAutoFill()
→ 多文件列表（项 .vamis-excel-control__item-info + 清空按钮 + pending/error 进度）
```

- `syncAutoFill`：无 `api` 时按 `filename`（单文件）或 `items/currentFile`（多文件）`dataMapping` 后逐字段写值；含 `api` 时跳过，由 Form `scheduleAutoFill`（250ms debounce）→ `runAutoFillRequest` 拉取并按 `fillMapping` 批量写值。
- core `evalExpression`：裸表达式上下文注入 `data` 自引用（若字段未占用 `data` 键），`${...}` 仍走 `formulaData`（`this` + 字段），保持既有 `formula.test.ts` 语义。

## 5. 样式与边界

- 单文件：`.vamis-excel-control__dropzone` 占位/已解析 `已解析 {{filename}}`/错误文案单行或换行自然高度（桌面 85）。
- 多文件：dropzone（85 高，`is-active` 拖拽态、`is-disabled`/maxLength 态）+ `<ul>` margin-top 16；列表项 `.vamis-excel-control__item-info` 高 29（padding 4×8 + 21 行高，无边框圆角，`--colors-neutral-fill-8`），左侧 16px 文件图标 + margin-right 8 + 文件名 ellipsis + 清空按钮；错误态背景 danger mix；列表总高两文件 66；pending/error 进度块 `--fontSizeSm`。
- 移动端：跟随移动表单值区宽度（Vamis 223.9 vs Amis 180.7 宿主差）与全局移动字阶；无特殊弹层。
- 深色：dropzone/列表项/图标/文字走 `themes.css` Vamis 深色 token（Amis 深色 `rgb(21,28,38)`/`rgb(92,96,102)` vs Vamis `rgb(32,43,58)`/`rgb(70,83,106)`）。

## 6. 当前状态与缺口

- 已接：文档属性表全部解析开关（parseMode/allSheets/includeEmpty/plainText/parseImage/imageDataURI/multiple/maxLength/autoFill/placeholder）+ change + clear/reset/setValue；dropzone/列表盒模型；文档 input-table 联动（core data.xxx）。
- 已核：桌面 11 个文档示例逐章双站一致（含 input-table 2 行联动、图片、富文本、多文件、autoFill 4 字段、clear/reset/setValue）；注入 10 组场景值逐项相等（basic/arrayAll/plainTrue/plainFalse/img/imgRaw/multi/auto/emptyIncl/emptyExcl）；深色 0 error；375 移动上传流程与文本一致、盒模型全宽一致；SDK compare 桌面 **11/11**、移动 **11/11**；`input-excel-enhancements-ui.test.ts` 4 条 + core formula 1 条 + 既有 b-upload contract 2 + heavy batch 既有全过；SDK 全量 271 文件 1666 测试通过；`pnpm typecheck` 0；`contract:plan:check` 通过（无契约变更）。
- 可数差异：① `.xls` 未引入 SheetJS 依赖，明确报「.xls 暂不支持（需要 xlsx 转换库）」；② 单文件无效/解析失败 Vamis 显示明确错误文案，Amis 静默保持占位；③ 多文件列表项 Vamis 保留 16px 文件 SVG 图标（文本起点右移 16px），Amis 文档图标字体 0 宽；④ 多文件错误态 Vamis 显示错误进度块，Amis 仅 tooltip；⑤ `maxLength` tooltip 未接；⑥ 移动端宽度随 Vamis 移动表单值区（223.9 vs 180.7）与全局字阶；⑦ 深色 token；⑧ `themeCss`/`wrapperCustomStyle` 未接。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-input-excel-completion-verify.md)。

## 7. 验收计划与完成度

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（11 个文档示例）
- [x] Vamis InputExcel / ExcelJS 解析 / core 表达式 / 共享 autoFill 管线已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（parseMode/allSheets/includeEmpty/plainText/parseImage/imageDataURI/multiple/maxLength/autoFill）
- [x] 事件 / 动作逐项核对（change/prevented + clear/reset/setValue）
- [x] 边界用例逐项核对（隐藏 sheet、空单元格、富文本/公式/超链接/错误、图片 URI/裸 base64、maxLength 截断、删除、autoFill.api）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（新增 SDK 4 + core 1 + 既有 b-upload contract 2 + heavy 既有）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page input-excel` 桌面 11/11
- [x] `pnpm compare --page input-excel --mobile` 移动 11/11
- [x] 深色 / 375px 窄屏

### 验收重点

- 单文件 `parseImage` 值 `{data, images}` 与 `imageDataURI:false` / allSheets images
- 多文件 `maxLength` 截断、`{fileName,data}` 结构与删除重算
- `plainText:false` 原始对象、`includeEmpty:false`、hidden sheet 跳过
- `autoFill` `${filename}` 与共享 `autoFill.api`；文档 input-table `visibleOn: "data.excel"`
- 多文件列表盒模型与 compare 探针 action 示例

## 8. 后续

1. 保持 80%；如后续引入 SheetJS `xlsx` 依赖再补 `.xls` 转换；`maxLength` tooltip 可按需补共享 Tooltip。
2. 反馈/错误态可评估对齐 Amis 单文件静默策略或保留更明确的错误文案（现保留明确报错并在差异表记录）。
3. 深色 token / 移动宿主宽度随全局主题与移动表单演进回补。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：状态 20%→70%。通过已安装 `exceljs` 真实解析 `.xlsx`：对象/二维数组、`allSheets`、`includeEmpty`、`plainText`、`parseImage`/`imageDataURI` 代码路径、`multiple`/`maxLength`、非 api `autoFill`、change 与 clear/reset/setValue；dropzone UI 对齐 Amis，见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-heavy-input-todo-verify.md)。
> 2026-12-29 收口批：70%→80%（修单文件 parseImage `{data,images}`、真实图片/富文本/多文件/空单元格回归、多文件列表盒模型对齐、core 裸 `data.xxx` 表达式入口、autoFill.api 验证、compare 探针补 input-excel，见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-input-excel-completion-verify.md)）。
