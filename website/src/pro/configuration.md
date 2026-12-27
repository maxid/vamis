# Pro 配置说明与目录边界

本篇说明 `createAdminApp` 的配置规则，以及 `vamis-pro` 的源码与示例边界。资源页写在页面 `mode: 'resource'` 里，由入口内部编译。

## 1. 后台骨架 createAdminApp

对外主入口是一份配置对象：

```ts
createAdminApp({
  brandName: '订单中心',
  mode: 'admin',
  layout: 'side',
  logo: '/logo.svg',
  collapsibleSidebar: true,
  pages: [
    { label: '登录', url: '/login', schema: { mode: 'sms', api: '/api/auth/sms-login', sendCode: { api: '/api/auth/sms/send' } } },
    { label: '工作台', url: '/dashboard', schema: { layout: 'dashboard', metrics: [{ type: 'tpl', tpl: '待审核 3' }] } },
  ],
})
```

- `mode: 'admin'`（默认）输出 `type: 'app'`、`viewport: true`，默认 `layout: 'side'`。`layout` 还可选 `top`、`mix`。
- `mode: 'embed'` 只接受一个内嵌页，直接返回该页 Schema，不输出应用外壳。
- 页面没有 `type` 时，登录 `mode` 为 `password` / `sms` / `sso` / `verify`，其余按 `layout` 编译。页面外框包括 `page`、`list`、`form`、`detail`、`dashboard`、`split`、`tree-table`、`wizard`、`settings`、`profile`、`login`、`result`、`exception`。
- 登录页由编译器标成 `bare: true`、`visible: false`。未写 `isDefaultPage` 时补一页隐藏 404。
- `pages` 不能为空。站内路径可含 `:id`。重复或非法路径抛 `INVALID_ROUTE` / `DUPLICATE_ROUTE`。
- 应用级样式写在 `appearance`：`theme`、`dark`、`density`、`chromeRadius`、`brandColor`。侧栏宽度、顶栏高度和折叠仍用顶层字段。
- 旧签名 `createAdminApp(brandName, pages)` 继续按 v1 校验静态路径，不启用整屏壳。

更多 `schemaApi`、参数路由见 [App 多页应用](/components/app)。起步代码见[接入指南](/pro/getting-started)。

## 2. 资源管理页

页面没有 `type` 且 `mode` 为 `resource` 时，默认外框是 `list`。列、筛选、接口或 `operation` 写在同一份页面配置里：

```ts
import { createAdminApp } from '@maxid-open/vamis-pro'

const appSchema = createAdminApp({
  brandName: '订单示例',
  pages: [
    {
      label: '订单中心',
      url: '/orders',
      schema: {
        mode: 'resource',
        resource: 'orders',
        title: '订单中心',
        fields: { orderNo: '订单号', status: '状态', amount: '金额' },
        list: { columns: ['orderNo', 'status', 'amount'], filters: ['orderNo', 'status'], url: '/api/pro-mock/orders' },
        detail: { presentation: 'drawer' },
        actions: [{ operation: 'approve', placement: 'row' }],
        operations: {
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
    },
  ],
})
```

配置要点：

- `list.columns` / `list.filters` 里的字段必须存在于 `fields`，否则抛 `UNKNOWN_FIELD`。省略 `fields` 时只按列与筛选键补标签。
- 列表接口写 `list.url`，或只写 `list.operation`。同一处不能同时带 URL 和操作名。
- 审核操作（v1 仅放行 `approve`）的 URL 支持 `{param}` 路径参数，默认把 `id` 映射到行主键（可用 `primaryKey` 改）。`permission` 若声明了 `allowedPermissions` 白名单则必须在白名单内；`permissionFlag` 只是前端展示投影，后端仍需独立鉴权。
- 详情抽屉与审核写均输出标准 `page` + `crud` Schema，运行端只用 `VamisRoot` 或 `embed` 即可渲染。
- `compileResourcePage` 仍从包根导出，供旧调用使用；新工程不要把它当作接入主入口。

## 3. 源码与示例目录边界（已落地）

当前文档站 Pro 交付状态：`/pro` 宣传页与 `/pro/demo` 全站示例（含独立外观无壳登录页、角色与故障注入控制条、业务页与双通道 Mock）均已落地，并通过开发环境中间件与生产静态 `installMockFetch` 两种模式下的真实 Chromium 全旅程验收（外部网络请求 0、console.error 0）。

- `packages/vamis-pro/src/` 只保留通用编译器与预置模板：`layouts/admin.ts`、`patterns/resource-management.ts`、`presets/*.ts`、`capabilities.ts`、`error.ts`，包根不导出 Mock 或具体订单业务模板。
- 订单业务示例配方已移到文档站 `playground/src/examples/pro/`，模拟数据移到 `playground/src/mock/pro/`。目前[全站示例](/pro/demo)已挂载 `App` 外壳并通过 `env.location`/`watchRouteChange`/`updateLocation` 接入 `/pro/demo/...` 子路径深链（如 `/pro/demo/dashboard`、`/pro/demo/orders`、`/pro/demo/reports`、`/pro/demo/profile`、`/pro/demo/states`、`/pro/demo/403` 等，非 hash 模式、不污染全局 `#/`），刷新可直接恢复当前子页。内部已接入上述 `/api/pro-mock/` 接口的完整业务页：工作台（指标卡与趋势占位均标注演示数据）、订单中心（分页、`orderNo`/`status` 筛选、行详情抽屉、`Order.approve` 弹窗审核写）、管理报表（角色菜单显隐与权限投影访问控制，支持 URL 带 `?role=viewer` 或 `?role=admin` 预览不同角色视角）、个人中心（资料回填编辑与修改密码）、403/404/500 异常页与 `/states` 加载/合法空/请求失败三态演示；URL `?role=` 参数会经请求拦截器自动附加到全部 `/api/pro-mock/` 请求上。外壳已包含品牌 LOGO 与名称、折叠侧栏按钮、面包屑、分组图标菜单与右上角工具栏（公告弹窗 + 用户下拉菜单，含用户中心、系统配置、清理演示缓存、退出登录）。

### 3.1 登录页与登录/登出闭环（已落地主体）

- **方式**：登录页由 `createAdminApp` 按 `mode` 编译，并标成 `bare: true`、`visible: false`。宿主深链是 `/pro/demo/login`、`/pro/demo/login/sms`、`/pro/demo/login/sso`、`/pro/demo/login/verify`。登录时不渲染后台侧栏与顶栏。当前演示外观是居中卡片 `center`。
- **演示账号**：密码页用 `admin` / `demo-admin-pwd` 或 `viewer` / `demo-viewer-pwd`。短信页 `/login/sms` 用任意手机号和验证码 `246810`。二次验证页 `/login/verify` 先输入账号，再输入动态口令 `888888`；滑块只挡这一页的提交。SSO 页只做站内跳转，不连接外部身份服务。
- **闭环规则**：未登录访问 `/pro/demo/...` 后台页会自动跳转到 `/pro/demo/login` 并带上 `redirect` 参数；登录成功进入后台并跳回原 `redirect` 目标（默认 `/pro/demo/dashboard`）；演示会话仅存于浏览器 `sessionStorage`（只存 token、角色和昵称，绝不存密码），刷新不丢；点击右上角用户名 →「退出登录」清除会话并返回登录页。

登录后页面上方提供**演示控制条**：可一键切换 `admin`/`viewer` 角色（调用 `setEnvCacheIdentity` 清理缓存分区与在途请求、同步权限菜单与访问投影，viewer 视角自动离开管理报表页）、切换中文 / English（只改 `locale`，不重新生成 Schema、不重置表单）、设置接口延时毫秒数、注入业务失败/500 HTML/401/403/版本冲突故障，以及一键「重置演示数据」恢复初始订单与零延时并刷新当前列表。登录页右上角同样可以切换语言。折叠与可访问性也已验证：显式开启 `collapsibleSidebar: true`，桌面侧栏可折叠为图标栏；窄屏（375px）下侧栏为抽屉式，打开自动聚焦首个菜单项、按 Esc 或点遮罩关闭后焦点回到菜单触发按钮，菜单项点击跳转后抽屉自动收起；交互按钮均为原生 `button` 可键盘 Tab 访问，颜色全部走主题 token（深浅色可读），长英文接口地址采用自动断行防横向溢出。

### 4. 文档站双通道 Mock（已落地 `/api/pro-mock/`）

全站示例配套 Mock 全部由文档站工程提供，位于 `playground/src/mock/pro/`（**不进入 `vamis-pro` 包**）。`playground/src/mock/handler.ts` 对 `/api/pro-mock/` 前缀前置分发到 `handleProMock({ method, pathname, query, body })`，因此开发环境 Vite 中间件与生产静态站的 `installMockFetch` 命中同一份处理器，纯静态部署（如 GitHub Pages）无需后端即可返回数据：

- **可用端点**：`GET /api/pro-mock/orders`（支持 `page`/`perPage`/`orderNo`/`status` 筛选与分页，`?role=admin|viewer` 控制角色）、`POST /api/pro-mock/orders/{id}/approve`（带 `version` 乐观锁审核写，viewer 直接 HTTP 403，版本或状态不符返回业务码 409）、`GET /api/pro-mock/menu?role=...`、`GET /api/pro-mock/admin-report?role=...`、`POST /api/pro-mock/auth/login`（演示口令：admin 为 `demo-admin-pwd`、viewer 为 `demo-viewer-pwd`）、`POST /api/pro-mock/auth/logout`、`GET /api/pro-mock/auth/profile`、`POST /api/pro-mock/auth/password`。
- **演示控制与故障注入**：`POST /api/pro-mock/control/delay`（`{ delayMs }` 设置后续全局延时，或在任意订单请求加 `?delayMs=200` 单次延时）、`POST /api/pro-mock/control/scenario`（切换 `businessError`/`fail500`/`unauthorized401`/`forbidden403`/`writeConflict` 等场景）、`POST /api/pro-mock/control/reset`（重置数据、场景、延时与日志）。
- **隔离保证**：`/api/pro-mock/` 下未注册的端点直接返回 HTTP 404（方法不符 405），不会落入通用示例 Mock 兜底；原有 `/api/mock2/*` 等组件示例请求完全不受影响。请求日志仅记录白名单参数，不记录密码或令牌值。

继续阅读：[企业协议接入](/pro/protocol-integration) · [认证模板与密码保护](/pro/auth-templates) · [返回 Pro 宣传页](/pro)
