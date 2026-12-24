# Vamis × Amis 组件文档示例 Markdown 源文件 schema 差异定位分析

> 日期：2026-12-24  
> 分析脚本：`website/scripts/analyze-example-schema-source.mjs`（只读源 Markdown；不修改 schema/源码）  
> 口径：直接比较 Markdown 源文件 ```schema 围栏解析后的 schema 内容；不套用站点预览 scope 包装，scope 属性差异仅作附注。

## 1. 分析口径（脚本如何核对）

- **数据来源**：本地 Markdown 源文件 `website/src/components/**/*.md` 与 `../amis/docs/zh-CN/components/**/*.md`；**不调用站点 API、DOM 或预览包装逻辑**。
- **比较对象**：` ```schema ` 围栏原文解析后的对象（Vamis 按 YAML 1.2 Core / 严格 JSON；Amis 按 Play.jsx 语义：先剥离 `raw:` 前缀，JSON5/JS 字面量）。
- **不套 scope 包装**：站点预览自动生成的 `{type:"page", body:...}` / 表单模板只是预览壳，不是围栏里写的 schema；`scope="body"` 等属性差异只在附注中记录，不产生 `body.type` 等伪字段差异。
- **位置**：每条差异给出源文件路径、标题行号、schema 围栏起止行号、章节标题锚点。
- **比较**：品牌字眼与链接/CDN 地址差异均忽略（不参与差异计数，也不列入待对齐）；链接例：Amis `http://www.baidu.com` / Vamis `https://example.com/vamis` 忽略。
- **CDN 口径**：Amis 源里的百度 CDN 链接可保留，不要求为对齐而改动；因百度链接可能随时间失效，后续可另行迁移到自有链接（不属于本次 schema 对齐验收）。

## 2. 统计

- 组件文档：Vamis **155** 个有示例页 / **1805** 个示例；Amis 路由 **151** 个有示例页 / **1697** 个示例。
- 当前筛选输出：待对齐（存在其他差异）**23** 行；Vamis 能力优化（保留）**1** 行；已忽略的品牌/链接/CDN 差异 **136** 行；一致 **1537** 行；Vamis 独有 **123** 行（不列入待对齐）。
- 全量（未筛选）：配对 **1682**，一致 **1537**，已忽略的品牌/链接/CDN 差异 **136**，Vamis 能力优化（保留）**1**，待对齐/其他差异（配对 + 单侧）**146**（其中配对内 8、Vamis 独有 123、Amis 独有 15）。
- 围栏 scope 属性不同的行 **27**（仅作附注，不影响 schema 内容比较）。
- 待对齐行配套代码判断：**需配套组件代码 20** 行；**待确认 2** 行；**仅改 schema 无需代码 1** 行。
- 能力扫描辅助（基于 Vamis 源码能力目录 TYPE_CATALOGS：164 个 type / 1429 属性 / 92 事件 / 67 动作）：待对齐行 **15** 行命中属性/事件/行为（动作），**12** 处属性/事件未在目录声明（自动标“待确认/需核对”）。
- 待对齐差异条目：值不同 8；仅 Amis 有 16；仅 Vamis 有 14。（已忽略品牌/链接/CDN 差异 224 条，不计入统计与验收。）
- 解析异常：
  - avatar.md › 图片加载失败后，通过 onError 控制是否进行 text、icon 置换：Amis 严格解析 — <code>Unexpected token ')'</code>

## 3. 待对齐差异定位与内容（存在其他差异 + Amis 独有）

> 每行给出可直接修改的 Vamis 源文件/行号与对照 Amis 源文件/行号；差异内容只列品牌/链接/CDN 之外的待对齐字段。链接与 CDN 差异一律忽略，不列入本表。

| 分类 / 组件 | 示例名称 | Vamis 源位置 | Amis 源位置 | 结论 | 配套代码判断 | 能力扫描（属性/事件/行为） | 差异内容（Amis ↔ Vamis） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 功能 / Action 行为按钮 | 弹框 > 弹框结合 reload 刷新下拉框的例子 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/action.md:534-569`<br>标题 L530：弹框 > 弹框结合 reload 刷新下拉框的例子<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>Dialog 动作的 reload 尚未接入（packages/vamis-core/src/actions/run.ts 的 dialog 分支不读取 action.reload，overlay 确认后也不触发 scoped.reload）；弹框保存后刷新下拉框需组件代码补齐 | action.dialog 动作：支持 | Vamis 同页无对应示例（Vamis 缺失） |
| 数据输入 / Select 下拉框 | 支持搜索 | `website/src/components/form/select.md:434-456`<br>标题 L428：支持搜索<br>scope 属性：body | `../amis/docs/zh-CN/components/form/select.md:539-596`<br>标题 L537：支持搜索<br>scope 属性：body | 存在其他差异 | 需要<br>Select 尚未实现 sortable 拖拽排序（packages/vamis/src/renderers/form/Select.vue 无 sortable，Transfer/Table/InputTable 才有） | select.selectMode 属性：支持<br>select.sortable 属性：未在能力目录声明 | 仅 Amis 有 <code>body[0].selectMode</code> = <code>"chained"</code><br>仅 Amis 有 <code>body[0].sortable</code> = <code>true</code><br>值不同 <code>body[0].options[0].label</code>：Amis = <code>"法师"</code>；Vamis = <code>"诸葛亮"</code><br>仅 Amis 有 <code>body[0].options[0].children</code> = <code>[{"label":"诸葛亮","value":"zhugeliang"}]</code><br>仅 Vamis 有 <code>body[0].options[0].value</code> = <code>"zhugeliang"</code><br>值不同 <code>body[0].options[1].label</code>：Amis = <code>"战士"</code>；Vamis = <code>"曹操"</code><br>仅 Amis 有 <code>body[0].options[1].children</code> = <code>[{"label":"曹操","value":"caocao"},{"label":"钟无艳","value":"zhongwuyan"}]</code><br>仅 Vamis 有 <code>body[0].options[1].value</code> = <code>"caocao"</code><br>值不同 <code>body[0].options[2].label</code>：Amis = <code>"打野"</code>；Vamis = <code>"钟无艳"</code><br>仅 Amis 有 <code>body[0].options[2].children</code> = <code>[{"label":"李白","value":"libai"},{"label":"韩信","value":"hanxin"},{"label":"云中君","value":"yunzhongjun"}]</code><br>仅 Vamis 有 <code>body[0].options[2].value</code> = <code>"zhongwuyan"</code><br>仅 Vamis 有 <code>body[0].options[3]</code> = <code>{"label":"李白","value":"libai"}</code><br>仅 Vamis 有 <code>body[0].options[4]</code> = <code>{"label":"韩信","value":"hanxin"}</code><br>仅 Vamis 有 <code>body[0].options[5]</code> = <code>{"label":"云中君","value":"yunzhongjun"}</code> |
| 数据输入 / Select 下拉框 | 支持搜索 > 自定义搜索函数 | `website/src/components/form/select.md:462-491`<br>标题 L458：支持搜索 > 自定义搜索函数<br>scope 属性：body | `../amis/docs/zh-CN/components/form/select.md:604-654`<br>标题 L598：支持搜索 > 自定义搜索函数<br>scope 属性：body | 存在其他差异 | 需要<br>Select 尚未实现 sortable 拖拽排序（packages/vamis/src/renderers/form/Select.vue 无 sortable，Transfer/Table/InputTable 才有） | select.selectMode 属性：支持<br>select.sortable 属性：未在能力目录声明 | 仅 Amis 有 <code>body[0].selectMode</code> = <code>"chained"</code><br>仅 Amis 有 <code>body[0].sortable</code> = <code>true</code> |
| 数据展示 / Code 代码高亮 | 主题及 tab 大小 | `website/src/components/code.md:95-103`<br>标题 L91：主题及 tab 大小<br>scope 属性：body | `../amis/docs/zh-CN/components/code.md:79-87`<br>标题 L75：主题及 tab 大小<br>scope 属性：body | 存在其他差异 | 待确认<br>已复核：Amis 文档把字段写成 tagSize，但 Amis Code.tsx 与 Vamis Code.vue 实际都使用 tabSize；属上游文档笔误，Vamis 不复制错误字段（保留 tabSize），待上游修复示例 | code.tagSize 属性：未在能力目录声明<br>code.tabSize 属性：支持 | 仅 Amis 有 <code>tagSize</code> = <code>4</code><br>仅 Vamis 有 <code>tabSize</code> = <code>4</code><br>（另有 1 条品牌/链接/CDN 差异，按口径忽略） |
| 数据展示 / Code 代码高亮 | 超出换行 | `website/src/components/code.md:109-118`<br>标题 L105：超出换行<br>scope 属性：body | `../amis/docs/zh-CN/components/code.md:95-103`<br>标题 L89：超出换行<br>scope 属性：body | 存在其他差异 | 待确认<br>已复核：Amis 文档把字段写成 tagSize，但 Amis Code.tsx 与 Vamis Code.vue 实际都使用 tabSize；属上游文档笔误，Vamis 不复制错误字段（保留 tabSize），待上游修复示例 | code.tagSize 属性：未在能力目录声明<br>code.tabSize 属性：支持 | 仅 Amis 有 <code>tagSize</code> = <code>4</code><br>仅 Vamis 有 <code>tabSize</code> = <code>4</code><br>（另有 1 条品牌/链接/CDN 差异，按口径忽略） |
| 数据展示 / OfficeViewer Word | 基本用法 | `website/src/components/office-viewer.md:18-23`<br>标题 L16：基本用法<br>scope 属性：未写 | `../amis/docs/zh-CN/components/office-viewer.md:17-26`<br>标题 L15：基本用法<br>scope 属性：body | 存在其他差异 | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | office-viewer.type 属性：支持<br>office-viewer.src 属性：支持<br>office-viewer.wordOptions 属性：未在能力目录声明<br>office-viewer.title 属性：未在能力目录声明<br>office-viewer.body 属性：未在能力目录声明 | 围栏 scope 不同：Amis「body」↔ Vamis「默认(body)」<br>值不同 <code>type</code>：Amis = <code>"office-viewer"</code>；Vamis = <code>"page"</code><br>仅 Amis 有 <code>src</code> = <code>"/examples/static/simple.docx"</code><br>仅 Amis 有 <code>wordOptions</code> = <code>{"padding":"8px","ignoreWidth":false}</code><br>仅 Vamis 有 <code>title</code> = <code>"office-viewer"</code><br>仅 Vamis 有 <code>body</code> = <code>[{"type":"office-viewer"}]</code> |
| 数据展示 / OfficeViewer Word | 渲染配置项 > word 渲染配置属性表 > 分页渲染 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:76-85`<br>标题 L70：渲染配置项 > word 渲染配置属性表 > 分页渲染<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | — | Vamis 同页无对应示例（Vamis 缺失） |
| 数据展示 / OfficeViewer Word | 变量替换（第 1 个） | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:135-169`<br>标题 L131：变量替换<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | — | Vamis 同页无对应示例（Vamis 缺失） |
| 数据展示 / OfficeViewer Word | 变量替换（第 2 个） | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:173-182`<br>标题 L131：变量替换<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | — | Vamis 同页无对应示例（Vamis 缺失） |
| 数据展示 / OfficeViewer Word | 变量替换 > 表格行循环 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:194-237`<br>标题 L190：变量替换 > 表格行循环<br>scope 属性：未写 | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | action.click 事件：支持 | Vamis 同页无对应示例（Vamis 缺失） |
| 数据展示 / OfficeViewer Word | 变量替换 > 图片中的变量 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:253-276`<br>标题 L243：变量替换 > 图片中的变量<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | — | Vamis 同页无对应示例（Vamis 缺失） |
| 数据展示 / OfficeViewer Word | 下载文档 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:286-309`<br>标题 L282：下载文档<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | action.click 事件：支持 | Vamis 同页无对应示例（Vamis 缺失） |
| 数据展示 / OfficeViewer Word | 打印文档 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:315-338`<br>标题 L311：打印文档<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | action.click 事件：支持 | Vamis 同页无对应示例（Vamis 缺失） |
| 数据展示 / OfficeViewer Word | 配合文件上传实现预览功能 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:356-376`<br>标题 L352：配合文件上传实现预览功能<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | — | Vamis 同页无对应示例（Vamis 缺失） |
| 数据展示 / OfficeViewer Excel | 基本用法 | `website/src/components/office-viewer-excel.md:18-23`<br>标题 L16：基本用法<br>scope 属性：未写 | `../amis/docs/zh-CN/components/office-viewer-excel.md:15-23`<br>标题 L13：基本用法<br>scope 属性：body | 存在其他差异 | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | office-viewer.type 属性：支持<br>office-viewer.src 属性：支持<br>office-viewer.excelOptions 属性：未在能力目录声明<br>office-viewer.title 属性：未在能力目录声明<br>office-viewer.body 属性：未在能力目录声明 | 围栏 scope 不同：Amis「body」↔ Vamis「默认(body)」<br>值不同 <code>type</code>：Amis = <code>"office-viewer"</code>；Vamis = <code>"page"</code><br>仅 Amis 有 <code>src</code> = <code>"/examples/static/all.xlsx"</code><br>仅 Amis 有 <code>excelOptions</code> = <code>{"height":500}</code><br>仅 Vamis 有 <code>title</code> = <code>"office-viewer-excel"</code><br>仅 Vamis 有 <code>body</code> = <code>[{"type":"office-viewer-excel"}]</code> |
| 数据展示 / OfficeViewer Excel | 配置项 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer-excel.md:31-40`<br>标题 L27：配置项<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | — | Vamis 同页无对应示例（Vamis 缺失） |
| 数据展示 / PDFViewer | 基本用法 | `website/src/components/pdf-viewer.md:18-23`<br>标题 L16：基本用法<br>scope 属性：未写 | `../amis/docs/zh-CN/components/pdf-viewer.md:13-20`<br>标题 L11：基本用法<br>scope 属性：body | 存在其他差异 | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | pdf-viewer.type 属性：支持<br>pdf-viewer.id 属性：支持<br>pdf-viewer.src 属性：支持<br>pdf-viewer.width 属性：支持<br>pdf-viewer.title 属性：未在能力目录声明<br>pdf-viewer.body 属性：未在能力目录声明 | 围栏 scope 不同：Amis「body」↔ Vamis「默认(body)」<br>值不同 <code>type</code>：Amis = <code>"pdf-viewer"</code>；Vamis = <code>"page"</code><br>仅 Amis 有 <code>id</code> = <code>"pdf-viewer"</code><br>仅 Amis 有 <code>src</code> = <code>"/examples/static/simple.pdf"</code><br>仅 Amis 有 <code>width</code> = <code>500</code><br>仅 Vamis 有 <code>title</code> = <code>"pdf-viewer"</code><br>仅 Vamis 有 <code>body</code> = <code>[{"type":"pdf-viewer"}]</code> |
| 数据展示 / PDFViewer | 配合文件上传实现预览功能 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/pdf-viewer.md:26-47`<br>标题 L22：配合文件上传实现预览功能<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 | — | Vamis 同页无对应示例（Vamis 缺失） |
| 反馈 / Drawer 抽屉 | 可拖拽抽屉大小 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/drawer.md:232-243`<br>标题 L228：可拖拽抽屉大小<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>Drawer 尚未实现 resizable 可拖拽调整大小（packages/vamis/src/renderers/Drawer.vue 无 resizable） | action.drawer 动作：支持 | Vamis 同页无对应示例（Vamis 缺失） |
| 反馈 / Drawer 抽屉 | 动作后关闭抽屉（第 3 个） | —（Vamis 缺失） | `../amis/docs/zh-CN/components/drawer.md:418-436`<br>标题 L339：动作后关闭抽屉<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>Drawer 尚未支持「抽屉根 schema 为 form」及表单提交 close: false 边界（drawerBody 只渲染 drawer.body 子节点，confirm 不提交表单）；该示例需组件代码补齐 | action.drawer 动作：支持 | Vamis 同页无对应示例（Vamis 缺失） |
| 其他 / Avatar 头像 | 图片加载失败后，通过 onError 控制是否进行 text、icon 置换 | `website/src/components/avatar.md:161-166`<br>标题 L157：图片加载失败后，通过 onError 控制是否进行 text、icon 置换<br>scope 属性：body | `../amis/docs/zh-CN/components/avatar.md:220-227`<br>标题 L216：图片加载失败后，通过 onError 控制是否进行 text、icon 置换<br>scope 属性：body | 存在其他差异 | 不需要 | — | Amis 围栏 JSON5 解析失败：Unexpected token ')'；宽容解析后字段与 Vamis 一致 |
| 其他 / Avatar 头像 | 事件表 > mouseenter | —（Vamis 缺失） | `../amis/docs/zh-CN/components/avatar.md:302-319`<br>标题 L298：事件表 > mouseenter<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>Avatar 渲染器未派发 mouseenter / mouseleave，也未接 onEvent 事件处理 | avatar.mouseenter 事件：支持 | Vamis 同页无对应示例（Vamis 缺失） |
| 其他 / Avatar 头像 | 事件表 > mouseleave | —（Vamis 缺失） | `../amis/docs/zh-CN/components/avatar.md:325-342`<br>标题 L321：事件表 > mouseleave<br>scope 属性：body | Amis 独有（Vamis 缺失） | 需要<br>Avatar 渲染器未派发 mouseenter / mouseleave，也未接 onEvent 事件处理 | avatar.mouseleave 事件：支持 | Vamis 同页无对应示例（Vamis 缺失） |

## 4. 已忽略的品牌 / 链接 / CDN 差异说明

- 按当前口径忽略的品牌/链接/CDN 差异行：**136** 行（不列入待对齐，不参与验证）。
- 例：`content` 等字段中 Amis `http://www.baidu.com` ↔ Vamis `https://example.com/vamis` 这类链接地址差异直接忽略。
- CDN 差异可保留 Amis 的百度 CDN 链接；因百度链接可能随时间失效，建议后续另行迁移到自有链接，本次不作为 schema 差异处理。

### 4.1 Vamis 能力优化（保留，不计待对齐 / 无需配套代码）

> 能力目录只做辅助证据；明确标注为 Vamis 有意优化的扩展/演示差异列入本表，不要求向 Amis 对齐。

| 分类 / 组件 | 示例名称 | Vamis 源位置 | Amis 源位置 | 能力依据 | 保留原因 | 差异内容（说明） |
| --- | --- | --- | --- | --- | --- | --- |
| 数据展示 / Cards 卡片组 | 瀑布流布局 | `website/src/components/cards.md:238-346`<br>标题 L227：瀑布流布局<br>scope 属性：未写 | `../amis/docs/zh-CN/components/cards.md:420-582`<br>标题 L411：瀑布流布局<br>scope 属性：未写 | Image.thumbMode（属性，支持 h-stretch） | Vamis 能力优化保留：Image.thumbMode 已支持 h-stretch（THUMB_MODES：contain/cover/w-full/h-full/h-stretch；schema-type-catalogs.ts image.thumbMode）；Vamis 文档有意用表达式在 h-stretch（按 imageHeight 拉伸、宽度吃满）与 cover（默认 110px 缩略图）间切换展示该能力，Amis 原文只有 cover、无 h-stretch 模式，故不列待对齐、无需配套代码。 | 值不同 <code>body.card.body[0].thumbMode</code>：Amis = <code>"cover"</code>；Vamis = <code>"${index % 2 === 0 ? 'h-stretch' : 'cover'}"</code><br>值不同 <code>body.card.body[0].height</code>：Amis = <code>"${imageHeight}"</code>；Vamis = <code>"${index % 2 === 0 ? imageHeight : ''}"</code> |

## 5. 逐组件统计（存在其他差异 / Amis 独有）

| 分类 | 组件/页面 | 待对齐行数 | 仅品牌与链接差异 | 一致 |
| --- | --- | ---: | ---: | ---: |
| 布局 | Page 页面 | 0 | 0 | 17 |
| 布局 | Container 容器 | 0 | 0 | 6 |
| 布局 | Collapse 折叠器 | 0 | 0 | 10 |
| 布局 | Divider 分割线 | 0 | 0 | 3 |
| 布局 | Flex 布局 | 0 | 0 | 5 |
| 布局 | Grid 水平分栏 | 0 | 0 | 2 |
| 布局 | Grid 2D 布局 | 0 | 0 | 5 |
| 布局 | HBox 布局 | 0 | 0 | 1 |
| 布局 | Pagination 分页 | 0 | 0 | 5 |
| 布局 | PaginationWrapper 分页容器 | 0 | 0 | 1 |
| 布局 | Panel 面板 | 0 | 0 | 3 |
| 布局 | Tabs 选项卡 | 0 | 0 | 33 |
| 布局 | Wrapper 包裹容器 | 0 | 0 | 4 |
| 布局 | Portlet 门户栏目 | 0 | 1 | 6 |
| 功能 | Action 行为按钮 | 1 | 7 | 34 |
| 功能 | Button 按钮 | 0 | 0 | 1 |
| 功能 | ButtonGroup 按钮组 | 0 | 0 | 4 |
| 功能 | Breadcrumb 面包屑 | 0 | 0 | 5 |
| 功能 | DropDownButton 下拉按钮 | 0 | 0 | 9 |
| 功能 | Service 功能型容器 | 0 | 3 | 19 |
| 功能 | Nav 导航 | 0 | 0 | 26 |
| 功能 | AnchorNav 锚点导航 | 0 | 0 | 4 |
| 功能 | TooltipWrapper 文字提示容器 | 0 | 0 | 11 |
| 功能 | PopOver 弹出提示 | 0 | 0 | 4 |
| 数据输入 | Form 表单 | 0 | 12 | 45 |
| 数据输入 | FormItem 表单项通用 | 0 | 2 | 42 |
| 数据输入 | Control 表单项包裹 | 0 | 0 | 2 |
| 数据输入 | Options 选择器表单项 | 0 | 0 | 40 |
| 数据输入 | InputArray 数组输入框 | 0 | 0 | 2 |
| 数据输入 | ButtonToolbar 按钮工具栏 | 0 | 0 | 1 |
| 数据输入 | ButtonGroupSelect 按钮点选 | 0 | 0 | 10 |
| 数据输入 | ChainedSelect 链式下拉框 | 0 | 0 | 6 |
| 数据输入 | Checkbox 勾选框 | 0 | 0 | 8 |
| 数据输入 | Checkboxes 复选框 | 0 | 0 | 18 |
| 数据输入 | InputCity 城市选择器 | 0 | 0 | 8 |
| 数据输入 | InputColor 颜色选择器 | 0 | 0 | 4 |
| 数据输入 | Combo 组合 | 0 | 3 | 28 |
| 数据输入 | ConditionBuilder 条件组合 | 0 | 0 | 21 |
| 数据输入 | InputDate 日期选择器 | 0 | 0 | 19 |
| 数据输入 | InputDatetime 日期时间选择器 | 0 | 0 | 16 |
| 数据输入 | InputMonth 月份选择器 | 0 | 0 | 6 |
| 数据输入 | InputDateRange 日期范围 | 0 | 0 | 13 |
| 数据输入 | InputDatetimeRange 日期时间范围 | 0 | 0 | 5 |
| 数据输入 | InputMonthRange 月份范围 | 0 | 0 | 3 |
| 数据输入 | InputKV 键值对 | 0 | 0 | 7 |
| 数据输入 | InputKVS 键值对象 | 0 | 0 | 6 |
| 数据输入 | InputFormula 公式编辑器 | 0 | 0 | 7 |
| 数据输入 | DiffEditor 对比编辑器 | 0 | 1 | 6 |
| 数据输入 | Editor 代码编辑器 | 0 | 1 | 9 |
| 数据输入 | FieldSet 表单项集合 | 0 | 0 | 6 |
| 数据输入 | InputExcel Excel 解析 | 0 | 3 | 8 |
| 数据输入 | InputFile 文件上传 | 0 | 2 | 8 |
| 数据输入 | Formula 公式 | 0 | 0 | 6 |
| 数据输入 | Group 表单项组 | 0 | 0 | 5 |
| 数据输入 | Hidden 隐藏字段 | 0 | 0 | 1 |
| 数据输入 | InputImage 图片 | 0 | 3 | 12 |
| 数据输入 | InputGroup 输入框组合 | 0 | 0 | 2 |
| 数据输入 | ListSelect 选择器 | 0 | 0 | 7 |
| 数据输入 | LocationPicker 地理位置 | 0 | 0 | 7 |
| 数据输入 | UUID 随机 ID | 0 | 0 | 2 |
| 数据输入 | MatrixCheckboxes 矩阵勾选 | 0 | 0 | 12 |
| 数据输入 | NestedSelect 级联选择器 | 0 | 0 | 16 |
| 数据输入 | InputNumber 数字输入 | 0 | 0 | 12 |
| 数据输入 | InputPassword 密码输入框 | 0 | 0 | 2 |
| 数据输入 | Picker 列表选择器 | 0 | 0 | 9 |
| 数据输入 | InputQuarter 季度 | 0 | 0 | 1 |
| 数据输入 | InputQuarterRange 季度范围 | 0 | 0 | 3 |
| 数据输入 | Radio 单选框 | 0 | 0 | 7 |
| 数据输入 | Radios 单选框 | 0 | 0 | 11 |
| 数据输入 | ChartRadios 图表单选框 | 0 | 0 | 1 |
| 数据输入 | InputRating 评分 | 0 | 0 | 9 |
| 数据输入 | InputRange 滑块 | 0 | 0 | 19 |
| 数据输入 | InputRepeat 重复频率 | 0 | 0 | 1 |
| 数据输入 | InputRichText 富文本 | 0 | 1 | 5 |
| 数据输入 | Select 下拉框 | 2 | 0 | 28 |
| 数据输入 | InputSubForm 子表单 | 0 | 0 | 4 |
| 数据输入 | Switch 开关 | 0 | 0 | 14 |
| 数据输入 | Static 静态展示 | 0 | 0 | 6 |
| 数据输入 | InputTable 表格 | 0 | 0 | 48 |
| 数据输入 | InputTag 标签选择器 | 0 | 0 | 11 |
| 数据输入 | InputText 输入框 | 0 | 1 | 22 |
| 数据输入 | Textarea 多行输入框 | 0 | 1 | 7 |
| 数据输入 | InputTime 时间 | 0 | 0 | 9 |
| 数据输入 | InputTimeRange 时间范围 | 0 | 0 | 4 |
| 数据输入 | Transfer 穿梭器 | 0 | 1 | 19 |
| 数据输入 | TransferPicker 穿梭选择器 | 0 | 0 | 5 |
| 数据输入 | TabsTransfer 组合穿梭器 | 0 | 0 | 8 |
| 数据输入 | TabsTransferPicker | 0 | 0 | 4 |
| 数据输入 | InputTree 树形选择框 | 0 | 0 | 31 |
| 数据输入 | TreeSelect 树形选择器 | 0 | 0 | 17 |
| 数据输入 | InputYear 年输入 | 0 | 0 | 1 |
| 数据输入 | InputYearRange 年份范围 | 0 | 0 | 3 |
| 数据输入 | JsonSchema | 0 | 0 | 4 |
| 数据输入 | JsonSchema Editor | 0 | 0 | 6 |
| 数据输入 | InputSignature 签名面板 | 0 | 0 | 5 |
| 数据输入 | InputVerificationCode 验证码 | 0 | 0 | 6 |
| 数据展示 | CRUD 增删改查 | 0 | 6 | 87 |
| 数据展示 | Table 表格 | 0 | 5 | 43 |
| 数据展示 | Table2 表格 | 0 | 53 | 24 |
| 数据展示 | Table View 表格视图 | 0 | 0 | 7 |
| 数据展示 | Calendar 日历日程 | 0 | 0 | 6 |
| 数据展示 | Card 卡片 | 0 | 2 | 9 |
| 数据展示 | Cards 卡片组 | 0 | 1 | 7 |
| 数据展示 | Carousel 轮播图 | 0 | 1 | 7 |
| 数据展示 | Chart 图表 | 0 | 0 | 21 |
| 数据展示 | Code 代码高亮 | 2 | 3 | 2 |
| 数据展示 | Color 颜色 | 0 | 0 | 3 |
| 数据展示 | Date 日期时间 | 0 | 0 | 7 |
| 数据展示 | Each 循环渲染器 | 0 | 0 | 7 |
| 数据展示 | Html | 0 | 0 | 1 |
| 数据展示 | Icon 图标 | 0 | 0 | 8 |
| 数据展示 | iFrame | 0 | 2 | 0 |
| 数据展示 | Image 图片 | 0 | 4 | 17 |
| 数据展示 | Images 图片集 | 0 | 0 | 36 |
| 数据展示 | GridNav 宫格导航 | 0 | 0 | 9 |
| 数据展示 | Json | 0 | 0 | 9 |
| 数据展示 | Link 链接 | 0 | 0 | 4 |
| 数据展示 | List 列表 | 0 | 1 | 12 |
| 数据展示 | Log 实时日志 | 0 | 0 | 1 |
| 数据展示 | Mapping 映射 | 0 | 0 | 15 |
| 数据展示 | Number 展示 | 0 | 0 | 5 |
| 数据展示 | Markdown 渲染 | 0 | 0 | 5 |
| 数据展示 | OfficeViewer Word | 9 | 0 | 0 |
| 数据展示 | OfficeViewer Excel | 2 | 0 | 0 |
| 数据展示 | PDFViewer | 2 | 0 | 0 |
| 数据展示 | Progress 进度条 | 0 | 0 | 13 |
| 数据展示 | Steps 步骤条 | 0 | 0 | 12 |
| 数据展示 | Property 属性表 | 0 | 0 | 9 |
| 数据展示 | QRCode 二维码 | 0 | 0 | 10 |
| 数据展示 | BarCode 条形码 | 0 | 1 | 1 |
| 数据展示 | Remark 标记 | 0 | 0 | 5 |
| 数据展示 | SearchBox 搜索框 | 0 | 1 | 15 |
| 数据展示 | Sparkline 走势图 | 0 | 0 | 3 |
| 数据展示 | Status 状态 | 0 | 0 | 6 |
| 数据展示 | Tpl 模板 | 0 | 0 | 4 |
| 数据展示 | Tag 标签 | 0 | 0 | 8 |
| 数据展示 | Video 视频 | 0 | 3 | 0 |
| 数据展示 | Timeline 时间轴 | 0 | 2 | 17 |
| 数据展示 | Shape 形状 | 0 | 0 | 8 |
| 数据展示 | Slider 滑动条 | 0 | 0 | 1 |
| 反馈 | Alert 提示 | 0 | 0 | 5 |
| 反馈 | Dialog 对话框 | 0 | 3 | 20 |
| 反馈 | Drawer 抽屉 | 2 | 2 | 15 |
| 反馈 | Spinner 加载中 | 0 | 0 | 9 |
| 反馈 | Toast 轻提示 | 0 | 0 | 11 |
| 其他 | Avatar 头像 | 3 | 0 | 11 |
| 其他 | Audio 音频 | 0 | 1 | 0 |
| 其他 | Tasks 任务操作集合 | 0 | 0 | 2 |
| 其他 | Badge 角标 | 0 | 0 | 12 |
| 其他 | Wizard 向导 | 0 | 0 | 4 |
| 其他 | Schema 内嵌渲染器 | 0 | 3 | 0 |

## 6. 需配套组件代码 / 待确认清单（后续同步调整标识）

> 标识规则基于当前源码能力快照（website/scripts/lib/example-schema-source.mjs 的 CODE_IMPACT_RULES）；修改组件实现后请同步复核并更新标识。

| 分类 / 组件 | 示例名称 | Vamis 源位置 | Amis 源位置 | 判断 | 原因 |
| --- | --- | --- | --- | --- | --- |
| 功能 / Action 行为按钮 | 弹框 > 弹框结合 reload 刷新下拉框的例子 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/action.md:534-569`<br>标题 L530：弹框 > 弹框结合 reload 刷新下拉框的例子<br>scope 属性：body | 需要 | Dialog 动作的 reload 尚未接入（packages/vamis-core/src/actions/run.ts 的 dialog 分支不读取 action.reload，overlay 确认后也不触发 scoped.reload）；弹框保存后刷新下拉框需组件代码补齐 |
| 数据输入 / Select 下拉框 | 支持搜索 | `website/src/components/form/select.md:434-456`<br>标题 L428：支持搜索<br>scope 属性：body | `../amis/docs/zh-CN/components/form/select.md:539-596`<br>标题 L537：支持搜索<br>scope 属性：body | 需要 | Select 尚未实现 sortable 拖拽排序（packages/vamis/src/renderers/form/Select.vue 无 sortable，Transfer/Table/InputTable 才有） |
| 数据输入 / Select 下拉框 | 支持搜索 > 自定义搜索函数 | `website/src/components/form/select.md:462-491`<br>标题 L458：支持搜索 > 自定义搜索函数<br>scope 属性：body | `../amis/docs/zh-CN/components/form/select.md:604-654`<br>标题 L598：支持搜索 > 自定义搜索函数<br>scope 属性：body | 需要 | Select 尚未实现 sortable 拖拽排序（packages/vamis/src/renderers/form/Select.vue 无 sortable，Transfer/Table/InputTable 才有） |
| 数据展示 / OfficeViewer Word | 基本用法 | `website/src/components/office-viewer.md:18-23`<br>标题 L16：基本用法<br>scope 属性：未写 | `../amis/docs/zh-CN/components/office-viewer.md:17-26`<br>标题 L15：基本用法<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Word | 渲染配置项 > word 渲染配置属性表 > 分页渲染 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:76-85`<br>标题 L70：渲染配置项 > word 渲染配置属性表 > 分页渲染<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Word | 变量替换（第 1 个） | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:135-169`<br>标题 L131：变量替换<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Word | 变量替换（第 2 个） | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:173-182`<br>标题 L131：变量替换<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Word | 变量替换 > 表格行循环 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:194-237`<br>标题 L190：变量替换 > 表格行循环<br>scope 属性：未写 | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Word | 变量替换 > 图片中的变量 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:253-276`<br>标题 L243：变量替换 > 图片中的变量<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Word | 下载文档 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:286-309`<br>标题 L282：下载文档<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Word | 打印文档 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:315-338`<br>标题 L311：打印文档<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Word | 配合文件上传实现预览功能 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer.md:356-376`<br>标题 L352：配合文件上传实现预览功能<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Excel | 基本用法 | `website/src/components/office-viewer-excel.md:18-23`<br>标题 L16：基本用法<br>scope 属性：未写 | `../amis/docs/zh-CN/components/office-viewer-excel.md:15-23`<br>标题 L13：基本用法<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / OfficeViewer Excel | 配置项 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/office-viewer-excel.md:31-40`<br>标题 L27：配置项<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / PDFViewer | 基本用法 | `website/src/components/pdf-viewer.md:18-23`<br>标题 L16：基本用法<br>scope 属性：未写 | `../amis/docs/zh-CN/components/pdf-viewer.md:13-20`<br>标题 L11：基本用法<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 数据展示 / PDFViewer | 配合文件上传实现预览功能 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/pdf-viewer.md:26-47`<br>标题 L22：配合文件上传实现预览功能<br>scope 属性：body | 需要 | OfficeViewer / OfficeViewer Excel / PDFViewer 目前为 ViewerStub 占位，缺少文档解析/变量替换/下载打印/Excel 预览等能力 |
| 反馈 / Drawer 抽屉 | 可拖拽抽屉大小 | —（Vamis 缺失） | `../amis/docs/zh-CN/components/drawer.md:232-243`<br>标题 L228：可拖拽抽屉大小<br>scope 属性：body | 需要 | Drawer 尚未实现 resizable 可拖拽调整大小（packages/vamis/src/renderers/Drawer.vue 无 resizable） |
| 反馈 / Drawer 抽屉 | 动作后关闭抽屉（第 3 个） | —（Vamis 缺失） | `../amis/docs/zh-CN/components/drawer.md:418-436`<br>标题 L339：动作后关闭抽屉<br>scope 属性：body | 需要 | Drawer 尚未支持「抽屉根 schema 为 form」及表单提交 close: false 边界（drawerBody 只渲染 drawer.body 子节点，confirm 不提交表单）；该示例需组件代码补齐 |
| 其他 / Avatar 头像 | 事件表 > mouseenter | —（Vamis 缺失） | `../amis/docs/zh-CN/components/avatar.md:302-319`<br>标题 L298：事件表 > mouseenter<br>scope 属性：body | 需要 | Avatar 渲染器未派发 mouseenter / mouseleave，也未接 onEvent 事件处理 |
| 其他 / Avatar 头像 | 事件表 > mouseleave | —（Vamis 缺失） | `../amis/docs/zh-CN/components/avatar.md:325-342`<br>标题 L321：事件表 > mouseleave<br>scope 属性：body | 需要 | Avatar 渲染器未派发 mouseenter / mouseleave，也未接 onEvent 事件处理 |
| 数据展示 / Code 代码高亮 | 主题及 tab 大小 | `website/src/components/code.md:95-103`<br>标题 L91：主题及 tab 大小<br>scope 属性：body | `../amis/docs/zh-CN/components/code.md:79-87`<br>标题 L75：主题及 tab 大小<br>scope 属性：body | 待确认 | 已复核：Amis 文档把字段写成 tagSize，但 Amis Code.tsx 与 Vamis Code.vue 实际都使用 tabSize；属上游文档笔误，Vamis 不复制错误字段（保留 tabSize），待上游修复示例 |
| 数据展示 / Code 代码高亮 | 超出换行 | `website/src/components/code.md:109-118`<br>标题 L105：超出换行<br>scope 属性：body | `../amis/docs/zh-CN/components/code.md:95-103`<br>标题 L89：超出换行<br>scope 属性：body | 待确认 | 已复核：Amis 文档把字段写成 tagSize，但 Amis Code.tsx 与 Vamis Code.vue 实际都使用 tabSize；属上游文档笔误，Vamis 不复制错误字段（保留 tabSize），待上游修复示例 |
