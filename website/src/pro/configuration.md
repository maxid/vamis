# Pro 配置说明与目录边界

本篇说明当前已落地的两个通用编译函数（`createAdminApp` 与 `compileResourcePage`）的参数规则，以及 `vamis-pro` 的源码与示例边界。

## 1. 后台骨架 createAdminApp

签名：`createAdminApp(brandName: string, pages: readonly AdminPage[])`，返回 `{ type: 'app', brandName, pages }` Schema。

- `brandName`：后台品牌名。
- `pages`：不能为空数组（否则抛 `ProCompileError('EMPTY_APP', 'pages')`）。每项含 `label`（菜单文案）、`url`（仅允许形如 `/orders`、`/system/users` 的站内路径段，重复或非法会抛 `INVALID_ROUTE` / `DUPLICATE_ROUTE`）和 `schema`（页面 Schema）。
- `createAdminApp` 复用通用 `App` 的路由规则：首个可见页为默认首页，`isDefaultPage` 表示 404。更多 `schemaApi`、`params` 参数路由等通用字段见 [App 多页应用](/components/app)。

## 2. 资源管理页 compileResourcePage

签名：`compileResourcePage(pattern, binding)`。模式本身只声明意图（哪些列、哪些筛选、是否有详情抽屉与行审核动作），**接口 URL、字段标签、权限标识全部由宿主 `binding` 提供**：

```ts
import { compileResourcePage, createAdminApp } from '@maxid-open/vamis-pro'

const resourceSchema = compileResourcePage(
  {
    pattern: 'resource-management',
    version: 1,
    resource: 'orders',
    list: { columns: ['orderNo', 'status', 'amount'], filters: ['orderNo', 'status'] },
    detail: { presentation: 'drawer', source: 'currentRow' },
    actions: [{ operation: 'approve', placement: 'row' }],
  },
  {
    resource: 'orders',
    title: '订单中心',
    fields: { orderNo: '订单号', status: '状态', amount: '金额' },
    operations: {
      list: { method: 'get', url: '/api/pro-mock/orders' },
      approve: {
        method: 'post',
        url: '/api/pro-mock/orders/{id}/approve',
        permission: 'order.approve',
        permissionFlag: 'canApproveOrder',
        when: { field: 'status', from: ['pending'] },
        versionField: 'version',
        confirm: {
          title: '审核确认',
          confirmText: '确认通过',
          cancelText: '取消',
          notice: '后端将重新校验权限与单据状态',
        },
      },
    },
    labels: { operation: '操作', detail: '详情', close: '关闭', search: '查询', approve: '审核' },
  },
)

const appSchema = createAdminApp('订单示例', [
  { label: '订单中心', url: '/orders', schema: resourceSchema },
])
```

配置要点：

- `pattern` 里出现的 `columns` / `filters` 字段必须存在于 `binding.fields`，否则抛 `UNKNOWN_FIELD`。
- 审核操作（v1 仅放行 `approve`）的 URL 支持 `{param}` 路径参数，默认把 `id` 映射到行主键（可用 `primaryKey` 改），其它占位按 `pathParams` 或同名字段映射。`permission` 若声明了 `allowedPermissions` 白名单则必须在白名单内；`permissionFlag` 只是前端展示投影，后端仍需独立鉴权。
- 详情抽屉与审核写均输出标准 `page` + `crud` Schema，运行端只用 `VamisRoot` 或 `embed` 即可渲染。

## 3. 源码与示例目录边界（已落地）

- `packages/vamis-pro/src/` 只保留通用编译器与预置模板：`layouts/admin.ts`、`patterns/resource-management.ts`、`presets/*.ts`、`capabilities.ts`、`error.ts`，包根不导出 Mock 或具体订单业务模板。
- 订单业务示例配方已移到文档站 `playground/src/examples/pro/`，模拟数据移到 `playground/src/mock/pro/`。目前[全站示例](/pro/demo)已挂载 `App` 外壳并通过 `env.location`/`watchRouteChange`/`updateLocation` 接入 `/pro/demo/...` 子路径深链（如 `/pro/demo/dashboard`、`/pro/demo/orders`，非 hash 模式、不污染全局 `#/`），刷新可直接恢复当前子页；当前内部 4 个页面暂为内嵌占位页，完整业务数据、登录与角色交互（§9.4.3）及 `/api/pro-mock/` 双通道 Mock 分发（§9.4.4）将在后续切片替换接入。

继续阅读：[企业协议接入](/pro/protocol-integration) · [认证模板与密码保护](/pro/auth-templates) · [返回 Pro 宣传页](/pro)
