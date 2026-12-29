# 辅助类-响应式设计 样式设计

> 状态：**已完成 90%** · 对应站点：`/style/responsive-design` · 源码：[responsive-design.md](../../../website/src/style/responsive-design.md)
> 盘点日期：2026-12-29。本文是页面级设计，不是站点正文副本。

## 0. 设计结论

响应式页定义**两档前缀**：无前缀全宽、`m:` `<768px`（`max-width: 767px`）、`pc:` `≥768px`（`min-width: 768px`）；Amis 6.13.0 helper 全矩阵已生成 `m:` / `pc:`，Vamis 语义色扩展同步支持。`font-family` 与 `box-sizing` 按 Amis 不生成设备前缀。

## 1. 边界与优先级

1. 只有两档：`m:` <768px、`pc:` ≥768px；同一元素两档互斥。
2. Amis helper 生成矩阵全部支持；`font-family` / `box-sizing` 与 Amis 一样不支持。
3. 表单项 `size` 只在 ≥576px 钉档，不是 `m:` / `pc:` 两档。
4. 移动端 max-width:100%，不写死宽。
5. 不引入 cxd-* 或 Amis SCSS；颜色 helper 走 token / Amis 色阶。

## 2. 类名/变量契约

页面契约：Amis helper 只分两档。什么前缀都不加，就是所有宽度都生效；`m:` 只给手机；`pc:` 只给桌面。
两档媒体查询：`@media (max-width: 767px)` / `@media (min-width: 768px)`，`styles.css` 的 `@custom-variant m` / `@custom-variant pc` 与 SDK helper CSS 同断点。
全矩阵覆盖 Layout / Flex / Grid / Box Alignment / Spacing / Sizing / Typography / Background / Border / Effect / 色盘（含 `hover:` / `active:` / `focus:` / `disabled:` / `group-hover:` 状态组合）；语义 token 扩展 `text-foreground` / `bg-card` / `border-border` 等同两档。

## 3. 实现

- [styles.css](../../../packages/vamis-ui/src/styles.css)：token / `@custom-variant` / helper 入口与默认皮肤。
- [helpers-utility.css](../../../packages/vamis-ui/src/helpers-utility.css)：布局 / 对齐 / 字号对齐 / 语义 token 与两档响应式。
- [helpers.css](../../../packages/vamis-ui/src/helpers.css)：组件密度档间距（`m-t-xs` 等）及两档响应式（含 `m-l-xxl` / 负 `m-l-n-*`）。
- `helpers-palette.css` / `helpers-inset.css` / `helpers-spacing.css` / `helpers-typography.css` / `helpers-border.css` / `helpers-effect.css` / `helpers-gap.css` / `helpers-width.css` / `helpers-height.css`：由 [gen-style-helper-pages.mjs](../../../website/scripts/gen-style-helper-pages.mjs) 生成两档矩阵。
- [themes.css](../../../packages/vamis-ui/src/themes.css)：主题色阶；[样式规范](../../superpowers/specs/2026-11-15-vamis-style-standard.md)：标尺与守卫。
- 守卫：[style-responsive.test.ts](../../../packages/vamis-core/__tests__/style-responsive.test.ts) 锁定断点、m/pc 成对声明一致、全 helper 覆盖与语义 token 响应式。
- 验证：[style responsive 验证规格](../../superpowers/specs/2026-12-29-style-responsive-design-verify.md)。

## 4. 缺口

Amis 6.13.0 helper 全矩阵与 Vamis 语义色扩展均已完成并双站核过；余设计差异已记录页面「与 Amis 的差异」：断点 1px 边界（Amis 768/769 vs Vamis 767/768）、语义色走 token、字号档位对齐运行态 token。Amis `_utilities.scss` 的遗留非 helper 类按原样不带设备前缀。

## 5. 验收清单（文档核对：7 / 7）

- [x] 页面、类表/变量表与实现入口已定位
- [x] 通道/前缀/落点边界已盘点
- [x] 类名与计算值逐项核对
- [x] 响应式/状态前缀组合可复现
- [x] 浅色/深色视觉一致
- [x] 375px 下演示不溢出
- [x] 与相关样式页互链
