# 文档移动预览体积优化验证

> 日期：2026-12-24 · 任务：`42｜暂缓：文档移动预览体积优化`（`t-mxukqn1o-50poi2`；用户重新启动后执行）
> 基线：Amis **6.13.0**（`../amis` `43a33ee06`；文档站 `http://localhost:8888/zh-CN/components/...`）
> 优化后：`http://localhost:4173/components/...`（`pnpm --filter @vamis/playground build` 生产产物）；优化前基线：`http://127.0.0.1:4174/components/...`（同一 HEAD `d16bf536` 在干净 worktree 的构建产物）
> 实现入口：[lazy.ts](../../../../../packages/vamis/src/lazy.ts)、[register-lazy.ts](../../../../../packages/vamis/src/register-lazy.ts)、[renderer-defs.ts](../../../../../packages/vamis/src/renderer-defs.ts)、[renderer-loaders.ts](../../../../../packages/vamis/src/renderer-loaders.ts)、[PreviewFrame.vue](../../../../../playground/src/views/PreviewFrame.vue)、[preview-frame.css](../../../../../playground/src/preview-frame.css)、[vite.config.ts](../../../../../playground/vite.config.ts)、[gen-renderer-defs.mjs](../../../../../scripts/gen-renderer-defs.mjs)、[preview-css-prune.mjs](../../../../../scripts/preview-css-prune.mjs)、[preview-size.mjs](../../../../../scripts/preview-size.mjs)

## 1. 量化基线（优化前）

口径与 [preview-size.mjs](../../../../../scripts/preview-size.mjs) 相同：`preview-frame.html` 直接引用的 `script` / `modulepreload` / `stylesheet`（含 `<link>` 的 `fontawesome.css`），并递归跟随 JS 静态 `import`；**不计**运行后按 schema 懒加载的渲染器 / echarts / exceljs 分块，也**不计**按需字体文件。生产构建 `vite build` 原始字节 + gzip(level 6) + brotli。

| 资源 | 原始 | gzip | brotli |
|---|---:|---:|---:|
| 全量渲染器 `VamisApp*.js`（145 个渲染器文件 / 163 条注册静态打进） | 1,693,329 | 496,667 | 391,319 |
| `preview-frame-*.js`（核心 + UI 共享块） | 462,329 | 151,015 | 124,969 |
| `markdown-*.js`（被全量注册链静态带入） | 105,389 | 46,950 | 38,012 |
| `previewFrame-*.js` 入口 | 1,262 | 733 | 639 |
| `vue-*.js` + `yaml-*.js` | 234,718 | 83,707 | 75,224 |
| **JS 合计** | **2,497,027** | **779,072** | **630,163** |
| `previewFrame-*.css` + `VamisApp-*.css` | 1,319,253 | 192,799 | 108,432 |
| `fontawesome.css` | 95,042 | 25,052 | 20,916 |
| **初始静态合计** | **3,911,322** | **997,308** | **759,755** |

主因：

1. **全量 `register.ts`**：`VamisApp` 分块 1.69MB 包含全部 145 个渲染器与 163 条注册；移动预览只展示一个示例，却下载整包（chart 示例还会再拉 echarts 4.08MB）。
2. **helper CSS**：`packages/vamis-ui/src/helpers*.css` 共 818,268 B 源文件，显式覆盖 8,359 个 helper 类及 `m:` / `pc:` 响应式变体；编译后 helper 规则约 568KB。另 `preview-frame.css` 的 `@source ../../packages/**` 扫进编辑器 / SDK 的工具类。
3. **375px 视口下永远不命中的 `min-width>375px` 媒体块**：实测 250,196 B（`pc:` helper、Tailwind `sm:` / `md:` / `lg:` 与组件桌面断点）。

## 2. 改动

### 2.1 拆注册表 / 按需渲染器（不另打 mobile SDK）

- 新增 [gen-renderer-defs.mjs](../../../../../scripts/gen-renderer-defs.mjs)：从全量注册表 `packages/vamis/src/register.ts` + `extras/*.ts`（唯一真源，保持原样）生成：
  - [renderer-defs.ts](../../../../../packages/vamis/src/renderer-defs.ts)：163 条 `type / alias / 选项 / file`，与全量注册共用同一份元数据。
  - [renderer-loaders.ts](../../../../../packages/vamis/src/renderer-loaders.ts)：145 个渲染器文件 → 独立动态 `import()`。
- 新增 [register-lazy.ts](../../../../../packages/vamis/src/register-lazy.ts)：用 `defineAsyncComponent` 按文件包装异步组件，按 `RENDERER_DEFS` 顺序 `registerRenderer`；`preloadLazyRenderers(schema)` 在挂载前递归收集 schema 里的 `type`（含 alias / `test` 兜底）并预取对应分块；拉取失败会清掉 pending 缓存以允许重试；运行期接口 / 动态 schema 出现的新 type 仍由异步组件按需加载。
- 新增 `vamis/lazy` 入口（[lazy.ts](../../../../../packages/vamis/src/lazy.ts)）：只带按需注册表 + `VamisRoot`，不 import 全量 `register.ts`。`vamis` 默认入口、文档桌面预览、SDK 均保持不变；没有新的 mobile SDK。
- [PreviewFrame.vue](../../../../../playground/src/views/PreviewFrame.vue) 改从 `vamis/lazy` 导入：收到 schema 后先 `preloadLazyRenderers` 再挂载，双 `nextTick` 后发 `PREVIEW_PAINTED`；消息带序号，快速连发只应用最后一条。
- [vite.config.ts](../../../../../playground/vite.config.ts) / [tsconfig.json](../../../../../playground/tsconfig.json) / [packages/vamis/package.json](../../../../../packages/vamis/package.json)：新增 `vamis/lazy` 别名与导出。

### 2.2 裁剪不可达 CSS

- [preview-frame.css](../../../../../playground/src/preview-frame.css)：`@source` 从 `packages/**` 收窄到预览实际会加载的 `vamis-ui` / `vamis-core` / `vamis-formula` / `vamis` 四个包，不扫编辑器 / SDK。
- [vite.config.ts](../../../../../playground/vite.config.ts) 的 `previewCssPrune()`：仅对 `previewFrame-*.css`，在 `generateBundle` 用 [preview-css-prune.mjs](../../../../../scripts/preview-css-prune.mjs) 整块删除 `@media (min-width: >375px)`（含 `rem` / `em` 换算与嵌套）；预览 iframe 固定 375×812（[preview-frame.ts](../../../../../playground/src/docs/preview-frame.ts) `MOBILE_PREVIEW_HEIGHT = 812`），这些规则永不命中。带逗号 / `not` 的 media query 保守保留。dev 模式不裁剪（规则本来也不会命中）。
- 构建日志：`previewFrame-*.css` 裁掉 39 个媒体块，`1,302,505 → 1,054,622` bytes。

### 2.3 体积回归门禁

- [preview-size.mjs](../../../../../scripts/preview-size.mjs)：计算初始静态载荷，预算 `raw ≤ 2,200,000` / `gzip ≤ 520,000` / `brotli ≤ 410,000` / `jsRaw ≤ 1,000,000`，并断言预览 CSS 不残留 `min-width>375px` 媒体块；`pnpm build` 末尾自动执行，`pnpm preview:size` 可单独跑。
- `pnpm test` 开头跑 `node scripts/gen-renderer-defs.mjs --check`，注册表漂移直接失败；根 `package.json` 另提供 `pnpm registry:gen` / `pnpm registry:check`。
- 单测（`packages/vamis-sdk/__tests__/`，3 文件 8 条）：`preview-css-prune.test.ts`（3）、`preview-registry.test.ts`（3，生成元数据 vs 全量运行时注册表 / loader 文件完整性）、`preview-lazy-register.test.ts`（2，异步包装与按需 chunk 加载）。
- `.github/workflows/ci.yml` 增加 `pnpm build` 步骤（`pnpm build` 已含 `preview:size`），`.github/workflows/pages.yml` 的 `pnpm build` 同步生效。

## 3. 优化后结果

| 资源（初始静态） | 原始 | gzip | brotli |
|---|---:|---:|---:|
| `previewFrame-*.js` 入口（元数据 + loader 表） | 46,103 | 11,347 | 9,557 |
| `preview-frame-*.js`（核心 + UI 共享块） | 460,699 | 150,405 | 124,588 |
| `VamisApp*.js`（根壳 + OverlayHost 等） | 153,569 | 49,764 | 43,235 |
| `vue-*.js` + `yaml-*.js` | 236,626 | 84,472 | 75,955 |
| **JS 合计** | **896,997** | **295,988** | **253,335** |
| `previewFrame-*.css` | 1,056,207 | 160,707 | 100,495 |
| `fontawesome.css` | 95,042 | 25,052 | 20,916 |
| **初始静态合计** | **2,048,246** | **481,747** | **374,746** |

- 相对优化前：**原始 −47.6%**（3,911,322 → 2,048,246）、**gzip −51.7%**（997,308 → 481,747）、**brotli −50.7%**（759,755 → 374,746）。
- JS −64.1%（2,497,027 → 896,997）；CSS −19.9%（1,319,253 → 1,056,207，VamisApp 3,016 B 壳 CSS 并入入口 CSS；预览 CSS 本体 −19.8%）。
- 按 schema 懒加载：page 示例只拉 `Page` + `Tpl` 等约 12 个小块；input-text 拉 `Form` / `InputText` 等；select 再拉 `Select` / `PopUp` / `PickerFade`；table 拉 `Service` / `Table` / `Table2` 等；未出现 chart 时不会加载 echarts。交互点击弹框时继续按需加载 `Tpl` / `each` / `Popover` 等分块。`Dialog` 模态继续由 `OverlayHost` 提供，未走全量注册。
- `pnpm preview:size`：通过（预算见 §2.3）。`pnpm typecheck`：**0**（vue-tsc --noEmit）。

## 4. 真实双站浏览器证据

**工具**：Playwright Chromium（[verify.mjs](../../../../../.gstack/preview-size-verify-2026-12-24/verify.mjs)，产出在 `.gstack/preview-size-verify-2026-12-24/`，均落入已 ignore 的 `.gstack/`）：

- 页面（6）：`page`、`form/input-text`、`form/select`、`table`、`tpl`、`dialog`；桌面另验 `page`、`form/input-text`。
- 配置：移动预览 375px（Vamis 单例 iframe 375×812；Amis `.mobile-frame` iframe 内容 365×490）× 浅 / 深色；桌面文档预览（1350×1000）× 浅 / 深色。
- 两套对照：
  1. **优化后 vs 优化前**（4173 vs 4174，同 HEAD + 同 seeded mock 数据）：12 次移动运行 + 4 次桌面运行，另 3 种交互（dialog-open / select-open / input-fill）+ 2 次顶栏切深色。`report.json`：`newVsBaseMobile` 12/12 `diffCount=0` 且截图 SHA-256 全等；`newVsBaseDesktop` 4/4 全等；交互 `vamisNewVsBase=[]`；`themeSwitchEqual=true`（两边 iframe `dark=true`、`.vamis-preview-page` 背景 `rgb(15,21,30)`）。
  2. **Vamis vs Amis**（同主路径首例 / 同状态，Amis `http://localhost:8888/zh-CN`）：12 次移动 + 4 次桌面，`vamisVsAmis` 12/12 归一化文案相等（表格随机 mock 串归一到 `Trident - RAND`）；交互：两站点击弹框都出现「弹框标题 / 这是一个弹框 / 取消 / 确认」；打开选择器都出现同一组选项（`A 值：a ... C 值：c`）；input 输入都写入 `vamis-test`。
- 首次可见无空白：[ready-check.json](../../../../../.gstack/preview-size-verify-2026-12-24/metrics/ready-check.json) 在 `.is-ready` 首次出现时读取 iframe：6/6 页面 `opacity:1` 且文案 / `.vamis-node` 已渲染（例：page「标题 Hello World!」/ 2 节点；input-text「表单 text 提交」/ 3 节点；dialog「点击弹框」/ 2 节点）。
- 产物：`shots/` 59 张脚本截图（36 移动双站 + 12 桌面 + 11 交互）+ `metrics/` 59 份场景盒模型 / 计算样式 JSON + `ready-check.json` + `report.json`；优化前后基线产物在 `baseline-dist/`。

### 与 Amis 的差异（均为既有宿主 / 全局皮肤差异，本任务未改动，优化前后 diff = 0）

| # | 项 | Vamis | Amis 6.13.0 | Amis 源码依据 / 既有记录 | 处理 |
|---|---|---|---|---|---|
| 1 | 移动 iframe 宿主 | 375×812，无边框，`preview-frame.css` `.vamis-preview-page` padding 16px（根 375×812，内容 343） | `.mobile-frame` `width=375` + `style.scss` `border: 5px solid #565656` → 内容 365×490（外部高 500） | `../amis/examples/components/SchemaRender.jsx:355-368`、`../amis/examples/style.scss` `.mobile-frame`；此前的 [panel 双站规格](../layout/2026-12-22-panel-dual-site-verify.md) #10 | 不改；固定 375 预览宿主差异，非本任务范围 |
| 2 | 移动全局字号行高与画布 | 页面 / FormItem 14px / 21px；根背景 `oklch(0.97 0.008 250)`（深色 `rgb(15,21,30)`），`.vamis-preview-page` 有 16px padding | 文档移动预览 16px / 24px；`#root.app-wrapper` 365×490 透明背景、自身无 padding | [combo 输入批双站规格](../form/2026-12-24-combo-input-batch-verify.md) §5 #11；Amis `examples/mobile.html` 加载 `amis/lib/themes/cxd.css` / `helper.css` | 不改；全局移动主题缺口已在 CONTEXT 后续计划 7 记录，不抬任何组件百分比 |
| 3 | 深色画布 / Page / 表格 token | 深色 canvas `rgb(15,21,30)`、Page `rgb(18,26,37)`、表头 `rgb(32,43,58)`、数据格 `rgb(24,34,48)` | 深色 Page `rgb(7,13,20)`、表头 `rgb(21,28,38)`、数据格透明 | `../amis/packages/amis-ui/scss/themes/_dark-variables.scss`；CONTEXT「深色主题层级」与既有深色回归规格 | 不改；既有深色全局色阶差异（本任务未动 token） |
| 4 | 表格列 / 表头圆角 | `th` 圆角 0px；`td` 显式白底（浅）/ `rgb(24,34,48)`（深）；列宽随 343 容器 193.48px | `th` 圆角 4px；`td` 透明；列宽随 365 容器 208.56px | `../amis/packages/amis-ui/scss/components/_table.scss` + `_cxd-variables.scss`；`packages/vamis-ui/src/styles.css` `--table-*` token | 不改；既有 Table token / 宿主宽度差；随宿主 375 固定后布局规则一致 |
| 5 | Primary 按钮皮肤 | padding 上下 0px、boxShadow none；深色 primary `rgb(36,104,242)` / 文字 `rgb(255,255,255)` | padding 上下 4px、boxShadow `rgba(0,0,0,0) 0 0 0 0`；深色 primary `rgb(22,119,255)` / 文字 `rgb(247,248,250)` | `../amis/packages/amis-ui/scss/components/_button.scss`、`_cxd-variables.scss` / `_dark-variables.scss`；CONTEXT 记录 Vamis Button 默认皮肤差 | 不改；全局按钮皮肤差，非本任务范围 |
| 6 | Select 触发器 | 浅色透明底、圆角 0、text-align start；深色透明底、圆角 0 | 浅色白底 `rgb(255,255,255)`、圆角 4px、text-align left；深色 `rgb(7,13,20)`、圆角 2px | `../amis/packages/amis-ui/scss/components/form/_select.scss`；CONTEXT / 既有表单批记录 | 不改；既有 Select 皮肤差；打开后的选项文案 / 交互两站一致 |
| 7 | 弹框关闭文案 | 弹框 DOM 文案含标题栏「关闭」与底栏「关闭」 | 文案为「弹框标题 这是一个弹框 取消 确认」 | `../amis/packages/amis/src/renderers/Dialog.tsx` 与 Vamis `OverlayHost.vue` 既有浮层壳 | 不改；既有浮层皮肤差（优化前后 DOM 完全一致） |
| 8 | 表格宽度 / 自动列宽 | 343 容器下 th/td 193.48px | 365 容器下 208.56px | 行 1–2 宿主宽度差 + mock 随机串长度；seeded 后优化前后列宽完全相等 | 不改；宿主差异所致 |

> 本任务交付的是**文档移动预览的加载体积优化**，不是组件 UI 的新实现；没有提升任何组件 TODO 百分比、没有标 80%+/100%，也没有改 Amis 对齐所需的全局皮肤 / 主题 token。优化前后同页同数据同状态截图与盒模型 / 计算样式差为 0；上表列出的是实际 Vamis vs Amis 仍存在的既有差异及其源码 / 规格依据。

## 5. 回归与风险

- `pnpm typecheck`：**0**。
- 单测：新增 8 条（3 文件）全部通过。`pnpm test` 实测 formula **185/185**、core **1348/1351**、editor **25/25**、sdk **979/981**（合计 2537/2542 通过）；5 条既有失败均非本任务：core 的 `spec-layout`（根目录既有 `2026-12-23-amis-upstream-3-commits-eval.md` 未入白名单）、`group`（`website/src/components/form/group.md` 进度仍写 75% 与 TODO 不一致）、`mock-brand`（`group.md:305` 正文用「Amis」），sdk 的 `input-table-highlight`、`i18n`。本任务新规格放在 `specs/component/other/`，不新增根 spec。
- 风险 / 后续：
  - 新增渲染器仍只改 `register.ts` / `extras/*.ts`，必须跑 `pnpm registry:gen`（否则 `pnpm test` / `registry:check` 失败）。
  - 移动预览预取依赖 schema 里的静态 `type`；接口 / 表达式在运行期返回的新 type 由 `defineAsyncComponent` 兜底按需拉取（首次可能有一帧异步解析延迟）。
  - 仍有约 382KB 编译后 helper 规则（全部 `m:` / hover / 调色盘）；后续若要再砍，可按 schema 用到的 helper 族拆按需样式，不另打 mobile SDK。
  - CSS 裁剪只在生产构建插件里执行（dev 不裁），且只在固定 375px iframe 的前提成立；如果把 `preview-frame.html` 当作独立桌面页使用，桌面断点会被裁掉。
