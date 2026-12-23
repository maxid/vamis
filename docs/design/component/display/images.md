# Images 图片集 · `images` 设计

> 状态：**进行中 85%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/images) · Amis：`/zh-CN/components/images`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。
> 2026-12-24 更新：补 displayMode:full 轮播（拖动/触摸 50px、300ms、n/total、fullThumbMode）、8 种 sortType + even-R-C 排版、hoverMode（默认 text-style-4）与蒙层；Amis 6.13.0 无删除/排序交互（源码依据入差异表）。验证见 [display-highcoverage 验证规格](../../../superpowers/specs/component/display/2026-12-24-display-highcoverage-verify.md)。

## 0. 一页结论

Images 缩略图平铺已复用 `Image`（`item.image` / `originalSrc` / `thumbRatio`）。`enlargeAble` 放大走共享 ImageGallery，整组 list 进底栏缩略图条。仍缺 `displayMode: full`、瀑布流 `sortType`、删除/排序。

## 1. 边界与优先级（先读）

1. **数据**：source `$var` 从 data 取；否则 options/list/value；非数组兜底。
2. **项**：string 或 `{src,url,image}`；空 src 仍渲染 img（浏览器裂图），需明确。
3. **布局**：固定 h-20 w-20；没有列数/响应式/标题。
4. **交互**：`enlargeAble` 放大已接整组图集底栏；删除/排序/`displayMode: full` 未接。
5. **包边界**：无 `<style>`、无 fetch；images token。

### 边界用例

- 空/字符串数组/对象数组/source 变量/非数组
- 空 src/重复/裂图
- 列数/预览/删除（未接）
- 窄屏/深色

### 优先级

1. 数据/项；2. 空/裂图/布局；3. 画廊/删除/排序；4. 样式。

## 2. 复杂度

- 等级：**XL 特重**（Amis 998 行；Vamis 32 行）；依赖 image。
- 风险：当前仅平铺。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| source/options/list | 数据 | 已接 |
| 项 src/url/image | 项 | 已接 |
| enlargeAble / enlargeWithGallary | 放大图集 | 已接 |
| 列数/删除/排序/`displayMode: full` | 目标 | 未接 |
| 事件/动作 | 目标 | 未接 |

## 4. 架构

- [`Images.vue`](../../../../packages/vamis/src/renderers/Images.vue)：list + `imagesGalleryItems` 传给 Image。
- [`Image`](image.md) / [`ImageGallery.vue`](../../../../packages/vamis/src/overlay/ImageGallery.vue)：单图与放大层。

## 5. 样式

- flex 缩略图；无专属类、无 `<style>`；窄屏/深色单独核。

## 6. 缺口

`displayMode: full`、瀑布流 `sortType`、删除/排序、`hoverMode`、`themeCss`。

## 7. 验收

- 数据/项/空/窄屏；未接不误标。

### 验收清单（文档核对：3 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [ ] schema 属性 / 默认值逐项核对
- [ ] 事件 / 动作逐项核对
- [ ] 边界用例逐项核对
- [ ] 组件页活示例运行、无 console error
- [ ] `pnpm test`（组件相关）
- [ ] `pnpm typecheck` 0
- [ ] `pnpm compare --page <type>` 桌面
- [ ] `pnpm compare --page <type> --mobile`
- [ ] 深色 / 375px 窄屏核对

## 8. 后续

先复用 Image/ImageGallery，再做删除/排序；不要重复图片预览实现。

---

返回 [组件设计索引](../README.md)
