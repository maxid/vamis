# TabsTransferPicker source / 溢出浮层 / 移动 PopUp 页签 80% 收口验证规格

> 日期：2026-12-29 · 类型：`tabs-transfer-picker`（薄包装 `TransferPicker tabs`，与 [TransferPicker 完成验证](./2026-12-29-transfer-picker-completion-verify.md) 共享 `TransferPicker.vue`；接续 [2026-12-24 组合输入批](./2026-12-24-combo-input-batch-verify.md) 的 70% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/TabsTransferPicker.tsx`、`amis-ui/src/components/TabsTransferPicker.tsx` / `TabsTransfer.tsx`、`PickerContainer.tsx`、`ResultBox.tsx` / `AutoFoldedList.tsx`、文档 `tabs-transfer-picker.md`）
> Vamis：`http://127.0.0.1:5173/components/form/tabs-transfer-picker`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/tabs-transfer-picker`
> 证据目录：`.gstack/tabs-transfer-picker-completion-verify-2026-12-29/`（`report.json` / `mobile-report.json` / `amis-ex*.png` / `vamis-ex*.png` / `dark-*.png` / `mobile-*.png` / compare 日志，gitignored）

## 1. 本批实现

### 1.1 契约与 meta
- `TabsTransferPicker.meta.ts`：`TABS_TRANSFER_PICKER_OPTIONS_PROPS` 移除 `source` exclude，删除 `source` 的 NON_PROPERTY 说明，使 `source` 成为正式属性；共享 `createTransferPickerTriggerProperties` 带来的 `maxTagCount` / `overflowTagPopover` 纳入正式属性（84→86P）；`modalMode` NON_PROPERTY 说明更新为「桌面固定 Dialog / 移动 `env.mobileUI` 切底部 PopUp；不读取 modalMode，不支持 drawer」。
- `pnpm contract:plan` 同步执行计划：TransferPicker 88→89P、TabsTransferPicker 84→86P；`pnpm contract:plan:check` 通过（属性/样式/事件 4842/54/671）。

### 1.2 共享能力（TabsTransferPicker 维度）
- **外层 `schema.source` 预加载**：`TransferPicker.vue` 对 `tabs=true` 同样消费变量 `${...}` / API source（`resolvedRawOptions` / `remoteOptions`），`allRawOptions` 取可见页签的 `children`（或已扁平 options），`flatOptions` 递归展开叶子用于结果标签 / valueTpl / change payload；`draftSchema.options = resolvedRawOptions` 且 `source: undefined`，内层 TabsTransfer 不重复请求。初始结果框即显示叶子标签。
- **`maxTagCount` / `overflowTagPopover` + 标签关闭**：跨页签叶子标签按宽度/上限折叠（移动只按上限换行），`+ N ...` hover `VamisTooltipLayer` 浮层（title/剩余标签/浮层与触发器删除），标签 close 直接 `commitValue` + change。
- **桌面弹层**：移除固定 `max-width:500px` 后 `pickerSize: "md"` 生效（800×544）；Dialog padding/header/body/footer 与 Transfer 树间距沿用 TransferPicker 对齐；共享 CSS 追加：
  - `.vamis-transfer-picker__dialog-header { align-items: flex-start }` + `h2 { font-weight: var(--fontWeightNormal) }`：弹层标题左对齐（同时修正 transfer-picker 弹层标题居中问题）；
  - `.vamis-transfer-picker__dialog/.vamis-transfer-picker__popup .vamis-tabs-transfer__tab`：字号 `--fontSizeBase`（14）、padding `0 16px 8px`（首项左 0/末项右 0）、`margin-inline-end: 3px`、active 字重 normal → 文本起点 x321/368/431 与 Amis 一致。
- **移动 `env.mobileUI`**：无边框结果框（右箭头、隐藏 pencil、`maxTagCount` 按上限换行）+ `VamisPopUp` 400（60px 取消/确认顶栏、body 纵向滚动），弹层内 TabsTransfer 可切换页签（角色 1–4 等）、选人写入草稿；确认提交 + change + blur、取消/遮罩丢弃 + blur、change prevented 保持打开（由共享 `TransferPicker.vue` 与单测覆盖）。

## 2. 自动化回归

- 新增 `packages/vamis-sdk/__tests__/tabs-transfer-picker-enhancements-ui.test.ts` **2/2**：
  1. 变量 `${tabs}` source 预加载：初始标签 `A`、`B2`（跨页签叶子）；打开弹层 `vamis-dialog--md` 且 2 个页签；确认不丢值。API source（plain array 页签）只拉取一次、初始 maxTagCount=1 显示 `B` + `+ 1 ...`、打开弹层不重复请求、切换角色页签显示 `B/B2`、确认保持 `b,a2`；hover 更多 chip 显示标题 `已选项` 与剩余 `A2`；点击标签 close 直接写值 `a2` 并派发 change（value `a2`）。
  2. 移动 PopUp：`.is-mobile`、无 pencil 有 arrow、初始标签 `A`；打开无 Dialog、`.vamis-transfer-picker__popup` height 400 + 取消/确认顶栏 + 2 个页签；切页签勾选 B2 只改草稿（表单值仍 `a`）；确认写 `a,b2`、事件 `focus → change → blur`、标签 `A`/`B2`；关后重开切页签勾选 A2 取消保持 `a,b2`、事件 `focus → blur`。
- 既有 `tabs-transfer-picker-contract-runtime.test.ts` **3/3**（含 `+ 1 ...` 新文案断言）、`transfer-picker-contract-runtime.test.ts` **4/4**、`transfer-picker-enhancements-ui.test.ts` **4/4**、`combo-input-batch-ui.test.ts` **18/18** 全过。
- **SDK 全量**：`pnpm --filter @maxid-open/vamis-sdk test` → **270 文件 1662 测试全过**。
- `pnpm typecheck` **0**；`pnpm contract:plan` / `pnpm contract:plan:check` 通过；`git diff --check` 通过。

## 3. 桌面 4 个文档示例双站逐章（1350×1000 浅色）

`report.json` 记录两站每例交互后的触发器文本/标签/弹层几何/页签/调试值；两站 `pageErrors: []`。

| 章节 / 示例（序号） | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法（0，`pickerSize:"md"`、tabs 成员/角色/部门、`menuTpl`/`valueTpl`、tree/list/tree） | 触发器 738×32 `请选择`；弹层 **800×544 @ x275 y60**（sel/res 370×400 @ x300/680）；页签 **成员/角色/部门 x321/368/431 y132 h31**；切「角色」→ 活跃角色 + `角色 1..4`；切回成员选诸葛亮 → 结果区 `诸葛亮(zhugeliang)`；确认 → 触发器 `诸葛亮` | 触发器 736×32；弹层 **800×544 @ x275 y60**（sel/res 371×400 @ x300/679）；页签 **x321/368/431 y132 h31**（按钮盒宽 44/60/44，文本起点一致）；切「角色」→ 角色 1..4；选诸葛亮 → `诸葛亮(zhugeliang)`；确认 → `诸葛亮` | 一致（1px 网格差见 §5） |
| clear（1） | 初始 `诸葛亮` / `zhugeliang`；清空 → `请选择` / `""` | 同 | 一致 |
| reset（2） | 初始 `诸葛亮` / `zhugeliang`；重置 → 保持 | 同 | 一致 |
| setValue（3） | 初始 `诸葛亮`；赋值 `yunzhongjun2` → 触发器 `云中君` / 调试 `yunzhongjun2` | 同 | 一致 |

属性表：`options`（页签 children）/ `source` / `delimiter` / `joinValues` / `extractValue` / `placeholder` / `pickerSize` / `borderMode` / `maxTagCount` / `overflowTagPopover` / `menuTpl` / `valueTpl` / `selectMode` / `searchable` / `sortable` / `leftMode` 已消费；`modalTitle`/`modalMode`/`modalSize`/`embed`/`pickerSchema`/`statistics`/`leftTitle`/`selectTitle`/`pagination`/`defaultSelectedIndex` 在 meta 标注未接。

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面**：两站 0 pageerror；弹层均 **800×544 @ x275 y60**、sel 370/371×400、页签 x321/368/431 y132 h31；Amis 背景 `rgb(7,13,20)` vs Vamis `rgb(24,34,48)`（token 差），文字均 `rgb(247,248,250)`。
- **375 移动基础流程（同步骤双站）**：
  - 打开 PopUp：两站 **375×400 @ y412**；选择区 **373×400 @ y473**；已选区 **373×74 @ y873**；页签 **x22/69/132 y482 h31**；取消/确认 **52×32 @ x9/314 y427**；树节点 **347×32 @ x14**（Vamis y569 vs Amis y570，约 1px）。
  - 切「角色」页签：两站均显示 `角色 1..4`；切回「成员」选诸葛亮：结果区 `已选项 清空 诸葛亮(zhugeliang)`；确认后触发器 `诸葛亮`、PopUp 关闭；重开切「角色」选「角色 1」点取消：触发器保持 `诸葛亮`。
  - 单测覆盖移动页签切换/确认/取消/草稿隔离，以及共享的遮罩取消与 change prevented。
- **SDK 对照（批次档）**：`pnpm sdk:build` 后
  - `pnpm compare --page tabs-transfer-picker` → **4/4 · pass 4 · fail 0 · p0-fail 0**
  - `pnpm compare --page tabs-transfer-picker --mobile` → **4/4 · pass 4 · fail 0 · p0-fail 0**
  - 注：`docs/superpowers/specs/2026-10-24-sdk-compare-report.md` 为每次对照自动覆盖的生成报告（末次为 tabs-transfer-picker 移动 4/4）。

## 5. 与 Amis 的差异 / 残余（可数）

1. **移动触发器宽度**：跟随 Vamis 移动表单值区（223.9 vs Amis 180.7，x 119.1 vs 132.3）与宿主面板；高度 24 一致。
2. **桌面弹层内两栏宽度**：Vamis sel/res 371 vs Amis 370（1px 网格差，gap 8 vs 10；弹层 800×544 一致）。
3. **页签按钮盒宽**：Vamis button 44/60/44 vs Amis li 47/63/47（Amis li 宽度含 `a` margin 3px；文本起点 x321/368/431、高度 31、间距视觉一致）。
4. **移动弹层内树首行 y**：Vamis 569 vs Amis 570（约 1px）。
5. **深色 token**：弹层/控件背景走 Vamis 深色主题变量（`rgb(24,34,48)` vs `rgb(7,13,20)`），文字色一致。
6. **非文档/扩展**：`borderMode` half/none 映射 Vamis 边框 token；`themeCss`/`wrapperCustomStyle` 归全局 CustomStyle 管道未接；`modalMode`/`drawer`/`pickerSchema`/`embed` 未接（meta 说明）；Dialog 关闭按钮为 Vamis 原语。

## 6. 结论与进度

- `tabs-transfer-picker` **70% → 80%**：桌面 4 个文档示例/事件/动作双站逐章一致（`pickerSize: md` 弹层 800×544、页签文本起点/高度与切换一致、选诸葛亮结果 `诸葛亮(zhugeliang)`、clear/reset/setValue）；共享 source 预加载、`maxTagCount`/`overflowTagPopover` 折叠浮层与标签关闭；移动端 `VamisPopUp` 400 几何（375×400 @ y412、内容 373×338、选择区 373×400、已选区 373×74、页签 x22/69/132 y482 h31、按钮 52×32）与跨页签确认/取消流程对齐 Amis；弹层标题左对齐与页签字号/间距/选中态对齐 Amis；SDK compare 桌面/移动 **4/4**；新增 2 条回归，SDK 全量 270 文件 1662 测试通过。剩余为可数差异，不宣称 100%。
- 同步：TODO `tabs-transfer-picker` 70→80；全表 ≥80 **143→144**、数据输入 ≥80 **63→64**；全表均值 **85.8%→85.9%**（85.90）、数据输入均值 85.25%。
