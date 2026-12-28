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
- 页面没有 `type` 时，登录页按 `layout: 'login'`（或带 `panel` / `body` / `mode: 'password' | 'sms' | 'sso' | 'verify'`）编译，其余按 `layout` 编译。页面外框包括 `page`、`list`、`form`、`detail`、`dashboard`、`split`、`tree-table`、`wizard`、`settings`、`profile`、`login`、`result`、`exception`。
- 登录布局只管外观壳：`panel` / `body` 插槽传入用户自己的表单 Schema 即可决定字段、接口与交互（推荐，`mode` 与插槽不能同写）；未传插槽时的 `mode` 只是预置认证面板兼容入口。登录页由编译器标成 `bare: true`、`visible: false`。未写 `isDefaultPage` 时补一页隐藏 404。
- `pages` 不能为空。站内路径可含 `:id`。重复或非法路径抛 `INVALID_ROUTE` / `DUPLICATE_ROUTE`。
- 应用级样式写在 `appearance`：`theme`、`dark`、`density`、`chromeRadius`、`brandColor`。省略 `brandColor` 时沿用当前主题包默认品牌色。布局、品牌落点、面包屑落点、侧栏深色、页脚显隐、侧栏下部区显隐、侧栏宽度、顶栏高度和折叠仍用顶层字段。文档站顶栏与 `/pro/demo` 共用 `vamis-theme` / `vamis-density` / `vamis-theme-pack`：改一边的主题包、浅深色或密度，另一边立刻跟上。布局、壳圆角和自定义品牌色仍只存在演示配置里。`brandPlacement` 默认 `header`。`breadcrumbPlacement` 默认 `main`。`asideDark` 默认 `false`。`showFooter` 默认隐藏页脚。`showAsideFooter` 默认隐藏侧栏下部功能区。
- 槽位 `header`、`asideHeader`、`asideBefore`、`asideAfter` 原样进入 App Schema。`asideFooter` 和 `footer` 由对应显隐开关决定是否写入。`brandPlacement` 默认 `header`，Logo 与系统名在顶栏。写成 `aside` 时，侧栏和混合布局把 Logo 与系统名放到独立的侧栏品牌区，桌面侧栏铺满壳高度，顶栏、主区和页脚只占右侧。`asideHeader` 是菜单上方的功能区，和工作区切换放在一起，不进品牌区。`showFooter` 只有 `true` 时才输出 `footer`。`showAsideFooter` 只有 `true` 时才输出 `asideFooter`。`breadcrumbPlacement: header` 时面包屑进顶栏，桌面折叠钮改挂顶栏，用传统菜单折叠图标分隔品牌区和面包屑。`asideDark: true` 时只让侧栏走深色，整页深色开关保持独立。默认仍用侧栏边缘圆形折叠按钮。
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

- `packages/vamis-pro/src/` 只保留通用编译器与预置模板：`layouts/admin.ts`、`patterns/resource-management.ts`、`presets/*.ts`、`renderers/*.ts`、`runtime.ts`、`path-prefix.ts`、`must-change-password.ts`、`remember-account.ts`、`capabilities.ts`、`error.ts`，包根不导出 Mock 或具体订单业务模板。
- 订单业务示例配方已移到文档站 `playground/src/examples/pro/`，模拟数据与后端业务 Schema 集中在文档站 Pro 专属后端目录 `playground/src/pro/server/`（原 `src/mock/pro/` 已整体迁入并移除，`src/mock/` 只保留传输适配）。目前[全站示例](/pro/demo)前端只用 `<VamisRoot>` 挂载一个 `type: 'pro-admin'` + `schemaUrl: '/api/pro-mock/bootstrap?...'` 纯 JSON 节点，由 `pro-admin` 拉取接口下发的菜单与页面 Schema 并通过内置 `basePath: '/pro/demo'` 接入 `/pro/demo/...` 子路径深链（如 `/pro/demo/dashboard`、`/pro/demo/orders`、`/pro/demo/reports`、`/pro/demo/profile`、`/pro/demo/states`、`/pro/demo/403` 等，非 hash 模式、不污染全局 `#/`），刷新可直接恢复当前子页。未登记的子路径（如 `/pro/demo/this-route-does-not-exist`）显示 404 异常页，地址保持原样。内部已接入上述 `/api/pro-mock/` 接口的完整业务页：工作台（指标卡与趋势占位均标注演示数据）、订单中心（分页、`orderNo`/`status` 筛选、行详情抽屉、`Order.approve` 弹窗审核写）、管理报表（角色菜单显隐与权限投影访问控制，支持 URL 带 `?role=viewer` 或 `?role=admin` 预览不同角色视角）、个人中心（资料回填编辑与修改密码）、403/404/500 异常页与 `/states` 加载/合法空/请求失败三态演示；URL `?role=` 参数会经请求拦截器自动附加到全部 `/api/pro-mock/` 请求上。外壳按分区落地：品牌和 Logo 默认在顶栏，样式设计器可把品牌落到侧栏；顶栏同时放全局搜索、通知、主题和账号入口。侧栏布局把「总部工作区」放在菜单上方的独立功能区，和品牌区分开。菜单区是分组图标菜单，并支持带子菜单；侧栏收缩后子菜单以浮动层打开。侧栏下部功能区默认隐藏，样式设计器打开后才显示用户卡片、设置、帮助与退出。正文上方是面包屑。样式设计器可以把面包屑放到顶栏；这时桌面折叠钮改挂顶栏，用传统菜单折叠图标分隔品牌区和面包屑。侧栏可单独设成深色，不打开整页深色。页脚默认隐藏，样式设计器打开后才显示演示版权，内容默认左右居中。默认桌面折叠钮仍是侧栏右缘中段那颗圆形按钮。顶栏布局没有侧栏，品牌仍在顶栏。

### 3.1 登录页与登录/登出闭环（已落地主体）

- **方式**：登录布局由 `createAdminApp` 编译并标成 `bare: true`、`visible: false`，具体表单面板由服务端 Schema 组装（`playground/src/pro/server/login-schema.ts`，经 `/api/pro-mock/bootstrap` 下发）：密码页用 `panel` 插槽传入 `createCredentialForm` 生成的表单并在 `body` 前插入「演示账号：admin | viewer」`setValue` 分段按钮（只显示账号、点击自动在后台填入对应密码），其余页用 `mode` 预置面板；演示业务参数不进 `vamis-pro` 布局包。宿主深链是 `/pro/demo/login`、`/pro/demo/login/sms`、`/pro/demo/login/sso`、`/pro/demo/login/verify`。登录时不渲染后台侧栏与顶栏。演示默认外观是左右分栏 `split`：左侧约占 52%，Logo 和系统名在左上，品牌区用主色样式；右侧登录区无边框，输入框可配占位，并带记住账号和协议确认。记住账号由 `pro-admin` 内置 `rememberAccount` 策略按账号字段白名单写入 `localStorage`（只存账号字段、绝不存密码，也不查 DOM）。未登录时可用演示条切换 `center` / `split` / `background`，也会保留 `loginLayout` 查询参数。`center` 与 `background` 在卡片上显示 Logo 和页面标题。
- **首次登录改密**：账号在演示库里尚未完成首次改密时，登录成功只进入 `/pro/demo/first-password`。该页说明这是演示流程，不会真正修改后端密码；由 `pro-admin` 内置 `mustChangePassword`（配 `field: 'firstLogin'`、`url: '/first-password'`）写入 `sessionStorage` 待改密标记并强制留在改密页（硬刷新仍拦截）；提交改密接口成功后自动清除标记并跳回工作台。Mock 侧同时记录账号已完成状态，同一账号再次登录返回 `firstLogin: false` 直接进入后台；控制条「重置演示数据」重置 Mock 侧状态，下一次登录重新进入改密页。
- **演示账号**：密码页用 `admin` / `demo-admin-pwd` 或 `viewer` / `demo-viewer-pwd`。短信页 `/login/sms` 用任意手机号和验证码 `246810`。二次验证页 `/login/verify` 先输入账号，再输入动态口令 `888888`；滑块只挡这一页的提交。SSO 页只做站内跳转，不连接外部身份服务。
- **闭环规则**：未登录访问 `/pro/demo/...` 后台页会自动跳转到 `/pro/demo/login` 并带上 `redirect` 参数；登录成功进入后台并跳回原 `redirect` 目标（默认 `/pro/demo/dashboard`）；演示会话仅存于浏览器 `sessionStorage`（只存 token、角色和昵称，绝不存密码），刷新不丢；点击右上角用户名 →「退出登录」清除会话并返回登录页。

登录后页面上方是宿主浮层，默认收起，不占后台高度。页顶常驻提示「点此或移到顶部打开演示控制」；点提示、把鼠标移到顶部，或从账号菜单点「演示控制」，都会展开左右居中的**演示控制条**：可一键切换 `admin`/`viewer` 角色（调用 `setEnvCacheIdentity` 清理缓存分区与在途请求、同步权限菜单与访问投影，viewer 视角自动离开管理报表页）、设置接口延时毫秒数、注入业务失败/500 HTML/401/403/版本冲突故障，以及「样式设计」主按钮、一键「重置演示数据」（恢复初始订单、零延时与 Mock 侧首登状态）、「返回产品页」和收起按钮。顶栏「样式设计」打开右侧抽屉，改主题、布局、页脚和侧栏下部区，自定义品牌色可取消并回到当前主题包默认色，不跟演示控制挤在顶部。主题包、浅深色和密度走 Vamis 默认命名空间的主题 API（`createThemeChrome`），与文档站顶栏同一套存储，进出演示不会把站点主题打回默认。语言切换统一做成地球图标按钮：未登录时在页内右上角（`.pro-login-locale-btn`），登录后在后台顶栏（`.pro-header-locale-btn`）；演示站切语言只改 `locale` 与 Schema 本地化文本，不重建会话。登录页同样靠页顶提示展开演示控制切换登录布局；登录页与登录后打开的「样式设计」共用同一只右侧抽屉。折叠与可访问性也已验证：显式开启 `collapsibleSidebar: true`，桌面侧栏可折叠为图标栏；窄屏（375px）下侧栏为抽屉式，打开自动聚焦首个菜单项、按 Esc 或点遮罩关闭后焦点回到菜单触发按钮，菜单项点击跳转后抽屉自动收起；交互按钮均为原生 `button` 可键盘 Tab 访问，颜色全部走主题 token（深浅色可读），长英文接口地址采用自动断行防横向溢出。

### 4. 文档站双通道 Mock（已落地 `/api/pro-mock/`）

全站示例配套 Mock 全部由文档站工程的 Pro 后端目录 `playground/src/pro/server/` 提供（**不进入 `vamis-pro` 包**；前端目录 `playground/src/pro/` 除演示控制与样式设计器等测试台 UI 外不 import `server/` 任何文件，由隔离守卫测试锁定）。`playground/src/mock/handler.ts` 对 `/api/pro-mock/` 前缀前置分发到 `handleProMock({ method, pathname, query, body })`，因此开发环境 Vite 中间件与生产静态站的 `installMockFetch` 命中同一份处理器，纯静态部署（如 GitHub Pages）无需后端即可返回数据：

- **Schema 下发端点**：`GET /api/pro-mock/bootstrap?role=admin|viewer&loginLayout=split|center|background`（返回 `{ status: 0, data: { schema } }` 信封，`schema` 为纯 JSON `pro-admin` 配置：含按角色裁剪的 `pages`、登录页配置、首登改密页、顶栏与侧栏插槽，前端 `pro-admin` 直接经 `schemaUrl` 拉取）。
- **可用端点**：`GET /api/pro-mock/orders`（支持 `page`/`perPage`/`orderNo`/`status` 筛选与分页，`?role=admin|viewer` 控制角色）、`POST /api/pro-mock/orders/{id}/approve`（带 `version` 乐观锁审核写，viewer 直接 HTTP 403，版本或状态不符返回业务码 409）、`GET /api/pro-mock/menu?role=...`、`GET /api/pro-mock/admin-report?role=...`、`POST /api/pro-mock/auth/login`（演示口令：admin 为 `demo-admin-pwd`、viewer 为 `demo-viewer-pwd`；未完成首次改密时返回 `firstLogin: true`）、`POST /api/pro-mock/auth/first-password`（仅首次登录可调用，成功后不改演示口令）、`POST /api/pro-mock/auth/logout`、`GET /api/pro-mock/auth/profile`、`POST /api/pro-mock/auth/password`。
- **演示控制与故障注入**：`POST /api/pro-mock/control/delay`（`{ delayMs }` 设置后续全局延时，或在任意订单请求加 `?delayMs=200` 单次延时）、`POST /api/pro-mock/control/scenario`（切换 `businessError`/`fail500`/`unauthorized401`/`forbidden403`/`writeConflict` 等场景）、`POST /api/pro-mock/control/reset`（重置数据、场景、延时、日志和 Mock 侧首次登录状态；客户端待改密标记由改密接口成功自动清除或重新登录时按服务端标记刷新）。
- **隔离保证**：`/api/pro-mock/` 下未注册的端点直接返回 HTTP 404（方法不符 405），不会落入通用示例 Mock 兜底；原有 `/api/mock2/*` 等组件示例请求完全不受影响。请求日志仅记录白名单参数，不记录密码或令牌值。

继续阅读：[企业协议接入](/pro/protocol-integration) · [认证模板与密码保护](/pro/auth-templates) · [返回 Pro 宣传页](/pro)
