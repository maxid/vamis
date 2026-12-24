# HBox 布局 · `hbox` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/hbox) · Amis：`/zh-CN/components/hbox`
> 盘点日期：2026-12-07。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

HBox 已覆盖 Amis `HBox.tsx` 的全部运行时语义：columns/body、列宽 `auto`/自定义、默认 `gap: xs`、`align`/`valign`、`columnClassName`/`style`、ListItem 字段模式，以及列 `mode` / `horizontal` 与根 `subFormMode` / `subFormHorizontal` 的表单上下文继承。Amis 文档表只列了其中一部分，这几项按源码补齐。

Amis 的 `HBox.tsx` 没有 `themeCss` 字段，因此不再把它记为缺口。

## 1. 边界与优先级（先读）

1. **列**：`columns` 优先，其次 `body`；按 `visible` / `visibleOn` 过滤，字符串列保留为文本节点（Vamis 增强，Amis 源码不渲染）。
2. **布局**：flex row + nowrap；未写 `width` 均分，`auto` 按内容收缩，数字/字符串为固定宽；`height` 落列容器。
3. **间距**：`gap` 是 Amis 六档 token（默认 `xs`），实现为容器负 margin + 列左右各半 padding，不是 CSS `gap`。
4. **对齐**：`align` 控制主轴（`justify-content`），`valign` 控制交叉轴（`align-items`）；列级 `valign` 覆盖行级。
5. **表单上下文**：每列包一层 `ColumnFormScope`，按 `column.mode || subFormMode`、`column.horizontal || subFormHorizontal` 覆盖，再回落到外层 Form；与 Grid 共用同一作用域组件。
6. **包边界**：无 `<style>`、无 fetch；ListItem 模式由共享 `listItemField` 上下文驱动。

### 边界用例

- 空列 / 单列 / 多列 / 隐藏列 / 字符串列 / 嵌套 hbox
- `width` 省略、`auto`、数字、百分比；列 `height`
- 六档 gap；行级与列级 valign；align 四档
- 列 `mode` / `horizontal` 覆盖根 `subFormMode` / `subFormHorizontal`
- 375px 窄屏、深色、ListItem 字段模式

## 2. 复杂度

- 等级：**M 中**（Amis 226 行；Vamis `HBox.vue` 94 行 + `hbox.ts` 99 行）；依赖 container / SchemaRenderer。
- 风险：列宽三态（均分/auto/固定）与表单上下文双来源（列 vs 根 vs 外层表单）。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `columns` / `body` | 列集合 | 已接 |
| `columns[].width` / `height` | 列宽 / 列高 | 已接 |
| `gap` | 六档间距，默认 `xs` | 已接 |
| `align` / `valign` | 行级水平 / 垂直对齐 | 已接 |
| `columns[].valign` | 列级垂直对齐 | 已接 |
| `columns[].columnClassName` / `style` | 列类名 / 内联样式 | 已接 |
| `columns[].mode` / `horizontal` | 列内表单项展示方式 / 水平占比 | 已接 |
| `subFormMode` / `subFormHorizontal` | 全列表单默认 | 已接 |
| ListItem 字段模式 | label + value 结构 | 已接 |
| `themeCss` | — | Amis HBox 源码无此字段 |

## 4. 架构

- [`layout/HBox.vue`](../../../../packages/vamis/src/renderers/layout/HBox.vue)：columns/body、宽度模式、对齐、ListItem、表单作用域。
- [`hbox.ts`](../../../../packages/vamis-core/src/utils/hbox.ts)：列宽、gap、对齐、`mode` / `horizontal` / `subForm*` 归一。
- [`ColumnFormScope.vue`](../../../../packages/vamis/src/renderers/ColumnFormScope.vue)：Grid / HBox 共用的列级表单上下文覆盖。
- `listItemField.ts`：ListItem 上下文。

`ColumnFormScope` 只在列或根真的提供 `mode` / `horizontal` 时新建覆盖；都没写时不提供，列内表单项直接继承外层表单，避免多套 provider 互相遮蔽。

## 5. 样式

- 根 `data-vamis-hbox` + `data-gap` / `data-align` / `data-valign`；列 `data-hbox-col` + `data-hbox-width` / `data-hbox-valign`。
- gap token 在 `@maxid-open/vamis-ui` `styles.css` 里落负 margin + 半 padding：`xs` 4px（±2）、`md` 16px（±8）等，与 Amis `_hbox.scss` 实测一致。
- `columnClassName` 与 `style` 只作用列容器；根 `className` / `style` 走 SchemaRenderer 外层 `.vamis-node`。

## 6. 缺口

- 无 Amis 主路径语义缺口。
- Vamis 增强：字符串列渲染文本；`body` 与 `columns` 等价。
- Amis 文档表未列 `width` / `height` / `mode` / `horizontal` / `subForm*`，在线页已按源码补充说明。

## 7. 验收

- 列宽三态、隐藏列、字符串列、ListItem、行/列对齐、嵌套与 375px 全部核对。
- 列 `mode` / `horizontal` 与根 `subForm*` 的真实 DOM 类名已核。
- 深色 / 浅色 / 375px 布局不溢出。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page hbox` 桌面
- [x] `pnpm compare --page hbox --mobile`
- [x] 深色 / 375px 窄屏核对

### 证据

- core `hbox.test.ts` 13 条；SDK `hbox-ui.test.ts` 2 条（列 `mode` 覆盖 `subFormMode`、列 `horizontal` 覆盖 `subFormHorizontal`）。
- 对照桌面 / 移动 **6/6**（P0 0）。
- 浏览器：7 个 hbox 活示例；`subFormMode: row` 列渲染 `vamis-form-item--row`，列 `mode: inline` 渲染 `--inline`；水平两列标签 / 值分别为 `vamis-form-col--4` + `--7`、`--3` + `--8`。深色背景 `rgb(15, 21, 30)`、375px `scrollWidth === clientWidth`。

## 8. 后续

保持列宽 token 化；后续如引入 `themeCss` 管道，再作为全局能力统一接，不在 HBox 单开字段。

---

返回 [组件设计索引](../README.md)
