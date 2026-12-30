# Justify Items 样式设计

> 状态：**已完成 90%** · 对应站点：`/style/box-alignment/justify-items` · 源码：[box-alignment/justify-items.md](../../../../website/src/style/box-alignment/justify-items.md)
> 盘点日期：2026-11-18。本文是页面级设计，不是站点正文副本。

## 0. 设计结论

Grid 单元格内水平对齐。写在 `display: grid` 的容器上，管每一格里的东西靠左还是拉满。Amis 五档：`auto` / `start` / `end` / `center` / `stretch`，值是逻辑 `start` / `end`。舞台钉死 `w-80`（320px）两列，每格 152px，用盒子 left / 宽对格。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 grid 上。

## 1. 边界与优先级

1. 类名打在 `.vamis-node`；需要内层时用 `bodyClassName` 或 HTML 岛。
2. 档位是 Tailwind/helper 计算值，不写死 px。
3. `m:`/`pc:` 两档；不支持状态前缀。
4. 不引入 cxd-* 或 Amis SCSS。

## 2. 类名/变量契约

页面契约：Grid 单元格内水平对齐。写在 `display: grid` 的容器上，管每一格里的东西靠左还是拉满。Amis 五档：`auto` / `start` / `end` / `center` / `stretch`，值是逻辑 `start` / `end`。舞台钉死 `w-80`（320px）两列，每格 152px，用盒子 left / 宽对格。Vamis schema `className` 打在外层 `div.vamis-node`；本页用 HTML 岛把类打在内层 grid 上。
本页共 **5** 个类名/变量条目。

| 类名 | 计算值 |
|---|---|
| `justify-items-auto` | `justify-items: auto` |
| `justify-items-start` | `justify-items: start` |
| `justify-items-end` | `justify-items: end` |
| `justify-items-center` | `justify-items: center` |
| `justify-items-stretch` | `justify-items: stretch` |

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
