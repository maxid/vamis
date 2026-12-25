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

模板只读，详情使用当前行。`locale` 支持 `zh-CN` / `en-US`，只选择生成时的业务文案；请同步配置运行时语言。已有导航的宿主可以直接使用 `schema.pages[0].schema`。

## 扩展与验证

- 新业务先参考[订单模板](src/templates/orders.ts)，将字段白名单、词包和接口交给宿主。单页调用 `compileResourcePage`，多页再用 `createAdminApp` 组合。
- 错误通过 `ProCompileError.code` 与 `.path` 定位。当前不支持写操作、动态路由生成、任意外部 JSON 或直接接入模型。
- 仓库根目录运行 `pnpm --filter @maxid-open/vamis-pro test`；用 `pnpm --filter @maxid-open/vamis-sdk exec vitest run __tests__/pro-order-ui.test.ts` 验证真实渲染和查询。两者均已接入 `pnpm test`。

详见[企业后台应用设计规范](../../docs/superpowers/specs/2026-12-26-vamis-pro-design.md)。
