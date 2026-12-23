# Divider 分割线 · `divider` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/divider) · Amis：`/zh-CN/components/divider`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Divider 当前是**方向/标题/颜色/旋转分割线**（57 行）：lineStyle/direction/titlePosition/title、title SchemaNode/模板、color、rotate。线型/间距/窄屏 scaleY 已双站核过；themeCss 经共享 CustomStyle 管道接入（2026-12-20）。

## 1. 边界与优先级（先读）

1. **方向**：horizontal/vertical 由 dividerDirection；lineStyle 映射线型。
2. **标题**：hasTitle + titlePosition；字符串模板/SchemaNode；无标题不画文字。
3. **颜色/旋转**：color 映射；rotate 生成 transform；不要写死。
4. **包边界**：无 `<style>`、无 fetch；divider token。

### 边界用例

- 空标题/字符串/数字/SchemaNode
- 水平/垂直、标题位置、颜色、旋转
- 嵌套/窄屏/深色
- themeCss（已接共享管道，2026-12-20）/ 线型 / 间距（未接）

### 优先级

1. 方向/标题；2. 颜色/旋转；3. 样式/响应式；4. themeCss。

## 2. 复杂度

- 等级：**M 中**（Amis 194 行；Vamis 57 行）；依赖 tpl/container。
- 风险：标题位置/线型映射。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| 方向 | horizontal/vertical | 已接 |
| title/titlePosition | 标题 | 已接 |
| color/rotate | 颜色/旋转 | 已接 |
| themeCss | titleWrapperControlClassName（::before/::after）、titleControlClassName | 已接共享管道（2026-12-20） |
| 线型/间距 | `lineStyle` / margins / 标题间距 | 已接（2026-12-23 双站核 0 差，除全局深色色阶） |
| 窄屏 `scaleY(0.5)` | `@media (max-width:767px)` | 已接（2026-12-23，rotate 内联优先同 Amis） |

## 4. 架构

- [`Divider.vue`](../../../../packages/vamis/src/renderers/Divider.vue)：方向/标题/颜色/旋转。
- [`divider.ts`](../../../../packages/vamis-core/src/utils/divider.ts)：direction/title/line style。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：标题 SchemaNode。

## 5. 样式

- data-line/dir/title token；无 `<style>`；窄屏/深色单独核。

## 6. 缺口

2026-12-23 双站 4 配置核：线型 / 间距 / 标题三位置 / 窄屏 scaleY 对齐；余全局深色色阶与 Vamis 额外垂直/颜色旋转示例（Amis 文档无示例，源码属性表有）。见 [验证规格](../../../superpowers/specs/component/layout/2026-12-23-longtail-collapse-divider-verify.md)。

## 7. 验收

- 方向/标题/颜色/旋转/空标题/窄屏；未接不误标。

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
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

补线型/间距/深色；themeCss 已接共享管道（2026-12-20），标题 Schema 保持。

---

返回 [组件设计索引](../README.md)
