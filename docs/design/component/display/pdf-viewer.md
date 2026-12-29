# PdfViewer PDF 预览 · `pdf-viewer` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/pdf-viewer) · Amis：`/zh-CN/components/pdf-viewer`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

接入 `pdfjs-dist@4.3.136`（动态 chunk + Vite `?url` 独立 worker）真实渲染 PDF：`src`/`url`/`${}` 表达式经 `env.fetcher`（`responseType:'arraybuffer'`）读取，`name` 支持 `input-file` `asBlob:true` 的 File/Blob/ArrayBuffer；单页 canvas 渲染、工具条上一页/下一页/页码输入/总页数/缩放 1.2× 与 0.8×、加载 Spinner、空占位 SVG、错误态「加载失败 url:...」、卸载/换源销毁文档与 render task；`width`/`height`/`background` 契约属性齐；桌面 2 示例（基本/上传）、深色、375 移动与 SDK compare 桌面/移动 **2/2** 已核。

## 1. 边界与优先级（先读）

1. **来源**：`src` 优先（字符串或解析出 `{value}` 的表达式/对象），`url` 为别名，`name` 读数据域（File/Blob/ArrayBuffer，另支持字符串 URL）；无 `src/url/name` 显示 100px 高「PDF viewer」CSS 占位块（与 Amis SVG 占位同尺寸/配色）；有 `name` 但字段为空时保持空容器等待表单值。
2. **请求**：只走 `env.fetcher`，不在组件内直接 fetch；api 为 `{url, method:'get', responseType:'arraybuffer'}`；若 fetcher 声明第三参则传 `AbortSignal`；支持 `{ok:false}` / `ok:true,data` / 直接返回 ArrayBuffer/Blob；解析失败（PDF.js 打开失败）与读取失败均进入错误态（`loadingFailed` + `url:<解析后地址>`），不伪造空白页。
3. **渲染**：PDF.js `getDocument` + `getPage` 单页 canvas；宽 `width` 优先，缺省 `max(wrapper.clientWidth - 100, 300)`；窄容器（含 375 移动）将目标宽度钳到容器宽避免裁剪；`height` 设为画布 `max-height`；`background` 页面背景色默认 `#fff`；DPR ≤ 2，canvas CSS 尺寸按 `Math.floor(viewport)` 与 Amis/react-pdf 500×707 对齐。
4. **搬运与竞态**：每次换源/改名/卸载 abort 当前 fetch、取消 render task、销毁 PDFLoadingTask 与 PDFDocumentProxy；加载序号丢弃过期结果；`AbortError` 不显示错误。
5. **工具条**：上一页/下一页 clamp 1..总页数；页码输入失焦校验正整数且 ≤总页数，非法恢复当前页；缩放乘 1.2 / 0.8；单页 PDF 也保留工具条与总页数（与 Amis 一致）。
6. **包边界**：无 `<style>`、无直接 fetch；worker 资产随 SDK 动态 chunk 发射；组件不消费 `className/style`（SchemaRenderer 外层统一处理）。

## 2. 复杂度

- 等级：**M 中**（Amis `PdfViewer.tsx` 315 行 + `react-pdf`；Vamis `PdfViewer.vue` 537 行 + `pdf-preview.ts` 34 行）。
- 依赖：`pdfjs-dist@4.3.136`（`packages/vamis`）、`@maxid-open/vamis-ui`（`VamisIcon`/`VamisSpinnerMark`）、core `env.fetcher` + `ApiObject.responseType:'arraybuffer'`；样式在 `packages/vamis-ui/src/styles.css`。

## 3. 契约

| 属性 / 能力 | 语义 | 现状 |
|---|---|---|
| `src` / `url` | PDF 地址 / 别名（字符串、`${}` 表达式、`{value}` 对象） | 已接 |
| `name` | 表单文件字段（File/Blob/ArrayBuffer；字符串按 URL 读取） | 已接 |
| `width` | 画布目标宽（缺省容器宽减 100，最小 300；窄容器钳制） | 已接 |
| `height` | 画布最大高度 max-height | 已接 |
| `background` | PDF 页背景色，默认 `#fff` | 已接 |
| 渲染/分页/缩放 | PDF.js 单页 canvas；上一页/下一页/页码输入/缩放 1.2×/0.8× | 已接 |
| 加载/错误/空态 | Spinner、`loadingFailed` 本地化、内联 SVG 占位、`name` 空容器 | 已接 |
| 事件 | 无专有事件；click/mouseenter/mouseleave 由宿主 `.vamis-node` 派发 | SchemaRenderer |
| 动作 | 无组件专有动作 | 与 Amis 一致 |
| `className` / `style` / `themeCss` / `wrapperCustomStyle` | 外层节点 / 无 CustomStyle 区域 | className/style 走外层；themeCss 未接 |
| `value` / `api` / `data` / `defaultValue` | 非文档值字段 | 不消费（NON_PROPERTY 记录） |

契约：`PDF_VIEWER_PROPERTIES` **6** 项（`src`/`url` custom，`name`/`width`/`height`/`background` auto）；locale **17** 键（3 新属性 label + 原 2 runtime 键保留）；事件 3 宿主鼠标；样式 0。编辑器 `buildPdfViewerPanel` 属性组含 src/url/width/height/background（name 由 autoCollect 呈现）。

## 4. 架构

- [`display/PdfViewer.vue`](../../../../packages/vamis/src/renderers/display/PdfViewer.vue)：状态（inited/loading/docLoading/error/loaded/total/page/scale/fileData/容器宽）、src/name 解析与 watcher、arraybuffer 获取与 Blob/File/ArrayBuffer 转换、PDF.js 文档/页渲染、DPR、工具条交互、空态 SVG/错误态、ResizeObserver 窄容器重绘、卸载销毁。
- [`display/pdf-preview.ts`](../../../../packages/vamis/src/renderers/display/pdf-preview.ts)：PDF.js 动态 import 单例 + worker `?url`，支持 `env.pdfjsWorkerSrc` 覆盖。
- [`core/utils/api.ts`](../../../../packages/vamis-core/src/utils/api.ts) / [`core/types.ts`](../../../../packages/vamis-core/src/types.ts)：`ApiObject.responseType` 新增 `'arraybuffer'`，`defaultFetcher` 返回 `{status, ok, data:ArrayBuffer, fileName}`。
- [`display-media-properties.ts`](../../../../packages/vamis/src/renderers/display-media-properties.ts) / [`PdfViewer.meta.ts`](../../../../packages/vamis/src/renderers/display/PdfViewer.meta.ts) / [`PdfViewer.locale.ts`](../../../../packages/vamis/src/renderers/display/PdfViewer.locale.ts)：属性规格 6、NON_PROPERTY 移除 width/height/background、locale 17。
- [`ui/styles.css`](../../../../packages/vamis-ui/src/styles.css)：`.vamis-pdf-viewer*` 全套样式（见 §5）。
- [`panel-metadata.ts`](../../../../packages/vamis-editor/src/panel-metadata.ts)：`buildPdfViewerPanel` 宽/高/背景控件。
- `packages/vamis-sdk/embed-case.html` / `compare/harvest.mjs`：pdf-viewer 渲染检测 `.cxd-PdfViewer`/`.vamis-pdf-viewer`、值忽略、解除 harvest skip。
- 示例资产：`playground/public/examples/static/simple.pdf`（与 Amis 文档同名示例文件，17KB）。

### 数据流

```text
schema.src/url/name + data
  ├─ resolveValue/filterTpl/getByPath → resolvedSrc 或 namedValue(File/Blob/ArrayBuffer/string)
  ├─ loadSrc: env.fetcher({url, method:'get', responseType:'arraybuffer'}, data, {signal}) → ArrayBuffer
  ├─ loadNamed: Blob.arrayBuffer / FileReader / ArrayBuffer / view → ArrayBuffer
  └─ openDocument: loadPdfJs() → getDocument({data: copy}) → numPages/loaded
       └─ renderCurrentPage(page, scale): getPage → viewport(width/height/scale)
            → canvas(DPR≤2, floor 尺寸, CSS width/height, maxHeight)
            → page.render({canvasContext, viewport, transform})
  ├─ tool: prev/next clamp、input blur 校验、zoom scale*1.2 / *0.8 → watch(page,scale) 重绘
  └─ 错误: fetch ok:false/异常、空 buffer、getDocument 失败 → error=true → 本地化 loadingFailed + url
```

## 5. 样式 / 盒模型

- `.vamis-pdf-viewer-wrapper { width:100% }`；`.vamis-pdf-viewer` `position:relative; width:100%; min-width:300px; height:100%; display:flex; justify-content:center; padding:50px 0`（与 Amis 一致）。
- `.vamis-pdf-viewer__content { width:max-content; max-width:100% }`；`.is-loaded` 阴影 `rgba(0,0,0,.2) 0 2px 4px 0`；页面背景走 `background`（默认 #fff）；canvas 块级。
- `.vamis-pdf-viewer__loading` 100% 居中 + spinner 32。
- `.vamis-pdf-viewer__tool`：绝对底部 60px，padding 5px 15px，`#444` 底、10px 圆角、白字、不可选；实测 250.5×32（Amis 250.5×32.1）。
- 图标 wrapper 20×1em（14px 高），左右 10px margin；hover `--colors-brand-5`；页码 input 40 宽、原生 inset 边框/白底黑字，自动高 22.1（与 Amis 一致）；gap 左右 4px。
- 空态占位块 `.vamis-pdf-viewer__empty`：100% 宽 × 100 高，底 `rgb(247,247,249)`，居中 `var(--fontFamilyMonospace)` / `var(--fontSizeXl)` 文案「PDF viewer」。

## 6. 当前状态与差异

- **已验证**：桌面浅色双站 2 示例：基本 canvas 500×707（Amis x455 y229.6 / Vamis x449 y216.9，页面偏移差）、根高 807、工具条 250.5×32 vs 32.1、4 图标；放大 600×849、再缩小 479×679 两站一致；页码输入 `5` 失焦恢复 `1` 一致；上传 `simple.pdf` 后两站 canvas 500×707、文本 `File 重新选择 simple.pdf /1` 一致；Vamis 0 pageerror。
- 深色 2 例：两站 0 error，几何完全同浅色（工具条 `rgb(68,68,68)`、白页、阴影一致）。
- 375 移动：Vamis 0 error、无横向溢出，按容器宽渲染 311×440（根 311×540，工具条 y480），不裁剪；Amis 移动文档 iframe 因未注入 `pdfjsWorkerSrc` 仅显示配置提示（Amis 文档移动壳限制）。
- 自动化：新增 SDK `pdf-viewer-ui.test.ts` 4 条（空占位块/name 空容器/Blob 读取、fetcher arraybuffer 与 canvas/工具条/翻页/页码校验/缩放、表达式 src/background/height 与换源销毁、错误本地化与 PDF 打开失败）；core `api.test.ts` 新增 arraybuffer 1 条（ok/404）；更新 `b-dispmedia-*` 契约/面板/writeback/roundtrip/i18n/runtime 测试（属性 6、总属性 108/auto72/custom36、locale 17、B-DispMedia 24 条通过）；SDK 相关 15 条通过。
- `pnpm sdk:build` 通过（pdfjs-dynamic chunk 417KB / worker 1.79MB 独立产物）；compare 桌面/移动 **2/2**（移动端仅记录全局字号 16/24 vs 14/21 差）。
- **可数差异**：① Vamis 自带 worker，无需 `setGlobalOptions({pdfjsWorkerSrc})`，`env.pdfjsWorkerSrc` 可覆盖；Amis 移动文档 iframe 未注入 worker 显示提示；② 窄容器下 Vamis 按容器宽等比适配（移动 311×440）；Amis 固定传给 canvas 宽度；③ `height` 以 max-height 生效（Amis 传 react-pdf Page）；④ 无 text/annotation layer（与 Amis `renderTextLayer=false`/`renderAnnotationLayer=false` 同）；⑤ 宿主宽 762 vs 764；移动 compare 全局字号/行高差；⑥ `themeCss`/`wrapperCustomStyle` 未接（styles=[]）；⑦ `value`/`api` 等非文档字段不消费。
- 对照：TODO **80%**；规格见 [完成验证规格](../../../superpowers/specs/component/display/2026-12-29-pdf-viewer-completion-verify.md)；证据 `.gstack/pdf-viewer-completion-verify-2026-12-29/`。

## 7. 验收

- 空 SVG/name 空容器/Blob 读取、fetcher arraybuffer 成功/失败、错误本地化、表达式 src、background/height、工作条翻页/页码校验/缩放、换源销毁；桌面双站 2 示例、深色、375 移动、compare 桌面/移动 2/2。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（PdfViewer.tsx + UI PdfViewer.tsx + _pdf_viewer.scss；2 示例）
- [x] Vamis PdfViewer / pdf-preview / styles / 编辑器面板 / 示例 PDF 资产已定位
- [x] 复杂度、依赖、集成面已盘点（pdfjs-dist 4.3.136）
- [x] schema 属性 / 默认值逐项核对（3→6：src/url/name/width/height/background）
- [x] 事件 / 动作逐项核对（无专有事件/动作；3 宿主鼠标）
- [x] 边界用例逐项核对（空/name 空/ArrayBuffer/Blob/表达式 src/错误/换源销毁/页码校验/缩放/窄容器）
- [x] 组件页活示例运行、无 console error（浅/深/375，2 示例）
- [x] `pnpm test`（新增 SDK 4 条 + core 1 条 + 相关 15/24 条通过；全量见验证规格）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page pdf-viewer` 桌面 2/2
- [x] `pnpm compare --page pdf-viewer --mobile` 移动 2/2
- [x] 深色 / 375px 窄屏核对

## 8. 后续

- 可选：`themeCss`/`wrapperCustomStyle` 管道、文本层/搜索/下载、多页连续滚动、Amis `setGlobalOptions` 兼容导出。

---

返回 [组件设计索引](../README.md)

> 2026-12-29 收口 10%→80%：接入 `pdfjs-dist` 真实单页 canvas 渲染（worker 打包）、`env.fetcher` arraybuffer、`name` File/Blob/ArrayBuffer、工具条翻页/页码校验/缩放、空占位/错误态/加载态、窄容器适配、`width`/`height`/`background` 契约与编辑器面板、compare 探针与 harvest；新增 SDK 4 条 + core 1 条；桌面 2 示例/深色/375 移动双站核对，compare 桌面/移动 2/2；见 [完成验证规格](../../../superpowers/specs/component/display/2026-12-29-pdf-viewer-completion-verify.md)。
