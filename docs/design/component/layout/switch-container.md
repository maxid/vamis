# SwitchContainer 状态容器 · `switch-container` 设计

> 状态：**进行中 80%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/switch-container) · Amis：`/zh-CN/components/switch-container`
> 盘点日期：2026-12-08。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

SwitchContainer 按 `visibleOn` 只渲染**首个命中**的 `items` 状态；无命中不渲染，多个命中取第一个。本刀补上 `disabled` 向当前状态 body 的透传，对齐 Amis `renderBody` 的 `{ disabled }`；文档章节、事件与样式逐项双站核完。

`themeCss` / `wrapperCustomStyle` 经共享 CustomStyle 管道接入（2026-12-20），无其它已知 schema 缺口。Amis 的 `switchTo(index)` 是组件内部 React 方法，没有 `doAction` 映射，schema 动作不可达，Vamis 不复制。

## 1. 边界与优先级（先读）

1. **items**：数组；非对象项忽略；`switchContainerActive` 取首个 `visibleOn` 命中，支持显式 `activeIndex` 覆盖（内部工具已就绪）。
2. **数据域**：`visibleOn` 基于当前 data；data 变化重新选择。
3. **body**：active.body 渲染；空不画内容盒。
4. **disabled**：父级 / 自身禁用状态传给当前 body 的子 schema，表单控件跟随禁用。
5. **事件**：宿主 `click` / `mouseenter` / `mouseleave` 由 SchemaRenderer 统一转发，`event.context.nativeEvent` 可用。
6. **包边界**：无 `<style>`、无 fetch；容器样式走 token。

### 边界用例

- 空 / 单 / 多 items、无命中、多个命中、data 变化切换
- 空 body / body 为单节点或数组
- `disabled` 透传；点击事件派发
- style 背景色；375px 窄屏、深色

## 2. 复杂度

- 等级：**M 中**（Amis 200 行；Vamis `SwitchContainer.vue` 25 行 + `switch-container.ts` 40 行）；依赖 SchemaRenderer。
- 风险：`visibleOn` 选择顺序与首项兜底，和普通 `visible` 的合并。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `items` | 状态列表 | 已接 |
| `items[].body` | 当前状态内容 | 已接 |
| `items[].visibleOn` | 首个命中 | 已接 |
| `items[].title` | 编辑器标题，运行时不画 | 已接 |
| `style` | 容器内联样式（宿主） | 已接 |
| `disabled` | 当前状态内容跟随禁用 | 已接 |
| `className` | 宿主类名 | 已接 |
| `themeCss` / `wrapperCustomStyle` | 主题样式管道（baseControlClassName + wrapperCustomStyle） | 已接共享管道（2026-12-20） |
| `switchTo(index)` | Amis 内部方法，无 schema 动作 | 不复制 |

## 4. 架构

- [`layout/SwitchContainer.vue`](../../../../packages/vamis/src/renderers/layout/SwitchContainer.vue)：active/body、disabled 转发。
- [`switch-container.ts`](../../../../packages/vamis-core/src/utils/switch-container.ts)：items 归一、activeIndex / isVisible 选择、body 展开。
- [`SchemaRenderer.vue`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：宿主事件与父级 `disabled` 入口。

## 5. 样式

- 外根 `data-vamis-switch-container` + `w-full min-w-0`；body 包 `vamis-switch-container__body`，`display: inline` 对齐 Amis `renderBody` 的 `<div style="display:inline">`。
- `className` / `style` 落 `.vamis-node` 宿主；Amis 落在容器自身，视觉盒一致。
- 无自有配色；深色 / 375px 已核。

## 6. 缺口

- `themeCss` / `wrapperCustomStyle` 已接共享管道（2026-12-20）；本轮只核销 themeCss，不据此改百分比。
- `switchTo(index)` 仅内部方法；Amis 未提供 `doAction`，不作为 schema 缺口。
- 事件动作的循环 / 并行 / 广播属 D4 P1，不影响本页主路径。

## 7. 验收

- items / visibleOn / 无命中 / 多命中 / 空 body 全部核对。
- 基本用法的状态切换、style 背景、disabled 透传、click 事件真实浏览器验证。
- 375px / 深色布局不溢出。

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
- [x] `pnpm compare --page switch-container` 桌面
- [x] `pnpm compare --page switch-container --mobile`
- [x] 深色 / 375px 窄屏核对

### 证据

- core `switch-container.test.ts` 5 条（items / 首个可见 / 无 visibleOn 兜底 / activeIndex 覆盖 / body）；SDK `switch-container-ui.test.ts` 3 条（首个状态、disabled 透传、click 事件）。
- 对照桌面 / 移动 **3/3**（P0 0）。
- 浏览器：3 个活示例；基本用法从「状态内容 2」点「选项1」切到「状态内容 1」；style 背景为 `rgb(196, 196, 196)`；禁用示例输入 `disabled`；深色 `rgb(15, 21, 30)`、375px `scrollWidth === clientWidth`。

## 8. 后续

`themeCss` / `wrapperCustomStyle` 已接全局共享 CustomStyle 管道（2026-12-20）；不单独给 SwitchContainer 开字段。`switchTo` 如未来需要，应按组件动作协议统一设计，而不是复制内部方法。

---

返回 [组件设计索引](../README.md)
