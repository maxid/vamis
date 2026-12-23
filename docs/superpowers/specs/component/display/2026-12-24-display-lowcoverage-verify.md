# 数据展示低覆盖收口（Carousel / Video / Color / Shape / Slider / Sparkline / Date / Number / Property / Steps / Timeline / GridNav / Iframe / Log / Markdown / SearchBox / QRCode / Barcode）双站验收规格

> 日期：2026-12-24 · 任务：`t-mxukpw1z-dae8m0`（34｜数据展示低覆盖收口）
> 基准：Amis **6.13.0**（`../amis`；参考依赖源码 `../amis-r/node_modules/{markdown-it,qrcode-react-next,jsbarcode}`）
> Vamis：`http://127.0.0.1:5173/components/{type}`；Amis：`http://127.0.0.1:8888/zh-CN/components/{type}`

## 1. 实现契约与落点

| 能力 | Vamis 落点 | 对齐依据 |
|---|---|---|
| Color 展示字段 | `renderers/rest/StaticValue.vue`（type color / static-color 仍注册到 StaticValue） | Amis `Color.tsx ColorField`：16×16 `<i>` + `box-shadow` + 10px 值、`defaultColor`/`showValue` |
| DateField | `core/utils/display-date.ts`（normalizeDate + dayjs timezone/relativeTime）+ StaticValue | Amis `Date.tsx`：valueFormat `X`/format/displayFormat、默认格式、fromNow+updateFrequency+title、displayTimeZone、placeholder 空时无效 `text-danger` |
| NumberField | `core/utils/display-number.ts`（decimalToFixed round-half-up、unitOptions、numberFormatter） | Amis `Number.tsx` + `@rc-component/mini-decimal`：precision/percent 小数位/kilobit/prefix/suffix/affix/unit 剥离/非法值 |
| Shape SvgPathGenerator | `core/utils/shape.ts`（`shapePaths`/`shapeStrokeProps`，23 型 + custom + vectorComputed 圆角）+ `rest/Shape.vue`；`extras/rest.ts` 注册 `wrap:false` | Amis `Shape.tsx` + `amis-ui Shape.tsx` + `vectorComputed.ts`：200 viewBox、radius×10、负半径内凹、stroke line/dash/dot、scale(w/200,h/200)、click |
| Sparkline | `display/Sparkline.vue` | Amis `SparkLine.tsx` + `Sparkline`：width 100/height 50 默认、value/{value,label}/name、路径 d、比例面积、clickAction/onEvent、placeholder |
| Slider | `display/Slider.vue` | Amis `Slider.tsx` + `amis-ui Slider`：桌面 Body→Left→Right 与移动 Left→Body→Right（CSS order）、bodyWidth 60%、10px 滑动阈值、外点收起、左右 show/hide 事件、canSwitch |
| Property | `rest/Property.vue` | Amis `Property.tsx`：prepareRows、column 3、span 换行、table/simple、separator、label/contentStyle、titleStyle、visibleOn/hiddenOn、SchemaNode、source |
| Steps | `renderers/Steps.vue` | Amis `Steps.tsx` + `amis-ui Steps`：source API/变量、value/valueIndex、status 字符串/对象、图标 check/close、vertical/simple/placement/progressDot/iconPosition/mobileUI、Schema title/subTitle/description |
| Timeline | `layout/Timeline.vue` + `_timeline.scss` 转写 | Amis `Timeline.tsx` + `amis-ui Timeline/TimelineItem`：iter source API（{items}/对象映射）/变量、vertical 3 模式与 horizontal 3 模式、alternate、reverse、align、dotSize/hideDot、颜色档位/hex、backgroundColor/lineColor、icon、itemTitleSchema/cardSchema |
| GridNav | `layout/GridNav.vue` | Amis `GridNav.tsx` + `amis-ui GridNav/GridNavItem`：source/name/options、columnNum、square paddingTop、gutter paddingLeft/paddingRight/marginTop、center/border hairline/direction/reverse、iconRatio、badge、link(blank)→url/link action、clickAction |
| BarCode | `display/barcode.ts` + `BarCode.vue` | Amis `BarCode.tsx` → JsBarcode 默认几何与选项：CODE128 auto/c、CODE39、pharmacode、margin/text/font/height/width、SVG data URL `<img>` 居中 |
| QRCode | `display/qr-codegen.ts`（qrcodegen 同源矩阵）+ `display/qr-render.ts`（qrcode-react-next 路径/眼/点/logo 算法）+ `QRCode.vue` | Amis `QRCode.tsx` → qrcode-react-next@1.0.0：L/M/Q/H+minVersion2+boostLevel、canvas 默认/SVG、qrcodeClassName、眼/点类型尺寸随机、imageSettings、placeholder/2953、saveAs（SVG/PNG） |
| Carousel | `display/Carousel.vue` | Amis `Carousel.tsx` + `_carousel.scss`：options/value/name、auto/interval(表达式)/duration/loop、fade/slide/slideRight/marquee、dots/arrows/controlsTheme/alwaysShowArrow/icons、multiple 窗口+loading、vertical、itemSchema/image/html/item、mouseEvent 滑动 >20px、change 事件、next/prev/goto-image 动作 |
| Video | `display/Video.vue` | Amis `Video.tsx` schema 契约：raw:/模板 src、poster/autoPlay/muted/loop/aspectRatio(56.25%/75%)、rates、frames 网格/jumpFrame/jumpBufferDuration/stopOnNextFrame/光标 ResizeObserver、splitPoster/minPosterDimension/minVideoDuration、play/pause/ended 事件、isLive 动态导入 mpegts/hls |
| IFrame | `display/IFrame.vue` | Amis `IFrame.tsx`：模板 src/对象/base64、validateURL、width/height 100%+style、原生属性、postMessage init/update/receive/resize、window message onEvent+events、scoped reload/receive、https http 提示 |
| Log | `rest/Log.vue` | Amis `Log.tsx` + `_log.scss`：source 变量/数组/API 对象、fetch stream reader+TextDecoder、height 500、autoScroll、maxLength（源码只裁旧日志）、rowHeight 虚拟窗口、operation stop/restart/showLineNumber/clear/filter、ANSI 前景/背景/90、placeholder/无源文案 |
| Markdown | `display/markdown.ts`（markdown-it@14 + html5-media 规则）+ `Markdown.vue` | Amis `Markdown.tsx` + `amis-ui Markdown.tsx`：linkify 默认 true、options html/breaks/linkify、![mp4/mp3]→video/audio、src/name/模板、isApiOutdated、renderMathInElement hook；package `vamis` 新增依赖 `markdown-it` + `@types/markdown-it` |
| SearchBox | `renderers/SearchBox.vue` + `data/queryHost.ts`（Page/Service provide） | Amis `SearchBox.tsx` + `amis-ui SearchBox.tsx`：mini/enhance/clearable/searchImediately 250ms/clearAndSubmit/loading+loadingOn/disabled/mobileUI、change/search/focus/blur 事件、clear/setValue 动作、SCSS 盒型、history 显式扩展、CRUD/Page/Service/Form 查询路由 |

### 1.1 共享底座与边界

- `core/utils/api.ts`：`requestApi` 兼容 Amis 文档 `mockResponse: {status:200,data:[...]}`（直接响应体）与既有嵌套 `{status:200,data:{status:0,data}}` 两种写法；`finalize` 把 status 200 视为 ok。
- `core/actions/run.ts`：`next` / `prev` / `saveAs` 带 `componentId/componentName/target` 时先派发目标组件 `doAction`（Carousel next/prev、QRCode saveAs），未命中再走内置语义（浮层 next/prev、URL saveAs）。
- `core/utils/dayjs.ts` 加载 relativeTime / utc / timezone 插件；`locale.ts` 新增 Date/Number/Iframe/QRCode/Log 键。
- `extras/rest.ts` Shape `wrap:false`：与 Amis Page body 内联排列一致，不额外生成块级 `.vamis-node`。
- `vamis-ui/src/styles.css`：删除旧 Steps / Timeline / Property / GridNav / Markdown 过时皮肤规则；追加 18 组件对齐规则、固定定位的 Carousel/Video/QR/SearchBox 规则；无 `<style>`、无组件 fetch（Log 按 Amis 源码直接 fetch 流）。
- 复用：SchemaRenderer、BadgeHost、VamisIcon、图片 Image 渲染器、Schema 解析、`requestApi` / `isApiOutdated`、`createVamisEvent` / `runOnEvent`。QRCode/Barcode 不新增 npm 依赖（qrcodegen 同源代码内置；Barcode SVG 生成自研对齐 JsBarcode 几何）。

## 2. 文档、示例与 TODO

- 18 篇在线组件文档 `website/src/components/*.md`：更新实现进度（18/18 从低覆盖升至 80–95%）、补齐属性/事件/动作契约与差异说明；属性表沿用 Amis 同名文档。
- 18 篇设计文档 `docs/design/component/display/*.md` 同步状态百分比。
- `docs/superpowers/specs/2026-10-20-vamis-component-todo.md` 18 行核销：Carousel 45→88、Video 45→80、Color 50→92、Shape 40→95、Slider 45→90、Sparkline 45→92、Date 60→90、Number 60→95、Property 50→95、Steps 55→88、Timeline 50→88、GridNav 50→90、Iframe 55→90、Log 25→85、Markdown 45→88、SearchBox 50→88、QRCode 45→90、Barcode 45→88；全表均值约 77.4→82.3%，≥80 99→117，≥50 125→134，已完成仍 17。
- `CONTEXT.md` 最近交付/下一刀已记本批；无伪造 100% / 已完成。

## 3. 回归与门禁

| 项 | 结果 |
|---|---|
| `pnpm typecheck` | **0** |
| `packages/vamis-core/__tests__/display-lowcoverage.test.ts` | 新增 **10** 条（Shape 23 型/custom/stroke、Date 格式/时区/fromNow/占位无效、Number 精度/百分比/单位/round-half-up） |
| `packages/vamis-core/__tests__/api.test.ts` | 新增 1 条（mockResponse 文档形态 status 200 + 数组 data） |
| 既有套件结果 | `@vamis/core` 1321 pass / 1 既有 spec-layout（`amis-upstream-3-commits-eval.md` 白名单）；`@vamis/sdk` **918 pass / 2 既有**（i18n dayjs 全局切换、input-table-highlight）；`@vamis/formula` 185 pass；`@vamis/editor` 25 pass；`pnpm typecheck` 0；`style-system.test.ts` 31/31 通过（新 CSS 全部 token/var，无选择器 hex/字号/字重字面量） |
| `packages/vamis-sdk/__tests__/display-lowcoverage-ui.test.ts` | 新增 **21** 条覆盖 18 组件：Color/Date/Number 渲染；Shape click；Sparkline 路径/clickAction；Slider 移动滑动事件；Property 跨列/换行/simple/Schema/source；Steps 状态/远程 API；Timeline 纵/横/卡片/变量 source；GridNav 布局/点击；Barcode 尺寸；QRCode canvas/SVG/logo/placeholder/tooLong/saveAs；Carousel 箭头/dots/loop/多图/itemSchema/动作；Video raw/帧/rates/事件/splitPoster；IFrame 校验/属性/message/resize/events；Log ANSI/行号/过滤/清空/无源文案；Markdown html5 video/linkify/options/src/name；SearchBox change/search/focus/blur/clearable/mini/enhance/disabled/防抖/clear/setValue 动作 |
| 既有测试修正 | `vamis-sdk/__tests__/classname-ui.test.ts`：QRCode 默认对齐 Amis 为 canvas（用例显式 `mode:'svg'`）；Timeline detailClassName 落到 `.vamis-timeline__detail-visible`（对齐 Amis DOM）；video playerClassName 断言落到 `.vamis-video__player` |

## 4. 真实浏览器双站证据

方法：Playwright Chromium 1440×1000 打开两端**对应组件文档页**；`page.route` 固定 `/api/mock2/sample*`（5 行相同数据）、`/api/mock2/page/initData*`、`/api/mock2/log/date*`；Vamis `.doc-play__preview` 归一 790px，Amis `.Playgroud-preview` 默认 788px；逐示例取组件级计算样式与盒模型并截图。脚本与原始产物位于 `.gstack/display-lowcoverage-verify-2026-12-24/`（`.gstack/` 不入 git）。

### 4.1 桌面浅色（1440×1000）

- `verify-all.mjs` → `desktop-light/metrics.json` + 每例 Vamis/Amis PNG（18 组件 **123 例 ×2 站 = 246 张**）。
- 例数：color 3、date 7、number 5、shape 8、sparkline 3、slider 1、property 9、steps 12、timeline 19、grid-nav 9、barcode 2、qrcode 10、carousel 8、video 3、iframe 2、log 1、markdown 5、search-box 16；两端计数完全一致，无 pageerror，Vamis console error 0。
- 关键实测（尺寸/盒/计算样式；截图为证）：
  - **Color**：色块 16×16、box-shadow `0 2px 4px rgba(0,0,0,.075)`、值 `margin-left 10`、14/21 字体、颜色 RGB 与 Amis 全等（仅文档站 1px padding 偏移）。
  - **Date / Number**：全部例文本一致（除 §5 Date strict 示例）；字体 14/21、权重 400、`display:inline`、span 结构颜色一致；时区三列 `Asia/Shanghai`/`America_Los_Angeles`/`Asia/Tokyo` 输出一致（mockResponse 修复后）。
  - **Shape**：23 型 + 22 形状列 path 坐标数值全等；容器尺寸、`fill`、stroke 属性与 `transform: matrix(scale)` 全等；`wrap:false` 后 4 形 inline 同行排列一致。
  - **Sparkline**：3 例 path `d` 逐字符相等、svg 100×50/自定义 100×50、root 高度 32（svg 行内基线修复）、空数据 `无数据`；area fill 公式一致（色值 token 差 §5.1）。
  - **Slider**：根 723×32；desktop child 顺序/尺寸 `Body 433.8×32 (60%)`、`Left 144.59×32`、`Right 144.61×32` 全等（修 DOM 顺序为 Body→Left→Right）。
  - **Property**：9 例逐行（含简单/跨列/样式/Schema/source）边框 1px、padding 8px、表头/标签底色、字重与列宽全等。
  - **Steps**：12 例状态类/24px 圆形图标/背景色/标题 14px/描述 12px、横向纵向布局与 line 伪元素一致（删旧皮肤后）。
  - **Timeline**：19 例时间 24px/700、标题 16px、detail padding 10px + 圆角 4 + 阴影、圆点 8px/点大小 6/14/20/28、颜色档位与 hex 内联、纵/横/交替/reverse/cardSchema 结构一致；基本/倒序截图肉眼逐像素贴合。
  - **GridNav**：9 例每格宽度（191/254.66/186）、内容 padding 16×8、图像百分比宽 60/40%、square paddingTop 191（=width）、gutter 20、横向行向、hairline 边框、badge 文案/位置一致。
  - **Barcode**：默认 142 高、pharmacode 123 116×82、居中 `margin auto`、根宽 764；Vamis 值 `vamis` 200×142 vs Amis `amis` 178×142（字符数差，公式一致）。
  - **QRCode**：10 例根 padding 7px 0、根高 148（inline canvas 基线）、canvas/svg 128×128（codeSize 160 时 160）、类 `qr-container qr-canvas/svg` + qrcodeClassName、placeholder `-`、超长 2953 文案；截图 QR 图形肉眼一致。
  - **Carousel**：8 例根 764×300（高 300）、dot 8×8 圆角4 margin 7×4 激活 opacity 1/非激活 .3、箭头区宽 76.39 高 300、svg 20×20 居中、item absolute 过渡 .2s、多图子项 33.33% linear 5s、class slide/fade in/out、itemSchema tpl 与多图/动作示例一致。
  - **Video**：player 764×429.75、paddingTop 56.25%、bg #000、font 10/line-height10、big play 90×45/30px/圆角9/1px 白边、初始 bar `display:none`、帧标签 0:10/0:20/0:30 与 5 空位一致、光标 91.5×25 相对位置一致、视频帧图示例截图贴合。
  - **IFrame**：2 例 iframe 764×300、width/height inline、border 0、背景透明。
  - **Log**：body 764×300、bg #222、color #f1f1f1、padding 8px 0、14/21、等宽字体栈、行 padding 0 8px、1 行内容（mock 为空时与 Amis 行为一致）。
  - **Markdown**：5 例 markdown-it HTML 输出逐字符相同；根 764×135 / 764×125 / 764×159（h1 40px+pt35+mb35、h2 30px+pt35+mb35、p 24px、body 16/24 #1f2328，浅色排版内置后与 Amis 文档站实测一致）。
  - **SearchBox**：16 例根 150×32（mini 30×32）、paddingLeft 8、input 高 21/padding 0 2、按钮 34×31、图标 14×14 居中、enhance 激活主色按钮 34×32 圆角 `0 4 4 0`、禁用 bg #f7f8fa/图标 #b8babf、placeholder #b8babf、className 透传，盒型/文字全等。

### 4.2 桌面深色（1440×1000）

- `DARK=1 verify-all.mjs` → `desktop-dark/metrics.json` + 逐例截图（同 123 例×2 站）。
- 结果：18 组件几何/盒模型与浅色同构（Color 79.7×21.88、Slider 723×32 三列、Steps 24 图标/行高、GridNav 方格、Video 764×429.75、QR 764×148、Markdown 764×135 等全等）；差异集中在全局深色 token：Vamis 正文 `rgb(247,248,250)` vs Amis `rgb(255,255,255)`；Property 深色单元格底 Vamis `rgb(32,43,58)` vs Amis `rgb(21,28,38)`、边框 `rgb(70,83,106)` vs `rgb(92,96,102)`（既有全局深色层级/token 差，见 §5.2）；Log #222、Video #000、SearchBox 白底/主色、Markdown HTML 长度 53=53 与 764×135 一致；`iframe` 深色外部页 localStorage 被浏览器隔离的 pageerror 属跨域页；`themeCss` 全局任务不随本批。

### 4.3 375px 移动（mobile iframe：Vamis 375 / Amis 365）

- `verify-mobile.mjs` → `mobile-light/metrics.json` + 33 例×2 站 iframe PNG（color 2/date 2/number 2/shape 2/sparkline 2/slider 1/property 2/steps 2/timeline 2/grid-nav 2/barcode 2/qrcode 2/carousel 2/video 2/iframe 1/log 1/markdown 2/search-box 16→选 2）。
- 结果：Vamis 移动 iframe innerWidth 375、33 例全部 `overflow 0`；Amis 移动 iframe 365（文档壳差 365，`property#0`/`steps#0`/`qrcode#3`/`search-box#0` 文档站自身 scrollWidth 溢出 10/21/38/18px；重跑 search-box 后为 0）；根盒随全局移动字号差（Vamis 14px vs Amis 16px，例：SearchBox 150×32 相同、Color 79.7×21.9 vs 87.4×25.9）产生比例差（见 §5.3）；组件结构/单列流/移动布局（Slider、GridNav、Steps 移动类、SearchBox mini、Video 16:9 311×174.9 vs 333×187.3 同 56.25%）在 66 张 iframe 截图核对；Vamis 无 pageerror（iframe 示例仅外部 github 页 localStorage 隔离 SecurityError），Amis 移动文档站曾偶发 dynamic import mobile.jsx 失败，重跑后 SearchBox 正常。

## 5. 差异表（含 Amis 源码依据）

| # | 现象 / 度量 | Amis 6.13.0 依据 | 判定 / 处理 |
|---|---|---|---|
| 5.1 | 全局浅色色盘：`--info` Vamis `#2468f2` vs Amis `#007bff`，Sparkline 线色 `rgb(36,104,242)` vs `rgb(36,104,242)`? 实测 Amis line rgb(36,104,242) 同（docs cxd），area Vamis `color-mix(info 10%)` vs Amis `rgba(0,123,255,.1)`（文档站 --info 值 `#007bff`）；深色 line Vamis oklch(0.7 0.1 230) vs Amis oklch 系列 | Amis `_cxd-variables.scss` / `_properties.scss --Sparkline-area-color: rgba($info,.1)`；Vamis `themes.css` 自有色阶 | 全局主题/色盘任务；Vamis 面积色按同公式 `color-mix(var(--info) 10%)`，记录不改。 |
| 5.2 | 全局深色：正文/组件文字 Vamis `rgb(247,248,250)` vs Amis `rgb(255,255,255)`；dark 前缀类名（Amis `dark-*` vs Vamis `vamis-*`） | Amis `.dark` cxd token / themeable 前缀；Vamis 不搬前缀、token 对齐 | 全局深色收口任务；几何一致，截图与 metrics 存档；不伪报全等。 |
| 5.3 | 375 移动壳：Vamis iframe inner 375 vs Amis 365；全局移动字号 Vamis 14px vs Amis 16px；Amis `examples/mobile.html` 宽 365 | Amis docs 移动壳；Vamis docs 移动预览 375 | 文档壳/全局移动字号差，组件相对盒型一致；见 mobile metrics/截图。 |
| 5.4 | Table 内 Color / Date / Number 字号：Vamis 继承 14px vs Amis Table 12px（行内 Date/Color 单元格） | Amis `_table.scss` 单元格字号 12px；Vamis Table 基础字号既有差 | 既有 Table 基础差（非本批引入）；单列展示本组件 14/21 与它一致。 |
| 5.5 | Date 文档 `valueFormat: YYYY/MM/DD HH:mm:ss` 例 `2020/4/14 19:59:50`：Amis 显示 `-`，Vamis 输出 `2020年04月14日 19时59分50秒` | Amis `normalizeDate` 走 moment(value, format, true) strict 拒绝未补零 `4`；Vamis dayjs strict 接受 | Amis 源 strict 解析 quirk；Vamis 保持宽容解析并记差异；有效标准串用例 6 例全等。 |
| 5.6 | Number 第 5 例（inputNumber 静态展示）：Vamis 文档为 input-number static 表单（显示占位 `-`），Amis 文档为静态 `￥1,589.98` 等 | 两端 docs schema 独立维护（Amis `number.md` inputNumber 示例数据） | 文档示例 schema 编排差；组件 4 个展示例数值/格式全等。 |
| 5.7 | Shape path `d` 分隔符：Amis `M0,0,L200,0,L200,200,L0,200,Z`（React 数组 toString 逗号） vs Vamis `M0,0L200,0L200,200L0,200Z`；几何坐标相同 | Amis `Shape.tsx` 把 `string[]` 直接给 `<path d>`；SVG 语法等价 | 等价序列化差；坐标数值一致；已记差异不修。 |
| 5.8 | Steps 纵向/部分文档预览顶部 y：Amis preview y26 vs Vamis y13（12–13px shell padding）；组件根高/内部一致 | Amis docs `.Playgroud-preview` 额外 padding；Vamis docs 预览默认 12px | 文档壳差；组件盒模型一致。 |
| 5.9 | Timeline 远程/state 自动轮播示例：Vamis/Amis 截图时刻滚动/取帧不同；移动端文档壳；横轴部分例字体颜色受全局主题影响 | 两端文档示例数据独立（Amis mock 时间戳/随机）；`themeCss` 全局 | 非组件布局差；静态 19 例结构/字号/圆点/线色/卡片模板一致。 |
| 5.10 | IFrame src 域名：Vamis 文档 `github.com/maxid/vamis` vs Amis `github.com/baidu/amis`；GitHub 响应 CSP frame-ancestors 'none' 两端 console 均报；https 页面嵌 http 仅提示 | 两端文档品牌 URL（site 规则）；Amis `IFrame.validateURL`、`Iframe.invalidProtocol` locale | 文档数据/CSP 外部环境；结构/盒/消息协议一致。 |
| 5.11 | Video 启动后控制栏外观：Amis 用 `video-react`（React 组件 + 图标字体 + 播放状态动画/字幕等）；Vamis 原生 `<video>` + 同布局自研控制栏（SVG 图标/range 进度/自研倍速 select）；示例 src/poster URL Vamis 用 MDN flower/dragon 等品牌示例数据与 Amis 不同；`splitPoster` 文档不出示 | Amis `Video.tsx` 依赖 `video-react`（package.json devDependency）；Vamis 不引入 React 运行时依赖策略（外部依赖单列） | 初始静帧盒/大按钮/比例/控制栏隐藏像素一致；播放后控制栏样式差异保留并写明依据；live flv/hls 需宿主提供 mpegts.js/hls.js（Amis 同样动态 import）。 |
| 5.12 | Barcode：未实现 JsBarcode 全部 symbology（EAN/UPC/ITF/MSI/CODE93 等）；canvas 位图渲染改为同尺寸 SVG data URL；默认值 Vamis `vamis` vs Amis `amis` 字符数差 | Amis `BarCode.tsx` → JsBarcode；Vamis 仅按文档所需 CODE128/CODE39/pharmacode 实现 | 两文档示例尺寸/线色/居中/内容一致；其余 symbology 记为增强缺口（88% 不进 100）。 |
| 5.13 | QRCode：`pointSizeRandom` 每帧随机不可逐像素比；logo 远端图片在 canvas `toDataURL` 因跨域 taint（Vamis metrics 安全跳过，Amis 同样受浏览器限制）；`imageSettings.src` 依赖外链实际加载 | qrcode-react-next `customSize` 用 `Math.random()`；HTMLCanvas 同源策略 | 固定样式 9 例矩阵/盒/类名一致；随机点例截图核对形状类别不逐像素。 |
| 5.14 | Carousel 首图/第三图远端图片内容：两端文档示例图片 URL 相同但截图时刻显示区域/加载缓存不同（Vamis 首图完整，Amis 截到文档站缩略/时间窗）；Vamis item 多一层 `.vamis-node` 包装（Image 根/className 落点差，已用 `:has` CSS 拉满 300 高 + 1px 边框）；`icons.prev/next` 为 Vamis 兼容补全 | Amis `Carousel.tsx` 的 `defaultSchema` 直接渲染 Image；Vamis `SchemaRenderer` 统一 `.vamis-node` 包装 | 盒/类/dot/箭头/多图/itemSchema 全等；图片显示区域差为远端缓存/示例数据与包装层，已用 CSS 对齐并在文档差异节写明；`themeCss` 全局。 |
| 5.15 | Log 操作栏 D4 display：无 operation 时 Amis block 高 0 vs Vamis 已改 block 一致；有 operation 时 Amis 用 SearchBox 实例（React）过滤框，Vamis 用轻量 `<input>`（同 placeholder 过滤词/实时过滤）；`rowHeight` Amis 用 react-virtualized 虚拟列表，Vamis 用窗口化绝对定位（同样 rowHeight/height 生效） | Amis `Log.tsx` 内嵌 amis-ui SearchBox / VirtualList；Vamis 无 React | 主路径日志/ANSI/行号/过滤/清空/停止重启功能一致，操作栏控件精细外观差异记录；核心 `maxLength` 保留 Amis 源码只裁旧日志语义。 |
| 5.16 | Markdown 文档站差异：Amis docs 全局引入 `github-markdown-light.css` + docs `.markdown-body` h1/h2 padding-top 35/margin 35 覆盖 + 站内加载 KaTeX；Vamis 组件内置实测等价的浅色 markdown-body 排版（16/24，#1f2328，h1 32/40，h2 24/30），KaTeX 需宿主 `renderMathInElement`（Amis 文档也说明自备）；深色 markdown-body 未注入 github dark 主题（Amis 文档 dark 用 `rgb(100 116 139)` 覆盖） | Amis docs `examples/index.html` + `examples/style.scss`；`amis-ui _markdown.scss`；KaTeX auto-render | HTML 渲染完全一致；浅色排版对齐；KaTeX 属宿主外部依赖，Vamis 已接 hook；深色 markdown 文字色差在全局深色任务记录。 |
| 5.17 | SearchBox：基础/CRUD 示例中 `${&|json}` debug 输出 Vamis 含 `__super/__prev/__changeReason` 内部键（Amis mock 响应无内部域，输出干净）；`history` Amis 6.13 renderer 未把 schema.history 透传 UI（源码仅声明 UI prop），Vamis 作为显式扩展支持；`loadingOn` Amis renderer 传 loading 属性而 docs 写 loadingOn 表达式，Vamis 两者都接 | Amis `SearchBox.tsx` destructure/props；`amis-ui SearchBox history` | 盒型/交互/事件/动作/查询宿主一致；debug 域键与 history 扩展入差异表。 |
| 5.18 | GridNav：Vamis 无 Amis 全局 `.u-hairline`，以 `::after` `top/right/bottom/left:-50% + scale(.5)` 转写（同盒子线宽/色）；`Badge` 复用 Vamis BadgeHost（badge 文本/位置/圆点见既有 Badge 对照） | Amis `_utilities.scss .u-hairline` + `_grid-nav.scss` | 视觉一致，class 名前缀差按项目约定不搬 cxd。 |
| 5.20 | 375px Markdown：Vamis 内置浅色 markdown-body（含桌面文档站 h1/h2 padding-top 35/margin-bottom 35 的覆盖）在移动仍生效 root 311×135；Amis 移动 iframe 不加载桌面文档站覆盖（仅 github-markdown-light 基础），root 333×80.6 | Amis `examples/index.html` 桌面加载 github-markdown-light + docs `style.scss .Doc-content .markdown-body > h1` 覆盖仅桌面；移动 `examples/mobile.html` 不套 docs 覆盖 | 文档站桌面样式覆盖泄漏到桌面预览的差；Vamis 组件内置桌面实测排版，移动文字/HTML 内容一致，记差异不伪报全等。 |
| 5.19 | 所有 18 组件 `themeCss` / `wrapperCustomStyle` / `galleryControlClassName` 等 CustomStyle hook 未逐组件接（全局任务；Amis 6.13.0 各渲染器 `setThemeClassName` 生成 `dark-*`/`cxd-*` 主题类；Vamis 不搬前缀） | 各 Amis 渲染器 `CustomStyle` 分支 | 保留为全局任务，不抬 100%；文档差异节逐项注明。 |

## 6. 证据索引（本地 `.gstack/`，不入库）

- 脚本：`.gstack/display-lowcoverage-verify-2026-12-24/{verify-all.mjs,verify-mobile.mjs,probe*.mjs,smoke.mjs}`
- 浅色桌面：`desktop-light/metrics.json` + `desktop-light/{component}-{i}-{vamis,amis}.png`（123 例×2 站）
- 深色桌面：`desktop-dark/metrics.json` + 同数量 PNG（DARK=1）
- 移动：`mobile-light/metrics.json` + 33 例×2 站 iframe PNG
- 日志：`verify-light.log`、`verify-dark.log`、`verify-mobile.log`
- 修复子集重拍：`ONLY=steps,video,search-box` 的 `verify-light-fix.log` + 新截图（覆盖本目录同名 PNG）
- 回归：`packages/vamis-core/__tests__/{display-lowcoverage.test.ts,api.test.ts}`、`packages/vamis-sdk/__tests__/display-lowcoverage-ui.test.ts`、更新后的 `classname-ui.test.ts`
