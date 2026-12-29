# InputSignature 签名 · `input-signature` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/input-signature) · Amis：`/zh-CN/components/form/input-signature`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Canvas 签名面板：Pointer 事件 + DPR 坐标缩放、二次曲线平滑笔画、撤销/清空/确认；`width`/`height`/`color`/`bgColor`；按钮文案与全部 Amis 源码图标覆盖字段；全屏切换（确认导出 -90° 旋转）；`embed` 全尺寸弹窗（几何对齐 Amis Modal-full，弹内全屏切换），移动设备 UA `<768px` 自动全屏；`uploadApi` 以上传 PNG 的 form-data `file` 字段并回写 `value/url/data`，失败写空并 alert。桌面 5 个文档示例 + 事件/禁用/图标/上传双站或单测核过，深色/375 移动/移动 UA 核对，SDK compare 桌面/移动 **5/5**，进度 80%。

## 1. 边界与优先级（先读）

1. **值**：确认时写 PNG dataURL（内嵌 + `uploadApi` 写上传响应 `value || url || data`）；清空/预览删除写 `undefined`；失败写 `''`；不在每次落笔时写值。
2. **坐标**：Pointer 坐标按 canvas 渲染矩形与逻辑尺寸比例换算；DPR 缩放画布 backing store，样式宽高用逻辑 px。
3. **输入**：Pointer 事件支持鼠标/触控笔/触控（`touch-action: none`、pointer capture best-effort）；`disabled` / `disabledOn` 由 FormItem/SchemaRenderer 传入；`readOnly` 为 Vamis 扩展。
4. **安全 / 边界**：渲染器不直接 fetch；`uploadApi` 经 core `normalizeApi` + `requestApi` 走 `env.fetcher`。dataURL 仅图片字符串；不引入外部签名库。
5. **包边界**：无 `<style>`、无 fetch；样式统一在 `packages/vamis-ui/src/styles.css`；图标走 `resolveVamisIcon` / `IconMark`。

### 边界用例

- 空/画线/撤销/清空/重复签名/disabled/readOnly/外部 setValue/reset
- 自定义文案、自定义图标（`close`/`trash`/`star`/`check`/`failure` 等注册名与 `fa fa-*`）
- 内嵌弹窗：打开/取消不写/绘制确认写值关闭/预览删除/再次打开清空未确认笔画
- 内嵌弹窗全屏切换（桌面）：footer 隐藏、右侧取消/确认、旋转工具栏、-90° 导出
- 移动 UA + `<768px`：初始全屏、隐藏全屏切换、footer 隐藏、右侧取消/确认
- `uploadApi`：form-data `file` 上传、loading spinner、成功回写 `value/url/data` 与 preview/文案、失败写 `''` + `env.alert`、自定义 `api.data` 原样提交
- 非内嵌全屏：固定视口浮层、确认 -90° 旋转导出（不复刻 Amis ResizeSensor 高度自增循环）
- 深色 / 375 移动 / 文档 5 示例（基本、自定义按钮、自定义颜色、图片预览、内嵌）

## 2. 复杂度

- 等级：**L 重**（Amis：`InputSignature.tsx` 219 行 + `Signature.tsx` 320 行 + `_signature.scss`；Vamis：`InputSignature.vue` 约 590 行 + 样式 170 行）。
- 依赖：`FormItem`、canvas 2D、core `requestApi`/`normalizeApi`、`resolveVamisIcon`、`Dialog`（reka-ui）。

## 3. 契约

| 属性 / 能力 | 语义 | 现状 |
|---|---|---|
| `name` / `value` | 签名字段与默认值（dataURL 或上传 URL） | 已接（`useFieldValue` 双向） |
| `width` / `height` | 画布逻辑尺寸（min 200 / 160；内嵌默认宽=弹窗内宽、高=min(height 或 width/2-40, 父高-40)） | 已接 |
| `color` / `bgColor` | 笔迹色 / 画布底色（默认 `#000` / `#efefef`） | 已接 |
| `clearBtnLabel` / `undoBtnLabel` / `confirmBtnLabel` | 按钮文案与 aria/tooltip 回退 | 已接 |
| `clearBtnIcon` / `undoBtnIcon` / `confirmBtnIcon` | 自定义图标（默认 `close` / `undo-normal`；确认可选） | 已接（`resolveVamisIcon`） |
| `embedConfirmLabel` / `embedConfirmIcon` | 内嵌确认文案/图标（默认 `确认`） | 已接 |
| `ebmedCancelLabel` / `ebmedCancelIcon` | 内嵌取消文案/图标（沿用 Amis 拼写，默认 `取消`） | 已接 |
| `embed` / `embedBtnLabel` / `embedBtnIcon` | 按钮式内嵌弹窗；自定义文案优先，图标默认 `fas fa-pen` | 已接 |
| `uploadApi` | 仅 `embed`：base64→`signature.png` File，`dataType: form-data`，成功回写 `value||url||data`，失败 `''` + `env.alert` | 已接经 core pipeline |
| `readOnly` | Vamis 扩展只读（阻止绘制/打开/删除） | 已接 |
| `disabled` / `disabledOn` | 透传禁用；禁用按钮、阻止绘制 | 已接（SchemaRenderer） |
| `fullScreen` | 本地 UI 状态（非 schema 字段） | 全屏按钮/弹内切换 |
| `change` 事件 | 确认写值前 `runOnEvent('change')`，payload `{...data, value, [name]: value}`；prevented 阻断写入（普通内嵌保持弹窗打开） | 已接 |
| 宿主鼠标事件 | `click` / `mouseenter` / `mouseleave` | SchemaRenderer 宿主派发 |
| `themeCss` / `wrapperCustomStyle` | 全局 CustomStyle 管道 | 未接（`INPUT_SIGNATURE_STYLES=[]`） |
| `backgroundColor` / `embedCancelLabel` | 非真实字段（拼写/别名） | 不消费（meta 列明） |

契约：`INPUT_SIGNATURE_PROPERTIES` 55 项（G4 35 + 自有 20）、事件 4（change + 3 宿主鼠标）、样式 0；编辑器专用面板 `buildInputSignaturePanel` 含按钮/图标/上传字段与 embed visibleOn。

## 4. 架构

- [`form/InputSignature.vue`](../../../../packages/vamis/src/renderers/form/InputSignature.vue)：绘制/撤销/清空/确认、`measureSize` + `snapshotDataUrl`（全屏 -90° 旋转）、`uploadSignature`（core `requestApi`）、内嵌 Dialog 全屏布局与移动 UA 判定、图标解析、事件派发。
- [`form/InputSignature.meta.ts`](../../../../packages/vamis/src/renderers/form/InputSignature.meta.ts) / [`InputSignature.locale.ts`](../../../../packages/vamis/src/renderers/form/InputSignature.locale.ts)：契约属性、事件说明、中英词条。
- [`ui/styles.css`](../../../../packages/vamis-ui/src/styles.css)：`.vamis-signature*` 对齐 Amis `_signature.scss` + Modal-full 布局；按钮 12px 内边距/14px 图标/40×32 图标按钮；移动 footer 44px。
- [`panel-metadata.ts`](../../../../packages/vamis-editor/src/panel-metadata.ts)：`buildInputSignaturePanel` 专用面板。
- [`IconMark.vue`](../../../../packages/vamis/src/renderers/IconMark.vue) / [`icon-registry.ts`](../../../../packages/vamis/src/icon-registry.ts)：schema 图标解析（注册 SVG/URL/FA/内联 SVG）。

### 数据流

```text
pointerdown/move/up → 本地 strokes + paintCanvas（DPR/比例换算）→ 不写值
confirm → snapshotDataUrl（fullScreen 时 offscreen rotate -90°）
  ├─ 普通：emitChange(dataURL) → prevented? → setValue(dataURL)；embed 写值后 closeModal
  └─ embed + uploadApi：closeModal → uploading=true → requestApi(post, form-data {file})
        → 成功：emitChange(响应 value||url||data) → setValue；uploading=false
        → 失败：setValue('') + env.alert(msg || File.errorRetry)；不派 change
clear/preview delete → clearRect + setValue(undefined)
undo → 本地栈弹出一笔 + repaint（不写值/不派事件）
```

## 5. 样式 / 盒模型

- 根透明（不设背景），画布 `1px dashed var(--colors-neutral-fill-6)`，`max-width:100%`，`touch-action:none`。
- 工具栏高 40 + margin-top 8；按钮高 32、padding-inline 12、gap 0、图标 14×14，label 与图标间距 4px；图标按钮 40×32、文案按钮/确认 72×32/86×32/54×32 等与 Amis 计算值一致。
- 内嵌弹窗：内容 `top/left 30px`、`width/height calc(100vw/100vh - 60px)`、padding 24/0、圆角 6px；body `margin 16 0 24`、`padding 0 24`、flex 1；footer 高 32（<576px 44），按钮 72×32；遮罩 `rgba(0,0,0,0.7)`。
- 弹内全屏：body `row-reverse`、align stretch；工具栏宽 32、actions rotate 90°；footer 隐藏、右侧取消/确认进入工具栏；画布宽=内容宽-40、高=body 高。
- 非内嵌全屏：固定视口 `inset:0`、padding 24、gap 12、背景 `var(--card)`；未复刻 Amis 高度自增循环。

## 6. 当前状态与缺口

- **已验证**：桌面 5 示例与 Amis 5 示例逐章一致（canvas/工具栏按钮/图标/文案；图片预览示例确认后两站均出现 dataURL 图片；内嵌弹窗几何、全屏切换、确认后预览/更新文案、取消不写）；深色 0 pageerror（根透明、弹窗底色跟随卡片 token）；375 移动 5 示例 + 弹窗布局（footer 按钮 44px 均分）一致；移动 UA 内嵌自动全屏；`uploadApi` 成功/失败、自定义图标、全屏 -90° 导出单测与 SDK live 核对；SDK compare 桌面/移动 **5/5**；`pnpm typecheck` 0；SDK 全量 **282 文件 1767 测试**通过（含并行工作区新增测试）。
- **可数差异**：① smooth-signature vs 自实现二次曲线（dataURL 字节略差）；② 非内嵌全屏 Vamis 固定浮层 vs Amis 容器内 row-reverse 且 ResizeSensor 高度自增不收敛（不复刻循环）；③ 宿主宽桌面 736 vs 738、移动 223.9 vs 239.8（全局宿主差）、画布边框 token vs `#aaa`、画布高 200 vs 201.5、子弹层画布高 580 vs 581.1；④ 弹窗 sr-only 标题（可访问性，视觉无）；⑤ `embedBtnLabel` 作者文案优先 vs Amis JSX 优先级 bug；⑥ `themeCss`/`wrapperCustomStyle` 未接；`readOnly` Vamis 扩展。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-input-signature-completion-verify.md)；证据 `.gstack/input-signature-completion-verify-2026-12-29/`。

## 7. 验收

- 画线/撤销/清空/确认/预览/禁用/窄屏/深色；内嵌弹窗与全屏；上传成功失败；图标覆盖；移动 UA 自动全屏。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（5 个示例；`_signature.scss`、InputSignature/Signature 源码）
- [x] Vamis InputSignature / 样式 / 面板 / 图标解析已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（含源码扩展图标与 uploadApi）
- [x] 事件 / 动作逐项核对（change + 3 宿主鼠标；无 Amis 动作表）
- [x] 边界用例逐项核对（桌面/深色/375 移动/移动 UA/上传成功失败/图标/旋转导出）
- [x] 组件页活示例运行、无 console error（桌面浅/深、移动浅/深）
- [x] `pnpm test`（新增 SDK 5 条；既有签名套件 25 条 + 编辑器定向 5 条全过；SDK 全量 282/1767）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page input-signature` 桌面 5/5
- [x] `pnpm compare --page input-signature --mobile` 移动 5/5
- [x] 深色 / 375px 窄屏 / 移动 UA 核对

## 8. 后续

- 可选：对齐 `themeCss` / `wrapperCustomStyle` 全局管道；非内嵌全屏视觉再贴近 Amis 布局（不复刻其高度循环）；压感笔宽算法增强。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：状态 35%→65%。Canvas 签名面板 Pointer/DPR/撤销/清空/确认、宽高颜色、按钮文案与默认图标、全屏、embed 弹窗；验证与差异见 [验证规格](../../../superpowers/specs/component/form/2026-12-23-heavy-input-todo-verify.md)。
>
> 2026-12-29 收口 65%→80%：内嵌弹窗全尺寸对齐 Amis Modal-full（1290×940/画布 1240×580/footer/遮罩/弹内全屏旋转工具栏与 -90° 导出）、`uploadApi` 上传与失败告警、全部按钮图标覆盖、移动 UA 自动全屏、按钮/根背景/画布盒模型对齐；双站 5 示例/深色/375/移动 UA 核对、compare 桌面/移动 5/5、新增 SDK 5 条回归；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-input-signature-completion-verify.md)。
