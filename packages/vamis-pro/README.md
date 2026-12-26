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

模板只读，详情使用当前行。`locale` 支持 `zh-CN` / `en-US`，只选择生成时的业务文案；请同步配置运行时语言。已有导航的宿主可以直接使用 `schema.pages[0].schema`（或调用 `compileResourcePage` 生成单页）。

**导航与地址栏边界（Pro-01a）**：生成的 CRUD 显式带 `syncLocation: false`。把 `createOrderApp` 的 `app.pages` 交给 `App` 渲染时，`App` 作为导航所有者接管 `#/path?query` 内的查询分域与白名单同步：外层 `?lang=en` 保留且不进入列表请求，页内 CRUD 和 Tabs 不会改写外层 URL。嵌入已有 vue-router 工程的优先方式是只消费单页 Schema；若确需在宿主路由下嵌 `app` 壳，宿主必须通过 `env` 提供 `location`、`watchRouteChange` 和 `updateLocation`（仅 `env.parseLocation: false` 不能阻止非宿主模式的 `App` 读写全局 hash）。写操作（如 `approve`）、局部 `definitions` 静态检查与多页签保活仍未开放。

## 扩展与验证

- 阶段执行进度与逐项验收 checklist 见[Vamis Pro 执行计划](../../docs/superpowers/plans/2026-12-26-vamis-pro-execution-plan.md)（设计规范只维护长期契约）。

- 新业务先参考[订单模板](src/templates/orders.ts)，将字段白名单、词包和接口交给宿主。单页调用 `compileResourcePage`，多页再用 `createAdminApp` 组合。
- **订单中心参考模板（只读，S3）**：`createOrderCenterApp({ locale, role, listUrl, perPage, menuUrl })` 生成「工作台 / 订单查询 / 管理报表 / 404」的 `app.pages` 普通 Schema（管理报表 `visible` 按 `role` 投影，页面内 `visibleOn` 用 `data.canViewAdminReport` 控制 403 提示与受限 CRUD 挂载；`isDefaultPage` 仅作 404）。`createOrderCenterMock({ locale })` 是纯内存、确定性的模拟数据网关（无网络、无定时器、无 Vue）：`handle({ method, url, role })` 返回 `{ httpStatus, contentType, bodyText, delayMs }`，宿主 transport 自行 `await` 延时后构造 `Response` 交给 `createProtocolFetcher`；支持 `setDelay`/`setScenario`/`snapshotRequests`（只记白名单 query 与角色，不记凭据）。交付时先 `JSON.stringify` → `JSON.parse` 重挂，运行端只用 `VamisRoot` 或 `vamis.embed`，不依赖本包。
- 错误通过 `ProCompileError.code` 与 `.path` 定位。当前不支持写操作、动态路由生成、任意外部 JSON 或直接接入模型。
- 仓库根目录运行 `pnpm --filter @maxid-open/vamis-pro test`；用 `pnpm --filter @maxid-open/vamis-sdk exec vitest run __tests__/pro-order-ui.test.ts` 验证真实渲染和查询。两者均已接入 `pnpm test`。

详见[企业后台应用设计规范](../../docs/superpowers/specs/2026-12-26-vamis-pro-design.md)。
