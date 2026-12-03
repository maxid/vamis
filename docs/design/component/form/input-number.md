# InputNumber 数字输入 · `input-number` 设计

> 状态：**已完成 100%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/input-number) · Amis：`/zh-CN/components/form/input-number`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性 / 事件 / 动作表以在线文档为准。

## 0. 一页结论

InputNumber 是**数值格式化 + 步进 + 精度/min-max + 单位/前后缀 + 增强模式**的组合控件。主路径较完整；风险在格式化/解析、聚焦草稿、百分比/大数/单位、clamp/step、事件拦截与移动端单位弹层。

## 1. 边界与优先级（先读）

### 1.1 P0 不可破坏边界

1. **存储值 vs 显示值**：聚焦未输入仍带 prefix / kilobit / suffix（`$111,111%`）；只有正在输入且光标在末尾才藏 suffix。退格到空串立刻按 `resetValue` 写回（对齐 rc-input-number `onChange(null)`），不要等 blur；写回后聚焦草稿也刷成 `0` / 夹过 min 的 `100`。`change` 事件即时，表单数据域走共享 `useFieldValue`（Amis wrapControl 250ms trailing），空串 / blur / 动作 flush。禁止控件私有 `writeTimer`。
2. **精度/步长**：precision 默认由 step 推；step 0 兜底 1；步进不能越过 min/max，也不能破坏精度。
3. **min/max**：`filterNumberProp` 解析变量/表达式；clamp 在提交/步进/失焦都生效。
4. **百分比**：`showAsPercent` 显示 ×100，存储仍是原值；聚焦/失焦要成对换算，避免重复乘除。
5. **大数/千分位**：`big` 用字符串/大数处理，不走 Number 丢精度；千分位只在显示层。
6. **单位**：`unitOptions` 单位与值拼接/剥离靠 `numberStripUnit`/`numberAttachUnit`；单位弹层走 `VamisOverlay`，卸载清理。
7. **事件/动作**：change/focus/blur 先事件后写值，prevented 不写；clear/reset/setValue 走组件 API。
8. **包边界**：无 `<style>`、无 fetch；单位弹层 token。

### 1.2 边界用例

- 空值/0/负数/小数/科学计数/非法输入
- precision/step 组合、min/max、步进越界
- big 大数、kilobit 千分位、百分比
- 单位单/多、无单位、移动端单位弹层
- prefix/suffix 模板、enhance 模式
- resetValue/clearValueOnEmpty
- focus/blur/change 阻止
- disabled/readOnly/static/错误态
- 窄屏/深色

### 1.3 优先级

1. 解析/格式化/精度
2. min/max/step/clamp
3. 百分比/大数/单位
4. 事件/API/移动端弹层
5. 样式/深色/无障碍

## 2. 复杂度

- 等级：**L 重**（Amis 703 行；Vamis 549 行）
- 依赖：`FormItem`、`VamisOverlay`、number 工具
- 风险：显示/存储双形态、精度/百分比/单位换算

## 3. Amis 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `name` / `value` | 字段/初始值 | 已接 |
| `step` / `precision` | 步长/精度 | 已接 |
| `min` / `max` | 范围 | 已接 |
| `prefix` / `suffix` / `unitOptions` | 前后缀/单位 | 已接 |
| `kilobitSeparator` / `showAsPercent` | 格式 | 已接 |
| `big` | 大数 | 已接 |
| `displayMode: enhance` / `showSteps` | 增强/步进 | 已接 |
| `resetValue` / `clearValueOnEmpty` | 重置/空值 | 已接 |
| `themeCss` | 编辑器 CustomStyle 工厂 HOC | 全局余项（Amis 本页属性表未列，不挡 100%） |

### 事件/动作

事件：`change`、`focus`、`blur`（可阻止）。组件 API：`clear` / `reset` / `setValue`（以在线文档为准）。

## 4. 架构

- [`form/InputNumber.vue`](../../../../packages/vamis/src/renderers/form/InputNumber.vue)：格式化/解析/步进/单位/事件/API。
- ``number.ts``：normalize/step/unit/percent/kilobit 等纯函数。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：label/校验/状态。
- [`styles.css`](../../../../packages/vamis-ui/src/styles.css)：单位/步进/前后缀 token。

### 数据流

```text
field value → numberStripUnit/percentView/formatDisplay → 显示
focus → draft 仍带前后缀 / 千分位
input 空串立刻 flush resetValue；合法数字走 useFieldValue（tmp 即时、FormStore 250ms）
blur / 动作 flush；step → numberStepValue → clamp → tmp（同样去抖写 store）
```

## 5. 样式与边界

- 单位/步进/前后缀/增强模式走 token；无 `<style>`。
- 桌面单位弹层用 `VamisOverlay`；移动端单位弹层用 `VamisPopUp`，深色单位菜单与窄屏已核。
- 作者 className 只落节点。`themeCss` 走全局 CustomStyle 管道，不在本组件单接。
- 2026-11-26 手核：深色控件底 `rgb(24,34,48)` / 字 `rgb(247,248,250)`，单位菜单同样走 `--select-menu-*`；375px 下控件高 32、单位宽 56、输入区透明无边框，PopUp 为 375×320 贴底显示。
- enhance 高 **34**、侧钮 **24×32**、图标 **12×12** 垂直居中；内层按 rc-input-number 默认 **90px** shrink-to-fit（Amis 文档站该例约 224 是 `flex:1` 撑开，不跟）。

## 6. 当前状态与缺口

- 已接：步进/精度/min-max、前缀/后缀/千分位、单位、enhance、大数、reset/clear、change/focus/blur、API；单位选择桌面 Overlay / 移动 PopUp 已拆开。
- 缺口：无 Amis 本页能力缺口。`themeCss` 是工厂 HOC，与 Select 一样不挡 100%。深色单位菜单与 375px 窄屏已于 2026-11-26 手核。单位弹层键盘 / 焦点 glow、空串立刻 `resetValue`、聚焦保留前后缀、enhance 24×32 / 12px 居中、数据域 250ms 去抖已于 2026-12-03 对齐。
- 对照：桌面 / 移动 **11/12**（余 1 条为 Amis 展示串探针差异，P0 0）。

## 7. 验收计划与完成度

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis InputNumber / number 工具已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（InputNumber 相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page input-number` 桌面
- [x] `pnpm compare --page input-number --mobile`
- [x] 深色 / 375px 窄屏

### 验收重点

- 显示/存储/精度/百分比
- big/千分位/单位
- min/max/step 越界
- focus/blur/change 阻止
- 移动端单位弹层

## 8. 后续

1. 全局 `themeCss` / CustomStyle 管道（FormItem 家族共用，不在本组件单做）。
2. 大数与百分比组合补测试。

---

返回 [组件设计索引](../README.md)
