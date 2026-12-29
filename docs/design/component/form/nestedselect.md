# NestedSelect 级联选择 · `nested-select` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/nested-select) · Amis：`/zh-CN/components/form/nested-select`
> 盘点日期：2026-11-18（2026-12-29 收口更新）。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

NestedSelect 按 Amis 6.13.0 `NestedSelect.tsx` 对齐：桌面多列级联单选/多选、`source` 数据域与远程（含 `reload`）、`searchable`、`onlyLeaf` / `withChildren` / `onlyChildren` / `cascade`、`checkAll`、`hideNodePathLabel`、`clearable`、change/focus/blur 与 clear/reset/reload/setValue；`maxTagCount` + `overflowTagPopover`（桌面按可用宽度与上限折叠、溢出 chip 浮层含标题与剩余标签并可删除；移动按上限换行铺开）；移动端 `env.mobileUI` / 窄屏切 `VamisPopUp` 340 + Cascader（取消/确认 + 260px 多列/占位 tab、单选/多选/onlyLeaf/父子聚合、确认提交与取消/遮罩丢弃）。文档 16 个示例桌面逐章双站核过、375 移动基础流程与几何一致、SDK compare 桌面/移动 **16/16**，TODO **80%**；剩余为可数差异（见 §6）。`cascader-select` 复用同一渲染器。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **值格式**：默认 `joinValues:true` 多选按 delimiter（默认 `,`）拼 value；`extractValue` 输出 value 数组；否则完整 option 对象数组；单选取 value 或 option；序列化走 `useOptionsControl.commit` / `dumpOptionsValue`。字段名不改写。
2. **列状态**：多列栈由已展开父路径推导；点击/悬停父项推进列，点击叶子写值；外部点击/取消关闭；`menuClassName` 透传列菜单。
3. **父子勾选**：默认不自动带子值（选中父只留父）；`withChildren` 选中父包含全子树；`onlyChildren` 只收叶子；`cascade` 父子独立；`onlyLeaf` 父节点不可选中（单选只展开，多选父勾选无动作）；自动勾选父级与 `checkAll` 整列按 Amis `handleCheck` 语义。
4. **移动 Cascader**：草案在 Cascader 内累计，确认才 `commit` 并派发一次 change；取消/遮罩不写值；打开时按已选最长祖先路径恢复列；`onlyLeaf` 父项 checkbox 禁用且确认禁用条件对齐；`withChildren` / `onlyChildren` / `cascade` 与桌面值一致。
5. **maxTagCount**：仅多选生效；超限标签收进 `+ N ...` chip，浮层读 `overflowTagPopover.title` 等 Tooltip 属性并展示剩余标签（可移除）；桌面按宽度测量与上限取小，移动按上限换行。
6. **包边界**：无组件内 `<style>`、无 fetch（source 走 `useOptionsControl` / `requestApi`）；样式在 `packages/vamis-ui/src/styles.css`。

### 1.2 边界用例

- 空值 / 单层 / 多层（含三层及占位列）/ 禁用节点 / 空 children
- 单选父/叶子；onlyLeaf；多选默认/withChildren/onlyChildren/cascade；checkAll
- 隐藏路径标签；searchable 过滤无结果；source 变量/API/reload
- maxTagCount 无值/单值/多值/超限 + overflowTagPopover（标题、浮层删除、触发器删除）
- 移动 PopUp 打开/展开/确认/取消/遮罩；change 事件；深色/375 窄屏

### 1.3 优先级

1. 值/列/多选/路径语义（完成）
2. source/搜索/事件/动作（完成）
3. maxTagCount + overflowTagPopover（完成）
4. 移动 Cascader PopUp（完成）
5. 键盘导航与深色/窄屏细化（后置）

## 2. 复杂度

- 等级：**L 重**（Amis `Form/NestedSelect.tsx` 1120 行 + `Cascader.tsx`；Vamis `NestedSelect.vue` + `nested-select/NestedSelectCascader.vue`）
- 依赖：`FormItem`、`useOptionsControl`（options/source/search/change）、`VamisOverlay`（桌面）、`VamisPopUp` / `VamisTooltipLayer`（移动与溢出浮层）、`Checkbox`
- 风险：多选父子聚合与提交值过滤；移动草稿与确认提交；标签折叠宽度测量与移动换行差异

## 3. Amis 契约

### 3.1 入口

- 入口：`type: 'nested-select'`，别名 `cascader-select`
- Amis 渲染器：`packages/amis/src/renderers/Form/NestedSelect.tsx`（`OptionsControl`；移动 `PopUp` + `Cascader`）
- 在线文档：[Vamis `/components/form/nestedselect`](/components/form/nestedselect)

### 3.2 核心属性（目标/现状）

| 属性 | 语义 | 现状 |
|---|---|---|
| `options` / `source` | 静态树 / 变量/API | 已接（变量/远程/reload） |
| `multiple` / `joinValues` / `extractValue` / `delimiter` | 值序列化 | 已接 |
| `onlyLeaf` / `withChildren` / `onlyChildren` / `cascade` | 父子选择语义 | 已接（桌面 + 移动） |
| `searchable` / `noResultsText` | 搜索 | 已接桌面（移动 Popup 不提供搜索输入，对齐 Amis） |
| `checkAll` / `checkAllLabel` | 全选 | 已接 |
| `hideNodePathLabel` | 隐藏路径标签 | 已接 |
| `maxTagCount` / `overflowTagPopover` | 标签折叠与浮层 | 已接（桌面宽度+上限，移动上限换行） |
| `menuClassName` / `clearable` / `placeholder` | 外观 | 已接 |
| `borderMode` / `themeCss` / `wrapperCustomStyle` | 扩展样式 | 未接（非文档属性表；全局 CustomStyle 管道） |

### 3.3 事件/动作

- 事件：`change`（ctl.commit 派发；payload 含 value/options/items/selectedItems 与 `[name]`；prevented 不写表单域）、`focus` / `blur`（open 状态切换异步派发）、宿主 click/mouseenter/mouseleave。
- 动作：`clear`、`reset`、`reload`（重新加载 source）、`setValue`（直接写值不派 change）；内置 `componentId` 查找经 scoped 注册（`useOptionsControl` API + 本组件 API）。

## 4. Vamis 架构

### 4.1 文件

| 文件 | 职责 |
|---|---|
| [`NestedSelect.vue`](../../../../packages/vamis/src/renderers/form/NestedSelect.vue) | 桌面多列菜单、搜索、多选、标签折叠/浮层、移动 PopUp 入口、事件/动作 |
| [`nested-select/NestedSelectCascader.vue`](../../../../packages/vamis/src/renderers/form/nested-select/NestedSelectCascader.vue) | 移动 Cascader：取消/确认、tabs/占位列、单选/多选草案、父子聚合、仅叶子/确认禁用 |
| [`optionsControl.ts`](../../../../packages/vamis/src/optionsControl.ts) | source/搜索/选中解析/commit/change/focus/blur/reload |
| [`VamisPopUp.vue`](../../../../packages/vamis/src/overlay/VamisPopUp.vue) / [`VamisTooltipLayer.vue`](../../../../packages/vamis/src/overlay/VamisTooltipLayer.vue) | 移动底部弹层 / 溢出标签 Tooltip |
| [`styles.css`](../../../../packages/vamis-ui/src/styles.css) | `.vamis-nested-select*` / `.vamis-nested-select-cascader*` / 移动 is-mobile / overflow 浮层 |

### 4.2 状态

```text
桌面：tree/columns(path[hover]) + ctl.selected + keyword/searchResults
  选择/勾选 → toggleOption/checkOptionList → ctl.commit（change → 写 form）
  maxTagCount → visibleByWidth(宽度+上限) → visibleSelected/restSelected + 溢出浮层

移动：打开 PopUp → NestedSelectCascader(selected 初始化草案 + 最长祖先 tabs)
  点父行展开列 / 点行单选草案 / 勾选多选草案（cascade|withChildren|onlyChildren|default）
  确认 → getSubmitOptions → ctl.commit（一次 change）并关闭；取消/遮罩 → 丢弃
```

- 桌面列宽 `hostWidth / treeDepth`；移动 Cascader 列宽按 Amis `(100vw - 20px)/3` 弹性铺满，depth≤3 补空列占位，>3 横向滚动。
- `hideNodePathLabel` 影响标签和搜索结果标签路径显示。
- 移动触发复用同一 ResultBox 样式与标签（`maxTagCount` 移动换行、无搜索框）。

## 5. 样式与边界

- 移动触发器 `.is-mobile`：无边框透明底、右箭头 10px、字号 `--fontSizeLg`、值区左对齐；多选标签换行（对齐 Amis `.ResultBox.is-mobile`）。
- Cascader：PopUp 高 340、无 PopUp 顶栏；Cascader 内顶栏 60（取消/确认 32 高 link 按钮）、tabs 高 260、tab 宽 `(100vw-20px)/3` 且 flex:1、选项 6px 上下 padding + 21 行高 = 33；边框/激活/选中色走 token。
- maxTagCount 溢出浮层复用 `.vamis-select-overflow__grid` 布局与 `.vamis-nested-select-overflow` 主题 token；隐藏测量层 `visibility:hidden` 不占布局。

## 6. 当前状态与缺口

- 已接：见 §1/§3 全部文档属性、事件与动作；桌面 16 个文档场景双站一致；移动基础/Cascader 流程与单测覆盖。
- 已核：桌面 16 个文档示例/事件/动作双站逐章（`report.json` 两站 0 pageerror，值/标签/浮层标题/动作结果一致）；深色 0 error（下拉 369/368、菜单 3 项、深色 token 背景随主题）；375 移动两站基础流程与几何一致；`pnpm sdk:build` 后 SDK compare 桌面 **16/16**、移动 **16/16**；新增 SDK 回归 6 条 + 既有 nested-select/heavy/classname/combo/alias 回归全过；`pnpm typecheck` 0。
- 可数差异：① 移动触发器宽度随 Vamis 移动表单值区（223.9 vs Amis 180.7）；② 溢出浮层高 177 vs Amis 157（Vamis Tooltip 全局内边距/行高）；③ 移动多选 maxTagCount 换行行数随宿主宽度；④ 移动 Cascader 列滚动无 Amis `requestAnimationFrame` 自动 scrollTo 与滚轮惯性；⑤ 深色弹层/浮层背景走 Vamis 深色 token；⑥ `borderMode` / `themeCss` / `wrapperCustomStyle` 属非文档属性或全局 CustomStyle 管道未接。
- 对照：TODO **80%**；见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-nested-select-completion-verify.md)。

## 7. 验收计划与完成度

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位（16 个文档示例）
- [x] Vamis NestedSelect / optionsControl / Cascader 已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（含 maxTagCount / overflowTagPopover）
- [x] 事件 / 动作逐项核对（change/focus/blur + clear/reset/reload/setValue）
- [x] 边界用例逐项核对（onlyLeaf/withChildren/onlyChildren/cascade/搜索/折叠/移动）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（nested-select 相关：新增 6 + 既有 contract 4 + heavy 22 + classname/combo/alias）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page nestedselect` 桌面 16/16
- [x] `pnpm compare --page nestedselect --mobile` 移动 16/16
- [x] 深色 / 375px 窄屏

### 验收重点

- 多选父子聚合与值序列化（桌面/移动一致）
- maxTagCount 折叠 + 溢出浮层标题/剩余标签/删除
- 移动 Cascader 确认/取消/遮罩与几何
- onlyLeaf 多选父节点不可选

## 8. 后续

1. 保持 80%；如后续补移动列自动滚动、溢出浮层全局 tooltip 内边距统一，可回补差异。
2. 键盘导航（方向键/回车/Esc）与 `themeCss` 归全局交互/样式管道按需推进。

---

返回 [组件设计索引](../README.md)

> 2026-12-23 重型输入控件批：48%→75%（多列单选/多选、source/搜索、onlyLeaf/withChildren/onlyChildren/cascade、checkAll、clearable、事件/动作）。
> 2026-12-29 收口批：75%→80%（maxTagCount/overflowTagPopover、移动 PopUp Cascader、onlyLeaf 多选父修复、compare 探针修正），见 [完成验证规格](../../../superpowers/specs/component/form/2026-12-29-nested-select-completion-verify.md)。
