# Page 页面 · `page` 设计

> 状态：**已完成 100%** · 复杂度：**XL 特重**
> 文档：[在线 API 手册](/components/page) · Amis：`/zh-CN/components/page`
> 盘点日期：2026-11-18。本文是研发设计文档；完整属性 / 事件 / 动作表以在线文档为准。
> 验证规格：[Page pullRefresh 双站实测](../../../superpowers/specs/component/layout/2026-12-22-page-pull-refresh-dual-site-verify.md)。

## 0. 一页结论

Page 是**页面级独立 Scope + 布局壳**：title/subTitle/remark、toolbar、aside（可拖拽宽度）、body、initApi/轮询、page API、移动端 `pullRefresh`（下拉手势 / 文案 / loading / reload / 事件）。主路径与移动端下拉刷新均按 Amis 6.13.0 对齐。

## 1. 边界与优先级（先读）

1. **独立 Scope**：Page 建 scope；body 读 Page 域，不是父域；`reload/setValue/getData` 通过 scope。
2. **URL 查询种子**：首屏把 URL query 合并进 scope；不要覆盖已有 schema data，顺序需固定。
3. **initApi / 根级 Action**：initApi 的 GET 不把整个数据域拼 query，`initFetch/initFetchOn` 决定首屏；Page 内根级 `ajax` Action 在请求期间复用同一 Page overlay，请求结束即撤罩，feedback Dialog 在其后打开。
4. **轮询**：interval ≥1000；stopAutoRefreshWhen 命中停止；silentPolling 只隐藏轮询遮罩，首次/手动 reload 仍显示。
5. **布局**：无 title 时 toolbar 吃满；header/toolbar/body/aside 全 div；aside 可拖拽 min/max，拖拽监听卸载清理。
6. **事件**：init、inited；payload 含 responseData/Status/Msg + 当前域；不要漏失败路径。
7. **包边界**：无 `<style>`、无 fetch；Page/panel/toolbar token。
8. **pullRefresh**：仅 `mobileUI` 且 `pullRefresh.disabled` 为假时包裹 Page-content；28px 阈值 + 两段 ease；`contentText` 覆盖文案；释放派发 `pullRefresh`（可 `preventDefault`）→ `reload()`；桌面与默认禁用不改变 DOM。

### 边界用例

- 空 body/title/toolbar/aside；aside 左/右、sticky、min/max 拖拽
- initApi 成功/失败/skipped/initFetch false/变量 URL
- interval/stopAutoRefreshWhen/silentPolling；卸载清 timer
- URL query 种子/覆盖顺序
- reload(extra,replace)/setValue
- 窄屏/深色/pullRefresh（375px / 桌面 / 浅深双站核过）

### 优先级

1. Scope/URL 种子/initApi；2. 布局/aside；3. 轮询/事件；4. 移动 pullRefresh/样式（已完成）。

## 2. 复杂度

- 等级：**XL 特重**（Amis 1329 行；Vamis 355 行）；依赖 container/panel/flex/grid/tabs/action/service/dialog/drawer/crud/form/tpl/spinner/remark。
- 风险：Scope/API/轮询/aside 拖拽多状态。

## 3. 契约

| 属性 | 语义 | 现状 |
|---|---|---|
| `title`/`subTitle`/`remark` | 头部 | 已接 |
| `toolbar` / `body` / `aside` | 布局 | 已接 |
| `asidePosition`/`asideSticky`/min/max | 侧栏 | 已接 |
| `initApi`/`initFetch`/`initFetchOn` | 初始化 | 已接 |
| 根级 `ajax` Action | Page loading overlay | 已接；请求期间显示，feedback 打开前关闭 |
| `interval`/`stopAutoRefreshWhen`/`silentPolling` | 轮询 | 已接 |
| `css` / 区域 class | 样式 | 已接 |
| `pullRefresh` | 移动 | **已接**：`disabled` 默认 true；手势 28px / ease / 方向锁；`contentText` 文案；`loading` / `loadingDuration` / `successDuration` / `completed` / `direction` / `showIcon` / `showText` / `iconType` / `color`；释放 `pullRefresh` 事件（可 `preventDefault`）→ `reload()`；Page 请求 loading overlay 复用既有 Spinner |

### 事件/API

事件：`init`、`inited`、`pullRefresh`（仅移动端下拉释放；`preventDefault` 取消 reload）。API：`reload(extra,replace)`、`getData`、`setData`；scoped 注册。

## 4. 架构

- [`Page.vue`](../../../../packages/vamis/src/renderers/Page.vue)：scope/布局/aside/initApi/轮询/API/PullRefresh 接入与 `pullRefresh` 事件。
- [`PullRefresh.vue`](../../../../packages/vamis/src/renderers/PullRefresh.vue)：触摸手势、offset/status、文案、Spinner、loading/success 定时器与可见性守卫。
- [`pull-refresh.ts`](../../../../packages/vamis-core/src/utils/pull-refresh.ts)：配置 / ease / 阈值 / 方向 / 文案纯函数。
- [`SchemaRenderer`](../../../../packages/vamis-core/src/SchemaRenderer.vue)：body/toolbar/aside。

### 数据流

```text
URL query + props.data → scope
initApi(initial) → merge scope → inited → schedulePoll
下拉释放 → pullRefresh 事件（可 preventDefault）→ reload(extra,replace) → scope.merge → initApi
```

## 5. 样式

- page/header/toolbar/aside/body token；无 `<style>`；窄屏/深色双站核。
- PullRefresh：`--pull-refresh-content-color: #999999`（Amis `_pull-refresh.scss` 固定 #999）；wrap/header/footer/spinner 盒模型对齐 Amis，Spinner 使用 `VamisIcon loading-outline`（与 Amis 相同字形），文案继承根字号。

## 6. 缺口

无未接 schema 字段。既有全局差异（375px 根字号 14 vs Amis 16、深色 Page/token 色阶、Tailwind preflight 零宽边框）见验证规格，不属 Page 字段缺口；aside 拖拽仅桌面鼠标（Amis 同）。

## 7. 验收

- Scope/URL/initApi/轮询/aside/拖拽/事件/窄屏；pullRefresh 移动端手势 / loading / reload / 事件 / 浅深双站。

### 验收清单（文档核对：12 / 12）

- [x] Amis 入口 / 文档章节已定位
- [x] Vamis 渲染器或注册文件已定位
- [x] 复杂度、依赖、集成面已盘点
- [x] schema 属性 / 默认值逐项核对（`pullRefresh` 默认 `{disabled:true}`；`contentText` 实际生效；顶层 `pullingText`/`loosingText` 保持 Amis 6.13.0 行为）
- [x] 事件 / 动作逐项核对（`pullRefresh` 事件 + `preventDefault` 取消 reload；桌面/移动 reload 联动）
- [x] 边界用例逐项核对
- [x] 组件页活示例运行、无 console error
- [x] `pnpm test`（组件相关）
- [x] `pnpm typecheck` 0
- [x] `pnpm compare --page page` 桌面
- [x] `pnpm compare --page page --mobile`
- [x] 深色 / 375px 窄屏核对

## 8. 后续

Page 全部主路径与移动端 `pullRefresh` 已对齐并双站核验；后续仅随全局主题 / 字号 token 统一而受益，不在本卡扩大重构。

---

返回 [组件设计索引](../README.md)
