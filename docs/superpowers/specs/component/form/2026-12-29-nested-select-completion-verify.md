# NestedSelect maxTagCount / 移动 Cascader 80% 收口验证规格

> 日期：2026-12-29 · 类型：`nested-select`（含 `cascader-select` 复用变体；接续 [2026-12-23 重型输入批](./2026-12-23-heavy-input-todo-verify.md) 的 75% 基线）
> 基准：Amis **6.13.0**（`amis/src/renderers/Form/NestedSelect.tsx`、`amis-ui/src/components/Cascader.tsx`、`ResultBox.tsx` / `AutoFoldedList.tsx`、文档 `nestedselect.md`）
> Vamis：`http://127.0.0.1:5173/components/form/nestedselect`；Amis：`http://127.0.0.1:8888/zh-CN/components/form/nestedselect`
> 证据目录：`.gstack/nested-select-completion-verify-2026-12-29/`（`report.json` / `light/` / `dark/` / `mobile/` / compare 日志，gitignored）

## 1. 本批实现

### 1.1 桌面 `maxTagCount` + `overflowTagPopover`
- `NestedSelect.vue`：新增 `maxTagCount`（正数向下取整）与 `overflowTagPopover` 消费；多选且设置上限时：
  - 隐藏测量层 `.vamis-nested-select__value-measure`（`visibility:hidden`，全部标签 + `+ 00 ...`）配合 `countVisibleTagsByWidth`（`useOptionsControl` 选中项 / 窗口 resize / ResizeObserver 重算），可见标签 = `min(maxTagCount, 宽度可容纳数, 总数)`；移动端按 Amis `ResultBox.is-mobile` 换行语义只按 `maxTagCount` 截断（宽度测量跳过）。
  - 超出的剩余标签显示为 `+ N ...` chip；hover 显示 `VamisTooltipLayer` 浮层（默认 `placement:top` / `showArrow:false` / `enterable:true` / `offset:[0,-10]`，合并 `overflowTagPopover` 的 `title` / `tooltipClassName` 等，移除 children/content），浮层内复用剩余标签 chip（可点击关闭按钮移除）；可见标签关闭/触发器删除保持既有 change/commit 语义。
  - 隐藏测量层 `aria-hidden`、不响应指针，不改变原有无上限时的标签渲染。
- `NestedSelect.meta.ts` / `NestedSelect.locale.ts`：`maxTagCount` / `overflowTagPopover` 从「未接」移入正式契约属性（中英文标签新增）；`popOverContainerSelector` 说明更新（桌面 Overlay / 移动 PopUp / Tooltip 统一走 `overlayContainerFrom`）。

### 1.2 移动端 PopUp Cascader
- 新增 `packages/vamis/src/renderers/form/nested-select/NestedSelectCascader.vue`：
  - 顶栏 60px（左「取消」/右「确认」link 按钮，`env.translate`，确认在 onlyLeaf 已选父节点时禁用）；tabs 区 260px；列宽 `(100vw - 20px)/3` + flex:1 铺满；`depth <= 3` 补空列占位，`depth > 3` 启用横向滚动（scrollable）。
  - 选项行：padding `6px 0 6px 10px`、行高 21、字号 `--fontSizeBase`、箭头 20px 宽 + 10px 图标 scale(.8)；选中文本主色、active 背景、disabled/onlyLeaf 父文本禁用色；多选 checkbox 行（默认父选中禁用子孙、`onlyLeaf` 父 checkbox 禁用）。
  - 打开草案：`selected` 映射回 options 树节点，按已选最长祖先路径构造初始 tabs（无 active 初始态，对齐 Amis `componentDidMount`）；父行点击展开/收起后续列；单选行点击选择草案（`onlyLeaf` 父节点只展开不选，确认后提交）；多选 checkbox 点击按 `cascade` / `withChildren` / `onlyChildren` / 默认自动父级聚合（`dealChildrenSelect` / `dealParentSelect` / `getSubmitOptions` 与 Amis Cascader 同逻辑）；确认按 valueField 去重后 emit，取消 emit cancel。
- `NestedSelect.vue`：`isMobile = overlayIsMobile(schema, env)` 时：
  - 触发器改 `div role=combobox`（移动无搜索输入，对齐 Amis `allowInput = searchable && !mobileUI`），class `is-mobile`/`is-folded-tags`，右箭头 10px `right-arrow-bold`；多选标签沿用 ResultBox 样式，移动换行铺开；`clearable` 等共用。
  - `VamisPopUp`（高 340、`show-confirm=false`、`panel-class-name=vamis-nested-select-popup`、容器 `env` / `popOverContainerSelector`）+ `NestedSelectCascader`（每次打开 key 递增重建草案）；确认提交 `ctl.commit` 派发一次 change 后关闭；取消/遮罩只关闭不改值。
  - 桌面 `VamisOverlay` 增加 `v-if="!isMobile"` 与 `:container="overlayContainer"`，避免移动重复渲染。
- 桌面多选 `onlyLeaf` 修复：`toggleOption` 对 `onlyLeaf` 父节点直接返回（不再选中），对齐 Amis `handleCheck` early return；移动 Cascader 同样禁用父 checkbox。

### 1.3 对照探针（SDK compare）
- `packages/vamis-sdk/embed-case.html`：`findNodeEl` 对 `nested-select` / `cascader-select` 使用 FormItem 外壳 `[data-amis-name]` / `[data-name]` 定位；`readNodeValue` 对这两类取表单域或 schemaValue，不再把外壳文本当值（修复带 id 的 clear/reset/reload/setValue 示例 rendered/value 误报）。

## 2. 自动化回归

- 新增 `packages/vamis-sdk/__tests__/nested-select-mobile-maxtag-ui.test.ts` **6/6**：
  1. 桌面 maxTagCount=2：可见 2 个标签 + `+ 4 ...`；hover 显示标题 `已选项`、剩余 4 项（含自定义 `tooltipClassName`）；从浮层删除黑莓后值剩 5 项、`+ 3 ...`；删除可见苹果后值剩 4 项、`+ 2 ...`；
  2. 无 `maxTagCount` 时保留全部标签；单选模式忽略 `maxTagCount`；
  3. 移动 PopUp Cascader：`is-mobile`、`DIV` 触发器、无搜索框、PopUp 高 340 且无 `.vamis-popup__bar`、取消/确认按钮、depth 2 占位列、点 B 展开并选中 B、点 B-2 确认写 `b-2` + change 一次（value/`ns`）、文本 `B / B-2`；等待离场后重开草案回到 B-2，改选 A 点取消保持 b-2 且不再派发 change；
  4. onlyLeaf 单选取父 B 不选中，点 B-1 确认写 `b-1`；
  5. 移动多选四组语义：`cascade` 选父 B → `b`；`withChildren` 选父 B → `b,b-1,b-2,b-3`；`onlyChildren` 选父 B → `b-1,b-2,b-3`；默认依次选 B-1/B-2/B-3 → 提交父聚合 `b`；
  6. 移动 searchable 隐藏搜索框、maxTagCount=1 折叠 `+ 1 ...`；打开勾选 C 后点遮罩关闭不提交（保持 `a,b`）。
- 既有 `nested-select-contract-runtime.test.ts` **4/4**、`heavy-input-batch-ui.test.ts` **22/22**、`classname-ui.test.ts` **7/7**、`combo-ui.test.ts` **58/58**、`type-alias-registration-ui.test.ts` **5/5** 全过。
- **SDK 全量**：`pnpm --filter @maxid-open/vamis-sdk test` → **268 文件 1656 测试全过**。
- `pnpm typecheck` **0**；`pnpm contract:plan` / `pnpm contract:plan:check`（属性 4839）、`node scripts/editor-i18n-guard.mjs`、`git diff --check` 通过。

## 3. 桌面 16 个文档示例双站逐章（1350×1000 浅色）

`report.json` 记录两站每例交互后的单值/占位/标签/更多 chip/浮层/调试值与 toast；两站 `pageErrors: []`。

| 章节 / 示例（序号） | Amis 实测 | Vamis 实测 | 结论 |
|---|---|---|---|
| 基本用法（0） | 悬停 B 出第二列 B-1/B-2/B-3；选 B-2 → `B / B-2`、值 `b-2`；选 A → `A`、值 `a` | 同 | 一致 |
| 动态选项-变量 source（1） | 列表 A/B/C；悬停 B 展开；选 B-1 → `B / B-1`、`b-1` | 同 | 一致 |
| 动态选项-API source（2） | 加载 Option A..E；选 Option A → 文本 `Option A`、值 `a` | 同 | 一致 |
| onlyLeaf 单选（3） | 点 B 仅展开、值仍空；点 B-2 → `B / B-2`、`b-2` | 同 | 一致 |
| onlyLeaf + cascade 多选（4） | 勾 B 父无效果（值空）；展开勾 B-1 → 标签 `B / B-1`、值 `b-1` | 同（本批修父节点点击无选中） | 一致 |
| cascade 默认 / true（5） | 两选择器勾 B → 标签 `B`、值 `b` | 同 | 一致 |
| withChildren 默认 / true（6） | 默认勾 B → `B` / `b`；withChildren 勾 B → `B` + B-1/2/3 路径标签、值 `b,b-1,b-2,b-3` | 同 | 一致 |
| onlyChildren 默认 / true（7） | 默认 `B` / `b`；onlyChildren 勾 B → 6 个叶子路径标签（含 B / B-1 / D-1..3、B-2、B-3），值 `d-1,d-2,d-3,b-2,b-3` | 同 | 一致 |
| hideNodePathLabel（8） | 两选择器初始标签 `A`,`B / B-1`,`B / B-3` 与 `A`,`B-1`,`B-3`；值 `a,b-1,b-3` | 同 | 一致 |
| 选项搜索（9） | 单/多选输入 B-2/B-1 结果均 `B / B-2` / `B / B-1`；单选写 B-2、多选标签 B / B-1 | 同 | 一致 |
| maxTagCount + overflowTagPopover（10） | 可见 3 标签（水果 / 苹果、香蕉、黑莓）+ `+ 10 ...`；hover 浮层宽 240，标题 `已选项` + 剩余 10 标签文本一致 | 可见 3 标签 + `+ 10 ...`；hover 浮层宽 240，标题与 10 标签文本一致（高度 177 vs 157，见 §5） | 一致（浮层高差） |
| change 事件（11） | 选 A → toast `"a"`（多个 toast 节点同文本），文本 `A`、值 `a` | 同 | 一致 |
| clear（12） | 初始 `A`/`a`；清空 → `请选择` / `""` | 同 | 一致 |
| reset（13） | 初始 `A`/`a`；重置 → `A` / `a` | 同 | 一致 |
| reload（14） | 初始 `Option A` / `a`（source `/api/mock2/form/getTreeOptions`）；重新加载 → 仍 `Option A` / `a` | 同 | 一致 |
| setValue（15） | 初始 `A` / `a`；赋值 `b` → `B` / `b` | 同 | 一致 |

属性表：`options` / `source` / `delimiter` / `labelField` / `valueField` / `joinValues` / `extractValue` / `autoFill` / `cascade` / `withChildren` / `onlyChildren` / `searchable` / `searchPromptText` / `noResultsText` / `multiple` / `hideNodePathLabel` / `onlyLeaf` / `maxTagCount` / `overflowTagPopover` 均已消费；`cascader-select` 复用本渲染器。

## 4. 深色 / 375 移动 / SDK 对照

- **深色桌面**：两站 0 pageerror；首例下拉弹层 Amis 369 / Vamis 368（宿主宽差）、菜单均 369/368、选项 A/B/C 一致、深色背景 Amis `rgb(7,13,20)` vs Vamis `rgb(24,34,48)`（token 差）、文字均 `rgb(247,248,250)`；maxTagCount 浮层深色文字/背景走 Vamis 深色 token。
- **375 移动基础流程（同步骤双站）**：
  - 触发器：Amis `.cxd-NestedSelect.is-mobile`（180.7×24，x132.3），Vamis `.vamis-nested-select.is-mobile`（223.9×24，x119.1，宿主宽差）；两站 0 横向溢出。
  - 打开 PopUp：两站 **375×340 @ y472**（Vamis class `vamis-popup vamis-nested-select-popup`，`style height:340px`），无 PopUp 顶栏；Cascader **x1 y473 w373 h338**；取消/确认 **52×32** at x11/312 y487；tabs **x11 y533 w353 h260**；首 tab **176.5×260**；选项 A/B/C **174.5×33**、y 534/567/600。
  - 点 B：tabs 2 列，选项 A/B/C + B-1/B-2/B-3，B `is-selected is-active`；点 B-2 仅 B-2 选中；点确认：文本 `B / B-2`、表单值 `b-2`（调试区 `"nestedSelect":"b-2"`）；重开草稿回到 B-2 tabs 2；改选 A 点取消：文本与值保持 `B / B-2` / `b-2`。
  - 移动多选、onlyLeaf、maxTagCount、遮罩取消与搜索隐藏由 §2 新增单测覆盖。
- **SDK 对照（批次档）**：`pnpm sdk:build` 后
  - `pnpm compare --page nestedselect` → **16/16 · pass 16 · fail 0 · p0-fail 0**（`vamis-ns-compare-desktop.log`）
  - `pnpm compare --page nestedselect --mobile` → **16/16 · pass 16 · fail 0 · p0-fail 0**（`vamis-ns-compare-mobile.log`）
  - 注：`docs/superpowers/specs/2026-10-24-sdk-compare-report.md` 为每次对照自动覆盖的生成报告（末次为 nested-select 移动 16/16）。

## 5. 与 Amis 的差异 / 残余（可数）

1. **移动触发器宽度**：跟随 Vamis 移动表单值区（223.9 vs Amis 180.7，x 119.1 vs 132.3）与宿主面板尺寸；高度 24 一致。
2. **溢出浮层高度**：Vamis 177 vs Amis 157（宽均 240、内容/标题一致），差在 Vamis Tooltip 全局标题/正文内边距与行高。
3. **移动多选 maxTagCount 换行行数**：按宿主宽度换行（标签数上限一致、溢出计数一致），行数随 223.9 vs 180.7 变化。
4. **移动 Cascader 滚动**：支持基础横向滚动（depth>3）与触摸滚动，无 Amis `handleExpand` 的 rAF `scrollTo` 自动滚动与惯性动画。
5. **深色 token**：弹层/浮层背景走 Vamis 深色主题变量（`rgb(24,34,48)` vs Amis `rgb(7,13,20)`），文字色一致。
6. **非文档/扩展样式**：`borderMode` / `themeCss` / `wrapperCustomStyle` 未接（Amis 文档属性表未列前两者；CustomStyle 归全局管道）；菜单键盘导航未接。
7. **搜索过滤细节**：Vamis 本地搜索按 label/value includes 过滤且结果不拆分高亮；Amis 使用 match-sorter + highlight span（文档示例输入 B-2/B-1 结果一致）。

## 6. 结论与进度

- `nested-select` **75% → 80%**：桌面 16 个文档示例/事件/动作双站逐章一致；`maxTagCount` / `overflowTagPopover` 补齐（含浮层标题/剩余标签/删除）；移动端 PopUp Cascader 核心几何与交互对齐 Amis（375×340、Cascader 373×338、tabs 353×260、tab 176.5×260、按钮 52×32、确认/取消流程），单测覆盖 onlyLeaf/withChildren/onlyChildren/cascade/遮罩；桌面 onlyLeaf 多选父节点修复；SDK compare 桌面/移动 **16/16**；新增 6 条 SDK 回归、全量 268 文件 1656 测试通过。剩余为可数差异，不宣称 100%。
- 同步：TODO `nested-select` 75→80；全表均值 **85.8%**（85.80）、数据输入均 85% 不变；≥80 **141→142**、数据输入 ≥80 **61→62**。
