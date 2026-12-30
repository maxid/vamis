# Flex Direction 样式设计

> 状态：**已完成 90%** · 对应站点：`/style/flex/direction` · 源码：[flex/direction.md](../../../../website/src/style/flex/direction.md)
> 盘点日期：2026-11-18。本文是页面级设计，不是站点正文副本。

## 0. 设计结论

改主轴方向。要先有 `display: flex`（见 [Display](/style/layout/display)）。`flex-row` 从左到右；`flex-row-reverse` 从右到左；`flex-col` 从上到下；`flex-col-reverse` 从下到上。数字 1-2-3 是 DOM 顺序。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把方向类打在内层 flex 容器上。

## 1. 边界与优先级

1. 类名打在 `.vamis-node`；需要内层时用 `bodyClassName` 或 HTML 岛。
2. 档位是 Tailwind/helper 计算值，不写死 px。
3. `m:`/`pc:` 两档；不支持状态前缀。
4. 不引入 cxd-* 或 Amis SCSS。

## 2. 类名/变量契约

页面契约：改主轴方向。要先有 `display: flex`（见 [Display](/style/layout/display)）。`flex-row` 从左到右；`flex-row-reverse` 从右到左；`flex-col` 从上到下；`flex-col-reverse` 从下到上。数字 1-2-3 是 DOM 顺序。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把方向类打在内层 flex 容器上。
本页共 **4** 个类名/变量条目。

| 类名 | 计算值 |
|---|---|
| `flex-row` | `flex-direction: row` |
| `flex-row-reverse` | `flex-direction: row-reverse` |
| `flex-col` | `flex-direction: column` |
| `flex-col-reverse` | `flex-direction: column-reverse` |

## 3. 实现

- [styles.css](../../../../packages/vamis-ui/src/styles.css)：token/helper/默认皮肤。
- [themes.css](../../../../packages/vamis-ui/src/themes.css)：主题色阶。
- [样式规范](../../../superpowers/specs/2026-11-15-vamis-style-standard.md)：标尺与守卫。
- `resolveClassName` / `resolveCssVars`：作者值落地。

## 4. 缺口

已按类表计算值与 Amis 6.13.0 helper 核对（2026-12-30 样式进度审计：全站 1,994 条类表计算值 0 差异，63 页桌面浅/深与 375 视口 smoke 0 error、全部活示例渲染）；余设计差异见页面差异表。见 [样式进度审计](../../../superpowers/specs/2026-12-30-style-progress-audit.md)。

## 5. 验收清单（文档核对：7 / 7）

- [x] 页面、类表/变量表与实现入口已定位
- [x] 通道/前缀/落点边界已盘点
- [x] 类名与计算值逐项核对
- [x] 响应式/状态前缀组合可复现
- [x] 浅色/深色视觉一致
- [x] 375px 下演示不溢出
- [x] 与相关样式页互链
