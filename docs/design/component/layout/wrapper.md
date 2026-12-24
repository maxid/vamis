# Wrapper 包裹容器 · `wrapper` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/wrapper) · Amis：`/zh-CN/components/wrapper`
> 盘点日期：2026-12-07。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Wrapper 是**可选的包裹 div**：`body`、默认 `size: md`、`xs`–`xl` / `none` 内边距、`style` 对象与表达式、`wrap: false` 扁平化、`disabled` 向下透传。Amis 文档章节只有基本用法 / 动态获取 / 不同内边距 / style，均已双站核过；源码字段 `wrap` / `disabled` 按 `Wrapper.tsx` 对齐。

本刀修了两处真实偏差：

1. 根样式曾强制 `width: 100%`，Amis `.Wrapper` 只有 `min-width` / `min-height`。在 flex / 居中布局里会改变包裹盒宽度，现删除。
2. `disabled` 之前只落在 wrapper 自身，没有传给内容区。现在 `SchemaRenderer` 接受父级 `disabled`，Wrapper 逐个子 schema 透传，对齐 Amis `render('body', body, { disabled })`。

Amis `Wrapper.tsx` 没有 `themeCss` 字段，不再记为缺口。

## 1. 边界与优先级（先读）

1. **wrap**：`false` 时不产生 `[data-vamis-wrapper]`，直接渲染 body；`true`（默认）才应用 size / padding。
2. **size**：默认 `md`；`none` 不写 padding；`xs` / `sm` / `md` / `lg` / `xl` 映射 `--gap-*`。Amis CSS 有 `Wrapper--xl`，虽然文档表只写到 `lg`。
3. **style**：对象或表达式结果，解析后与 size padding 合并；同名属性以作者 style 为准。
4. **disabled**：父级 / 自身的禁用状态经 SchemaRenderer 传给每个子 schema；嵌套 wrapper 继续向下传。
5. **className**：按仓库约定打在 SchemaRenderer 宿主 `.vamis-node`；`innerClassName` 是 Vamis 扩展，作用内部包裹层。
6. **包边界**：无 `<style>`、无 fetch；样式落在 `@maxid-open/vamis-ui` token 与 utility。

### 边界用例

- wrap true / false / 缺省；body 空 / 单节点 / 数组 / false
- size 六档（含 `xl` / `none`）；style 表达式与按值模板
- disabled 单层 / 嵌套 wrapper；表单控件跟随禁用
- 普通文档流 / flex 父级宽度；375px 窄屏、深色
- className 宿主与 innerClassName 内层

## 2. 复杂度

- 等级：**M 中**（Amis 84 行；Vamis `Wrapper.vue` 35 行 + `wrapper.ts` 35 行）；依赖 SchemaRenderer。
- 风险：`wrap: false` 的扁平化，以及 `disabled` 跨层透传。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `body` | 内容，数组或单节点 | 已接 |
| `size` | 六档内边距，默认 `md` | 已接 |
| `wrap` | `false` 不包一层 | 已接 |
| `disabled` | 内容区表单控件跟随禁用 | 已接 |
| `style` | 对象 / `${expr}`，支持按值模板 | 已接 |
| `className` | 宿主类名 | 已接 |
| `innerClassName` | 内部包裹层类名（Vamis 扩展） | 已接 |
| `themeCss` | — | Amis Wrapper 源码无此字段 |

## 4. 架构

- [`Wrapper.vue`](../../../../packages/vamis/src/renderers/Wrapper.vue)：wrap / body / size / style / disabled 转发。
- [`wrapper.ts`](../../../../packages/vamis-core/src/utils/wrapper.ts)：size / padding / wrap / body 归一。
- [`SchemaRenderer.vue`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：新增父级 `disabled` 入参，与 schema 自身 `disabled` / `disabledOn` 取并集后传给渲染器。
- [`styles.css`](../../../../packages/vamis-ui/src/styles.css)：`[data-vamis-wrapper]` 只保留 `min-width` / `min-height` / `box-sizing`。

## 5. 样式

- 根 `data-vamis-wrapper` + `data-size`；padding 走 inline `var(--gap-*)`，与 Amis `Wrapper--*` 的计算值一致。
- 不再写 `width: 100%`：普通块级流仍吃满父宽，flex / 居中场景按内容收放，和 Amis 相同。
- `className` 在外层宿主、`style` / `innerClassName` 在内层包裹层；`b` 这类边框工具类视觉一致。

## 6. 缺口

- 无 Amis 主路径语义缺口。
- Vamis 扩展：`innerClassName`、字符串 body 直接渲染、`xl` 按 CSS 支持但 Amis 文档表未列。
- 父级 `disabled` 的通用传播只落在 Wrapper（Amis 也是 Wrapper 显式转发）；其他容器未逐一开放，不记为 Wrapper 缺口。

## 7. 验收

- 四个文档章节 + 源码字段 `wrap` / `disabled` 双站核对。
- 普通流、flex 父级、375px、深色下包裹盒宽度与内边距正常。
- 禁用示例两个输入均 `disabled`；嵌套 wrapper 同样生效。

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
- [x] `pnpm compare --page wrapper` 桌面
- [x] `pnpm compare --page wrapper --mobile`
- [x] 深色 / 375px 窄屏核对

### 证据

- core `wrapper.test.ts` 4 条（含 `xl`、空 body、根样式不强制全宽）；SDK `wrapper-ui.test.ts` 2 条（disabled 嵌套透传、wrap:false + size padding）。
- 对照桌面 / 移动 **5/5**（P0 0）。
- 浏览器：页面 10 个 wrapper（基本 1 / 动态 2 / 内边距 6 / 禁用 1）；size 计算 padding 为 4 / 8 / 16 / 20 / 0px；禁用示例两个输入均 `disabled`；深色 `rgb(15, 21, 30)`、375px `scrollWidth === clientWidth`、无溢出。

## 8. 后续

保持薄；`disabled` 传播只在 Wrapper 按 Amis 语义开放。若后续 Form 需要表单级 `disabled`，复用 SchemaRenderer 的父级入参，不再给每个控件单开。

---

返回 [组件设计索引](../README.md)
