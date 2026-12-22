# Grid 水平分栏 · `grid` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/grid) · Amis：`/zh-CN/components/grid`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Grid 当前是**响应式列容器**（58 行）：columns/body、列宽档位 1–12/auto、gap、align/valign、列 class/style、列 mode/horizontal。全部章节已双站核过（桌面 / 移动 56/56，P0 0）；themeCss / wrapperCustomStyle 经共享 CustomStyle 管道接入（2026-12-20）。

## 1. 边界与优先级（先读）

1. **列数据**：`columns` 或 `body`；每列 body 可以是节点/数组；空列不崩。
2. **档位**：xs/sm/md/lg 1–12/auto；class 由 gridColumnClass 生成；不要写死宽度。
3. **gap/align/valign**：data-gap/data-align/data-valign 驱动 token；query 不对。
4. **列覆盖**：columnClassName/style 只作用列，不作用内部节点。
5. **响应式**：窄屏档位/换行；没有 JS 测量。
6. **包边界**：无 `<style>`、无 fetch；grid token。

### 边界用例

- 空/单列/多列/auto/1–12/非法档位
- 列 class/style/嵌套 grid
- gap/align/valign 组合
- 窄屏/深色
- 列 mode/horizontal 继承、themeCss/wrapperCustomStyle（已接共享管道，2026-12-20）

### 优先级

1. 列/档位；2. gap/对齐；3. 响应式/嵌套；4. 样式/缺口。

## 2. 复杂度

- 等级：**M 中**（Amis 333 行；Vamis 58 行）；依赖 container。
- 风险：档位 class/token 映射。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `columns` / `body` | 列 | 已接 |
| xs/sm/md/lg | 档位 | 已接 |
| `gap` / `align` / `valign` | 布局 | 已接 |
| 列 class/style | 覆盖 | 已接 |
| 列 `mode` / `horizontal` | 列内表单继承 | 已接 |
| themeCss / wrapperCustomStyle | 根 + 列；列 wrapper 类按 Amis 以列 themeCss 判定 | 已接共享管道（2026-12-20） |

## 4. 架构

- [`Grid.vue`](../../../../packages/vamis/src/renderers/Grid.vue)：columns/gridColumnClass/gap/align。
- [`ColumnFormScope.vue`](../../../../packages/vamis/src/renderers/ColumnFormScope.vue)：Grid / HBox 共用的列内表单 `mode` / `horizontal` 上下文。
- [`grid.ts`](../../../../packages/vamis-core/src/utils/grid.ts)：档位/gap/mode/horizontal 纯函数。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：列 body。

## 5. 样式

- data-col/gap/align token；无 `<style>`；窄屏/深色单独核。
- 默认列/gap 规则包 `:where([data-vamis-grid])`，与 Amis `.cxd-Grid-col--*` 同级，themeCss 单类可覆盖列左右 padding / 列宽。

## 6. 缺口

`themeCss` / `wrapperCustomStyle` 已接共享管道（2026-12-20）；本轮只核销 themeCss，不据此改百分比（列内表单 `mode` / `horizontal` 已接）。

## 7. 验收

- 档位/auto/空列/gap/对齐/嵌套/窄屏；未接不误标。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（无）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（全量 1776 通过，新增 grid 列模式回归）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page grid` 桌面（56/56，P0 0）
- [x] `pnpm compare --page grid --mobile`（56/56，P0 0）
- [x] 深色 / 浅色核对

## 8. 后续

响应式宽度继续用 token，不写死；themeCss 已接共享管道（2026-12-20）。

---

返回 [组件设计索引](../README.md)
