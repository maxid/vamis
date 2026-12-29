# TransferPicker 弹层穿梭 · `transfer-picker` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/form/transfer-picker) · Amis：`/zh-CN/components/form/transfer-picker`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

TransferPicker 对齐 Amis 6.13.0 `TransferPicker.tsx` + `amis-ui TransferPicker` + `PickerContainer` + `ResultBox`：结果框（placeholder、标签关闭直接提交、pencil、移动无 pencil 右箭头、`maxTagCount` 宽度/上限折叠 + `overflowTagPopover` 浮层）、`source` 变量/API 预加载（初始结果框即显示标签，弹层复用已加载 options 不重复请求）、桌面 `Dialog`（默认 500 / `pickerSize` 生效、树行距/标题/搜索/padding 对齐 Amis）内嵌 Transfer 全模式与草稿确认/取消、移动 `env.mobileUI` 切 `VamisPopUp` 400（取消/确认 60 顶栏、Transfer 纵向滚动）/草稿确认/取消/遮罩、`borderMode`、focus/blur/change 与 clear/reset/setValue。桌面 5 个文档示例双站逐章一致、375 移动几何/流程一致、SDK compare 桌面/移动 **5/5**，TODO **80%**；剩余为可数差异（§6）。`tabs-transfer-picker` 复用本组件 `tabs` 模式。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **草稿隔离**：打开弹层将外部值复制到 `draftRow`（`NestedFormScope`），弹层内 Transfer/TabsTransfer 只写草稿；确认才 `commitValue`（change 先派发、prevented 阻写且桌面 Dialog/移动 PopUp 保持打开且不 blur）；取消/遮罩丢弃并派发 blur。
2. **值格式**：`joinValues !== false` 默认字符串 `,` 拼接；`joinValues:false + extractValue:true` 数组；否则对象数组；`parseJoined` 解析，标签关闭/浮层删除按同一序列化回写。
3. **source 所有权**：外层 `TransferPicker.vue` 负责 `schema.source`（纯变量 `${...}` 与 API）；`draftSchema` 传已解析 options 且 `source: undefined`，内层 Transfer/TabsTransfer 不重复请求。data/URL 插值变化时重拉。
4. **弹层形态**：桌面 `Dialog`（尺寸 `pickerSize`，默认 500；header/body/footer padding、取消/确认 72 宽对齐 Amis）；移动（`overlayIsMobile`）无 Dialog，改 `VamisPopUp` 400 + 显示取消/确认顶栏；触发器切 ResultBox 移动样式（无边框透明、右箭头、无 pencil）。
5. **标签折叠**：`maxTagCount>0` 时隐藏测量层按可用宽度与上限折叠（移动只按上限换行）；`+ N ...` chip hover 显示 `overflowTagPopover` 浮层（title/剩余标签/浮层内删除）；标签关闭直接写值不打开弹层。
6. **包边界**：无组件内 `<style>`、无直接 fetch（source 走 `requestApi`）；样式归 `styles.css`。

### 1.2 边界用例

- 空值 / 字符串 / 数组 / 对象值；确认 / 取消 / 遮罩 / change prevented
- source 变量 / API / 数据变化重拉 / 弹层不重复请求；loading 失败 toast
- maxTagCount 无/1/N；overflowTagPopover 标题/自定义 className/浮层删除/可见标签删除
- borderMode full/half/none；pickerSize xs..full；移动 PopUp 滚动与 Transfer 树/列表
- en-US 弹层按钮/表头；disabled/readOnly；深色

### 1.3 优先级

1. 草稿/确认/取消与事件顺序（完成）
2. 结果框标签/关闭/折叠/浮层（完成）
3. source 预加载与复用（完成）
4. 桌面弹层尺寸/间距 + 移动 PopUp（完成）
5. tabs 复用（由 tabs-transfer-picker 维度跟进）

## 2. 复杂度

- 等级：**M 中**（Amis `TransferPicker.tsx` 230 行 + `amis-ui TransferPicker.tsx` + `PickerContainer` + `ResultBox`；Vamis `TransferPicker.vue` + Transfer/TabsTransfer 复用）
- 依赖：`FormItem`、`Transfer` / `TabsTransfer`（embedded）、`NestedFormScope`、`Dialog`/`VamisPopUp`、`VamisTooltipLayer`、`requestApi`
- 风险：source 由外层拥有后不能再传内层；弹层 padding 与 Transfer 树行距影响整体高度；移动 PopUp 草稿与滚动容器高度

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'transfer-picker'`
- Amis 渲染器：`packages/amis/src/renderers/Form/TransferPicker.tsx`（OptionsControl）→ `amis-ui TransferPicker`（`PickerContainer` + `ResultBox`）
- 在线文档：[Vamis `/components/form/transfer-picker`](/components/form/transfer-picker)

### 3.2 核心属性（目标/现状）

| 属性 | 语义 | 现状 |
|---|---|---|
| `options` / `source` | 静态/变量/API 选项 | 已接（外层预加载 + 初始标签） |
| `value` / `joinValues` / `extractValue` / `delimiter` | 值序列化 | 已接 |
| `pickerSize` | 弹层尺寸 xs..full | 已接（移除固定 max-width） |
| `borderMode` | full/half/none | 已接（token 映射） |
| `maxTagCount` / `overflowTagPopover` | 标签折叠与浮层 | 已接（桌面宽度+上限、移动上限换行；标题/删除） |
| Transfer 全量属性（`selectMode`/`menuTpl`/`valueTpl`/`searchable`/`sortable`/`leftMode`/`columns`/`pagination` 等） | 弹层内 Transfer | 透传 consumed（Transfer 维度） |
| `placeholder` | 占位 | 已接（schema.placeholder 或 Select.placeholder） |
| `modalTitle` / `modalMode` / `modalSize` / `embed` / `pickerSchema` | 非文档/非目标 | 未接（meta 说明） |

### 3.3 事件/动作

- 事件：`change`（确认/doAction 写值前派发；payload value/item/items/options/selectedItems + `[name]`；prevented 阻写并保持弹层打开）、`focus`（openPicker 打开时）、`blur`（取消或确认成功关闭后）、宿主 click/mouseenter/mouseleave。
- 动作：`clear`（空串）、`reset`（初始值/ resetValue）、`setValue`（args.value/action.value）；`doAction` clear/reset/setValue 先派 change；scoped `setData` 直写不派 change。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`TransferPicker.vue`](../../../../packages/vamis/src/renderers/form/TransferPicker.vue) | 结果框、source 预加载、标签折叠/浮层/关闭、桌面 Dialog 与移动 PopUp、草稿与事件/动作；`tabs` 模式复用 TabsTransfer |
| [`TabsTransferPicker.vue`](../../../../packages/vamis/src/renderers/form/TabsTransferPicker.vue) | 薄包装 `TransferPicker tabs` |
| [`Transfer.vue`](/packages/vamis/src/renderers/form/Transfer.vue) / [`TabsTransfer.vue`](/packages/vamis/src/renderers/form/TabsTransfer.vue) | 弹层内选择面板（embedded 模式） |
| [`transfer-properties.ts`](../../../../packages/vamis/src/renderers/form/transfer-properties.ts) | 共享触发器/行为属性与词条（pickerSize/borderMode/maxTagCount/overflowTagPopover） |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | `.vamis-transfer-picker*` 触发器/弹层/浮层/移动样式；Transfer 空状态与弹层内树行距 |

### 4.2 状态

```text
外部 value ──(openPicker)──> draftRow{schema.name: rawValue} → NestedFormScope → Transfer/TabsTransfer(embedded)
弹层内选择 → draftRow（不写外层）；确认 → commitValue(draft)（change → 写 fields）→ 关闭 + blur；取消/遮罩 → 丢弃 + blur
source（变量/API）→ remoteOptions → resolvedRawOptions → flatOptions（标签解析）+ draftSchema.options（内层不拉 source）
maxTagCount → 桌面隐藏测量(宽度+上限)/移动上限 → visibleSelected + restSelected → +N chip + VamisTooltipLayer 浮层
isMobile → 无边框结果框（右箭头，无 pencil）+ VamisPopUp 400（showConfirm）
```

- `overlayContainer` 由 `popOverContainerSelector` / `env.getModalContainer` 解析，弹层与浮层共用。
- 打开/关闭通过 Dialog `open` / PopUp `show` 控制；`draftKey` 每次打开递增重建草稿作用域。

## 5. 样式与边界

- 桌面弹层：`.vamis-transfer-picker__dialog` 24px 上下 padding；header 22 高 + 16 下距；body 0 24 padding；footer 24 上距/8 gap、按钮 72 宽；默认 max-w 500 / `pickerSize` max-w 800(lg 1100 等)。
- 弹层内树：`transfer-picker` 作用域内 tree padding 4×12、行 6px margin-bottom、标题 40、搜索 wrap margin 10；Transfer 空状态高度 `--control-h`（32）；移动 stacking 由现有 media query 生效。
- 移动触发器：`.is-mobile` 无边框、透明底、字号 `--fontSizeLg`、值区左对齐换行、箭头 10px；`is-fold` 移动允许换行。
- 溢出浮层：`VamisTooltipLayer` 默认 `placement: top / showArrow:false / offset:[0,-10] / enterable:true`，body 为 `.vamis-picker-overflow__grid` + 标签（可删除）。

## 6. 当前状态与缺口

- 已接：文档属性表（transfer-picker 独占 borderMode/pickerSize + Transfer 扩展）与事件/动作；source 变量/API 预加载；折叠/浮层/标签关闭；桌面/移动弹层；tabs 复用。
- 已核：桌面 5 个文档示例/动作 dual-site 一致（弹层 500×544 / custom 500×444）；深色 0 error；375 移动两站弹层 375×400 @ y412、内容 373×338、选择区 373×400、已选区 373×74、按钮 52×32、树节点 x14 w347 h32 与流程值一致；SDK compare 桌面 **5/5**、移动 **5/5**；新增 4 条回归 + 既有 contract/combo 回归全过；`pnpm typecheck` 0。
- 可数差异：① 移动触发器宽度随 Vamis 移动表单值区（223.9 vs 180.7）；② 桌面弹层内两栏 221 vs 220、gap 8 vs 10（1–2px）；③ 移动弹层内树首行 y 565.5 vs 569（3.5px）；④ 深色背景 token（`rgb(24,34,48)` vs `rgb(7,13,20)`）；⑤ borderMode half/none 用 Vamis token；⑥ `themeCss`/`wrapperCustomStyle` 未接；dialog 关闭按钮为 Vamis 原语。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-transfer-picker-completion-verify.md)。

## 7. 验收计划与完成度

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（5 个文档示例）
- [x] Vamis TransferPicker / PickerContainer / ResultBox 对应实现已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（含 source / maxTagCount / overflowTagPopover / pickerSize / borderMode）
- [x] 事件 / 动作逐项核对（change/focus/blur + clear/reset/setValue）
- [x] 边界用例逐项核对（标签关闭/浮层/移动遮罩/prevented/source）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（TransferPicker 新增 4 + contract 4 + combo 18 + tabs contract 3）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page transfer-picker` 桌面 5/5
- [x] `pnpm compare --page transfer-picker --mobile` 移动 5/5
- [x] 深色 / 375px 窄屏

### 验收重点

- source 预加载与初始标签
- 草稿隔离 + change/blur 顺序 + prevented 保持弹层
- 标签折叠/浮层删除/标签关闭直接提交
- 移动 PopUp 几何/滚动/取消/确认

## 8. 后续

1. 保持 80%；`tabs-transfer-picker` 复用本组能力并在其维度验收。
2. 如后续统一全局 Transfer 树行距、tooltip 内边距或深色 token，可回补差异；`modalMode`/`drawer`/`pickerSchema` 按需评估。

---

返回 [组件设计索引](../README.md)

> 2026-12-24 组合输入批：45%→75%（草稿确认/取消、结果框 chips/placeholder/pencil、pickerSize/borderMode、maxTagCount、focus/blur/change、clear/reset/setValue）。
> 2026-12-29 收口批：75%→80%（source 预加载、overflowTagPopover 浮层、标签关闭、桌面弹层尺寸/间距/树行距对齐、移动 PopUp、compare 探针），见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-transfer-picker-completion-verify.md)。
