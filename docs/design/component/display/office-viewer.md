# OfficeViewer 文档预览 · `office-viewer` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/office-viewer) · Amis：`/zh-CN/components/office-viewer`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

复用与 Amis 同源的 `office-viewer@0.3.14`（Apache-2.0，动态 import chunk）真实解析/渲染 Word `.docx`（库自动识别 `.xlsx` 转 Excel，见 [office-viewer-excel](./office-viewer-excel)）：`src`/`url`/`${}` 表达式/`{value,name}` 对象经 `env.fetcher`（`responseType:'arraybuffer'`）读取，`name` 支持 `input-file asBlob:true` File/Blob/ArrayBuffer（以及字符串 URL）；Word 流式/分页渲染、`wordOptions` 全量透传、`enableVar`/`trackExpression` 变量替换与 `{{#users}}` 行循环、图片 alt 变量、`display:false` 不渲染仍可 `saveAs`/`print` 组件动作、`loading:true` 加载遮罩、错误态本地化 `loadingFailed`、换源/卸载销毁、空占位块；桌面 9 示例 + 深色 + 375 移动与 SDK compare 桌面/移动 **9/9** 已核。

## 1. 边界与优先级（先读）

1. **来源**：`src` 优先（`url` 为别名），支持 `${}` 表达式、`${...}` 模板、`{value, name}` 对象与数字/布尔；`src` 为字符串时取 URL 末段为文件名（查询串/hash 忽略）；`name` 读数据域（`getByPath`，支持路径/表达式名）；无 `src`/`url`/`name` 时显示 100px 高「office viewer」CSS 占位块（与 Amis SVG 占位同尺寸/配色，改用 CSS 块以通过样式守卫）；有 `name` 但字段为空时保持空容器等待表单值。
2. **请求**：只走 `env.fetcher`，不在组件内直接 fetch；api 为 `{url, method:'get', responseType:'arraybuffer'}`；fetcher 声明第三参时传 `AbortSignal`；接受 `{ok:false}` 报错、`{ok:true, data}` 或直接返回 ArrayBuffer/Blob/view；加载失败/空 buffer/创建/渲染失败进入错误态：`env.translate('loadingFailed')` + `url:<解析后地址>`（`name` 路径用文件名/字段名），locale 切换实时重译；`AbortError` 不显示错误。
3. **渲染**：动态 `import('office-viewer')`，`createOfficeViewer(buffer, {}, fileName)`；`instanceof Word` 时 `updateOptions({...wordOptions, data, evalVar})`，`instanceof Excel` 时 `updateOptions({...excelOptions, data, evalVar})` 并 `await loadExcel()`；`display:false` 仍创建实例/应用配置/加载 Excel 但不调用 `render` 且清空根，供下载/打印；`loading:true` 仅读取/解析期间显示遮罩（wrapper `is-loading` min-height 80）。
4. **变量替换**：`enableVar` 可写在 `wordOptions.enableVar` 或顶层 `enableVar`（Vamis 扩展别名）；`evalVar(text, data)` 合并父 `props.data` 与局部行数据后按 `resolveValue('${text}', merged)` 求值（支持 `{{name}}`、`{{DATETOSTR(TODAY(), 'YYYY-MM-DD')}}` 等 Amis 公式）；普通数据变化只更新变量（`updateVariable()` + 刷新 options 里的 data/evalVar，不重建文档）；`trackExpression` 配置时仅当表达式值变化才基于缓存 buffer 重新创建实例渲染；`sanitizeValue` 序列化数据时跳过 `__scoped`/`__env` 循环引用并把 Blob/File 归一为 `[Blob:size:type]`，避免 `JSON.stringify` 恒为 `[object Object]` 导致变量不刷新。
5. **动作/生命周期**：`saveAs`（`args.name` 优先，缺省为解析文件名）经 scoped 注册 API（`id` 与 `name` 均可寻址）调用 `office.download(name)`；`print` 调用 `office.print()`；`display:false` 同样可触发；换源/改 `name`/改 `wordOptions`/`display` 时递增渲染序号并销毁旧实例；卸载 abort fetch、销毁实例、取消 API 注册。
6. **包边界**：SFC 无 `<style>`、无直接 fetch；`office-viewer` 为 `packages/vamis` 依赖；Excel 默认样式随 `office-viewer-host.css`（复制自 `office-viewer/dist/office.css`）在动态 chunk 中加载，Word 内部 `<style>` 由库注入；组件不消费 `className/style`（SchemaRenderer 外层统一处理）。

## 2. 复杂度

- 等级：**M 中**（Amis `OfficeViewer.tsx` 396 行 + `office-viewer`；Vamis `OfficeViewer.vue` 491 行 + `office-preview.ts` 17 行 + `office-viewer-host.css`）。
- 依赖：`office-viewer@0.3.14`（`packages/vamis`）、`@maxid-open/vamis-ui`（`VamisSpinnerMark`）、core `env.fetcher` + `ApiObject.responseType:'arraybuffer'` + `resolveValue/filterTpl/getByPath`；样式在 `packages/vamis-ui/src/styles.css`（wrapper/empty/error/loading）。

## 3. 契约

| 属性 / 能力 | 语义 | 现状 |
|---|---|---|
| `src` / `url` | 文档地址 / 别名（字符串、`${}` 表达式、`{value,name}` 对象） | 已接 |
| `name` | 表单文件字段（File/Blob/ArrayBuffer；字符串按 URL 读取） | 已接 |
| `display` | 是否渲染文档（false 仍创建实例供下载/打印） | 已接 |
| `loading` | 读取/解析期间显示 Spinner 遮罩 | 已接 |
| `enableVar` | 顶层变量替换开关（与 `wordOptions.enableVar` 二选一，前者缺省不覆盖内部值） | 已接（兼容别名） |
| `trackExpression` | 仅表达式变化时重渲染，其余数据变化仍更新变量 | 已接 |
| `wordOptions` | Word 渲染配置整体 JSON（padding/ignoreWidth/page/zoom/zoomFitWidth/...，含 `enableVar`） | 已接（整体透传） |
| `excelOptions` | Excel 渲染配置整体 JSON（height 默认 500/showFormulaBar/showSheetTabBar/fontURL/...） | 已接（整体透传） |
| 渲染/变量/循环 | Word 流式/分页、变量替换、表格行循环 `{{#users}}`、图片 alt 变量、Excel 画布/sheet | 已接（库能力） |
| 加载/错误/空态 | Spinner 遮罩、`loadingFailed` 本地化、100px CSS 占位块、`name` 空容器 | 已接 |
| 动作 | `saveAs`（`args.name?`）、`print` | 已接 |
| 事件 | 无专有事件；click/mouseenter/mouseleave 由宿主 `.vamis-node` 派发 | SchemaRenderer |
| `className` / `style` / `themeCss` / `wrapperCustomStyle` | 外层节点 / 无 CustomStyle 区域 | className/style 走外层；themeCss 未接（styles=[]） |
| `scenarioType` / `value` / `data` / `defaultValue` | 非文档配置字段 | 不消费（NON_PROPERTY 记录） |

契约：`OFFICE_VIEWER_PROPERTIES` **9** 项（`src`/`url`/`wordOptions`/`excelOptions` custom，`name`/`display`/`loading`/`enableVar`/`trackExpression` auto；auto 5/custom 4）；locale **21** 键（9 属性 label + 分组 + 保留原 2 runtime 键）；事件 3 宿主鼠标；样式 0。编辑器 `buildOfficeViewerPanel` basic 组：src/url/display/loading；scenario 组：enableVar/trackExpression/wordOptions/excelOptions JSON。

## 4. 架构

- [`display/OfficeViewer.vue`](../../../../packages/vamis/src/renderers/display/OfficeViewer.vue)：source/name 解析与 watcher、arraybuffer 获取与 File/Blob/ArrayBuffer 转换、动态库加载、Word/Excel 分支与 options、变量刷新/跟踪表达式、错误/空态/加载遮罩、`saveAs`/`print` scoped API、销毁与竞态序号。
- [`display/office-preview.ts`](../../../../packages/vamis/src/renderers/display/office-preview.ts)：`office-viewer` 动态 import 单例（失败清空可重试），side-effect 引入 `office-viewer-host.css`。
- [`display/office-viewer-host.css`](../../../../packages/vamis/src/renderers/display/office-viewer-host.css)：`office-viewer/dist/office.css` 原样（Excel 默认皮肤/工具条）。
- [`display-media-properties.ts`](../../../../packages/vamis/src/renderers/display-media-properties.ts) / [`OfficeViewer.meta.ts`](../../../../packages/vamis/src/renderers/display/OfficeViewer.meta.ts) / [`OfficeViewer.locale.ts`](../../../../packages/vamis/src/renderers/display/OfficeViewer.locale.ts)：属性规格 9、locale 21、NON_PROPERTY 移除 display 并注释更新。
- [`ui/styles.css`](../../../../packages/vamis-ui/src/styles.css)：`.vamis-office-viewer-wrapper`、`__empty`、`__error`、`__loading`、`__spinner`、`is-loading`（见 §5）。
- [`panel-metadata.ts`](../../../../packages/vamis-editor/src/panel-metadata.ts)：`buildOfficeViewerPanel` 新属性 refs。
- `packages/vamis-sdk/embed-case.html` / `compare/harvest.mjs`：office-viewer 渲染检测 `.cxd-OfficeViewer, .office-viewer`、值忽略 `schemaValue`、解除 Word/Excel 两页 harvest skip。
- 示例资产：`playground/public/examples/static/{simple,page,info,table-list,image-alt-var}.docx`、`all.xlsx`、`word-alt.png`（与 Amis 文档同名示例文件）。

### 数据流

```text
schema.src/url/name + data
  ├─ resolveSourceBinding: resolveValue(含${}) / filterTpl / {value,name} → {url,fileName}
  ├─ name: getByPath(data, name或表达式) → File/Blob/ArrayBuffer/string
  ├─ loadSrc: env.fetcher({url, method:'get', responseType:'arraybuffer'}, data, {signal}) → buffer
  ├─ loadNamed: Blob.arrayBuffer / FileReader / ArrayBuffer / view → buffer
  └─ createAndRender: loadOfficeViewer() → createOfficeViewer(buffer, {}, fileName)
       ├─ Word: updateOptions({...wordOptions, data, evalVar})
       ├─ Excel: updateOptions({...excelOptions, data, evalVar}) → loadExcel()
       └─ display!==false: office.render(root, undefined)（否则清空 root 保留实例）
  ├─ 变量: watch(sanitized data) → trackExpression 值变? 重新 createAndRender : updateOptions+updateVariable
  └─ 动作: scoped api(id/name).doAction → saveAs=office.download(args?.name||fileName) / print=office.print()
```

## 5. 样式 / 盒模型

- `.vamis-office-viewer-wrapper { position:relative; width:100% }`；`.is-loading { min-height:80px }`。
- 空占位块 `.vamis-office-viewer__empty`：100% 宽 × 100 高，底 `rgb(247,247,249)`，居中 `var(--fontFamilyMonospace)` / `var(--fontSizeXl)` 文案「office viewer」（与 Amis SVG 同几何/配色）。
- 错误 `.vamis-office-viewer__error`：`var(--fontSizeBase)` / `var(--lineHeightBase)`，文本 `loadingFailed` + `url:<source>`（Amis 写入 `.office-viewer` innerHTML；Vamis 用同级块避免与 Vue 根冲突，位置/行高一致）。
- 加载遮罩 `.vamis-office-viewer__loading`：绝对铺满 wrapper，`color-mix(in srgb, var(--card) 70%, transparent)`，居中 32px `VamisSpinnerMark`（`--text-muted`），`pointer-events:none`。
- Word 文档内部样式由 `office-viewer` 动态注入 `<style>`（页边距/分页阴影 `rgb(236,236,236)` 包裹等与 Amis 同库）；Excel 工具栏/画布/公式栏/sheet 栏由 `office-viewer-host.css` 与库渲染。深色模式文档内部文字/边框继承库输出（与 Amis 深色截图一致）。

## 6. 当前状态与差异

- **已验证**：桌面浅色 Vamis 9 个 Word 示例全部渲染（`.office-viewer` 非空，simple 264.5 高 / page 分页 601.3 / info 变量 313 / 无变量原样 `{{name}}` / table-list 两实例 137.1+211.2 / image-alt / display:false 两例高 0 / upload 表单 0 高待上传）；Amis 文档页仅首个 Playground 可交互（x323 h264.5，Vamis x318 h264.5，宽 764 vs 762）。
- **交互**：变量示例改 `input-text` 为 `vamis-edited` 后文档变量实时更新（`updateVariable`）；table-loop service mirror 显示 `u1 10 u2 11`；下载示例点击「下载文档」触发 `simple.docx` 下载；上传 `simple.docx` 后预览 440.5 高且文本更新；Excel 示例画布 762×434（Amis 764×434），切 sheet `condition_format`→`style` 画布重绘（dataURL 长度 86438→81686），第二示例 `showSheetTabBar:false` `showFormulaBar:false` 无 sheet/工具条（高 500 canvas）。
- **深色**：Vamis / Amis 两站 0 pageerror；Word/Excel 文档渲染颜色与 Amis 一致（截图核对），无白盒错位。
- **375 移动**：Vamis 9 Word + 2 Excel 文档移动 iframe 均渲染、`innerWidth=375`、`scrollWidth=375` 无横向溢出；Word wrapper 311 宽、Excel canvas 311 宽；Amis 移动文档 iframe 仅 1 个示例且有横向溢出（scrollW 810，库固定宽度）。
- **自动化**：新增 SDK `office-viewer-ui.test.ts` 9 条（空占位/name 空容器/File/Blob/ArrayBuffer 与 evalVar、fetcher arraybuffer 与表达式/对象 src、Excel loadExcel、display:false 与 saveAs/print 动作、loading 遮罩、options/display/数据变量/trackExpression 重渲染、错误本地化、卸载销毁）；`b-dispmedia-runtime-contract` / `-i18n` 更新为真实预览与 `loadingFailed` 宿主覆盖；编辑器 B-DispMedia 7 文件 24 条通过（契约全量 112 属性/auto 76/custom 36、locale 21、writeback 9 字段、roundtrip A/B/B→A→B）；`pnpm typecheck` 0；`pnpm contract:plan:check` 通过（4873/54/671）。
- **compare**：`pnpm sdk:build` 后 `pnpm compare --page office-viewer` 桌面 **9/9** / 移动 **9/9**，`--page office-viewer-excel` 桌面 **2/2** / 移动 **2/2**，fail 0 / P0 0；报告记录全局字号 16px/24px vs 14px/21px 字体差（与既有 PDF 同类、不挡 pass）。
- **可数差异**：① Word 渲染不保证与本地 Microsoft Word 像素一致（字体/单元格宽度，Amis 同）；② 空占位是 CSS 块而非 SVG（同尺寸/配色，样式守卫要求）；③ 错误文案以同级块呈现而非写入 `.office-viewer` innerHTML；④ Word 内部样式由库注入 `<style>`，Excel 样式在动态 chunk CSS；⑤ `themeCss`/`wrapperCustomStyle` 未接（styles=[]）；⑥ 顶层 `enableVar` 为 Vamis 兼容别名（Amis 实际读 `wordOptions.enableVar`，文档属性表列顶层）；⑦ `name` 额外支持 Blob/ArrayBuffer/字符串 URL（Amis 仅 File）；⑧ 字体映射/打印依赖宿主环境字体，`fontURL` 需宿主提供字体文件；⑨ compare 全局字号/行高差、宿主宽 762 vs 764。
- 对照：TODO **80%**；规格见 [完成验证规格](../../../superpowers/specs/component/display/2026-12-29-office-viewer-completion-verify.md)；证据 `.gstack/office-viewer-completion-verify-2026-12-29/`。

## 7. 验收

- 空占位/name 空容器/File/Blob/ArrayBuffer、fetcher arraybuffer/表达式/对象 src、Excel、display:false + saveAs/print、loading、变量实时更新/trackExpression、错误本地化、卸载销毁；桌面 9+2 示例双站、深色、375 移动、compare 桌面/移动 9/9 + 2/2。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（OfficeViewer.tsx + office-viewer 文档 9 示例 + Excel 2 示例）
- [x] Vamis OfficeViewer / office-preview / styles / 编辑器面板 / 示例资产已定位
- [x] 复杂度、依赖、集成面已盘点（office-viewer 0.3.14，与 Amis 同源）
- [x] schema 属性 / 默认值逐项核对（5→9：+display/loading/enableVar/trackExpression）
- [x] 事件 / 动作逐项核对（无专有事件；saveAs/print 组件动作）
- [x] 边界用例逐项核对（空/name 空/File/Blob/ArrayBuffer/表达式 src/对象 src/错误/换源销毁/loading/display:false）
- [x] 组件页活示例运行、无 console error（浅/深/375，9+2 示例）
- [x] `pnpm test`（新增 SDK 9 条 + 相关 SDK 19 条 + 编辑器 24 条通过；全量见验证规格）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page office-viewer` 桌面 9/9、`--page office-viewer-excel` 桌面 2/2
- [x] `pnpm compare --page office-viewer --mobile` 移动 9/9、`--page office-viewer-excel --mobile` 移动 2/2
- [x] 深色 / 375px 窄屏核对

## 8. 后续

- 可选：`themeCss`/`wrapperCustomStyle` 管道、包体积优化（office-viewer 动态 chunk 较大，已按需加载）、更多文档格式（库支持内）、`env.officeViewerSrc` 自定义 CDN/版本。

---

返回 [组件设计索引](../README.md)

> 2026-12-29 收口 10%→80%：接入 `office-viewer@0.3.14` 真实解析/渲染 Word/Excel（动态 chunk + Excel CSS），`env.fetcher` arraybuffer、`name` File/Blob/ArrayBuffer、Word 变量替换/行循环/图片变量、`display:false`/`loading`/`saveAs`/`print`、错误本地化与换源销毁；契约 5→9、locale 17→21、编辑器面板、compare 探针与 harvest；新增 SDK 9 条，桌面 9+2 示例/深色/375 移动双站核对，compare 桌面/移动 9/9 + 2/2；见 [完成验证规格](../../../superpowers/specs/component/display/2026-12-29-office-viewer-completion-verify.md)。
