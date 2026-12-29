# InputExcel parseImage / 多文件列表 / 文档联动 80% 收口验证规格

> 日期：2026-12-29 · 类型：`input-excel`（含 core `evalExpression` 裸 `data.xxx` 兼容入口；接续 [2026-12-23 重型输入批](./2026-12-23-heavy-input-todo-verify.md) 的 70% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/InputExcel.tsx`、`amis-ui/scss/components/form/_excel.scss`、文档 `input-excel.md`）
> Vamis：`http://127.0.0.1:5173/components/form/input-excel`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/input-excel`
> 证据目录：`.gstack/input-excel-completion-verify-2026-12-29/`（`fixtures/` / `core-report.json` / `doc-desktop-report.json` / `mobile-report.json` / `dark-report.json` / 双站截图 / compare 日志，gitignored）

## 1. 本批实现

### 1.1 单文件 `parseImage` 值形态修复
- `InputExcel.vue` `currentFormValue`：单文件非 `allSheets` 直接返回 `file.data`（`parseWorkbook` 在 `parseImage:true` 时构造 `{ data: rows, images: string[] }`）；原实现只返回 `file.data.data` 丢失 `images`，且与 Amis `updateFormValue` / 实测 `{data, images}` 不一致。`allSheets` 仍返回 `[{ sheetName, data, images? }]`，`multiple` 仍返回 `[{ fileName, data: [{ sheetName, data, images? }] }]`。
- `imageDataURI === false` 时 images 为裸 base64；默认加 `data:image/<extension>;base64,` 前缀；allSheets 每可见 sheet 写 `images`；hidden sheet 跳过。

### 1.2 多文件列表盒模型对齐
- `styles.css` `.vamis-excel-control__item-info`：移除 1px 边框与圆角，背景改 `--colors-neutral-fill-8`，行高 21 + padding 4×8 → 项高 **29**（原 31）；列表两文件高 **66**、root 高 **167** 与 Amis 一致；invalid 态改 danger mix 背景。
- 保留 Vamis 16px 文件 SVG 图标（Amis 文档 `file-excel` 图标字体未加载为 0 宽，文本起点差 16px，见 §5）。

### 1.3 core 表达式：裸 `data.xxx` 兼容入口
- `packages/vamis-core/src/expr.ts` `evalExpression`：未包 `${...}` 的纯 JS 表达式（如 `visibleOn: "data.excel"`）在数据域未占用 `data` 键时注入 `data` 自引用（对齐 Amis JS `with(data)` 的 `data.xxx` 写法）；包 `${...}` 的公式保持原数据域，`${data.xxx}` 语义不变（既有 `formula.test.ts` 守卫继续通过，含 `typeof` 不解析为 JS 一元运算符）。
- 效果：文档「基本使用 + input-table 二次编辑」`visibleOn: "data.excel"` 上传后 input-table 正常出现（原 Vamis 不渲染，Amis 2 行，Vamis 0 行 → 现两站均 2 行、表格高 154）。

### 1.4 compare 探针
- `packages/vamis-sdk/embed-case.html`：`findNodeEl` 对 `input-excel` 增加 FormItem 外壳 `[data-amis-name]` / `[data-name]` 定位；`readNodeValue` 取表单域或 schemaValue，不再把 label + dropzone 占位文本当值。修复 clear/reset/setValue 示例带 `id` 时 Amis 误报 rendered/value（8/11 → **11/11**）。
- 无契约 meta 变更（属性/事件/动作已覆盖），`pnpm contract:plan:check` 仍通过（4842P/54S/671E）。

## 2. 自动化回归

- 新增 `packages/vamis-sdk/__tests__/input-excel-enhancements-ui.test.ts` **4/4**：
  1. 真实图片 xlsx（ExcelJS 内嵌 1×1 PNG）：单文件 `parseImage` 值 `{data:[{名称:'图1',说明:'示例'}], images:['data:image/png;base64,...']}`；`imageDataURI:false` 值 images 为裸 base64；`allSheets:true + parseImage` 值 `[{sheetName:'Sheet1',data,images}]`；
  2. 多文件 `multiple:true, maxLength:2, allSheets:true` 上传 3 个文件：只解析前 2 个，值为 `[{fileName:'basic.xlsx',data:[Sheet1/Sheet2]},{fileName:'second.xlsx',...}]`，DOM 列表 2 项；点击首项清除 → 值剩 1 项且列表 1 项；
  3. `autoFill:{operator:'vamis',fileName:'${filename}'}` + `rich.xlsx`：`plainText` 默认富文本拼「斜体文本」、公式 result 7、超链接完整 URL、错误值 `''`、数字 42，并写填 `operator/fileName`；`includeEmpty` true/false 对空单元格结果分别为 `{A:1,B:'',C:3}` 与 `{A:1,C:3}`；
  4. `autoFill.api + fillMapping` 经 Form 共享 `scheduleAutoFill` 管线拉取并写回 `operator:'api-vamis'`。
- 新增 core `formula.test.ts` 1 条：裸 `data.excel` / `data.count > 1` / `isVisible({visibleOn:'data.excel'})` / `this.count > 1` 为真，`data.excel` 缺失为假；既有 `${data.xxx}` 公式域与 `typeof` 守卫仍通过。
- 既有 `b-upload-runtime-contract.test.ts` input-excel 2 条、`b-upload-runtime-i18n.test.ts` input-excel 文案断言、`heavy-input-batch-ui.test.ts` markup 断言、`display-lowcoverage-ui.test.ts` Property visibleOn（测试从旧「隐藏 x」改为 Amis 语义「显示 x」）全过。
- **SDK 全量**：`pnpm --filter @maxid-open/vamis-sdk test` → **271 文件 1666 测试全过**；`pnpm typecheck` **0**；`pnpm contract:plan:check`、`editor-i18n-guard`、`git diff --check` 通过。

## 3. 桌面 11 个文档示例双站逐章（1350×1000 浅色）

`doc-desktop-report.json` 记录两站每例初始/上传后/点击后的几何、文本、调试值摘要；两站 `pageErrors: []`、`count: 11`。

| 章节 / 示例（序号） | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本使用对象模式（0） | dropzone 738×85、占位「拖拽 Excel 到这，或点击上传」；上传 basic.xlsx → `已解析 basic.xlsx`、调试 `{1 item "excel":[...]2 items}` | dropzone 736×85（宿主宽差 2px）；文本/调试语义一致 | 一致 |
| 基本使用 + input-table 二次编辑（1） | 上传 basic.xlsx → dropzone 85、`已解析 basic.xlsx`、input-table 出现表头 名称/网址 + **2 行**、表高 154 | 同（本批修 core `data.excel` 后出现同表头 + **2 行**、表高 154） | 一致 |
| 二维数组模式（2） | 上传 → 调试 `{excel:[...]3 items}`（表头行 + 2 数据行） | 同 | 一致 |
| 解析多个 sheet（3） | 上传 → 调试 `{excel:[...]2 items}`（Sheet1 + Sheet2，hidden 跳过） | 同 | 一致 |
| 解析多个文件（4） | 上传 basic + second → root **167**、列表 2 项各 **高 29**（y626.8/663.8 gap 8）、fill-8 方角 | root **167**、列表 2 项各 **高 29**（y662/699 gap 8）、fill-8 方角 | 一致（图标差见 §5） |
| 解析图片（5） | 上传 image.xlsx → 调试 `{excel:{...}2 items}`（`{data,images}`） | 同（本批修值形态） | 一致 |
| 富文本模式 `plainText:false`（6） | 上传 rich.xlsx → 调试 `{excel:[...]1 item}`；值含 richText/formula/hyperlink/error 对象 | 同（注入场景逐项相等） | 一致 |
| 解析文件名称 autoFill（7） | 上传 basic → 调试 4 项：`operator:"amis"`、`time`、`fileName:"basic.xlsx"`、`excel` | 4 项：`operator:"vamis"`（文档品牌）、`time`、`fileName:"basic.xlsx"`、`excel` | 一致（品牌值按站点） |
| clear（8） | 初始空；点清空 → 调试 `{excel:""}`、dropzone 占位 | 同 | 一致 |
| reset（9） | 初始 `[{ID:"1",NAME:"vamis"}]`；点重置保持 1 项、dropzone 占位 | 同 | 一致 |
| setValue（10） | 初始空；点赋值 → 调试 1 项、dropzone 占位 | 同 | 一致 |

### 3.1 注入场景值（同 schema 双站逐项相等）

`core-report.json` / `core-scenarios.out`：两站同样注入 10 个 `input-excel` 表单并上传同一 fixtures，解析值 `JSON.stringify` 全等（`errors: []`）：

| 场景 | 共同结果（摘要） |
|---|---|
| basic 对象模式 + hidden sheet | `[{"名称":"vamis",...},{"名称":"百度",...}]`（Sheet1；Sheet2/隐藏 sheet 不混入） |
| array + allSheets | `[{"sheetName":"Sheet1","data":[["名称","网址","数量"],...]},{"sheetName":"Sheet2","data":[["键","值"],...]}]` |
| plainText:false（rich.xlsx） | `[{"富文本":{"richText":[...]},"公式":{"formula":"1+6","result":7},"链接":{text,hyperlink,tooltip},"错误":{"error":"#N/A"},"数字":42}]` |
| plainText:true（rich.xlsx） | `[{"富文本":"斜体文本","公式":7,"链接":"https://www.mylink.com","错误":"","数字":42}]` |
| parseImage default | `{"data":[{"名称":"图1","说明":"示例"}],"images":["data:image/png;base64,iVBOR..."]}` |
| parseImage + imageDataURI:false | `{"data":[...],"images":["iVBOR..."]}`（无前缀裸 base64） |
| multiple + allSheets（2 文件） | `[{"fileName":"basic.xlsx","data":[{sheetName:"Sheet1",...},{sheetName:"Sheet2",...}]},{"fileName":"second.xlsx","data":[{sheetName:"SheetA",...}]}]` |
| autoFill（对照 excel 值） | 同 basic 值（另见文档调试 4 项含 `fileName:"basic.xlsx"`） |
| includeEmpty true（empty.xlsx） | `[{"A":1,"B":"","C":3},{"A":2,"B":"","C":""}]` |
| includeEmpty false | `[{"A":1,"C":3},{"A":2}]` |

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面（多文件示例）**：两站 0 pageerror；root 738/736×**167**、dropzone 85、列表项 **29**；Amis dropzone bg `rgb(21,28,38)` / border `rgb(92,96,102)` / 文本 `rgb(184,187,191)`，Vamis `rgb(32,43,58)` / `rgb(70,83,106)` / `rgb(120,133,149)`；列表项背景 Amis `rgb(92,96,102)` / Vamis `rgb(70,83,106)`，文字 `rgb(255,255,255)` vs `rgb(247,248,250)`（Vamis 深色 token 差）。
- **375 移动基础流程**：
  - 上传 basic.xlsx 前：Amis root 180.7×116（手机表单值区窄，占位两行）、Vamis 223.9×85（宿主宽度大，占位单行）；上传后 Amis 180.7×92、Vamis 223.9×85，文本均 `已解析 basic.xlsx`；两站 0 error/0 横向溢出。
  - 宽度差来自 Vamis 移动表单值区（与 nested-select / transfer-picker 同源的宿主差）；文字/状态/交互一致；移动多文件列表复用同一 CSS（375 全宽）。
- **SDK 对照（批次档）**：`pnpm sdk:build` 后
  - `pnpm compare --page input-excel` → **11/11 · pass 11 · fail 0 · p0-fail 0**
  - `pnpm compare --page input-excel --mobile` → **11/11 · pass 11 · fail 0 · p0-fail 0**
  - 注：`docs/superpowers/specs/2026-10-24-sdk-compare-report.md` 为每次对照自动覆盖的生成报告（末次为 input-excel 移动 11/11）。

## 5. 与 Amis 的差异 / 残余（可数）

1. **`.xls` 旧格式**：需要 SheetJS `xlsx` 转换库，当前仓库未引入；Vamis 仅支持 `.xlsx`，`.xls` 显示明确错误「.xls 暂不支持（需要 xlsx 转换库）」（Amis 动态 import `xlsx` 转 `.xlsx` 再交 `exceljs`）。
2. **错误态文案**：单文件无效后缀/解析失败 Vamis 在 dropzone 显示明确错误文案；Amis 单文件视图仅区分 parsed/placeholder，错误静默保持占位。
3. **多文件列表项图标**：Vamis 显示 16px 文件 SVG 图标（文本起点相对项左 +32px），Amis 文档 `file-excel` 图标字体未加载（0 宽，文本起点 +16px）；项高 29 / 列表高 66 / root 167 / 背景 fill-8 / 方角一致。
4. **多文件错误态**：Vamis 在列表项下渲染错误进度块（`vamis-excel-control__progress`），Amis 仅通过 TooltipWrapper 显示错误 tooltip；`maxLength` 超限提示 tooltip 未接。
5. **移动宿主宽度**：Vamis 移动表单值区 223.9 vs Amis 180.7（同 nested-select/transfer-picker），导致占位换行行数与高度差（116 vs 85）；组件自身 100% 填充。
6. **深色 token**：dropzone/列表项背景与边框走 Vamis 深色主题变量（`rgb(32,43,58)` / `rgb(70,83,106)` vs Amis `rgb(21,28,38)` / `rgb(92,96,102)`）。
7. **非文档/扩展**：`accept` / `fileField` 不读取（meta 说明）；`themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道未接；JSON 过滤输出 `|json` 紧凑 vs Amis 带空格（全局 filter 差异）。

## 6. 结论与进度

- `input-excel` **70% → 80%**：11 个文档示例/事件/动作双站逐章一致（含 input-table 联动、富文本/公式/超链接/错误值、图片、多文件 maxLength）；10 组注入场景值逐项相等；深色/375 移动流程与主要几何对齐；SDK compare 桌面/移动 **11/11**；新增 4 条 SDK 回归 + 1 条 core 回归，SDK 全量 271 文件 1666 测试通过。剩余为可数差异，不宣称 100%。
- 同步：TODO `input-excel` 70→80；全表 ≥80 **144→145**、数据输入 ≥80 **64→65**；全表均值 **85.9%→86.0%**（85.96）、数据输入均值 85.25→85.39%。
