# TabsTransferPicker 组合穿梭选择 · `tabs-transfer-picker` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/tabs-transfer-picker) · Amis：`/zh-CN/components/form/tabs-transfer-picker`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

TabsTransferPicker 对齐 Amis 6.13.0 `TabsTransferPicker.tsx` + `amis-ui TabsTransferPicker` / `TabsTransfer`：独立薄包装 `TransferPicker tabs`，共享 TransferPicker 的结果框/草稿/移动 PopUp/source 预加载能力：结果框（placeholder、标签关闭直接提交、叶子选项解析不带宽路径前缀、pencil、移动无 pencil 右箭头、`maxTagCount` 宽度/上限折叠 + `overflowTagPopover` 浮层）、外层 `source` 变量/API 预加载（初始结果框即显示叶子标签，弹层复用已加载 options 不重复请求）、桌面 `Dialog`（默认 500 / `pickerSize` 生效，`md` 800×544；弹层标题左对齐；页签模式字号 14 / 间距 / 选中态对齐 Amis）内嵌 TabsTransfer（Tab 配置/切换/搜索/选择，tree/list/chained 等）与草稿确认/取消、移动 `env.mobileUI` 切 `VamisPopUp` 400（取消/确认 60 顶栏、TabsTransfer 纵向滚动、页签切换）/草稿确认/取消/遮罩、`borderMode`、focus/blur/change 与 clear/reset/setValue。桌面 4 个文档示例双站逐章一致、375 移动几何/流程一致、SDK compare 桌面/移动 **4/4**，TODO **80%**；剩余为可数差异（§6）。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **薄包装**：`TabsTransferPicker.vue` 只把 `schema` / `disabled` 传给 `<TransferPicker :tabs>`；行为、样式与差异维护集中在 `TransferPicker.vue` 与共享 Transfer/TabsTransfer，不在本组件重复实现。
2. **草稿隔离**：打开弹层把外部值复制到 `draftRow`（`NestedFormScope`），页签切换与弹层内 TabsTransfer 只写草稿；确认才 `commitValue`（change 先派发、prevented 阻写且桌面 Dialog/移动 PopUp 保持打开且不 blur）；取消/遮罩丢弃并派发 blur。弹层内层 tab-change/change/selectAll 不冒泡外层事件。
3. **值格式与标签**：`joinValues !== false` 默认字符串 `,` 拼接；`joinValues:false + extractValue:true` 数组；否则对象数组。tabs 模式 `allRawOptions` 取可见页签的 `children` 并递归展开叶子，`flatOptions` 用于结果标签、change payload options/items 与 valueTpl（不带宽路径前缀）。
4. **source 所有权**：外层 `TransferPicker.vue` 拉取 `schema.source`（纯变量 `${...}` 与 API，URL 插值 data 变更重拉）；`draftSchema` 传已解析 options 且 `source: undefined`，内层 TabsTransfer 不重复请求；`remoteOptions` 可为页签数组（元素含 children）。
5. **弹层形态**：桌面 `Dialog`（`pickerSize`，默认 500；`md` 为 800；header/body/footer padding、取消/确认 72 宽、标题左对齐对齐 Amis；弹层内页签 `.vamis-tabs-transfer__tab` 字号 14、padding 0 16 8（首尾去外侧）、margin-inline-end 3、active 常规字重 + 主色下边框）；移动（`overlayIsMobile`）无 Dialog，改 `VamisPopUp` 400 + 显示取消/确认顶栏；触发器切 ResultBox 移动样式（无边框透明、右箭头、无 pencil）。
6. **标签折叠**：`maxTagCount>0` 时隐藏测量层按可用宽度与上限折叠（移动只按上限换行）；`+ N ...` chip hover 显示 `overflowTagPopover` 浮层（title/剩余标签/浮层与触发器删除）；标签关闭直接写值不打开弹层。
7. **包边界**：无组件内 `<style>`、无直接 fetch（source 走 `requestApi`）；样式归 `styles.css`。

### 1.2 边界用例

- 空值 / 字符串 / 数组 / 对象值；页签跨 tab 多选；确认 / 取消 / 遮罩 / change prevented
- source 变量 / API 页签数组 / 数据变化重拉 / 弹层不重复请求；loading 失败 toast
- maxTagCount 无/1/N；overflowTagPopover 标题/自定义 className/浮层删除/可见标签删除
- pickerSize xs..full（文档示例 md 800）；borderMode full/half/none；移动 PopUp 页签切换与滚动
- en-US 弹层按钮/兜底页签 All；disabled/readOnly；深色

### 1.3 优先级

1. 草稿/确认/取消、跨页签值/标签与事件顺序（完成）
2. 结果框标签/关闭/叶子解析（完成）
3. source 预加载与复用（完成）
4. 桌面弹层尺寸/页签样式 + 移动 PopUp 页签（完成）
5. 弹层内 TabsTransfer 所有 selectMode 细节复用共享 TabsTransfer/Transfer 维度

## 2. 复杂度

- 等级：**L 重**（Amis `TabsTransferPicker.tsx` 177 行 + `amis-ui TabsTransferPicker.tsx` / `TabsTransfer.tsx`；Vamis 薄包装 10 行 + 共享 `TransferPicker.vue` 约 800 行 + Transfer/TabsTransfer 复用）
- 依赖：`TransferPicker`（tabs 模式）、`TabsTransfer` / `Transfer`、`Dialog` / `VamisPopUp`、`NestedFormScope`、`VamisTooltipLayer`、`requestApi`
- 风险：tabs 模式下 options 结构（页签 children）与 transfer 模式不同；内层 TabsTransfer 自身也处理 source，必须由 draftSchema 清空防重复；页签布局影响弹层几何；移动 PopUp 页签与滚动容器高度

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'tabs-transfer-picker'`
- Amis 渲染器：`packages/amis/src/renderers/Form/TabsTransferPicker.tsx`（OptionsControl）→ `amis-ui TabsTransferPicker`（`PickerContainer` + `ResultBox` + `TabsTransfer`）
- 在线文档：[Vamis `/components/form/tabs-transfer-picker`](/components/form/tabs-transfer-picker)

### 3.2 核心属性（目标/现状）

| 属性 | 语义 | 现状 |
|---|---|---|
| `options`（页签 children）/ `source` | 静态页签/变量/API 选项 | 已接（外层按 tabs 展开叶子；初始标签 + 弹层复用） |
| `value` / `joinValues` / `extractValue` / `delimiter` | 值序列化 | 已接 |
| `pickerSize` | 弹层尺寸 xs..full（文档示例 md） | 已接（md 800×544 双站一致） |
| `borderMode` | full/half/none | 已接（token 映射） |
| `maxTagCount` / `overflowTagPopover` | 标签折叠与浮层 | 已接（共享实现，tabs 叶子解析） |
| `menuTpl` / `valueTpl` | 候选/结果模板 | 已接（示例 `诸葛亮(zhugeliang)`） |
| TabsTransfer/Transfer 扩展（`selectMode`/`searchable`/`sortable`/`leftMode`/`columns`/`pagination` 等） | 弹层内选人面板 | 透传共享实现（TabsTransfer 维度） |
| `placeholder` | 占位 | 已接 |
| `modalTitle` / `modalMode` / `modalSize` / `embed` / `pickerSchema` / `statistics` / `leftTitle` / `selectTitle` / `pagination` / `defaultSelectedIndex` | 非文档/非目标 | 未接（meta NON_PROPERTY 说明） |

### 3.3 事件/动作

- 事件：`change`（确认/标签关闭/doAction 写值前派发；payload value/item/items/options/selectedItems + `[name]`；options/items 为跨页签扁平叶子；prevented 阻写并保持弹层打开）、`focus`（openPicker 打开时）、`blur`（取消或确认成功关闭后）、宿主 click/mouseenter/mouseleave；弹层内层 tab-change/change/selectAll 不透传外层。
- 动作：`clear`（空串）、`reset`（初始值/ resetValue）、`setValue`（args.value/action.value，可跨页签如 `yunzhongjun2` → 云中君）；`doAction` clear/reset/setValue 先派 change；scoped `setData` 直写不派 change。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`TabsTransferPicker.vue`](../../../../packages/vamis/src/renderers/form/TabsTransferPicker.vue) | 薄包装：`<TransferPicker :schema="schema" :disabled="disabled" tabs />` |
| [`TransferPicker.vue`](../../../../packages/vamis/src/renderers/form/TransferPicker.vue) | 结果框、source 预加载、标签折叠/浮层/关闭、桌面 Dialog 与移动 PopUp、草稿与事件/动作；`tabs` 时弹层内渲染 TabsTransfer、展开页签 children 叶子 |
| [`TabsTransfer.vue`](../../../../packages/vamis/src/renderers/form/TabsTransfer.vue) | 弹层内页签面板（embedded），页签 tablist / 切换 / 各页签内 Transfer |
| [`TabsTransferPicker.meta.ts`](../../../../packages/vamis/src/renderers/form/TabsTransferPicker.meta.ts) | 独立契约：属性（source/overflowTagPopover 已放行）、事件、NON_PROPERTY 说明（modalMode 桌面 Dialog/移动 PopUp） |
| [`transfer-properties.ts`](../../../../packages/vamis/src/renderers/form/transfer-properties.ts) | 共享触发器/行为属性与词条（pickerSize/borderMode/maxTagCount/overflowTagPopover） |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | `.vamis-transfer-picker*` 触发器/弹层/浮层/移动/页签（弹层内字号 14、间距、选中态）与弹层标题左对齐 |

### 4.2 状态

```text
外部 value ──(openPicker)──> draftRow{schema.name: rawValue} → NestedFormScope → TabsTransfer(embedded)
弹层内页签切换/Tab 内选择 → draftRow（不写外层、不发外层事件）；确认 → commitValue(draft)（change → 写 fields）→ 关闭 + blur；取消/遮罩 → 丢弃 + blur
source（变量/API，页签数组）→ remoteOptions → resolvedRawOptions → allRawOptions（可见页签 children）→ flatOptions（叶子标签/result/valueTpl）+ draftSchema.options（内层不拉 source）
maxTagCount → 桌面隐藏测量(宽度+上限)/移动上限 → visibleSelected + restSelected → +N chip + VamisTooltipLayer 浮层
isMobile → 无边框结果框（右箭头，无 pencil）+ VamisPopUp 400（showConfirm、页签 + Transfer 纵向滚动）
```

- `overlayContainer` 由 `popOverContainerSelector` / `env.getModalContainer` 解析，弹层与浮层共用。
- 打开/关闭通过 Dialog `open` / PopUp `show` 控制；`draftKey` 每次打开递增重建草稿作用域。

## 5. 样式与边界

- 桌面弹层 `.vamis-transfer-picker__dialog`：24px 上下 padding；header 22 高 + 16 下距、标题左对齐（`align-items:flex-start`、`font-weight:400`）；body 0 24 padding；footer 24 上距/8 gap、按钮 72 宽；`pickerSize` 决定 max-w（默认 500、md 800、lg 1100 等）。
- 弹层/移动 PopUp 内页签（scoped `.vamis-transfer-picker__dialog/.vamis-transfer-picker__popup .vamis-tabs-transfer__tab`）：字号 `--fontSizeBase`（14）、padding-block `0 8px`、padding-inline 16（首项左 0/末项右 0）、margin-inline-end 3、底边框 2、active `--fontWeightNormal` + 主色；文本起点与 Amis 一致（x321/368/431）。
- 弹层内树：`transfer-picker`/`tabs-transfer-picker` 作用域内 tree padding 4×12、行 6px margin-bottom、标题 40、搜索 wrap margin 10；Transfer 空状态高度 `--control-h`（32）；移动 stacking 由现有 media query 生效。
- 移动触发器：`.is-mobile` 无边框、透明底、字号 `--fontSizeLg`、值区左对齐换行、箭头 10px；`is-fold` 移动允许换行。
- 溢出浮层：`VamisTooltipLayer` 默认 `placement: top / showArrow:false / offset:[0,-10] / enterable:true`，body 为 `.vamis-picker-overflow__grid` + 标签（可删除）。

## 6. 当前状态与缺口

- 已接：独立契约（attributes/events）；弹层内复用 TabsTransfer；source 变量/API 预加载（页签 children 展开）；溢出浮层/标签关闭；桌面 `pickerSize: md` 与移动 `VamisPopUp`；clear/reset/setValue；英文兜底页签。
- 已核：桌面 4 个文档示例/动作 dual-site 一致（弹层 800×544、页签 x321/368/431 y132 h31、选诸葛亮结果 `诸葛亮(zhugeliang)`、clear/reset/setValue）；深色 0 error；375 移动两站弹层 375×400 @ y412、内容 373×338、选择区 373×400、已选区 373×74、页签 x22/69/132 y482 h31、按钮 52×32、树节点 y569 vs 570 与跨页签确认/取消流程一致；SDK compare 桌面 **4/4**、移动 **4/4**；`tabs-transfer-picker-enhancements-ui.test.ts` 2 条 + 既有 contract 3 + combo 18 全过；SDK 全量 270 文件 1662 测试通过；`pnpm typecheck` 0；`pnpm contract:plan` / `:check` 通过（TabsTransferPicker 86P）。
- 可数差异：① 移动触发器宽度随 Vamis 移动表单值区（223.9 vs 180.7）；② 桌面弹层内两栏 371 vs 370（1px）；③ 页签按钮自身盒宽 44/60/44 vs Amis li 47/63/47（外距与文本起点一致，margin 计入 li）；④ 移动树首行 y 569 vs 570（约 1px）；⑤ 深色背景 token（`rgb(24,34,48)` vs `rgb(7,13,20)`）；⑥ `borderMode` half/none 用 Vamis token；⑦ `themeCss`/`wrapperCustomStyle` 未接；`modalMode`/`drawer`/`pickerSchema`/`embed` 未接（meta 说明）；Dialog 关闭按钮为 Vamis 原语。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-tabs-transfer-picker-completion-verify.md)。

## 7. 验收计划与完成度

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（4 个文档示例）
- [x] Vamis TabsTransferPicker / TransferPicker(tabs) / TabsTransfer / ResultBox 对应实现已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（source / maxTagCount / overflowTagPopover / pickerSize / borderMode）
- [x] 事件 / 动作逐项核对（change/focus/blur + clear/reset/setValue，内层 tab-change 不冒泡）
- [x] 边界用例逐项核对（草稿/取消/遮罩/prevented/source/标签关闭/浮层删除）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（TabsTransferPicker 新增 2 + contract 3 + combo 18 + transfer-picker 4）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page tabs-transfer-picker` 桌面 4/4
- [x] `pnpm compare --page tabs-transfer-picker --mobile` 移动 4/4
- [x] 深色 / 375px 窄屏

### 验收重点

- 跨页签草稿隔离 + change/blur 顺序 + prevented 保持弹层
- source 预加载页签数组与初始叶子标签
- 桌面 `pickerSize: md` 800×544 + 页签几何 + 标题左对齐
- 移动 PopUp 页签切换/几何/取消确认

## 8. 后续

1. 保持 80%；弹层内 TabsTransfer 各 selectMode/事件细节随 TabsTransfer 维度演进。
2. 如后续统一全局 Transfer 树行距、tooltip 内边距、Dialog 标题默认对齐或深色 token，可回补差异；`modalMode`/`drawer`/`pickerSchema` 按需评估。

---

返回 [组件设计索引](../README.md)

> 2026-12-24 组合输入批：45%→70%（独立注册 + 弹层内 TabsTransfer 草稿编辑、确认/取消、结果框、pickerSize、maxTagCount、focus/blur/change、clear/reset/setValue）。
> 2026-12-29 收口批：70%→80%（复用 source 预加载/overflowTagPopover 浮层/标签关闭/移动 PopUp；meta 放行 source/overflowTagPopover；弹层标题左对齐与页签字号/间距/选中态对齐；compare 探针），见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-tabs-transfer-picker-completion-verify.md)。
