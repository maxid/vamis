# TransferPicker source 预加载 / overflowTagPopover / 移动 PopUp 80% 收口验证规格

> 日期：2026-12-29 · 类型：`transfer-picker`（`tabs-transfer-picker` 共用 `TransferPicker.vue`，其独立收口验收见后续规格）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/TransferPicker.tsx`、`amis-ui/src/components/TransferPicker.tsx`、`PickerContainer.tsx`、`ResultBox.tsx`、`AutoFoldedList.tsx`、文档 `transfer-picker.md`）
> Vamis：`http://127.0.0.1:5173/components/form/transfer-picker`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/transfer-picker`
> 证据目录：`.gstack/transfer-picker-completion-verify-2026-12-29/`（`report.json` / `mobile-report.json` / `amis-ex*.png` / `vamis-ex*.png` / `dark-*.png` / `mobile-*.png` / compare 日志，gitignored）

## 1. 本批实现

### 1.1 外层 `schema.source` 预加载
- `TransferPicker.vue` 新增 `loadSource` / watch / `onMounted`：消费外层 `schema.source`（纯变量 `${...}` 与 API，行为对齐 Amis `OptionsControl`）：
  - `resolvedRawOptions` 合并远程结果与 `schema.options`（API payload 先经过 `optionsFromPayload` 适配）；
  - `draftSchema` 传已解析 options 且 `source: undefined`，内层 Transfer/TabsTransfer 复用加载结果不重复请求；
  - URL 插值依赖的 data 变化触发重拉（`isApiOutdated` 比对），请求失败 notify toast。
- 初始结果框即可用 `resolvedRawOptions` 解析 label（无需先打开弹层），`valueTpl` 同样生效。

### 1.2 `maxTagCount` / `overflowTagPopover` 折叠浮层 + 标签关闭
- 桌面：隐藏测量层 `.vamis-picker__value-measure.vamis-transfer-picker__value-measure`（全部标签 + `+ 00 ...`，`visibility:hidden`、`aria-hidden`）配合 `countVisibleTagsByWidth`（`useOptionsControl` 选中项 / 窗口 resize / ResizeObserver 重算）；可见标签数 = `min(maxTagCount, 宽度可容纳数, 总数)`，移动端仅按 `maxTagCount` 截断并允许换行。
- 剩余标签显示 `+ N ...` chip；hover 显示 `VamisTooltipLayer` 浮层（默认 `placement:top` / `showArrow:false` / `enterable:true` / `offset:[0,-10]`，合并 `overflowTagPopover` 的 `title` / `tooltipClassName` 等），浮层内展示剩余标签并支持删除；删除可见标签后折叠重排。
- 结果框标签新增 close 按钮（`removeSelectedTag`）：直接 `commitValue` 写值并派发 `change`（不打开弹层）；确认/取消沿用草稿语义。
- `transfer-properties.ts` / `TransferPicker.meta.ts` / `TabsTransferPicker.meta.ts`：`overflowTagPopover` 纳入属性契约与中英文词条；`source` 移除 exclude/说明（正式属性）；`modalMode` 说明更新为桌面 Dialog / 移动 PopUp。

### 1.3 桌面弹层对齐与 `pickerSize` 生效
- `styles.css`：移除旧 `.vamis-transfer-picker__dialog{max-width:500px}` 压过 Tailwind `max-w-*` 的问题，`pickerSize`（md 800 / lg 1100 等）生效；Dialog 对齐 Amis：padding-block 24、header padding-inline 24 / height 22 / margin-bottom 16、body padding 0 24、footer padding 0 24 / margin-top 24 / gap 8 / 按钮 72 宽。
- 弹层内 Transfer 对齐：`.vamis-transfer__title` 40 高（padding 0 14）、select 搜索 `margin 10`、tree `padding 4px 12px`、树节点 `margin-bottom 6px`；`.vamis-transfer__empty` 最小高 `--control-h`（32）。

### 1.4 移动 `env.mobileUI` PopUp
- 触发器 class `is-mobile` / `is-fold`：无边框透明底、隐藏 pencil 改显示 `.vamis-transfer-picker__arrow`（`right-arrow-bold` 10px），`maxTagCount` 按上限换行。
- 桌面 `Dialog` 加 `v-if="!isMobile"`；移动渲染 `VamisPopUp` `height: 400`、`panel-class-name="vamis-transfer-picker__popup"`、无内置顶栏、body 内 `NestedFormScope` + Transfer/TabsTransfer embedded `.vamis-transfer-picker__popup-body`（纵向滚动）；`@cancel="cancelPicker"` / `@confirm="confirmPicker"`；确认写值（change 先派发、prevented 阻写且保持打开）、取消/遮罩丢弃草稿并派发 blur；销毁清理 ResizeObserver / timer。

### 1.5 对照探针（SDK compare）
- `packages/vamis-sdk/embed-case.html`：`findNodeEl` 对 `transfer-picker` / `tabs-transfer-picker` 使用 FormItem 外壳 `[data-amis-name]` / `[data-name]` 定位；`readNodeValue` 取表单域或 schemaValue，不再让组合输入的外壳文本导致 action 示例 rendered/value 误报。

## 2. 自动化回归

- 更新既有断言：`transfer-picker-contract-runtime.test.ts`（可见标签/更多文本 `+ 2 ...`/浮层选择器 `.vamis-transfer-picker-overflow`）、`tabs-transfer-picker-contract-runtime.test.ts`（`+ 1 ...`）→ **4 + 3 全过**。
- 新增 `packages/vamis-sdk/__tests__/transfer-picker-enhancements-ui.test.ts` **4/4**：
  1. 变量 source `${opts}` 初始即显示标签「诸葛亮」且弹层候选正确；API source 拉取一次后结果框显示 Alpha/Beta、打开弹层不重复请求；点击标签 close 直接写值（`a,b` → `b`）并派发 change（payload value `b`、store 旧值 `a,b`）；
  2. 桌面 `maxTagCount=2` + `overflowTagPopover:{title:'已选项', tooltipClassName:'tp-overflow-test'}`：可见 A/B + `+ 2 ...`，hover 浮层含标题与 C/D，浮层内删除 C → 值 `a,b,d` / `+ 1 ...`；再删除可见标签 B → 重排为 A/D、无更多 chip；
  3. 移动 PopUp：`.is-mobile`、无 pencil 有 arrow、初始标签 A；打开为 `.vamis-transfer-picker__popup`（height 400、取消/确认顶栏、无 Dialog），弹层内勾选 B/C 只改草稿，表单值仍 `a`；确认写 `a,b,c`、事件序列 `focus → change → blur`、标签 A/B/C；关后重开改选 A 取消保持 `a,b,c`、不再派发 change；
  4. change prevented：确认后保持 PopUp 打开、值不变、change 一次；点遮罩关闭、值不变、blur 一次。
- **SDK 全量**：`pnpm --filter @maxid-open/vamis-sdk test` → **269 文件 1660 测试全过**（新增 1 文件 4 测试）。
- `pnpm typecheck` **0**；`git diff --check` 通过。

## 3. 桌面 5 个文档示例双站逐章（1350×1000 浅色）

`report.json` 记录两站每例交互后的触发器文本/标签/弹层几何/调试值；两站 `pageErrors: []`。

| 章节 / 示例（序号） | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法（0，tree） | 初始触发器宽 738×32、`请选择`；弹层 **500×544**（sel/res 220×400 @ x450/680）、标题 `请选择`、候选 6/6；选诸葛亮 → 已选（1）并结果区显示诸葛亮；确认 → 触发器 `诸葛亮` | 触发器等宽高 736×32（宿主差 2px）；弹层 **500×544**（sel/res 221×400 @ x450/679）、候选 6/6；选诸葛亮 → 已选项（1）；确认 → `诸葛亮` | 一致（1–2px 网格差） |
| 自定义模板 `menuTpl`/`valueTpl`（1） | 弹层 **500×444**（sel/res 300 高）；左侧 6 项带「诸葛亮 法师」等；选诸葛亮 → 结果区 `已选项（1） 清空 诸葛亮(zhugeliang)`；确认 → 触发器 `诸葛亮` | 弹层 **500×444**（sel/res 300 高）；菜单/结果文本一致 `诸葛亮(zhugeliang)`；确认 → `诸葛亮` | 一致 |
| clear（2） | 初始 `诸葛亮` / `zhugeliang`；点清空 → `请选择` / `""` | 同 | 一致 |
| reset（3） | 初始 `诸葛亮` / `zhugeliang`；点重置 → 保持 `诸葛亮` / `zhugeliang` | 同 | 一致 |
| setValue（4） | 初始 `诸葛亮` / `zhugeliang`；点赋值 → `云中君` / `yunzhongjun` | 同 | 一致 |

属性表：`options` / `source` / `delimiter` / `joinValues` / `extractValue` / `placeholder` / `pickerSize` / `borderMode` / `maxTagCount` / `overflowTagPopover` / `searchable` / `sortable` / `selectMode`（list/table/tree/chained/associated）/ `leftMode` / `menuTpl` / `valueTpl` / `searchable` / `defer` 已消费；`modalTitle`/`modalMode`/`modalSize`/`embed`/`pickerSchema` 在 meta 标注未接。

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面**：两站 0 pageerror；弹层均 500×544 @ x425 y60、选择区 220/221×400 @ y123；Amis 背景 `rgb(7,13,20)` vs Vamis `rgb(24,34,48)`（token 差），文字均 `rgb(247,248,250)`。
- **375 移动基础流程（同步骤双站）**：
  - 触发器：Amis `.cxd-ResultBox.is-mobile`（180.7×24，x132.3），Vamis `.vamis-transfer-picker__control.is-mobile`（223.9×24，x119.1，宿主宽差）；两站 0 横向溢出。
  - 打开 PopUp：两站 **375×400 @ y412**；选择区 **373×400 @ y473**；已选区 **373×74 @ y873**；取消/确认按钮 **52×32** @ x9/314 y427；树节点 **x14 w347 h32**（Vamis y 565.5 vs Amis 569，约 3.5px 标题/搜索行高微差）。
  - 选诸葛亮：两站已选区 `已选项（1） 清空 诸葛亮`、可选项 5/6；确认后触发器 `诸葛亮`；重开改选曹操点取消：两站触发器保持 `诸葛亮`。
  - 单测覆盖移动 `maxTagCount` 按上限换行、弹层草稿确认/取消/遮罩、change prevented。
- **SDK 对照（批次档）**：`pnpm sdk:build` 后
  - `pnpm compare --page transfer-picker` → **5/5 · pass 5 · fail 0 · p0-fail 0**
  - `pnpm compare --page transfer-picker --mobile` → **5/5 · pass 5 · fail 0 · p0-fail 0**
  - 注：`docs/superpowers/specs/2026-10-24-sdk-compare-report.md` 为每次对照自动覆盖的生成报告（末次为 transfer-picker 移动 5/5）。

## 5. 与 Amis 的差异 / 残余（可数）

1. **移动触发器宽度**：跟随 Vamis 移动表单值区（223.9 vs Amis 180.7，x 119.1 vs 132.3）与宿主面板；高度 24 一致。
2. **桌面弹层内两栏宽度 / gap**：Vamis 221 宽 + gap 8 vs Amis 220 + gap 10（弹层/选择区/结果区总尺寸一致，1–2px 网格差）。
3. **移动弹层内树首行 y**：565.5 vs 569（约 3.5px，来自标题 37 vs 40 / 搜索 wrap 行高微差；面板其余几何一致）。
4. **深色 token**：弹层/控件背景走 Vamis 深色主题变量（`rgb(24,34,48)` vs Amis `rgb(7,13,20)`），文字色一致。
5. **非文档/扩展**：`borderMode` half/none 映射 Vamis 边框 token；`themeCss` / `wrapperCustomStyle` 归全局 CustomStyle 管道未接；`modalMode` / `drawer` / `pickerSchema` / `embed` 未接（meta 说明）；Dialog 关闭按钮为 Vamis 原语。
6. **本地搜索**：不拆分高亮 span（文档示例无搜索操作，行为包括 label/value 过滤一致）。

## 6. 结论与进度

- `transfer-picker` **75% → 80%**：桌面 5 个文档示例/事件/动作双站逐章一致（弹层 500×544 / custom 500×444）；`source` 变量/API 预加载让初始结果框即显示标签且弹层不重复请求；`maxTagCount`/`overflowTagPopover` 宽度+上限折叠浮层与删除、标签关闭直接提交；移动端 `VamisPopUp` 400 几何（375×400 @ y412、选择区 373×400、已选区 373×74、按钮 52×32）与确认/取消/遮罩流程对齐 Amis；SDK compare 桌面/移动 **5/5**；新增 4 条回归，SDK 全量 269 文件 1660 测试通过。剩余为可数差异，不宣称 100%。
- 同步：TODO `transfer-picker` 75→80；全表 ≥80 **142→143**、数据输入 ≥80 **62→63**；全表均值 **85.8%**（85.83）、数据输入均值 85.1%。
