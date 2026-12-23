# 组合与穿梭输入 TODO 批（任务 30）双站验证规格

> 日期：2026-12-24 · 看板任务：`t-mxukpw05-3pbcf6`（30｜组合与穿梭输入收口）
> 基准：Amis **6.13.0**（`../amis`）
> Vamis：`http://127.0.0.1:5173`；Amis：`http://127.0.0.1:8888`
> 证据目录：`.gstack/combo-input-verify-2026-12-23/`（`verify.mjs` / `analyze.mjs` / `interactions.mjs`、`metrics/*.json`、`shots/*.png`、`interaction-shots/`、`interactions.json`、`verify-all.log`；gitignored）

## 1. 范围与逐组件落点

覆盖 10 项数据结构组合 / 选择 / 穿梭类表单控件；均先读 TODO 行 + Amis 6.13.0 源码 / 文档，再复用 `useOptionsControl`、`RangeSlider`（新共享滑块）、`Transfer`、`options.ts`、`FormItem` 与 CustomStyle 管道。

| 控件 | TODO | 实现落点 | 主要能力 / 修改 | 剩余差异（详见 §5 与组件文档） |
|---|---|---|---|---|
| Radios | 55→85% | `radios.vue`（`Radios.vue`） | 改用 `useOptionsControl`：options/source（变量/API）、selectFirst、autoFill、labelField/valueField、inline、columnsCount（数字/数组）、optionType button、分组、disabled/description/disabledTip、静态、change、clear/reset/reload/setValue；`useCustomStyle` 接 6 组 themeCss class 权重与 wrapperCustomStyle | disabledTip 为原生 title；未加 Amis 已注释的 level/btnActiveLevel；columns row 为 CSS Grid（Amis flex Grid），盒模型一致 |
| ChartRadios | 35→80% | `ChartRadios.vue`、`chartRuntime.ts` | 真 ECharts 饼图：dataset `[labelField, chartValueField||valueField]`、点击扇区写值/change、highlight/downplay、showTooltipOnHighlight→showTip、config 合并、静态占比（两位小数）；浅色 cxd 调色板，深色 ECharts 默认调色板 + 浅色文字（MutationObserver 跟主题类切换） | 只移植 cxd chartTheme 的饼图调色板；ECharts 5.6 vs Amis 5.5.1；非饼图主题未整体搬 |
| InputRating | 55→85% | `InputRating.vue` | 半星左右判定、allowClear、colors/texts 分段、char、inactiveColor、textPosition、readOnly/disabled、count 表达式+100 上限、change/clear/reset/setValue、键盘 Arrow/Home/End/Enter/Space、aria radiogroup/radio、静态 | 默认颜色走 Vamis 色阶 token（近似 Amis 字面量）；默认星形 VamisIcon star；函数型 tipFormatter/onHoverChange 非 JSON 字段 |
| InputRange | 50→88% | `InputRange.vue` + 新 `RangeSlider.vue`（InputRepeat 复用） | 单/双滑块同轨、pointer 点击/拖拽/键盘、步长精度、min/max/step 表达式、parts（数字/数组）、showSteps 点、marks（百分比/样式/SchemaNode）、tooltipVisible/Placement、showInput/showInputUnit/clearable、unit、joinValues/extractValue 风格（数组/字符串/对象）、extraName、focus/blur/change、clear/reset/setValue | tipFormatter 仅 prop；tooltipPlacement auto 固定 top；onAfterChange 保持 prop 无事件名 |
| InputTag | 50→85% | `InputTag.vue` | options/source、建议（下拉过滤 / dropdown:false 静态 / optionsTip）、回车 & delimiter、Backspace、blur 提交草稿、enableBatchAdd+separator、max/maxTagLength 校验、maxTagCount 宽度折叠（隐藏测量容器 + ResizeObserver）+ overflow 浮层、clearable、joinValues/extractValue、focus/blur/change、clear/reset/reload/setValue | 折叠数量按宽度估算，可见数可比 Amis 差 1–2；overflowTagPopover 固定 hover；Downshift 键盘高亮未接；移动 PopUp 未接 |
| InputRepeat | 40→80% | `InputRepeat.vue` | options 频率串、placeholder、八档范围/步长（secondly/minutely/hourly/daily/weekly/monthly/yearly）、freq:count 双向写值、change、clear/reset/setValue、styling select+caret、range 自适应填满 | 原生 select 菜单代替 Amis Select ListMenu；移动端未切 PopUp；LANG 同 Amis 硬编码中文 |
| InputSubForm | 45→82% | `InputSubForm.vue` | 单/多值标签、overlay 弹层表单草稿 confirm/cancel（confirm 才写）、add/edit/remove、minLength/maxLength、addable/removable、SortableJS 拖拽、addButtonText/ClassName/item/items ClassName、labelField/btnLabel 模板、placeholder、draggableTip 显式显示、静态、clear/reset/setValue | 移动端非 PopUp；scaffold 未接（源码字段不在文档属性表）；并修复 Form `inheritData:false` 父域同步覆盖自有字段根因 |
| TransferPicker | 45→75% | `TransferPicker.vue`、`Transfer.vue`（embedded/allOptions/slot） | 弹层草稿隔离（确认写/取消丢）、结果框 chips/placeholder/pencil、pickerSize/borderMode、maxTagCount 折叠、focus/blur/change、clear/reset/setValue；弹层复用 Transfer 全模式 | 结果框标签来自静态 options；schema.source 只在弹层内加载，初始值先显示原始值；移动端非 PopUp；overflow 简化 |
| TabsTransfer | 40→80% | `TabsTransfer.vue`、`Transfer.vue` | 独立渲染器（非别名）；tabs 配置（visible/label/title/selectMode/searchable/columns/onlyChildren/autoCheckChildren/initiallyOpen/defaultSelectedIndex/leftMode）、line Tabs 皮肤、跨 tab 值合并、tab-change（可 preventDefault）、statistics:false、结果清空文案本地化、静态显示 | 树面板高度比 Amis 小约 18–21px（复用既有 Transfer 树/列表行密度）；切 tab remount 重置局部搜索；顶层 source 未接 |
| TabsTransferPicker | 35→70% | 新 `TabsTransferPicker.vue` + `TransferPicker.vue` tabs 模式 | 拆出独立 type（不再 tabs-transfer 别名）；弹层草稿内复用 TabsTransfer，confirm/cancel、结果框、pickerSize、maxTagCount、focus/blur/change、clear/reset/setValue、独立 capsule 注册/类型目录 | 继承 TransferPicker/TabsTransfer 差异（source 初始标签、移动 PopUp、树面板高度、overflow 简化） |

### 1.1 公共根因修复

- `packages/vamis-core/src/utils/form-item.ts` `syncInheritedParentData` 增加 `ownNames`：Form `inheritData:false` 时父域同名字段不再覆盖表单自有字段，修复弹层表单编辑值在 250ms 去抖提交后被旧父值盖回（InputSubForm/TransferPicker 等 overlay 表单依赖）。
- `packages/vamis/src/optionsControl.ts`：
  - `applyDefaultSelection` 在 selectFirst / defaultCheckAll / sourceValue 默认写入后记录 initial pristine，reset 可回到初始默认选择；
  - source 变量 watch 比较解析结果快照，字段自身写入触发 data 变化时不再误重载 source。
- 语言包补 `Tag.placeholder/Tag.tip/SubForm.*/Repeat.pre/Select.createLabel/...`（中英）。
- `Transfer.vue` 新增 `embedded`、`allOptions`、`left-header` slot；供 TabsTransfer/TransferPicker 复用而非另写一份穿梭。
- `styles.css` 仅使用色阶 / 标尺 token（style-system 守卫通过）；`ChartRadios.vue` 去静态 `style=`，外壳样式归 CSS。

## 2. 示例级 schema 对标

- Amis 文档与 `website/src/components/form/*.md` 的 10 页共 **73** 个 `schema` 代码块逐块解析对比（`new Function` 兼容 Amis 文档里的 JS 字面量/尾逗号/单引号），语义 **73/73 一致**；差异仅为格式（缩进、引号、尾逗号、marks key 顺序）与 `transfer-picker` 文档里重复 key 的清理（`"value": "zhugeliang,libai"` + 后写 `"value": "zhugeliang"`，语义取后者）。
- 字段 / 默认值以 Amis 源码为准：Radios `options/source/selectFirst/columnsCount/inline/optionType`；InputRating `count/half/allowClear/colors/texts/char/textPosition/readOnly`；InputRange `min/max/step/parts/marks/joinValues/extractValue/extraName/showInput/showInputUnit/clearable`；InputTag `options/source/dropdown/optionsTip/enableBatchAdd/separator/max/maxTagLength/maxTagCount`；InputRepeat `options` 八档；InputSubForm `form/multiple/minLength/maxLength/labelField/btnLabel`；TransferPicker `pickerSize/borderMode/menuTpl/valueTpl`；TabsTransfer 顶层 tabs children + 每 tab selectMode/searchable；TabsTransferPicker 独立 type 与分 tab children。
- 事件 / 动作：各组件 change / focus / blur / tab-change；动作 clear / reset / setValue（Options 家族另有 reload）；字段与 Amis 文档表一致。

## 3. 回归与命令

- 新增 `packages/vamis-sdk/__tests__/combo-input-batch-ui.test.ts` **18 条**：Radios 列/按钮/分组/source+动作/themeCss+wrapperCustomStyle；ChartRadios pie option/点击/高亮/静态；InputRating 半星/颜色/文字/清除/键盘/只读/动作；InputRange 单/双/extraName/精度/刻度/parts/输入/单位/禁用；InputRepeat；InputTag 建议/批量/max/maxTagLength/maxTagCount 折叠/静态建议；InputSubForm 单/多编辑、取消不写、增删、限制、拖拽类；TransferPicker/TabsTransfer/TabsTransferPicker 弹层草稿、取消、跨 tab 合并。
- 调整既有：`classname-ui.test.ts`（对齐新 Amis 结构：`.vamis-rating__text` / `.vamis-radio-option .verify-option` / `.vamis-subform__value`）、`primitive-recipes-ui.test.ts`（InputTag chips 仍走 `.vamis-select__chip`）、`transfer-contract.test.ts`（清空文案对齐 Amis locale `清空`）、`package-boundary.test.ts`（InputRepeat 改用原生 select，shadcn Select 仅 Combo）。
- 最终自验（提交前）：`pnpm typecheck` **0**；新的 SDK 18 条通过；`@vamis/core` 1289 条中 1288 通过（唯一失败为既有 `spec-layout.test.ts` GLOBAL_SPECS 白名单缺既有上游评估 spec，非本批）；`@vamis/sdk` 863 条中 861 通过（2 条既有失败：`i18n.test.ts` dayjs 'Yesterday'、`input-table-highlight-ui.test.ts` extraName，均非本批改动）；`style-system.test.ts` 31/31、`package-boundary.test.ts` 10/10 通过。

## 4. 真实双站浏览器核验（强制证据）

- 工具：Playwright 真实 Chromium 打开 Amis 文档站 `http://127.0.0.1:8888` 与 Vamis 文档站 `http://127.0.0.1:5173` 的 10 个组件页；**4 配置**：desktop-light（1350×1000 浅）、desktop-dark（1350×1000 深）、mobile-light（375×812 移动 iframe 浅）、mobile-dark（375×812 移动 iframe 深）。
- 桌面逐页读取 10 页 **35 个文档主路径场景**（Radios 3、ChartRadios 1、InputRating 6、InputRange 11、InputTag 4、InputRepeat 1、InputSubForm 4、TransferPicker 2、TabsTransfer 2、TabsTransferPicker 1）× 浅/深；移动在 375px 文档预览 iframe 读取每页**首个主示例（10 场景：basic）** × 浅/深。共 90 个场景对 / 180 次站点运行。每场景截图双站保存到 `shots/{config}-{site}-{page}-{scenario}.png`；每个目标测 bounding box（相对 FormItem）与计算样式（尺寸/间距/display/字体/颜色/背景/边框/圆角/阴影/对齐/gap 等 60 属性）保存 `metrics/{config}-{site}-{page}.json`；`analyze.mjs` 汇总差异（`metrics-summary.txt`）。
- `interactions.mjs` 在真实双站页面执行 **8 项同状态交互**并截图：Radios 点第二项、InputRating 点第 4 星、InputRange 点轨道 70%、InputTag 输入回车、InputRepeat 选「天」显示范围、InputSubForm 弹层填写确认并重开读值、TransferPicker 弹层选诸葛亮确认、TabsTransfer 切到用户 tab + 选诸葛亮；`interactions.json` **8/8 通过**，Vamis 页面 console/page errors **0**。
- 汇总（最终运行，`verify-all.log` / `verify-mobile.log` / `metrics-summary.txt`）：
  - `desktop-light`：35 场景，missing 0，targets 172，2.5px 内 **161**；
  - `desktop-dark`：35 场景，missing 0，targets 172，2.5px 内 **161**（深色差主要是全局 dark token 色阶）；
  - `mobile-light`：10 场景，missing 0，targets 39，2.5px 内 **0**；
  - `mobile-dark`：10 场景，missing 0，targets 39，2.5px 内 **0**；
  - 全部运行页面 `errors=0`；两站 metrics JSON 无错误场景。
- 盒子级结论：桌面浅 / 深 322/344 个目标在 2.5px 内（93.6%），剩余均为全局 FormItem label 容器（margin-bottom vs gap）2px 文档宿主宽、Debug JSON 斜体排版、输入框内字体行高 0.1px 及 InputTag 折叠估算 1–2 个标签；移动 0/78 在 2.5px 内，因为 Amis 文档移动预览使用移动专用主题（16px/24 行高、水平表单、Radios 块布局、InputTag/TransferPicker 无边框 24px 盒），Vamis 移动预览仍是全局 14px/21 token + 桌面组件皮肤（既有全局移动主题缺口，见 §5 第 11 行；本批只保证移动端真实 375px 下组件可渲染、交互与值语义正确，未声称移动像素级对齐）。截图逐张保留在 `.gstack/combo-input-verify-2026-12-23/shots/`（**180** 张）+ 交互截图 16 张。

## 5. 与 Amis 的差异表（源码依据 / 处置）

| # | 组件 / 范围 | 现象（实测） | Amis 6.13.0 依据 | 处置 / 结论 |
|---|---|---|---|---|
| 1 | 文档宿主 / 全局 FormItem | 文档预览容器宽 738 vs 736（2px）；Vamis FormItem label 容器为 flex + gap 8，Amis label 为 block + margin-bottom 8；Vamis 预览顶部多「编辑 Schema」工具条与 Debug JSON 折叠排版（`{ 0 items }`） | Amis `FormItem.tsx` / 文档站 `.Playgroud--mini` 全局壳 | 组件内部相对 FormItem 盒模型一致（2px 为宿主流宽），不属组件皮肤；已逐项计入 metrics，不改全局 FormItem 布局以免影响其它页 |
| 2 | Radios | disabledTip 为原生 title；columns 行使用 CSS Grid（Amis Grid flex） | `amis-ui/Radios.tsx`（TooltipWrapper）/ `_checks.scss`（RadiosControl 6px/16px 间距） | 盒模型/行数/选项尺寸已对齐；disabledTip 记差异；disabled 行为与颜色对齐 token |
| 3 | ChartRadios | 浅色 cxd palette 已对齐；深色改用 ECharts 默认调色板 + 浅色文本；ECharts 5.6 vs 5.5.1；只移植饼图主题 | `amis-ui/src/themes/cxd.ts` chartTheme 只在默认 cxd 主题；dark 主题 `themes/dark.ts` 未覆盖 chartTheme → ECharts 默认；Amis Chart.tsx 版本 | 浅色截图/文字颜色一致；深色跟主题切换（MutationObserver）；非饼图主题与版本差记差异 |
| 4 | InputRating | 默认颜色走 Vamis 色阶 token（#b8babf/#84878c/#ff9326/#e8e9eb）近似 Amis cxd 字面量（#abadb1/#787b81/#ffa900/#e7e7e8）；默认星形为 VamisIcon star 24px | Amis `Rating.tsx` / `_components.scss` `--Rating-*`、cxd 色阶 | 分段色/文字/半星/清除/只读行为一致；颜色 token 差写入 docs；暗色用对应 text token |
| 5 | InputRange | tipFormatter 仅 prop、auto 固定 top；onAfterChange 保持 prop；样式盒模型实测全等（轨道 68px? 实为 722 vs 720 仅 2px 宿主流宽） | Amis `InputRange.tsx` / `amis-ui/Range.tsx` | 文档主路径 11 场景盒模型一致；仅函数型 prop 非 JSON 可配 |
| 6 | InputTag | maxTagCount 可见标签数 Vamis 8 vs Amis 9–10（本批重跑双站均为动态折叠）；Amis AutoFoldedList 逐项 offsetWidth + ResizeSensor 迭代，Vamis 隐藏测量容器 + 输入框 28% 预留估算；overflow 浮层固定 hover，建议无 Downshift 键盘高亮 | `amis-ui/AutoFoldedList.tsx` / `ResultBox.tsx` | 根/壳框 32px、输入 18px、chips/更多样式对齐；可见数差 1–2 与浮层/键盘记差异；未据此标 ≥90% |
| 7 | InputRepeat | 原生 select 菜单代替 Amis Select ListMenu；选择后 range 宽度自适应已对齐（628 vs 628，交互核验）；移动未切 PopUp | Amis `InputRepeat.tsx`（amis-ui Select + Range） | 值/频率范围/写值一致；菜单皮肤记差异；深色 select token 对齐 |
| 8 | InputSubForm | 移动端用 Dialog 非 PopUp；scaffold 未实现（Amis 源码有，文档属性表无）；弹层控件为 overlay dialog；Debug JSON 文本排版差非组件 | `InputSubForm.tsx` + `amis-ui/PopUp` | 单/多值、增删改、限制、拖拽、标签模板、类名全过；桌面/375 盒模型一致；差异已写 docs |
| 9 | TransferPicker / TabsTransferPicker | `source` 初始标签未在结果框预加载（打开弹层后正确）；移动端非 PopUp；overflow 简化；结果框 padding 由 value-wrap 承担（视觉根盒 32px 一致） | `TransferPicker.tsx` / `TabsTransferPicker.tsx` + `PickerContainer.tsx` + `ResultBox.tsx` | 弹层草稿确认/取消/焦点/动作/标签盒交互通过；初始 source 标签、移动 PopUp 记差异；TabsTransferPicker 已从别名拆独立（type 目录/注册/测试） |
| 10 | TabsTransfer | 树态面板高度 Vamis 379 vs Amis 400（基础场景约 -20px，custom +4px）；既有 Transfer 树行密度/pane 高度差；切 tab remount 重置局部搜索；顶层 source 不走外层 | Amis `TabsTransfer.tsx`/`TabsTransferRenderer` `_transfer.scss`（title 40px、tabs 背景 #f7f8fa、search 8px 已对齐） | 标题/清空 40px、tabs 背景/padding、search 位置对齐；统计关闭、清空本地化、tab 模式/合并/tab-change 通过；面板高度差与搜索重置记差异 |
| 11 | 全局深色与移动主题 | 深色下 Vamis 文本/边框/背景色与 Amis dark cxd 存在色阶差（如 input bg #182230 vs Amis #070d14、标签 #d4dae3 vs #e8e9eb）；移动 Amis 文档预览用 16px/24 行高、水平表单、Radios 块布局（option 231x21 满宽）、InputTag/TransferPicker 无边框 24px 盒；Vamis 移动预览仍 14px/21 token + 桌面组件皮肤，39 项移动目标均超 2.5px | `amis-ui/src/themes/dark.ts` + `cxd.css` 色阶；Amis 文档移动站壳 `examples/mobile.html` 的移动主题（16px/水平 Form/移动组件规则）；Vamis `themes.css`/FormItem 全局壳（早于本批） | 本批所有组件均只走 token、未写死 dark/mobile override；深色与 375px 截图、计算样式全部落盘并计入 metrics；全局 dark/mobile 主题缺口不在本批硬覆盖，后续移动/主题专项收口；百分比因此停在 70–88% 不标 100% |
| 12 | 面板 / 动效 / 图标惯例 | Vamis FormItem 面板与 Amis 文档面板 chrome、Vamis 预览工具条、Debug JSON 渲染不同；图标使用 VamisIcon（star/pencil/edit 等）对齐 Amis 同名语义 | Amis docs 壳 / `amis-ui/icons` | 记录为文档宿主/图标实现差；VamisIcon 仅在注册表内使用，样式守卫通过 |

## 6. 结论与提交

- 本批 10 项从 35–55% 推进到 **70–88%**（未虚标 100%）；主路径能力、文档示例 schema（73/73 语义一致）、SDK 回归 18 条、真实双站 4 配置 35 场景 + 8 交互均已完成。未接技能/移动 PopUp/键盘高亮/折叠逐项迭代等已逐项写入设计文档与 website「与 Amis 的差异」。
- 本地 commit：仅提交本任务改动（源码 + 测试 + 文档 + 本规格），**未推送远端**。提交哈希见看板执行报告 / 评论（本文件随提交落库，不回写自身哈希）。
- 残余风险：深色全局 token 色差、InputTag 折叠可见数估算差、Transfer 树面板行高差为可复现的既有/已记差异；移动端 Amis PopUp 与 InputTag/InputRating 等移动专用交互仍未逐一复刻，标 80% 以上项目按验收基准附差异表。
