# Link 链接 · `link` 设计

> 状态：**已完成 100%** · 复杂度：**M 中**
> 文档：[在线 API 手册](/components/link) · Amis：`/zh-CN/components/link`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性表以在线文档为准。

## 0. 一页结论

Link 是**链接渲染**：href 插值/body SchemaNode、blank/htmlTarget、title、disabled、icon/rightIcon、badge、className/style、static-link。点击走 `env.tracker`（`eventType: url`）。

## 1. 边界与优先级（先读）

1. **href**：模板插值；disabled 时不生成 href；空 href 渲染文本/body。
2. **目标**：blank 默认 true；htmlTarget 覆盖；不要用 window.open 绕过 target。
3. **内容**：label 模板；body SchemaNode；icon/rightIcon/badge。
4. **禁用**：disabled 去 href + 禁用色/无下划线；仍可显示 title。
5. **安全**：href 需可信；javascript: 等协议是否过滤未定义，不能声称已拦截。
6. **包边界**：无 `<style>`、无 fetch；link token。

### 边界用例

- 空/插值/disabled/body/label/icon/badge
- blank true/false/htmlTarget/title/static-link
- 非法协议/外部链接/窄屏/深色
- tracker 埋点（`eventType: url`）

### 优先级

1. href/目标；2. 内容/禁用；3. 安全/埋点；4. 样式。

## 2. 复杂度

- 等级：**M 中**（Amis 131 行；Vamis 76 行）；依赖 icon/badge。
- 风险：href 插值/目标/安全。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| href/blank/htmlTarget | 链接 | 已接 |
| label/body | 内容 | 已接 |
| disabled/title | 状态 | 已接 |
| icon/rightIcon/badge | 附属 | 已接 |
| tracker | 埋点 | 已接 |

## 4. 架构

- [`Link.vue`](../../../../packages/vamis/src/renderers/Link.vue)：href/label/body/target/disabled/icon，点击 `env.tracker`。
- [`link.ts`](../../../../packages/vamis-core/src/utils/link.ts)：`linkTrackEvent`（`eventType: url`，`blank` 默认 true）。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：body SchemaNode。

## 5. 样式

- link 色/禁用/下划线/token；无 `<style>`；窄屏/深色单独核。

## 6. 缺口

协议安全策略未定义（Amis Link 也未过滤 `javascript:`）；不要声称已拦截。

## 7. 验收

- href/目标/内容/禁用/icon/badge/tracker/窄屏。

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
- [x] `pnpm compare --page <type>` 桌面
- [x] `pnpm compare --page <type> --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

不要改默认 link 语义。Action / Nav 的 `eventType: link` 埋点另刀。

---

返回 [组件设计索引](../README.md)
