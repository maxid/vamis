# PdfViewer 真实 PDF.js 渲染 / 工具条 / 上传预览 80% 收口验证规格

> 日期：2026-12-29 · 类型：`pdf-viewer`（接续 2026-12-23 重型输入批的 10% 占位基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/PdfViewer.tsx`、`amis-ui/src/components/PdfViewer.tsx`、`amis-ui/scss/components/_pdf_viewer.scss`、文档 `pdf-viewer.md`）
> Vamis：`http://127.0.0.1:5173/components/pdf-viewer`；Amis：`http://127.0.0.1:8888/zh-CN/components/pdf-viewer`
> 证据目录：`.gstack/pdf-viewer-completion-verify-2026-12-29/`（`report.json`、桌面浅/深/移动截图、脚本与日志，gitignored）

## 1. 本批实现

- 依赖：`packages/vamis/package.json` 新增 `pdfjs-dist@4.3.136`（与 Amis 插件同版本）；示例资产 `playground/public/examples/static/simple.pdf`（17KB，与 Amis 文档 `/examples/static/simple.pdf` 同源，供双站对照）。
- 新增 `packages/vamis/src/renderers/display/pdf-preview.ts`：PDF.js 动态 import 单例 + worker `?url` 资产；`GlobalWorkerOptions.workerSrc` 默认内置 worker，支持 `env.pdfjsWorkerSrc` 覆盖（Amis 需宿主 `setGlobalOptions({pdfjsWorkerSrc})`）。
- 重写 `packages/vamis/src/renderers/display/PdfViewer.vue`：
  - 来源解析：`src`/`url` 支持字符串、`${}` 表达式（`resolveValue`/`filterTpl`）与 `{value}` 对象；`name` 读 `data` 路径（File/Blob/ArrayBuffer，另支持字符串 URL）；无 src/url/name 渲染 100px 高 CSS 占位块「PDF viewer」（`rgb(247,247,249)`/`var(--fontSizeXl)` 18px/居中，与 Amis SVG 占位同尺寸/配色，改 CSS 块通过样式守卫）；有 `name` 但字段为空时保持空容器（对齐 Amis 上传示例初始 DOM）。
  - 数据读取：`env.fetcher({ url, method:'get', responseType:'arraybuffer' }, data, { signal })`（fetcher 长度 ≥3 才传 signal）；支持 `{ok:false}` 失败、`ok:true,data`、直接 ArrayBuffer/Blob/ArrayBufferView；Blob/File 走 `arrayBuffer()`/FileReader。`core/src/types.ts` `ApiObject.responseType` 增 `'arraybuffer'`，`core/src/utils/api.ts` `defaultFetcher` 新分支返回 `{status, ok, data: ArrayBuffer, fileName}`。
  - 渲染：`loadPdfJs()` → `getDocument({ data: copy })` → `numPages/loaded`；`getPage(page)` 以 `(width / baseWidth) * scale` 得 viewport；canvas `width/height = floor(viewport * min(devicePixelRatio,2))`、CSS 宽高 `floor(viewport)`、`page.render({canvasContext, viewport, transform})`；`width` 缺省 `max(wrapper.clientWidth - 100, 300)`，`containerWidth` 存在时 `targetWidth = min(..., containerWidth)` 做窄容器适配（桌面 500、移动 375 下 311）；`height` 写入 canvas `max-height`；`background` 写入页面容器背景（默认 `#fff`）。
  - 工具条：上一页/下一页（clamp 1..total）、页码 input（失焦校验正整数且在 1..total，非法恢复当前页，Enter 失焦提交）、`/` + 总页数、缩放 1.2×/0.8×；图标用 `<span class="vamis-pdf-viewer__icon">` 包裹 `VamisIcon`（避免 fragment 根透传 class 在测试/构建差异，同时可键盘 Enter 触发）。
  - 状态：fetch/文档加载期间显示 `.vamis-pdf-viewer__loading` + `VamisSpinnerMark`；文档/页加载失败与 fetch 失败统一 `loadingFailed`（core locale 新增 `'loadingFailed': '加载失败'` / `'Loading failed'`）+ `url:<解析后源>`；换源/更新 schema/卸载 abort fetch、cancel render task、销毁 loadingTask 与 PDFDocumentProxy、清理 ResizeObserver；`AbortError` 不误报错误；`ResizeObserver` 在容器宽变化时重绘。
  - 边界：`className`/`style` 由 SchemaRenderer 外层 `.vamis-node` 消费（组件根仅 `data-slot="pdf-viewer"`）；无专有事件/动作。
- 契约/元数据/面板：
  - `display-media-properties.ts` 的 `PDF_VIEWER_PROPERTY_SPECS` 增 `width` / `height`（number, auto）与 `background`（string, auto）；属性 3→**6**（auto 1→4，custom 2 不变）。
  - `PdfViewer.meta.ts` 从 NON_PROPERTY 移除 width/height/background，更新 className/style/themeCss/wrapperCustomStyle owner 说明（真实渲染后无占位 stub 描述）。
  - `PDF_VIEWER_LOCALES` base 增 3 属性 label → 键数 14→**17**；`PDF_VIEWER_RUNTIME_LOCALES` 保留兼容 2 键。
  - `panel-metadata.ts` `buildPdfViewerPanel` 基本组补 width/height/background contractPropRef（name 由 autoCollect）。
  - `vamis-ui/src/styles.css` 新增 `.vamis-pdf-viewer-wrapper/.vamis-pdf-viewer*` 全套样式（对齐 Amis `_pdf_viewer.scss`：pad 50 0 flex center、content max-content/max-width100/shadow、tool absolute bottom60/pad 5 15/#444/radius10/白字、icon 20×1em margin 0 10、page-input 40 宽原生 inset、loading 居中 spinner 32）。
- compare：`compare/harvest.mjs` 从 `SKIP_TYPES` 移除 `pdf-viewer`（基本用法示例进入 compare，现为 2 例）；`embed-case.html` 为 `pdf-viewer` 增加渲染检测（仅 `.cxd-PdfViewer` / `.vamis-pdf-viewer` 算 rendered，空 name 容器两端均 false）与值忽略（不把工具条页码当字段值）。

## 2. 自动化与门禁

- 新增 `packages/vamis-sdk/__tests__/pdf-viewer-ui.test.ts` **4 条**（mock `pdf-preview` 文档/页/渲染）：
  1. 无源 CSS 占位块「PDF viewer」、有 `name` 无值空容器、`Blob` 经 `name` 读取后 width=400 的 canvas 400×566 与 `/3` 工具条；
  2. fetcher 收到 `{url, method:'get', responseType:'arraybuffer'}`、500 宽 canvas 500×707（attr/style）、`is-loaded`、工具条 `/3`、4 图标、下一页/上一页 clamp、页码输入 `3` 生效/`9` 与 `abc` 恢复当前页、缩放 600×849→480×679；
  3. `${pdfUrl}` 表达式解析 `/first.pdf`、`background:'#f5f5f5'`、height 400→`max-height`、`updateSchema` 换源 `/second.pdf` 重新 fetch 且旧 document 被 destroy；
  4. `{ok:false}` / PDF 打开失败显示 `加载失败 url:...`，`updateProps({locale:'en-US'})` 切 `Loading failed url:...`。
- core `api.test.ts` 新增 1 条：`responseType:'arraybuffer'` 成功 `{ok:true,status:0,data}`、404 `{ok:false,status:404}`；文件 34/34 通过。
- SDK 定向：新增 4 + `b-dispmedia-runtime-contract` 6 + `b-dispmedia-runtime-i18n` 5 = **15/15**。
- 编辑器 B-DispMedia：contracts 6 + pure-locales 3 + roundtrip 7 + editor-writeback 1 大用例 + i18n-editor + host-override 2 + styles 2 = **7 文件 24/24**；契约汇总 7 canonical 属性 105→**108**（auto 69→72、custom 36）、PDF 键数 17；pdf-viewer writeback 覆盖 src/url/name/width/height/background 及 undo/redo，roundtrip A/B 保真改用 background 写回避免网络 fetch。
- 既有占位断言同步：`b-dispmedia-runtime-contract` pdf 部分改验空占位块 与 `name` 空容器（不再断言 ViewerStub）；`b-dispmedia-runtime-i18n` 保留 OfficeViewer stub 本地化，PDF 改验空 SVG/切语言；`b-dispmedia-roundtrip` pdf targetSelector 改 `[data-slot="pdf-viewer"]`。
- `pnpm typecheck` **0**；`pnpm contract:plan` / `contract:plan:check` 通过（found canonical 152、内建专用面板 162、属性/样式/事件 **4869/54/671**、运行时挂载待核 0）；`node scripts/editor-i18n-guard.mjs` exit 0；`git diff --check` 通过。
- `pnpm sdk:build` 通过（pdf 动态 chunk ~418KB、worker ~1.79MB 独立资产）；`pnpm compare --page pdf-viewer` 桌面 **2/2**、`--mobile` **2/2**（pass 2 fail 0 p0-fail 0；移动端报告仅记录全局字号 16/24 vs 14/21 差）。

## 3. 桌面浅色双站 2 示例（1350×1000，`report.json`）

两站 `pageerror: []`。

| 示例 | 双站实测 | 结论 |
|---|---|---|
| 基本用法 | 初始加载后两站均渲染真实 PDF：`PdfViewer` 根 Vamis 762×807 vs Amis 764×807（宿主 2px 差，padding 50 0）；content/canvas 均 **500×707**（canvas 属性 500×707、style 500px/707px），`is-loaded` 阴影 `rgba(0,0,0,.2) 0 2px 4px 0`；工具条 250.5×32 vs 32.1、背景 `rgb(68,68,68)`、padding 5×15、bottom 60、4 图标、输入值 `1`、文本 `/1`；放大后两站 canvas 均 **600×849**，缩小后均 **479×679**；页码输入 `5` 失焦后输入与画面恢复当前页 `1`；文本与 PDF 内容一致 | 一致（宿主 2px、工具条高 0.1px 差） |
| 配合文件上传实现预览功能 | 初始两站仅显示 input-file（Amis/Vamis 均无 `.PdfViewer`/canvas，`name` 无值空容器）；通过 `setInputFiles(simple.pdf)` 上传后两站均渲染 canvas **500×707**、工具条 `/1`，页面文本 `File 重新选择 simple.pdf /1` | 一致 |

## 4. 深色 / 375 移动 / 错误态

- **深色桌面**：2 示例两站 `errors: []`；ex0 根 762×807 vs 764×807、canvas 500×707、工具条 250.5×32 / 32.1、背景 `rgb(68,68,68)`、阴影一致；ex1 上传前无查看器；Vamis 0 error。
- **375 移动**（iframe）：Vamis `win 375×812`、`scrollW 375`（无横向溢出），probe 0 error；ex0 按容器宽渲染 canvas **311×440**（根 311×540、content 311×440、工具条 250.5×32），ex1 初始仅 input-file；Amis 文档移动 iframe（365×490）因未注入 `pdfjsWorkerSrc` 显示 `[PdfViewer]: pdfjsWorkerSrc is required...` 配置提示（Amis 文档移动壳限制，非 Vamis 复现）；SDK compare `--mobile` 仍 2/2 通过（使用 Amis embed 环境自带 worker 配置）。
- **错误/空态**：SDK 单测覆盖 fetcher `ok:false`、PDF 打开失败、错误中英切换、无源占位块、`name` 空容器、Blob/ArrayBuffer 读取、换源销毁；真实浏览器正常路径无错误。

## 5. 与 Amis 的差异（可数）

1. Worker：Vamis 内置 `pdfjs-dist` worker（Vite `?url` 资产）开箱即用，支持 `env.pdfjsWorkerSrc` 覆盖；Amis 需宿主 `setGlobalOptions({pdfjsWorkerSrc})`，缺失时显示配置提示（Amis 移动文档 iframe 即出现该提示）。
2. 渲染实现：Amis 用 `react-pdf Document/Page`；Vamis 直接 `pdfjs-dist` 画 canvas，不渲染文本层/注释层（与 Amis `renderTextLayer=false`/`renderAnnotationLayer=false` 一致）。
3. 宽度：桌面 `width:500` 两站 canvas 均 500×707；窄容器（375 移动）Vamis 按容器宽 311 等比适配避免裁剪，Amis 固定宽度传递。
4. `height` 在 Vamis 作为 canvas `max-height`；`background` 默认 `#fff` 应用于页面容器（Amis Page 默认白色，`background` 配置在源码中未显式传给 Page）。
5. 空/错误/加载：Vamis 空源 100px CSS 占位块与 Amis SVG 同几何/配色；有 `name` 无值保持空容器同 Amis；Vamis 对 PDF 打开失败也显示 `loadingFailed url:...`，Amis 仅 fetch 失败显示（`onLoadError` console.log）。
6. 宿主文档宽 762 vs 764（2px）；移动 compare 全局字号/行高 Amis 16/24 vs Vamis 14/21；`themeCss`/`wrapperCustomStyle` 未接（styles=[]）；`value`/`api` 非文档字段不消费。

## 6. 结论与进度

- **10% → 80%**：真实 PDF.js 渲染、fetcher arraybuffer 读取、name File/Blob/ArrayBuffer 上传联动、工具条翻页/页码校验/缩放、空/错误/加载态、窄容器移动适配全部落地；文档 2 示例桌面双站逐章一致，深色/375 移动核对，SDK compare 桌面/移动 **2/2**；新增 SDK 4 条 + core 1 条 + 编辑器 B-DispMedia 24 条通过；剩余差异可数。
- 进度统计：TODO ≥80 **151→152**、≥50 **151→152**、均值 **86.8%→87.3%**（86.7999→87.2516；数据展示均 84.3864→85.9773 显示 86%、数据展示 ≥80 41→42）、已完成仍 17。

## 7. 最终门禁记录

- `pnpm typecheck`：**0**。
- `pnpm contract:plan` / `pnpm contract:plan:check`：通过（属性/样式/事件 4869/54/671，found canonical 152、内建专用面板 162、运行时挂载待核 0）。
- `node scripts/editor-i18n-guard.mjs`：exit 0。
- SDK 定向：**3 文件 15/15**；core api：**34/34**；编辑器 B-DispMedia：**7 文件 24/24**。
- `pnpm sdk:build` 通过；compare 桌面/移动均 **2/2**。
- 证据同步：`.gstack/pdf-viewer-completion-verify-2026-12-29/`。
