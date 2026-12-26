# Vamis Pro

内部工作区模块，尚未发布。把布局、业务模式和模板编译为普通的 Vamis Schema。只在生成时使用；运行端继续使用 `VamisRoot` 或 `vamis.embed`。

## 订单模板

在声明了 `"@maxid-open/vamis-pro": "workspace:*"` 的工作区中：

```ts
import { createOrderApp } from '@maxid-open/vamis-pro'

const schema = createOrderApp({ listUrl: '/api/orders', locale: 'zh-CN' })
const json = JSON.stringify(schema, null, 2)
```

`/api/orders` 是宿主提供的示例路径，仓库不提供订单后端。运行时由宿主 `fetcher` 处理 `GET /api/orders?page=1&perPage=10` 及可选 `orderNo` 查询，响应示例：

```json
{
  "status": 0,
  "data": {
    "items": [{ "id": 1, "orderNo": "V-001", "amount": 100, "status": "待审核" }],
    "total": 1
  }
}
```

`createOrderApp` 模板只读，详情使用当前行。`locale` 支持 `zh-CN` / `en-US`，只选择生成时的业务文案；请同步配置运行时语言。已有导航的宿主可以直接使用 `schema.pages[0].schema`（或调用 `compileResourcePage` 生成单页）。

**导航与地址栏边界（Pro-01a）**：生成的 CRUD 显式带 `syncLocation: false`。把 `createOrderApp` 的 `app.pages` 交给 `App` 渲染时，`App` 作为导航所有者接管 `#/path?query` 内的查询分域与白名单同步：外层 `?lang=en` 保留且不进入列表请求，页内 CRUD 和 Tabs 不会改写外层 URL。嵌入已有 vue-router 工程的优先方式是只消费单页 Schema；若确需在宿主路由下嵌 `app` 壳，宿主必须通过 `env` 提供 `location`、`watchRouteChange` 和 `updateLocation`（仅 `env.parseLocation: false` 不能阻止非宿主模式的 `App` 读写全局 hash）。审核写操作见下方 `Order.approve` 说明；局部 `definitions` 静态检查、通用创建/编辑表单与多页签保活仍未开放。

## 扩展与验证

- 阶段执行进度与逐项验收 checklist 见[Vamis Pro 执行计划](../../docs/superpowers/plans/2026-12-26-vamis-pro-execution-plan.md)（设计规范只维护长期契约）。
- **运行端独立性与 Pro-01 状态（Pro-01 已完成）**：生成后的序列化 JSON 在运行端**完全不依赖本包与模型服务**——仅 `VamisRoot` 或仅 `vamis.embed` 加宿主 `fetcher` 即可重跑只读+审核（已通过零 Pro 模块构建图与双入口验收，证据见[执行计划 §8](../../docs/superpowers/plans/2026-12-26-vamis-pro-execution-plan.md)）。

- 新业务先参考[订单示例配方](../../playground/src/examples/pro/orders.ts)，将字段白名单、词包和接口交给宿主。单页调用 `compileResourcePage`，多页再用 `createAdminApp` 组合。
- **订单中心参考模板与唯一已支持写操作 `Order.approve`（S3 只读 + S4 审核）**：订单示例配方 `createOrderCenterApp`（已移出本包 `src`，位于 `playground/src/examples/pro/order-center.ts`，测试经 `test-fixtures/order-templates.ts` 引用）生成「工作台 / 订单查询 / 管理报表 / 404」的 `app.pages` 普通 Schema（管理报表 `visible` 按 `role` 投影，页面内 `visibleOn` 用 `data.canViewAdminReport` 控制 403 提示与受限 CRUD 挂载；`isDefaultPage` 仅作 404）。默认 `enableApprove: false` 为只读输出；设 `enableApprove: true` 后订单列表带 `status` 枚举 `select` 筛选（`options` 标签走词包、`value` 为 `pending`/`approved` 原值，未知原值回显原值不自动选首项）和仅对 `status === 'pending' && canApproveOrder` 显示的「审核」按钮（点击打开带「审核原因」输入和后端复核说明的确认弹层），所有普通列均不带 `quickEdit`。宿主侧需同时提供运行时 `data.canApproveOrder`（由宿主根据 `order.approve` 权限计算，仅作显隐投影），并配置 `env.fetcher = createProtocolFetcher(...)`（注意 `isList` 回调要精确匹配 `/api/orders` 路径，不要把 `/api/orders/{id}/approve` 当列表校验）。`createOrderCenterMock({ locale, enableApprove })`（**已移出本包 `src` 与导出**：实现位于文档站 `playground/src/mock/pro/order-center.ts`，测试经 `test-fixtures/order-center-mock.ts` 夹具引用）是纯内存、确定性的模拟数据网关（无网络、无定时器、无 Vue）：`handle({ method, url, role, body })` 返回 `{ httpStatus, contentType, bodyText, delayMs }`；唯一开放的写端点是 `POST /api/orders/{id}/approve`（其它写一律 405/404，非 `admin` 403，非 `pending` 或 `version` 版本不符返回业务冲突码），支持 `setScenario`（含 `writeFail500`/`writeBusinessError`/`writeConflict`/`writeNetworkError`，后者模拟服务端已提交但响应丢失返回 `httpStatus: 0`）、`delayFor`（纯读延时建议，便于宿主在 `handle` 前做可中止延时以避免超时请求落库）、`setDelay`/`clearDelays`、`mutateOrderExternally`（模拟并发改版本）和 `snapshotRequests`（只记白名单 query、角色与脱敏标量 body，不记凭据）。交付时先 `JSON.stringify` → `JSON.parse` 重挂，运行端只用 `VamisRoot` 或 `vamis.embed`，不依赖本包。
- 错误通过 `ProCompileError.code` 与 `.path` 定位。**当前唯一已支持的写操作是显式绑定且开启的 `Order.approve`**：在通用 `compileResourcePage` v1 中须由宿主 `binding.operations.approve` 提供 `method`（`post`/`put`/`patch`）、`{param}` 站内路径模板与 `pathParams`、`permission`（`order.approve`，须在 `allowedPermissions` 内）、`permissionFlag`、`when`、`confirm` 等，模式输入 `actions` 只允许 `operation`/`placement` 键；未绑定、缺权限、非法方法/路径（含主机名、query、`${}`、未绑定参数）抛 `UNBOUND_OPERATION`，输入自带 `api`/`onClick` 等覆盖抛 `UNSUPPORTED_PATTERN`。除 `Order.approve` 审核写之外的通用创建/更新/删除、动态路由生成、任意外部 JSON 或直接接入模型仍不支持。
- 仓库根目录运行 `pnpm --filter @maxid-open/vamis-pro test`；用 `pnpm --filter @maxid-open/vamis-sdk exec vitest run __tests__/pro-order-ui.test.ts` 验证真实渲染和查询。两者均已接入 `pnpm test`。

详见[企业后台应用设计规范](../../docs/superpowers/specs/2026-12-26-vamis-pro-design.md)。
