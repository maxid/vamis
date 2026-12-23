# Tasks 任务操作 · `tasks` 设计

> 状态：**进行中 80%** · 复杂度：**L 重**
> 文档：[在线 API 手册](/components/tasks) · Amis：`/zh-CN/components/tasks`
> 盘点日期：2026-11-18；2026-12-24 补 checkApi 轮询 / submitApi 并按 Amis 6.13.0 双站复核。

## 0. 一页结论

Tasks 按 Amis 6.13.0 `Tasks.tsx` 实现任务操作集合：items status 0–5、可配置文案/类名/状态码、`checkApi` 初始拉取 + 有进行中任务时按 `interval` 轮询、`submitApi` / `reSubmitApi` 提交与行状态合并、loading spinner、错误行、`remark` HTML/Schema。

## 1. 边界与优先级（先读）

1. **items**：`taskItems`（也支持数据域同名数组，Vamis 扩展）；status 0–5；未知/越界回落；`statusTextMap` / `statusLabelMap` 可覆盖；`*StatusCode` 可覆盖六档码。
2. **轮询**：挂载 `tick(!!checkApi)`；只有 `loadingStatusCode`（默认 2）任务存在（或 force）时继续；`checkApi` 无效且 `interval` 真值 → `env.alert('checkApi 没有设置, 不能及时获取任务状态')`；返回非数组 → `env.alert('返回格式不正确...')`；有结果后 `setTimeout(interval)`。
3. **提交**：`submitApi`（就绪）/`reSubmitApi`（可重试）；请求数据 = 数据域合并该行 item；无有效 API → `env.alert('submitApi 没有配置')` / `'reSubmitApi 没有配置'`；行先置 loading；响应对数组整体替换，对对象按 key 合并（`replaceData` 整行替换）；无 data 时 4ms 后重查；异常置 `errorStatusCode` + remark=message。
4. **展示**：列名/按钮文案；loading 用 VamisSpinnerMark；remark 走 SchemaRenderer（HTML / Schema）；`statusLabelMap` 默认 `.label-*`。
5. **包边界**：无 `<style>`、无直接 fetch；请求一律 `requestApi`；scoped 注册 `reload` / `getData`。

### 边界用例

- 空/多任务/status 0–5/未知
- 自定义状态码 / statusTextMap / statusLabelMap
- checkApi 轮询启动/停止/错误行/非数组
- submitApi / reSubmitApi / replaceData / 失败回滚
- 窄屏 / 深色

### 优先级

1. items/status；2. 按钮/列/remark；3. 轮询/提交；4. 样式。

## 2. 复杂度

- 等级：**L 重**（Amis 480 行；Vamis Tasks.vue 约 290 行）；依赖 action/progress/status/Table。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| items/status/statusTextMap/statusLabelMap | 任务展示 | 已接 |
| 列名 / 按钮文案 / *ClassName | 展示 | 已接 |
| checkApi / interval | 轮询 | 已接（默认 3000） |
| submitApi / reSubmitApi | 提交 | 已接 |
| *StatusCode | 状态码覆盖 | 已接 |
| remark | 支持 HTML / Schema | 已接（SchemaRenderer） |

## 4. 架构

- [`rest/Tasks.vue`](../../../../packages/vamis/src/renderers/rest/Tasks.vue)：items/status/columns/buttons/timer/submit。
- [`tasks.ts`](../../../../packages/vamis-core/src/utils/tasks.ts)：items/status/labels/codes/interval 纯函数。

## 5. 样式

- 根包 `.vamis-table-wrap` 复用 Table 原语样式；`.label` + `.label-*` 状态配方；`.vamis-tasks__spinner` 16×16；`.text-danger` 错误行。
- 与 Amis raw `<table>` 的行盒差异见验证规格差异表。

## 6. 缺口

- 与 Amis raw `<table>` 的细小行盒 / 字体差异（共享 Table 原语），不是本组件行为缺口；`themeCss` / `wrapperCustomStyle` 归全局。

## 7. 验收

- items/status/按钮 disabled/列名/空/checkApi/submitApi/窄屏/深色；证据见验证规格。

### 验收清单

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对
- [x] 事件 / 动作逐项核对（Amis 无对外事件表；scoped reload/getData 已接）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [ ] `pnpm compare --page tasks`（本轮以真实双站浏览器实测替代，见验证规格）
- [x] 深色 / 375px 窄屏核对

## 8. 后续

共享 Table 原语行盒收口时一并复测；`themeCss` 归全局。

---

返回 [组件设计索引](../README.md)
