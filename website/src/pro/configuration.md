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

当前文档站 Pro 交付状态：`/pro` 宣传页与 `/pro/demo` 全站示例（含独立外观无壳登录页、角色与故障注入控制条、业务页与双通道 Mock）均已落地，并通过开发环境中间件与生产静态 `installMockFetch` 两种模式下的真实 Chromium 全旅程验收（外部网络请求 0、console.error 0）。

- `packages/vamis-pro/src/` 只保留通用编译器与预置模板：`layouts/admin.ts`、`patterns/resource-management.ts`、`presets/*.ts`、`capabilities.ts`、`error.ts`，包根不导出 Mock 或具体订单业务模板。
- 订单业务示例配方已移到文档站 `playground/src/examples/pro/`，模拟数据移到 `playground/src/mock/pro/`。目前[全站示例](/pro/demo)已挂载 `App` 外壳并通过 `env.location`/`watchRouteChange`/`updateLocation` 接入 `/pro/demo/...` 子路径深链（如 `/pro/demo/dashboard`、`/pro/demo/orders`、`/pro/demo/reports`、`/pro/demo/profile`、`/pro/demo/states`、`/pro/demo/403` 等，非 hash 模式、不污染全局 `#/`），刷新可直接恢复当前子页。内部已接入上述 `/api/pro-mock/` 接口的完整业务页：工作台（指标卡与趋势占位均标注演示数据）、订单中心（分页、`orderNo`/`status` 筛选、行详情抽屉、`Order.approve` 弹窗审核写）、管理报表（角色菜单显隐与权限投影访问控制，支持 URL 带 `?role=viewer` 或 `?role=admin` 预览不同角色视角）、个人中心（资料回填编辑与修改密码）、403/404/500 异常页与 `/states` 加载/合法空/请求失败三态演示；URL `?role=` 参数会经请求拦截器自动附加到全部 `/api/pro-mock/` 请求上。外壳已包含品牌 LOGO 与名称、折叠侧栏按钮、面包屑、分组图标菜单与右上角工具栏（公告弹窗 + 用户下拉菜单，含用户中心、系统配置、清理演示缓存、退出登录）。

### 3.1 登录页与登录/登出闭环（已落地主体）

- **方式**：选用通用 `App` 的 `pages[].bare` 无壳页承载登录页（`url: /login`、`bare: true`、`visible: false`），宿主对应深链 `/pro/demo/login`——登录时 `App` 只渲染登录 Schema（左右分栏 `split` 外观：左侧品牌 LOGO/名称与数据看板视觉插画，右侧账户登录卡片），不渲染后台侧栏与顶栏。
- **演示账号**：账号密码 `admin` / `demo-admin-pwd`（管理员，可看管理报表和审核订单）或 `viewer` / `demo-viewer-pwd`（访客，管理报表菜单隐藏且直达显示 403）；切到「短信登录」用手机号加验证码 `246810`（点「获取验证码」有 30 秒倒计时演示）。登录卡片下方另有：① **2FA 两步验证登录演示区**（第一步输入账号 `admin` 或 `viewer`，第二步输入演示动态口令 **`888888`** 完成两步登录，同样支持角色菜单投影）；② 滑块行为验证体验区（接 `/auth/slider/challenge` 与 `/auth/slider/verify`）；③ 社交/SSO URL 跳转按钮片段。
- **闭环规则**：未登录访问 `/pro/demo/...` 后台页会自动跳转到 `/pro/demo/login` 并带上 `redirect` 参数；登录成功进入后台并跳回原 `redirect` 目标（默认 `/pro/demo/dashboard`）；演示会话仅存于浏览器 `sessionStorage`（只存 token、角色和昵称，绝不存密码），刷新不丢；点击右上角用户名 →「退出登录」清除会话并返回登录页。

2FA 面板切换演示区已接入登录页。登录后页面上方提供**演示控制条**：可一键切换 `admin`/`viewer` 角色（调用 `setEnvCacheIdentity` 清理缓存分区与在途请求、同步权限菜单与访问投影，viewer 视角自动离开管理报表页）、设置接口延时毫秒数、注入业务失败/500 HTML/401/403/版本冲突故障，以及一键「重置演示数据」恢复初始订单与零延时并刷新当前列表。折叠与可访问性也已验证：显式开启 `collapsibleSidebar: true`，桌面侧栏可折叠为图标栏；窄屏（375px）下侧栏为抽屉式，打开自动聚焦首个菜单项、按 Esc 或点遮罩关闭后焦点回到菜单触发按钮，菜单项点击跳转后抽屉自动收起；交互按钮均为原生 `button` 可键盘 Tab 访问，颜色全部走主题 token（深浅色可读），长英文接口地址采用自动断行防横向溢出。

### 4. 文档站双通道 Mock（已落地 `/api/pro-mock/`）

全站示例配套 Mock 全部由文档站工程提供，位于 `playground/src/mock/pro/`（**不进入 `vamis-pro` 包**）。`playground/src/mock/handler.ts` 对 `/api/pro-mock/` 前缀前置分发到 `handleProMock({ method, pathname, query, body })`，因此开发环境 Vite 中间件与生产静态站的 `installMockFetch` 命中同一份处理器，纯静态部署（如 GitHub Pages）无需后端即可返回数据：

- **可用端点**：`GET /api/pro-mock/orders`（支持 `page`/`perPage`/`orderNo`/`status` 筛选与分页，`?role=admin|viewer` 控制角色）、`POST /api/pro-mock/orders/{id}/approve`（带 `version` 乐观锁审核写，viewer 直接 HTTP 403，版本或状态不符返回业务码 409）、`GET /api/pro-mock/menu?role=...`、`GET /api/pro-mock/admin-report?role=...`、`POST /api/pro-mock/auth/login`（演示口令：admin 为 `demo-admin-pwd`、viewer 为 `demo-viewer-pwd`）、`POST /api/pro-mock/auth/logout`、`GET /api/pro-mock/auth/profile`、`POST /api/pro-mock/auth/password`。
- **演示控制与故障注入**：`POST /api/pro-mock/control/delay`（`{ delayMs }` 设置后续全局延时，或在任意订单请求加 `?delayMs=200` 单次延时）、`POST /api/pro-mock/control/scenario`（切换 `businessError`/`fail500`/`unauthorized401`/`forbidden403`/`writeConflict` 等场景）、`POST /api/pro-mock/control/reset`（重置数据、场景、延时与日志）。
- **隔离保证**：`/api/pro-mock/` 下未注册的端点直接返回 HTTP 404（方法不符 405），不会落入通用示例 Mock 兜底；原有 `/api/mock2/*` 等组件示例请求完全不受影响。请求日志仅记录白名单参数，不记录密码或令牌值。

继续阅读：[企业协议接入](/pro/protocol-integration) · [认证模板与密码保护](/pro/auth-templates) · [返回 Pro 宣传页](/pro)
