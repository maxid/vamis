# InputSignature 内嵌弹窗 / 上传 / 图标 / 移动 UA 80% 收口验证规格

> 日期：2026-12-29 · 类型：`input-signature`（接续 [2026-12-23 重型输入控件验证](./2026-12-23-heavy-input-todo-verify.md) 的 65% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/InputSignature.tsx`、`amis-ui/src/components/Signature.tsx`、`amis-ui/scss/components/_signature.scss`、`amis-ui/scss/components/_modal.scss`、`amis-ui/src/utils/smoothSignature.ts`、文档 `input-signature.md`）
> Vamis：`http://127.0.0.1:5173/components/form/input-signature`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/input-signature`
> 证据目录：`.gstack/input-signature-completion-verify-2026-12-29/`（`report.json`、`mobile/report.json`、`dark/report.json`、`sdk-live/report.json`、截图与脚本，gitignored）

## 1. 本批实现

- `packages/vamis/src/renderers/form/InputSignature.vue`
  - 画布尺寸：`measureSize` 对齐 Amis `initCanvas`（非内嵌 `width/height`；内嵌默认宽=弹窗 body 内容宽、高 `min(height || width/2-40, bodyHeight-40)`；弹内全屏宽 `width || bodyWidth-40`、高 `bodyHeight`）；内嵌弹窗 body 尺寸使用去 padding 的内容宽。
  - 内嵌弹窗：`DialogContent :show-close-button="false"` + `sr-only` 标题；`overlayClass` 0.7；全尺寸 30px inset；body/footer 结构对齐 Amis Modal-full；弹内全屏切换 `is-fullscreen`（row-reverse、工具栏宽 32 + actions rotate 90°、footer 隐藏、取消/确认进入工具栏右侧）；移动 UA（`isMobileDevice`）且 `innerWidth<768` 初始全屏并隐藏全屏切换；关闭弹窗清理未确认笔画、重置全屏状态。
  - 确认导出：`snapshotDataUrl` 非全屏直接 `toDataURL`；全屏新建 offscreen canvas 宽高互换、`rotate(-PI/2)` + `drawImage(el, -w, 0, w, h)`，对齐 Amis `sign.getRotateCanvas(-90).toDataURL()`。
  - 图标：`clearBtnIcon`（默认 `close`）、`undoBtnIcon`（默认 `undo-normal`）、`confirmBtnIcon`（可选）、`embedConfirmIcon`/`ebmedCancelIcon`（可选）、`embedBtnIcon`（默认 `fas fa-pen`），经 `resolveVamisIcon` + `IconMark`，自定义图标也用 `aria-label` 回退/自定义文案。
  - `uploadApi`：`snapshot` dataURL → `dataUrlToFile`（`signature.png`，保留 mime）→ core `normalizeApi`/`requestApi`（默认 `data: { file }`, `dataType: 'form-data'`, method `post`；自定义 `api.data` 原样提交）→ 成功 `值 = data.value || data.url || data`，写值前 `emitChange(最终值)`；失败写 `''` + `env.alert(msg || env.translate('File.errorRetry'))`；上传中关闭弹窗、预览位显示 `VamisSpinnerMark`，完成后移除 spinner 并显示 preview/更新文案；`uploading` 期间不阻止外部交互；`embedBtnLabel` 作者文案优先（否则无值“点击签名”/有值“更新签名”）。
  - `change` 事件：payload `{...data, value, [name]: value}`；普通 confirm `value=dataURL`，上传成功 `value=上传结果`；preventDefault 阻断写值，普通内嵌保持弹窗打开；清空/预览删除写 `undefined` 不派 change；`uploadApi` 失败不派 change。
- `packages/vamis/src/renderers/form/InputSignature.meta.ts` / `InputSignature.locale.ts`
  - 新增契约属性 `clearBtnIcon` / `undoBtnIcon` / `confirmBtnIcon` / `embedConfirmIcon` / `ebmedCancelIcon` / `embedBtnIcon` / `uploadApi`（含中文/英文标签与说明）；属性总数 48→**55**；更新 `change` 事件描述与 `NON_PROPERTY_FIELDS`（移除已消费的 uploadApi/图标，保留 `backgroundColor`/`fullScreen`/`embedCancelLabel`）。
- `packages/vamis-ui/src/styles.css`
  - 移除 `.vamis-signature` 根多余 `background: var(--background)`（对齐 Amis 透明根）；按钮 `padding-inline:12px`、`gap:0`、图标 14×14、字号 token（`var(--fontSizeBase)`，满足样式守卫）；embed 按钮 gap 0。
  - 弹窗：`.vamis-signature__overlay` rgba(0,0,0,.7)；`.vamis-signature__dialog` `top:30 left:50 width:calc(100vw - 60px) height:calc(100vh - 60px) padding:24px 0 border-radius:6 overflow:hidden`；body flex column margin 16/24 padding 0 24；footer 高 32（<576px 44px）；弹内全屏 row-reverse/工具栏 32/rotate 90。
  - 保留非内嵌全屏固定视口浮层（`.vamis-signature.is-fullscreen`），加 spinner 样式。
- `packages/vamis-editor/src/panel-metadata.ts`
  - `buildInputSignaturePanel` Buttons 组补 clear/undo/confirm/embed 图标与 uploadApi（embed visibleOn）；`embedBtnLabel` 保持自动收集以兼容 A/B filter 排除。
- 测试
  - 新增 `packages/vamis-sdk/__tests__/input-signature-enhancements-ui.test.ts` **5 条**：自定义图标/文案/默认图标与弹窗图标；弹内全屏 footer 隐藏/右侧取消确认/-90° 旋转导出；uploadApi form-data file + spinner + 写 URL/更新文案/change；uploadApi 失败写 `''` + alert + 无 change；移动 UA (<768) 自动全屏/隐藏全屏切换/导出旋转。
  - 更新 `packages/vamis-editor/src/input-signature-contract.test.ts`（55、own 列表/非属性）、`input-signature-roundtrip.test.ts`（55/54）、`panel-metadata.ts` 专用面板；`b-formb2-pure-locales.test.ts` 计数同步（含 input-formula 53）。

## 2. 自动化与门禁

- `pnpm --filter @maxid-open/vamis-sdk exec vitest run __tests__/input-signature-enhancements-ui.test.ts` → **5/5**
- 既有 InputSignature 回归（`input-signature-contract-runtime.test.ts` 2 + `heavy-input-batch-ui.test.ts` 22 + `b-formb2-runtime-i18n-host.test.ts` 1）→ **25/25**
- 编辑器定向（`input-signature-contract` 2、`input-signature-roundtrip` 1、`input-signature-editor` 1、`b-formb2-pure-locales` 1）→ **5/5**
- `pnpm --filter @maxid-open/vamis-core test -- __tests__/style-system.test.ts` → **171 文件 1585 测试通过**（收口 `font-size` 用 `var(--fontSizeBase)`）
- SDK 全量：`pnpm --filter @maxid-open/vamis-sdk test` → **282 文件 1767 测试通过**（含并行工作区新增测试；本组件新增 1 文件 5 条）
- `pnpm typecheck` → **0**
- `pnpm contract:plan` / `pnpm contract:plan:check` → 通过（属性总数 **4856**，InputSignature 契P55）
- `git diff --check` → 通过

## 3. 桌面浅色双站 5 示例（1350×1000，`report.json` / `desktop-examples/`）

两站均 `pageerror: []`；Vamis 文档 5 示例与 Amis 5 示例一一对应。

| 示例 | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法 | root 738×249.5，canvas 738×201.5（attr 738×200），按钮 40×32/40×32/40×32/确认 54×32，画布 bg `[239,239,239]`，根透明 | root 736×248，canvas 736×200（attr 736×200），按钮同尺寸，画布 bg 同，根透明 | 一致（宿主 2px/边框子像素差） |
| 自定义按钮名称 | 按钮 重置 72×32 / 上一步 86×32 / icon 40×32 / 确定 54×32 | 同尺寸与文案 | 一致 |
| 自定义颜色 | canvas bg `[255,255,255]`；绘制后红色像素 813 | bg `[255,255,255]`；红色像素 923 | 行为/颜色一致；笔画算法像素数差 |
| 配合图片实时预览 | 绘制→确认：预览 img `data:image/png;base64,...` 110×110 | 同 | 一致 |
| 内嵌模式 | 弹窗 1290×940 @(30,30)，canvas 1240×581.1 @(55,71)，toolbar y660.1，footer x31 y913 1288×32，按钮 72×32 @x1143/1223 y913，overlay `rgba(0,0,0,0.7)`；弹内切换全屏：body 1240×850、canvas 1199.2×850 @(95.8,71)/attr 1200×850、toolbar x55 32×850、transform `matrix(0,1,-1,0,0,0)`、footer display none、按钮文本 `["","","","取消","确认"]`；绘制确认后弹窗关闭、preview img dataURL 75.3×30、触发按钮“更新签名” | 弹窗 1290×940 @(30,30)，canvas 1240×580 @(55,71)，toolbar y659 1240×40，footer x31 y913 1288×32，按钮 72×32 @x1143/1223 y913，overlay 0.7；弹内全屏：wrapper 1288×850（含 24px padding）、canvas 1200×850 @(95,71)、toolbar x55 32×850、transform 同、footer none、按钮文本同；确认后弹窗关闭、preview img 75.3×30、触发按钮“更新签名” | 一致（canvas 高 0.1–1.1px 差） |
| 交互（基本） | 绘制变化 true，撤销回到空白 true | 同 | 一致 |

## 4. 桌面深色 / 375 移动 / 移动 UA

- **桌面深色**（`dark/report.json`，5 示例 + 弹窗，两站 `errors: []`）：
  - 根均透明；画布底色一致（默认 `[239,239,239]`、自定义颜色 `[255,255,255]`）；按钮颜色 Amis `rgb(7,13,20)` / Vamis `rgb(24,34,48)`（全局深色 Button token 差）；
  - 弹窗 1290×940 一致、canvas 1240×580 vs 581.1、背景 Amis `rgb(7,13,20)` / Vamis `rgb(24,34,48)`（卡片 token 差）、canvas 配色一致。
  - 移动深色基本：两站 0 error，根透明，canvas 背景一致，几何见下。
- **375 移动文档**（`mobile/report.json`，两站 `errors: []`；Amis iframe 365×490 vs Vamis iframe 375×812）：
  - 5 示例：按钮尺寸两站一致（icon 40×32、重置 72×32、上一步 86×32、确认/确定 54×32、内嵌触发 100×32）；颜色示例 bg `[255,255,255]` 其余 `[239,239,239]`；基本绘制变化 true；
  - 几何：Vamis canvas 宽 223.9（示例 0/2/3）/311（自定义按钮无 label）/224 与 Amis 239.8/333/240（移动表单值区全局宽差），Vamis 高 200 vs Amis 160.5（Amis `initCanvas` 在移动父容器把 height 200 夹到 `clientHeight-40≈160`，Vamis 按 `height:200` 渲染）；
  - 内嵌弹窗：Amis 305×430 @(30,30) / footer 303×44 / canvas 255×160.7 / 按钮 123.5×44；Vamis 315×752 @(30,30) / footer 313×44 / canvas 265×160 / 按钮 128.5×44（均随宿主视口宽度差 10px）；overlay 0.7；取消后弹窗卸载 closedCount 0。
- **移动 UA + `<768px`**（iPhone UA；Amis 文档 iframe / Vamis SDK live，`sdk-live/report.json`）：
  - Amis（iframe 365×490）：弹窗 305×430 @(30,30)，body 255×340，canvas 215.7×340 / attr 215×340，toolbar x55 32×340，transform 旋转；footer 无；按钮 32×40 / 32×40 / 32×54 / 32×54（左清空/撤销 + 右取消/确认）。
  - Vamis（viewport 375×812）：弹窗 315×752 @(30,30)，body 313×662，canvas 225×662 / attr 225×662，toolbar x55 32×662，transform 旋转；footer 无；按钮尺寸/位置与 Amis 完全同型（32×40/32×40/32×54/32×54）；绘制确认后写 8590 字符 PNG dataURL，弹窗关闭。
- **SDK live 自定义图标/上传**（`sdk-live/report.json`）：
  - 桌面 SDK：`embedBtnIcon:'pencil'` 渲染 `icon-pencil`；`clearBtnIcon:'trash'` / `undoBtnIcon:'star'` / `confirmBtnIcon:'check'` 全部 `icon-*` 命中；`uploadApi:'/api/upload/file'` 经 dev mock 返回 URL 并写入 form data（`data.sig = https://vamis.example/upload/fis3-react.md`，preview img src 同步，spinner false，0 error；mock handler 对未解析文件名的 multipart 返回默认名 `fis3-react.md`，单测验证实际请求 `file.name === 'signature.png'` 且 `dataType: form-data`）。
- **非内嵌全屏差异证据**（`amis-fullscreen-loop-probe.txt`）：Amis 点击全屏后高度按 50→1000ms 采样为 212→232→268→340→462（持续自增不收敛）；Vamis 固定浮层稳定 1350×1000、canvas 1302×860（无循环）。两端确认导出均旋转 -90°（弹内全屏与单测覆盖 Vamis 旋转调用 `rotate(-PI/2)`/`drawImage`）。

## 5. 与 Amis 的差异（可数）

1. **笔画算法**：`smooth-signature` 贝塞尔历史栈 + 压感笔宽 vs Vamis Pointer/DPR + 二次曲线固定线宽 2；dataURL 字节与红色像素数（813 vs 923）不逐字节一致。
2. **非内嵌全屏**：Vamis 固定视口浮层稳定；Amis 容器内 row-reverse 但 ResizeSensor 高度自增循环（212→232→268→340→462…）；Vamis 不复刻循环，导入同样 -90° 旋转。
3. **宿主/子像素几何**：桌面宿主 736 vs 738（全局文档 2px）、移动值区 223.9 vs 239.8；画布边框 token `rgb(184,186,191)` vs `#aaa`；画布高 200 vs 201.5（Vamis `box-sizing` 固定）、弹窗 canvas 高 580 vs 581.1；移动 Amis `height` 被父容器夹到 160、Vamis 按 200。
4. **弹窗结构**：Vamis `.vamis-signature__dialog-body` 合并 Modal-body + Embed-Body 的 padding/fullscreen 盒（可见几何一致）；Vamis `sr-only` 标题（可访问性，视觉无标题）。
5. **`embedBtnLabel`**：Vamis 始终优先作者文案；Amis `embedBtnLabel || data ? update : label` 优先级会显示“更新签名”。
6. **未接/扩展**：`themeCss`/`wrapperCustomStyle` 未接；`readOnly` 为 Vamis 扩展；`backgroundColor`/`fullScreen`/`embedCancelLabel` 不消费；`uploadApi` 自定义 `data` 原样提交；深色按钮/卡片背景使用 Vamis token（`rgb(24,34,48)` vs `rgb(7,13,20)`）。

## 6. 对照与结论

- `pnpm sdk:build` + `pnpm compare --page input-signature` → **5/5 · pass 5 · fail 0 · p0-fail 0**（`sig-compare-desktop-final.log`）
- `pnpm compare --page input-signature --mobile` → **5/5 · pass 5 · fail 0 · p0-fail 0**（`sig-compare-mobile-final.log`；生成报告已覆盖为移动 5/5）
- **65% → 80%**：文档 5 示例桌面双站逐章、交互（绘制/撤销/预览/内嵌弹窗/全屏/取消）一致，深色与 375 移动/移动 UA 核对，SDK compare 桌面/移动 5/5，上传/图标/旋转导出/移动全屏均有回归；剩余差异为可数项（算法字节、非内嵌全屏策略、宿主/子像素、弹窗 header/结构、自定义文案优先级、themeCss/扩展字段），不宣称 100%。
- 进度统计：TODO ≥80 **147→148**、数据输入 ≥80 **67→68**、全表均值 **86.2%→86.3%**（86.2516）。
