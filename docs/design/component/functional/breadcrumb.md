# Breadcrumb 面包屑 · `breadcrumb` 设计

> 状态：**进行中 85%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/breadcrumb) · Amis：`/zh-CN/components/breadcrumb`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 1. 一页结论

Breadcrumb 是**扁平面包屑**：items/source、separator、中间项 `labelMaxLength` + 真实 `VamisTooltipLayer`（hover/focus、300ms、四向 `tooltipPosition`、先 `removeHTMLTag`）；Font Awesome / URL / SVG 图标；`<a>`/`<span>` + caret + `<ul><li>` dropdown（仅 caret 展开、类透传、`env.jumpTo`）。2026-12-23 按 Amis `_breadcrumb.scss` / `Breadcrumb.tsx` 重写样式，5 个主路径示例 × 4 配置双站核，见 [批 3 验证规格](../../../superpowers/specs/component/layout/2026-12-23-longtail-batch3-verify.md)。余：`className` 宿主差、全局 dark / 移动字阶差、移动 tooltip 翻面差。

## 1. 边界与优先级（先读）

1. **items**：数组；最后一项不可点击；空不崩。
2. **label**：breadcrumbDisplayLabel 截断+title；maxLength。
3. **链接**：href 走 env.jumpTo；dropdown 项也可跳；disabled 未接。
4. **图标**：iconSrc/iconClass；分隔符字符串。
5. **包边界**：无 `<style>`、无 fetch；breadcrumb token。

### 边界用例

- 空/单/多/最后一项/href/dropdown
- label 截断/maxLength/分隔符/icon
- 窄屏/深色

### 优先级

1. items/链接；2. label/截断；3. dropdown/图标；4. 样式。

## 2. 复杂度

- 等级：**M 中**（Amis 168 行；Vamis 121 行）；依赖 icon、Overlay。
- 风险：截断/最后一项/dropdown。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| items | 路径 | 已接 |
| separator/maxLength | 展示 | 已接 |
| href/dropdown | 跳转 | 已接；仅 caret toggle、菜单 Teleport、item 宽 minWidth；双站几何等 |
| tooltipPosition | tooltip | 已接 top/bottom/left/right；hover/focus 300ms；body 内容样式 8/12 |
| icon / 图标 | fa/url/svg | 已接；14×14 桌面 / 16×16 移动、间距 2px；dropdown 项同 |
| HTML label | removeHTMLTag | 已接（截断前剥标签） |
| style | 根样式 | 已接（styleToComponent：style 落根） |
| className | 根 class | 仍落 .vamis-node（记录差）；itemClassName 等已接 |

## 4. 架构

- [`Breadcrumb.vue`](../../../../packages/vamis/src/renderers/Breadcrumb.vue)：items/display/go/dropdown。
- [`breadcrumb.ts`](../../../../packages/vamis-core/src/utils/breadcrumb.ts)：items/label/separator/display。

## 5. 样式

- 根 font 14 / text-5；item inline-flex；default block（cursor pointer / hover primary / last 500 + text-2）；separator margin 0 8 / min-width 4 / center；caret 16 高 margin 0 2 + transition，展开 rotate 180 + translateY 2；dropdown `--select-menu-bg`、1px `--border`、radius 4、shadow `--select-menu-shadow`、padding 4px 0、font 12/18、li padding 8 10 8 12，a 14/21（对应 Amis 全局 a 字号）、无 href span 12/18；Tooltip 用共享层 body（padding 8/12）而非 title。

## 6. 缺口

tooltip / 图标 / HTML 剥标签 / style 落根已收口；余全局 dark token（下拉底/边、tooltip 深色底）、移动字阶（tooltip 16/24 vs 14/21）、移动 tooltip翻面保持可见（Amis 顶部负坐标被裁）、`className` 宿主差。

## 7. 验收

- items/链接/截断/dropdown/窄屏；未接不误标。

### 验收清单（文档核对 + 实测：15 / 15）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

无折叠/路由联动需求（Amis Breadcrumb 仅层级跳转）；后续可评估 className 根化（通用 wrapper 选项）与全局移动 tooltip 定位策略。

---

返回 [组件设计索引](../README.md)
