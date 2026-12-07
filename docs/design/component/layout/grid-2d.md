# Grid2D 二维布局 · `grid-2d` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/grid-2d) · Amis：`/zh-CN/components/grid-2d`
> 盘点日期：2026-11-18；复核 2026-12-07。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Grid2D 是**CSS Grid 坐标布局**：`grids[]` 的 x/y/w/h 映射为 `grid-column` / `grid-row`，`cols` 生成 `1fr` 轨道，格子 `width` 钉整列、`height` 钉整行（含 `auto`），`gap` / `gapRow` 控制间距，`align` / `valign` 映射 `justify-self` / `align-self`，`gridClassName` 落格子容器，`visible` 过滤，body 走 `layoutNodes`。6 个文档章节已双站核完，对照桌面 / 移动 5/5；余 `themeCss`。80% 表示主路径与全部章节已对齐，不是 100%。

## 1. 边界与优先级（先读）

1. **grids**：数组；`visible` 过滤；空数组渲染空容器。
2. **定位**：x/y/w/h 从 1 起，w/h 缺省按 1；容器 / 格子 style 全部由 grid2d 纯函数计算，模板不重复算。
3. **轨道**：`cols` 默认 12；`rowHeight` 默认 `3.125rem`；数字轨道补 px，字符串原样（`auto` / 百分比 / rem）；格子 `width` / `height` 按 Amis truthy 语义，数值 0 不改轨道。
4. **间距**：`columnGap = gap`；`rowGap = gapRow`（优先）→ `rowGap`（Vamis 别名）→ `gap`。
5. **摆放**：`align` → `justifySelf`（left/start、right/end、center、auto=stretch），`valign` → `alignSelf`（top/bottom/middle/auto=stretch）；默认 stretch。
6. **子 schema**：`layoutNodes(grid)` 渲染，支持单节点 / 数组 / 嵌套布局；空 body 只留容器。
7. **包边界**：无 `<style>`、无 fetch；schema `style` 由 SchemaRenderer 外层 wrapper 承载（Amis 落在 grid 容器）。

### 边界用例

- 空 grids / 单格 / 多格 / `visible: false`
- `cols` 1 / 3 / 12；`rowHeight` 数字 / rem；`height: auto`
- `width` / `height` 数字 / 百分比 / 0；`gap` / `gapRow` / `rowGap` 同时出现
- 重叠格子 / 越界 y；非法 x/y/w/h 回退 1
- 空 body / 多节点 / 嵌套 grid-2d
- 375px / 深色

### 优先级

1. 坐标 / 轨道 / 摆放；2. 子 schema / 可见性；3. 响应式 / 深色；4. `themeCss`。

## 2. 复杂度

- 等级：**M 中**（Amis `Grid2D.tsx` 232 行；Vamis `Grid2D.vue` 34 行 + `grid2d.ts` 109 行）。依赖 SchemaRenderer / layoutNodes。
- 风险：轨道数组按格子 width/height 覆盖时的越界与 0 值；gap 双字段优先级。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `grids[]` / `visible` | 格子集合与可见性 | 已接 |
| `x` / `y` / `w` / `h` | 1 起坐标，w/h 缺省 1 | 已接 |
| `cols` / `rowHeight` / `width` | 容器轨道与宽度 | 已接 |
| `grids[].width` / `height` | 钉整列 / 整行，height 支持 `auto` | 已接 |
| `gap` / `gapRow` / `rowGap` | 行列间距 | 已接；`rowGap` 为 Vamis 别名 |
| `align` / `valign` | 格子内容摆放 | 已接 |
| `gridClassName` / `body` | 格子 class 与子 schema | 已接 |
| `style` / `id` / 通用事件 | 通用 schema 能力 | 经 SchemaRenderer wrapper |
| `themeCss` | 目标 | 未接 |

## 4. 架构

- [`layout/Grid2D.vue`](../../../../packages/vamis/src/renderers/layout/Grid2D.vue)：grids 过滤、containerStyle、格子 v-for。
- [`grid2d.ts`](../../../../packages/vamis-core/src/utils/grid2d.ts)：`grid2dCols` / `grid2dGap` / `grid2dCellStyle` / `grid2dTemplate` / `grid2dContainerStyle` / `grid2dCssLen`。
- [`layout/utils.ts`](../../../../packages/vamis/src/renderers/layout/utils.ts)：`layoutNodes` 展开 body。

## 5. 样式

- 容器 `display: grid`；列 `1fr × cols`；行 `rowHeight × max(y + h - 1)`。
- 格子 `grid-column` / `grid-row` 起止 + `justify-self` / `align-self`；`gridClassName` 由作者控制颜色，组件不内置 chrome。
- schema `style` 目前落 SchemaRenderer 外层 wrapper；背景 / 边框 / 内边距与 Amis 容器基本等效，固定 `height` 等少量场景可能不同。
- 无 `<style>`；深色由外层主题与 `gridClassName` 决定。

## 6. 缺口

`themeCss`（全局皮肤工程）。Amis 运行时本身没有网格拖拽编辑，不列为组件缺口。

## 7. 验收

- 6 个文档章节（基本用法 / 布局基础 / 独立设置高宽 / 自适应内容高度 / 格子间距 / 内容区域小于格子的摆放）双站核过；对照桌面 / 移动 **5/5**（P0 0），移动视口 375×812；深色无组件自有配色。
- `pnpm test` 1797（core grid2d 13 + SDK grid-2d UI 2）、`pnpm typecheck` 0、`pnpm build` 242 路由。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（组件无自有事件 / 动作，通用 click 走 SchemaRenderer）
- [x] 边界用例逐项核对（已接项）
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page grid-2d` 桌面
- [x] `pnpm compare --page grid-2d --mobile`
- [x] 深色 / 375px 窄屏核对（375 对照；深色无自有配色）

## 8. 后续

`themeCss` 跟随全局皮肤工程；如后续编辑器支持拖拽改 x/y/w/h，再单独立项，不改当前运行时契约。

---

返回 [组件设计索引](../README.md)
