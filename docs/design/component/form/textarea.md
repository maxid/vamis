# Textarea 多行输入 · `textarea` 设计

> 状态：**进行中 92%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/form/textarea) · Amis：`/zh-CN/components/form/textarea`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性/事件/动作表以在线文档为准。

## 0. 一页结论

Textarea 当前是**多行文本**（320 行）：minRows/maxRows 自适应、trim、clear、counter、maxLength、focus/blur/change/clear、reset/undo。主路径、只读、计数器、错误态、深色与 375px 已核；仅缺 themeCss。

## 1. 边界与优先级（先读）

1. **值**：form/scope 字符串；trimContents 失焦裁剪；clearValueOnEmpty 未定义。
2. **自适应高度**：minRows/maxRows + resize；内容/宽度变化重算。
3. **清空/撤销**：clear 事件可阻止；undoStack 记录？实现按源码为准。
4. **计数器**：showCounter/maxLength；超限只提示，是否阻止由校验。
5. **包边界**：无 `<style>`、无 fetch；textarea token。

### 边界用例

- 空/多行/超长/trim/clear
- minRows/maxRows/resize/计数器
- focus/blur/change/clear/undo
- disabled/static/readOnly
- themeCss/深色/窄屏

### 优先级

1. 值/trim/清空；2. 自适应/计数；3. 事件/撤销；4. 样式。

## 2. 复杂度

- 等级：**L 重**（Amis 258 行；Vamis 320 行）；依赖 textarea/input-text。
- 风险：高度自适应/撤销/清空。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| value/name | 值 | 已接 |
| minRows/maxRows | 高度 | 已接 |
| trimContents/clearable/showCounter | 行为 | 已接 |
| change/focus/blur/clear | 事件 | 已接 |
| clear/reset/focus | 动作 | 已接 |
| themeCss | 目标 | 未接 |

## 4. 架构

- [`form/Textarea.vue`](../../../../packages/vamis/src/renderers/form/Textarea.vue)：值/高度/清空/事件/API。
- [`input-text.ts`](../../../../packages/vamis-core/src/utils/input-text.ts)：trim/empty/transform。
- [`FormItem.vue`](../../../../packages/vamis/src/renderers/FormItem.vue)：label/校验。

## 5. 样式

- textarea/计数器 token；无 `<style>`。桌面 counter 为整条底部覆盖层（左 1 / 右 17 / 底 1 / 14-21）；readOnly 使用 disabled 皮并保留 clearable；375px 去边框、card 底、16/24。

## 6. 缺口

仅缺继承 FormItem 的 `themeCss`。

## 7. 验收

- 值/高度/trim/clear/事件/disabled/窄屏；未接不误标。

### 验收清单（文档核对：3 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [ ] 事件 / 动作逐项核对
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关；运行时 pnpm 版本漂移时用现有 vitest 二进制）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page textarea` 桌面
- [x] `pnpm compare --page textarea --mobile`
- [x] 深色 / 375px 窄屏 / 错误态核对

## 8. 后续

themeCss 随 FormItem / 主题批次；保持动态 chrome 自动高度。

---

返回 [组件设计索引](../README.md)
