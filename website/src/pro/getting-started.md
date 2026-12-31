# Vamis Pro 接入指南

Vamis Pro 以 **Pro Schema Type（自定义渲染器 `type`）** 提供企业后台能力。只要宿主在运行前调用一次 `registerProRenderers()`（纯 HTML 场景引入 `pro-renderers.js` 会自动注册），后台应用壳、登录页、页面模板和资源管理页就都是普通的 Schema JSON 节点，可以直接通过接口 `schemaUrl` 下发、用 `VamisRoot` 或 `vamis.embed` 挂载。

会话 token 存储与恢复、Bearer 请求头注入、History 路由桥、登录守卫、登录接口白名单、Pro 词包注册和外观主题同步全部内聚在 `pro-admin` 内部：**浏览器端不需要手写 `env`、拦截器或路由桥胶水**，Schema 完全由接口下发的纯 JSON 决定。

> **两种消费路线的分工**：本文讲**运行端接口下发紧凑 JSON**的路线（`pro-*` Schema Type + `registerProRenderers()`），适合服务端直接下发 `pro-admin`/`pro-page`/`pro-login`/`pro-resource` 配置且内部结构不需在设计器里拆开的场景。**作者态 / 可视化设计器**的页面与组件组装不走黑盒 `pro-*` 父节点，而是「模板实例化为普通 Schema + 通过 Vamis `registerRenderer` 标准机制注册的生产级组件」——详见[配置说明](/pro/configuration)第 9 章。

## 1. 内置 Schema Type 与包边界

| Schema `type` | 用途 | 主要字段 |
| --- | --- | --- |
| `pro-admin` | 企业后台应用壳（内部渲染原生 `App`，接管会话与路由） | `brandName`、`logo`、`layout`（`side`/`top`/`mix`）、`header` / `asideHeader` / `asideBefore` / `asideAfter` / `asideFooter` / `footer` 插槽、`pages` 或 `schemaUrl`、`home`、`loginRoutes`、`loginEndpoints`、`logoutUrl`、`basePath`、`mustChangePassword`、`rememberAccount`、`apiEnvelope`、`menuApi` / `menuOptions` / `menuTransition`、`access`、`progressBar` / `motion` / `menuStyle`、`preferences`、`pageChrome`、`schemaViewer` |
| `pro-login` | 登录外观壳与认证面板 | `variant`（`center`/`split`/`background`）、`panel`（单个 Schema）或 `body`（Schema 数组）自决表单；或 `mode`（`password`/`sms`/`sso`/`verify`）预置表单；`logo`、`title`、`brandTitle`、`navigation` 等 |
| `pro-page` | 常用页面布局模板 | `layout`（`page`/`list`/`form`/`detail`/`dashboard`/`split`/`tree-table`/`wizard`/`settings`/`profile`/`result`/`exception`）及对应插槽字段、`title`、`description`、`pageChrome` |
| `pro-resource` | 资源管理页模板 | `mode: 'resource'` 直连配置（`resource`、`title`、`list`、`fields` 等），或 `pattern: 'resource-management'` + `binding` 权限绑定声明，可选 `pageChrome` |

- `@maxid-open/vamis-pro` 当前是仓库内的 **`private: true` 内部工作区包，尚未公开发布到 npm**（公开发布属 Pro-04 路线规划）。
- **包根保持纯 JSON 生成器**：`createAdminApp` 等包根函数只用于构建期或服务端生成配置，浏览器运行端**不依赖包根生成器**，而是从 `@maxid-open/vamis-pro/renderers` 子路径导入渲染器注册与扩展 API。
- **路由配置兼容两种写法**：`pages` 里节点的 `schema` 显式写 `type: 'pro-login'` / `'pro-page'` / `'pro-resource'` 时按对应类型渲染；不写 `type` 时，`pro-admin` 也会按规则自动补齐（登录外观 / `password` 等 `mode` / 匹配 `loginRoutes` 的路由补 `pro-login` 并标 `bare: true`、`visible: false`；`mode: 'resource'` 或 `pattern: 'resource-management'` 补 `pro-resource`；其余补 `pro-page`）。显式写了普通 `type`（如 `page`、`form`、`crud`）的 Schema 原样保留。
- **样式引入**：Vue 工程引 `@maxid-open/vamis-pro/styles.css`（内含 `vamis-ui` 基底、Pro 登录皮肤与 Pro 默认模板分块皮肤）。纯 HTML 用 JS SDK 时引 SDK 预编译的 **`pro.css`**（由 `vamis-pro/styles.css` 编译生成完整超集，Pro 皮肤源码只维护在 `vamis-pro/styles.css` 一处，不放进公共 `vamis-ui`）。只跑普通组件页时仍引基础 `sdk.css`。
- **默认页面分块外壳（`pageChrome`）**：`pro-admin` 壳内页面、`pro-page` 与 `pro-resource`（以及纯函数 `compilePageLayout` / `compileResourceCrud` / `createAdminApp`）默认采用 `'blocks'` 分块模板外壳：灰画布 + 透明页头（面包屑 + 标题）+ 独立白卡积木块，CRUD 筛选卡与表格卡分离、间距 16px。产物只是带 `vamis-pro-page` / `vamis-pro-crud` / `vamis-pro-admin` 类的普通原生 Schema（`page`/`panel`/`form`/`crud`/`grid`），分块皮肤由包内 `styles.css` / SDK `pro.css` 提供，不需要宿主写覆盖 CSS。传 `pageChrome: 'flat'` 切回整页白纸外壳，传 `pageChrome: false` 则完全不注入 Pro 外壳类；`bare` 路由与登录页不注入。用户或 Agent 可在实例化后的普通 Schema 上直接增删 `panel` 卡片（或用包根 `createProBlockCard`）、给横向工具条容器加 `vamis-pro-toolbar`（配 `wrapperBody: false`）做二次扩展。
- **纯生成器与运行时解耦**：服务端或 Mock API 直接返回普通 JSON 配置对象即可（也可以先用 `createAdminApp` 生成壳字段与 `pages`，再把顶层 `type` 改为 `'pro-admin'` 下发）。字段名、路由和提交原值保持业务语义不变；展示文案写字符串字面量或词包 key（如 `Pro.login.username`），由 `pro-admin` 注册的 `proLocalePack` 按当前 `locale` 自动匹配翻译。
- **业务无关的分层边界**：`vamis-core` / `vamis` 不含任何 Pro 或转场业务概念，只提供通用能力（如 `pages[].hideInMenu` 侧栏隐藏但保留路由、`pages[].visibleOn` 菜单条件显隐、`pages[].schemaApi` 按需拉页面 Schema、`requestApi` 的 `apiEnvelope` 信封映射）；菜单元数据异步编译、场景转场判定与权限编排都内聚在 `pro-admin`。后端接口字段与信封格式不需要为 Vamis 专门改造，详见[异步菜单与场景转场](/pro/menu-transition)与[企业协议接入](/pro/protocol-integration)。

下面两张图分别是默认 `'blocks'` 外壳的真实实拍与三档 `pageChrome` 结构对比（完整字段表、同行卡片等高规则与 `createProBlockCard` / `vamis-pro-toolbar` 等扩展原语见[配置说明 §1.1](/pro/configuration)）：

![默认 blocks 页面外壳实拍：工作台灰底透明页头、独立白卡与同行卡片等高](/pro-docs/dashboard-blocks.webp)

![pageChrome 三档外壳（blocks / flat / false）与默认模板渲染链路](/diagrams/vamis-pro-page-chrome.svg)

## 2. 起步工程（Schema 走 Mock API 下发）

### 2.1 Mock API（服务端 / 开发期模拟接口）

下面这份 `handleBootstrapApi` 提供三个接口：`GET /api/bootstrap/schema` 下发 `pro-admin` 配置纯 JSON，`POST /api/auth/login` 校验演示账号发 token，`GET /api/orders` 校验 `Authorization` 头后返回订单列表。它**不 import 任何 Vamis 代码**，可以直接挂在 Vite `configureServer` 中间件、MSW 或任意后端路由里。

```js
// mock/bootstrap-api.mjs：只在 Mock 服务端运行，纯 JSON 配置下发，不进浏览器运行包
const accounts = {
  admin: { password: '123456', role: 'admin', name: '系统管理员' },
  viewer: { password: '123456', role: 'viewer', name: '访客用户' },
}

export function handleBootstrapApi(input) {
  const method = String(input.method || 'GET').toUpperCase()
  const url = new URL(input.url, 'http://mock.local')
  const headers = input.headers || {}
  const rawBody = input.body
  const body = typeof rawBody === 'string' ? JSON.parse(rawBody || '{}') : rawBody || {}
  const ok = (data) => ({ status: 200, body: { status: 0, msg: '', data } })

  if (method === 'GET' && url.pathname === '/api/bootstrap/schema') {
    const schema = {
      brandName: '订单中心',
      layout: 'side',
      collapsibleSidebar: true,
      showBreadcrumb: true,
      pages: [
        {
          label: '登录',
          url: '/login',
          schema: {
            type: 'pro-login',
            variant: 'center',
            mode: 'password',
            api: '/api/auth/login',
            labels: { username: '账号', password: '密码', submitPassword: '登录' },
          },
        },
        {
          label: '工作台',
          url: '/dashboard',
          schema: {
            type: 'pro-page',
            layout: 'page',
            title: '工作台',
            body: [
              '从这里进入业务页',
              { type: 'pro-user-badge', className: 'guide-user-badge' },
            ],
          },
        },
        { label: '报表', url: '/reports', schema: { type: 'page', title: '管理报表', body: '管理报表内容' } },
        {
          label: '订单',
          url: '/orders',
          schema: {
            type: 'pro-page',
            layout: 'list',
            title: '订单',
            body: { type: 'crud', api: '/api/orders', columns: [{ name: 'orderNo', label: '订单号' }] },
          },
        },
      ],
    }
    return ok({ schema: JSON.parse(JSON.stringify(schema)) })
  }

  if (method === 'POST' && url.pathname === '/api/auth/login') {
    const account = accounts[body.username]
    if (!account || account.password !== body.password) {
      return { status: 200, body: { status: 1001, msg: '账号或密码错误', data: null } }
    }
    return ok({ token: `mock-token-${body.username}`, role: account.role, name: account.name })
  }

  if (method === 'GET' && url.pathname === '/api/orders') {
    const auth = String(headers.authorization || headers.Authorization || '')
    if (!auth.startsWith('Bearer ')) return { status: 401, body: { status: 401, msg: '未登录或会话已过期', data: null } }
    return ok({ items: [{ orderNo: 'SO-2026-001' }], count: 1, total: 1 })
  }

  return null
}
```

> 说明：上面工作台里出现的 `{ type: 'pro-user-badge' }` 是**第 3 节扩展点示例注册的自定义类型**——如果你只想先跑最小起步工程，把 `pro-user-badge` 那一项删掉即可（未注册自定义类型时 Vamis 会显示默认占位提示，不影响登录与 CRUD）。

接进 Vite 开发服务器只需一段中间件（把请求体收集后转交给 `handleBootstrapApi`，非本 Mock 路径 `next()` 放行）：

```ts
// vite.config.ts（示意）
import type { Plugin } from 'vite'

export function bootstrapMockPlugin(handle: (input: unknown) => { status: number; body: unknown } | null): Plugin {
  return {
    name: 'bootstrap-mock',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const chunks: Buffer[] = []
        req.on('data', (c) => chunks.push(c))
        req.on('end', () => {
          const result = handle({
            method: req.method,
            url: req.url || '/',
            headers: req.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          })
          if (!result) return next()
          res.statusCode = result.status
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify(result.body))
        })
      })
    },
  }
}
```

### 2.2 Vue `VamisRoot` 入口

业务端只需要 `registerProRenderers()` + 挂载 `VamisRoot`，`schema` 里写 `{ type: 'pro-admin', schemaUrl }` 即可（不需要 `env`）：

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'
import '@maxid-open/vamis-pro/styles.css'

registerProRenderers()

const app = createApp(VamisRoot, {
  schema: {
    type: 'pro-admin',
    schemaUrl: '/api/bootstrap/schema',
    home: '/dashboard',
  },
}).use(createPinia())
app.mount('#app')
```

挂载后行为开箱即用：未登录访问 `/orders` 会自动跳到 `/login?redirect=%2Forders`；登录接口路径自动从接口下发的登录页 `api` 推导（也可显式传 `loginRoutes` / `loginEndpoints` 固定）；登录成功自动写入会话并跳回 `redirect` 地址；之后业务请求自动携带 `Authorization: Bearer <token>`；401 响应自动清理会话并回到登录页；浏览器刷新后从 `sessionStorage` 恢复会话并重新拉取 `schemaUrl`。

常用壳级可选字段（直接写在 `pro-admin` 节点上）：`home`（默认落地页）、`loginRoutes` / `loginEndpoints`（多登录入口或固定白名单）、`logoutUrl`（登出 POST 接口）、`basePath`（应用前缀命名空间）、`storageKey`（会话存储键名，默认 `vamis-session:` 前缀）。路由若由宿主 `vue-router` 等接管（外层 `VamisRoot` 的 `env` 已提供 `location` 与 `watchRouteChange`），`pro-admin` 会自动复用外层路由位置与桥接函数。

### 2.3 用 JS SDK（`vamis.embed`）挂载

纯 HTML 页面不需要打包工具、不需要 `app.js`，也不需要 import map。执行 `pnpm --filter @maxid-open/vamis-sdk build` 后，`packages/vamis-sdk/dist/` 里会产出 `sdk.js`、`pro.css` 与 `pro-renderers.js` 三个文件，按顺序用普通标签引入即可：

```html
<link rel="stylesheet" href="./pro.css" />
<div id="app"></div>
<script src="./sdk.js"></script>
<script src="./pro-renderers.js"></script>
<script>
  // pro-renderers.js 会自动注册全部 pro-* 类型，并把 registerProRenderers 挂到 window.vamis 上
  vamis.embed('#app', {
    type: 'pro-admin',
    schemaUrl: '/api/bootstrap/schema',
    home: '/dashboard',
  })
</script>
```

时序说明：`sdk.js` 是异步加载真实运行时的 classic loader，`pro-renderers.js` 会包装它的 `__VAMIS_SDK_READY` 回调，**在 loader 刷新排队的 `vamis.embed` 任务之前先完成 `pro-*` 类型注册**，且与 `sdk.js` 共享**同一个 Vue 实例与同一份 `registerRenderer` 注册表**（不二次打包 Vue/core）。因此紧跟后面的内联 `<script>` 直接写 `vamis.embed` 即可，无需手动监听 `vamis-sdk-ready`。

如果你通过 ESM 或模块打包器在 JS 里调用 `vamis.embed`，写法同样直接：

```js
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'

registerProRenderers()

const scoped = vamis.embed('#app', {
  type: 'pro-admin',
  schemaUrl: '/api/bootstrap/schema',
  home: '/dashboard',
})
// scoped.unmount() 只卸载视图，不清除会话；业务组件内退出登录见第 3 节 useProSession()
```

本文档的 **Mock API 代码块、Vue `VamisRoot` 代码块、SDK `vamis.embed` 代码块与下方扩展点代码块** 由 `packages/vamis-sdk/__tests__/pro-getting-started-doc-ui.test.ts` 直接从 Markdown 提取原样串联执行（前端发出的 schema / 登录 / 订单请求由文档里的 `handleBootstrapApi` 真实处理并返回 HTTP Response），验收未登录守卫、`schemaUrl` 拉取、登录跳回 `redirect`、Bearer 鉴权、刷新会话保持、退出闭环以及全部扩展点。

### HTTP 代理

页面只写相对路径。开发时由宿主转发同一前缀，运行时不引入 Vite：

```ts
// vite.config.ts
export default {
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8080',
    },
  },
}
```

文档站示例走同源 Mock `/api/pro-mock/`，不经过这套代理。

## 3. 扩展点 API

扩展点分两层，职责清晰分开：**JSON 里只放纯 Schema 插槽；函数型扩展一律通过 JS/Vue API 注入**，绝不把函数写进接口下发的 Schema。

### 3.1 Schema 纯数据插槽（JSON 可写）

- **壳插槽（`pro-admin`）**：`header`、`asideHeader`、`asideBefore`、`asideAfter`、`asideFooter`、`footer` 都是标准 Vamis Schema（支持 `visibleOn`、数据链表达式与事件动作）。`footer` 需同时设 `showFooter: true`（或直接给 `footer` 字段时默认开启），`asideFooter` 同理（`showAsideFooter`）。
- **登录面板插槽（`pro-login`）**：用 `panel`（单个 Schema）或 `body`（Schema 数组）完全自决表单字段、校验、协议勾选、滑块与提交接口，无需写 `mode`（`panel`/`body` 与 `mode` 互斥）。外层仍然使用 Pro 统一登录外观骨架（`.vamis-login-shell`），换 `variant` 只改外观不改表单。
- **页面插槽（`pro-page` / `pro-resource`）**：`body`、`query`、`toolbar`、`metrics`、`steps` 等字段都是普通 Schema，内部全部交给 Vamis `SchemaRenderer` 渲染，完整继承外层数据链、`visibleOn` 和动作机制。

### 3.2 JS 注册扩展 `registerProRenderers(options)` 与 `hooks` / `wrapFetcher`

`registerProRenderers(options)` 幂等可重复调用：

- **`override: { 'pro-login': MyComp }`**：完全替换某个内置 `pro-*` 类型的根组件（重新调用时从基线组件重算，不污染历史包装）。
- **`wrap: { 'pro-page': (base) => HocComp }`**：用高阶组件包装内置类型（如统一加权限外壳、埋点或边框容器），组件收到原样透传的 `schema` props。
- **`types: { 'pro-user-badge': MyComp }`**：注册全新的自定义 `pro-*` 类型，随后接口下发的 Schema JSON 里就能直接写 `{ type: 'pro-user-badge' }`。自定义组件约定接收 `schema` props，内部可自由组合 Vamis `SchemaRenderer`。
- **`hooks`**（生命周期与加工钩子）：
  - `transformSchema(raw, ctx)`：`schemaUrl` 拉到 JSON 后、渲染前加工（支持 async，例如按角色裁剪菜单 `pages`）；
  - `beforeRouteChange(to, from, ctx)`：路由切换确认前调用，返回 `false` 撤销本次跳转并退回原页，返回字符串路径（如 `'/dashboard'`）重定向，返回 `void`/`true` 放行；
  - `onSessionChange(identity, ctx)` / `onLoginSuccess(identity, ctx)` / `onLogout(ctx)`：会话身份变化通知。每个钩子的 `ctx` 都带 `{ session, env, schema }`。
  - `onPreferencesChange(prefs, ctx)`：开启 `preferences` 后，用户在偏好抽屉点击保存并写入持久化存储时触发一次，入参为合并后的纯数据偏好快照（仅当壳 `schema` 上配了 `preferences` 时抽屉入口才会出现）。
- **`wrapFetcher(next)`**：包裹 runtime 内部的会话 `fetcher`（已自带 Bearer 与协议解析），适合做请求签名、字段加解密或全链路追踪头注入，不会绕过会话协议。
- **`env`**：追加全局默认环境字段，`actionHandlers`（Schema 写 `{ type: 'button', actionType: 'invoke', handler: 'myAction' }` 即可触发）与 `operations` 做对象合并，`apiRequestInterceptors` / `apiResponseInterceptors` 与 runtime 拦截器拼接而非覆盖。

下面这份扩展示例完整演示了 `types` + `wrap` + `hooks`（`transformSchema` 按角色裁菜单、`beforeRouteChange` 拦截越权直达）+ `wrapFetcher` 的组合用法。把它传给 `registerProRenderers(createProExtensionOptions('viewer'))` 即可生效：

```ts
import { defineComponent, h } from 'vue'
import { useProSession, type RegisterProRenderersOptions } from '@maxid-open/vamis-pro/renderers'

// 自定义 Schema type：读取外层 pro-admin 会话身份，纯数据 props 之外还能拿到运行时能力
const ProUserBadge = defineComponent({
  name: 'ProUserBadge',
  inheritAttrs: false,
  props: { schema: { type: Object, required: true } },
  setup() {
    const ctx = useProSession()
    return () => h('div', { class: 'pro-user-badge' }, ctx?.session.identity.value?.name || '未登录')
  },
})

export function createProExtensionOptions(role: 'admin' | 'viewer'): RegisterProRenderersOptions {
  return {
    types: { 'pro-user-badge': ProUserBadge },
    wrap: {
      'pro-page': (base) =>
        defineComponent({
          inheritAttrs: false,
          props: { schema: { type: Object, required: true } },
          setup(props) {
            return () => h('div', { 'data-pro-page-wrap': 'yes' }, [h(base, { schema: props.schema })])
          },
        }),
    },
    hooks: {
      transformSchema(raw) {
        if (role === 'viewer' && Array.isArray(raw.pages)) {
          return { ...raw, pages: raw.pages.filter((p: { url?: string }) => p.url !== '/reports') }
        }
        return raw
      },
      beforeRouteChange(to) {
        if (role === 'viewer' && (to === '/reports' || to.startsWith('/reports?'))) return '/dashboard'
        return undefined
      },
    },
    wrapFetcher(next) {
      return (api, data) => {
        const req = typeof api === 'string' ? { method: 'get', url: api } : { ...api }
        return next({ ...req, headers: { ...(req.headers || {}), 'X-Trace-Source': 'pro-guide-extension' } } as typeof api, data)
      }
    },
  }
}
```

### 3.3 局部覆盖 `override` / `provideProExtensions` 与 `useProSession()`

当同页存在多个 Pro 子树、或只想在局部覆盖某个行为时，用 Vue 子树级的 `provideProExtensions`（局部 `hooks` 只覆盖同名函数，外层其它钩子保留；同一 `setup` 内多次调用也会自动合并；`wrapFetcher` 多层叠加时请求阶段按「局部层 → 全局层 → 会话 fetcher」顺序执行、响应阶段反向返回），或用 `override` 替换内置组件。业务组件内部用 `useProSession()` 获取当前会话与 `logout()`：

```ts
import { defineComponent, h } from 'vue'
import { ProLoginRenderer, provideProExtensions, registerProRenderers, useProSession } from '@maxid-open/vamis-pro/renderers'

const CustomLoginCard = defineComponent({
  name: 'CustomLoginCard',
  inheritAttrs: false,
  props: { schema: { type: Object, required: true } },
  setup(props) {
    return () => h('div', { class: 'custom-login-card', 'data-custom-login': '' }, [h(ProLoginRenderer, { schema: props.schema })])
  },
})

// override 整体替换内置类型；这里给 pro-login 外面套一层自定义容器
registerProRenderers({ override: { 'pro-login': CustomLoginCard } })

// 作为任意父组件的 setup 使用：为其子树内所有 pro-* 渲染器提供局部 hooks
export function setupLocalProExtensions() {
  provideProExtensions({
    hooks: {
      beforeRouteChange(to) {
        return to === '/forbidden-zone' ? false : undefined
      },
    },
  })
  const ctx = useProSession()
  return () => h('div', { class: 'local-pro-scope' }, ctx ? 'in-session' : 'no-session')
}
```

- `useProSession()` 返回 `{ session, logout, runtime, mustChangePassword? }` 或 `null`：在 `pro-admin` 内返回非空，`await logout()` 会先调用后端登出回调（若配置了 `logoutUrl`）再清理本地会话并跳回默认登录入口。
- `useProAccess()`（从 `@maxid-open/vamis-pro/renderers` 导入）返回 `ProAccessContext | null`：`{ subject, ready, setSubject(next), refresh() }`，在 `pro-admin` 开启 `access` 时由壳 `provide`。`subject` 为当前权限主体（`roles`/`codes`/`permissionRevision`/`attrs`），`setSubject` 会同步刷新数据链里的 `accessSubject`、按 `userId + permissionRevision` 更新缓存分区并触发菜单/节点重算，`refresh()` 重新请求 `subjectApi`。
- `useProProgress()`（同样从 `/renderers` 导入）返回 `ProProgressContext | null`：`{ start(), doneAll() }`，壳开启 `progressBar` 时宿主可手动登记一个进度任务并拿到幂等 `done` 释放函数。
- `provideProAdminHost` 除 `onSessionContext` 外还提供 `onAccessContext(ctx)` 与 `onProgressContext(ctx)` 两个只读回调，供外层宿主（如演示控制条）拿到与 `useProAccess()` / `useProProgress()` 相同的上下文句柄。
- **宿主已有会话/路由体系时的适配 `provideProAdminHost(adapter)`**：如果你的应用外层已经用 `vue-router` 维护子路径与自定义会话（例如文档站 `/pro/demo` 需要保留首登改密拦截、角色请求参数注入等宿主逻辑），在 `pro-admin` 外层组件调用 `provideProAdminHost({ session, guard, location, watchRouteChange, updateLocation, logout })`（或在路由环境写在 `VamisRoot` 的 `env` 中由 `pro-admin` 自动继承），`pro-admin` 就会复用这套宿主会话与路由桥，不再另建 History 桥。纯独立后台无需使用此 API。
- **纯 HTML（无 ESM）扩展**：通过 `pro-renderers.js` 挂载到全局的 `vamis.registerProRenderers({ hooks, env, wrapFetcher, types })` 同样可以注入钩子与 `actionHandlers`，并且**同步调用即可**——它在 `sdk.js` 就绪前会自动排队，按调用顺序在类型注册后、`vamis.embed` 渲染前依次执行，无需包在 `vamis-sdk-ready` 事件里。

### SDK 操作（`operations`）

SDK 已经封装调用时，页面写 `operation`，不要再写 `url`。通过 `registerProRenderers({ env: { operations } })` 在启动时登记完整操作名：

```ts
import { registerProRenderers } from '@maxid-open/vamis-pro/renderers'

registerProRenderers({
  env: {
    operations: {
      'orders.list': async (data, { signal }) => {
        const page = await sdk.orders.list(data, { signal })
        return { status: 0, data: page }
      },
    },
  },
})
// 页面 CRUD 写 api: { operation: 'orders.list' } 即可
```

未登记的操作、空操作名、或同时带 `url` 都会失败，不会改走 HTTP。`pro-admin` 内部组装子树 `env` 时会把 `operations` 合并后传给 `SchemaRenderer`，所有页面共享同一份操作注册表。

登录、会话和布局的字段见[配置说明](/pro/configuration)。能力是否已支持，以包根 `PRO_CAPABILITY_MANIFEST` 为准。

## 4. 内置会话与登录策略（纯 JSON 配置 + JS 扩展点）

子路径挂载、首登强制改密、「记住账号」这三项企业后台通用能力已经内聚在 `pro-admin` / `pro-login` 里。业务端优先用纯 JSON 配置开启，无需写拦截器、路由守卫或 DOM 查询脚本；特殊后端模型再通过 JS `hooks` / 存储适配器覆盖。

### 4.1 `basePath`：挂载在已有应用的子路径下

当后台挂在站点子路径（如 `/admin/*`）时，在 `pro-admin` 上声明 `basePath: '/admin'` 即可，`pages[].url`、`home`、`loginRoutes` 仍写**内部路径**（`/dashboard`、`/login`），不需要在 Schema 里拼 `/admin`：

```json
{
  "type": "pro-admin",
  "basePath": "/admin",
  "home": "/dashboard",
  "loginRoutes": ["/login"],
  "schemaUrl": "/api/bootstrap/schema"
}
```

- **内层坐标**：`pro-admin` 给内部 `App` 的 `env.location` 自动剥掉 `/admin` 前缀（如浏览器在 `/admin/orders` 时内层看到的是 `/orders`，与 `pages[].url` 一致）；内部跳转 `/orders` 会自动补成外层 `/admin/orders` 再写入 History。已带 `/admin` 前缀的地址不会重复叠加，外部 `http(s)://` 链接原样放行。
- **会话坐标**：`createAppSession` 内部拿到的始终是**带 `/admin` 的完整路径**，因此它的 `safeTarget` 安全白名单、`?redirect=` 原目标回跳与登录页白名单照常工作；地址栏不会留下 `#/`。
- **宿主已有路由桥**：若外层 `VamisRoot` 的 `env`（或 `provideProAdminHost`）已经提供 `location` 与 `watchRouteChange`（如宿主自己的 `vue-router`），`pro-admin` 自动复用这层桥并在出入口换算前缀；未提供时自动用内置 History API 桥，独立 HTML / SDK 页面同样开箱可用。

### 4.2 `mustChangePassword`：首登强制改密

后端在**登录成功响应的 `data` 内**返回布尔标记（如 `{ token: '...', role: 'admin', name: '张三', mustChangePassword: true }`），`pro-admin` 据此自动进入强制改密流程：

```json
{
  "type": "pro-admin",
  "schemaUrl": "/api/bootstrap/schema",
  "mustChangePassword": {
    "field": "mustChangePassword",
    "url": "/change-password"
  }
}
```

| 配置项 | 说明 |
| --- | --- |
| `field` | 登录响应中表示需要改密的字段路径（支持点路径如 `user.mustChange`），默认 `'mustChangePassword'`；后端叫 `firstLogin` 就配 `'firstLogin'` |
| `url` | 强制改密页的内部路由地址（**须存在于接口下发的 `pages` 中**，建议该路由设 `bare: true, visible: false`），默认 `'/change-password'` |
| `endpoints` | 改密提交接口白名单（`url` 或 `operation`，不带 query）；缺省自动扫描 `url` 对应页面里的表单 `api`/`operation` |
| `storageKey` | `sessionStorage` 待改密标记键名，默认 `${会话 storageKey}:must-change-password`；标记随会话隔离 |
| `persist` | 是否持久化到 `sessionStorage`（默认 `true`），开启后**硬刷新仍会被守卫拦在改密页** |
| `strict` | 非待改密用户访问 `url` 时是否强制跳回 `home`（默认 `false`，允许用户主动进改密页自助改密） |

行为闭环：登录响应标记为 `true` → 写入待改密标记并 `replace` 到 `url`（自动带上安全的 `?redirect=` 原目标参数，外站 `https://...`、`//...` 等开放跳转目标会被拒绝并回退 `home`）；改密接口返回协议成功 → 自动清除标记并跳回 `redirect` 原目标或 `home`。标记为 `false` 的登录响应会自动清掉陈旧待改密标记。若改密流程是「改密后强制登出重登」，可在 Schema 表单成功动作或 `hooks.mustChangePassword` 的 `kind: 'password'` 分支里自行处理跳转。

### 4.3 `rememberAccount`：记住账号（绝不存密码）

在 `pro-admin` 上配一次作为**壳级默认**，或在单个 `pro-login` 上配 `rememberAccount` 覆盖该页：

```json
{
  "type": "pro-admin",
  "schemaUrl": "/api/bootstrap/schema",
  "rememberAccount": {
    "fields": ["username"],
    "storageKey": "acme-remember-account",
    "autoCheckbox": true,
    "storage": "localStorage"
  }
}
```

| 配置项 | 说明 |
| --- | --- |
| `fields` | 允许记忆的账号字段白名单；缺省自动识别表单内出现的 `username` / `phone` / `email` / `account` / `mobile`。**只有列出的账号字段会被持久化，密码字段永不进入映射或存储** |
| `checkbox` | 勾选框内部字段名；缺省依次取 `remember.name`、`formFieldNames.remember`、`'rememberMe'` |
| `storageKey` | 存储键名，默认 `vamis-pro-remember-account`（有 `basePath` 时自动带前缀隔离） |
| `autoCheckbox` | 表单里没有对应勾选框时是否自动在提交按钮前补一个标准勾选框（默认 `true`，文案走词包键 `Pro.login.remember`；设 `false` 则不自动补） |
| `storage` | `'localStorage'`（默认）或 `'sessionStorage'` |

与外观字段 `remember: { show: true }` 的关系：`remember` 只控制预置表单里勾选框**长什么样**（名称、默认勾选、文案），`rememberAccount` 才负责**持久化与回填**逻辑。实现完全走数据与动作契约：回填值直接写进对应登录表单的 `form.data` 初值（多步切步表单、不同登录方式的字段互不串值）；保存挂在表单 `onEvent.submit`（校验与接口成功后才触发）通过实例级 `invoke` `actionHandlers` 完成，并保留用户已有的 `onEvent` 动作链——**全程没有 `document.querySelector`，不会把密码写进存储**。只给打到 `loginEndpoints` 白名单接口的表单挂载保存逻辑，多步验证第一步的本地切步表单不会误存。

### 4.4 上述策略的 JS 扩展点

所有函数型扩展都通过 `registerProRenderers(options)` 或组件树内 `provideProExtensions(options)` 注入（子树 `provide` 会与外层及全局配置合并），绝不写进接口下发的 JSON：

| 扩展点 | 作用 |
| --- | --- |
| `hooks.mustChangePassword(payload, ctx)` | 接管改密判定。`ctx.kind` 为 `'login'` 时返回 `true`/`false` 决定是否需要改密，为 `'password'` 时返回 `true`/`false` 决定本次响应是否算改密完成；返回 `undefined` 回退内置字段/白名单规则 |
| `hooks.onMustChangePasswordChange(pending, ctx)` | 待改密状态每次变化时通知（埋点、外层徽标提示等） |
| `rememberAccount: { load?, save? }` | 记住账号存储适配器（可只覆盖其中一个方法，另一个仍走默认浏览器 storage）：`load(storageKey)` 同步返回已存键值对象或 `null`；`save(storageKey, valuesOrNull)` 写入或清除（`values` 只含账号字段，`null` 表示未勾选需清除） |
| `hooks.onRememberAccountChange(values, ctx)` | 记住账号写入后回调；`values` 为实际保存的账号字段或 `null`（已清除） |
| `useProSession().mustChangePassword` | 在自定义子组件中读取 `{ pending(), clear() }`（未开启 `mustChangePassword` 时为 `undefined`） |
| `provideProAdminHost({ onSessionContext })` | 外层宿主只读复用 `pro-admin` 建好的 `{ session, logout, runtime, mustChangePassword }` 上下文（同步回调一次），方便外层工具栏调登出、读身份，**不需要外层再 `createAppSession`** |

下面这份工厂返回的选项可以直接传给 `registerProRenderers()`（或拆成 `ProExtensionOptions` 传给 `provideProExtensions()`），全部来自纯 JS 对象：

```ts
import type { RegisterProRenderersOptions } from '@maxid-open/vamis-pro/renderers'

export function createProPolicyExtensions(storageLike: {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}): RegisterProRenderersOptions {
  const auditLog: string[] = []
  return {
    rememberAccount: {
      load: (key) => {
        try {
          const raw = storageLike.getItem(key)
          return raw ? (JSON.parse(raw) as Record<string, unknown>) : null
        } catch {
          return null
        }
      },
      save: (key, values) => {
        if (values && Object.keys(values).length) storageLike.setItem(key, JSON.stringify(values))
        else storageLike.removeItem(key)
      },
    },
    hooks: {
      // 后端用 userState 枚举代替默认布尔字段时这样覆盖；返回 undefined 则回退 JSON 里 mustChangePassword.field
      mustChangePassword: (payload, ctx) => {
        if (ctx.kind !== 'login' || !payload || typeof payload !== 'object') return undefined
        const state = (payload as Record<string, unknown>).userState
        return state === 'INITIAL_PASSWORD' ? true : state === 'ACTIVE' ? false : undefined
      },
      onMustChangePasswordChange: (pending) => {
        auditLog.push(`must-change:${pending ? 'pending' : 'clear'}`)
      },
      onRememberAccountChange: (values) => {
        auditLog.push(`remember:${values ? Object.keys(values).join(',') : 'cleared'}`)
      },
    },
  }
}
```

### 4.5 壳动作 `proReloadMenus` / `proLogout`、顶栏登出与登录预填

`pro-admin` 在子树 `env.actionHandlers` 中内聚注册了两个壳动作，接口下发的纯 JSON 直接写 `actionType` 即可调用（无需 `invoke` handler，也无需 `env` 胶水）：

| `actionType` | 导出的常量（`@maxid-open/vamis-pro` 与 `@maxid-open/vamis-pro/renderers` 均导出） | 行为 |
| --- | --- | --- |
| `proReloadMenus` | `PRO_RELOAD_MENUS_ACTION` | 原地重拉菜单（有 `menuApi` 拉 `menuApi`，否则有 `schemaUrl` 重拉远端壳配置）与 `access.subjectApi` 权限主体，完成后刷新内层路由位置；适合角色授权保存后 `onEvent.submitSucc` 动作链里原地刷新左侧菜单 |
| `proLogout` | `PRO_LOGOUT_ACTION` | 走与 `useProSession().logout()` 相同的登出流程：调用 `logoutUrl`（POST，带 Bearer）→ 清本地会话 → 跳回默认登录入口（`loginRoutes[0]`，自动拼 `basePath`）；后端登出请求失败/不可达也会继续清本地会话 |

**顶栏用户下拉完全由通用 `header` 插槽自组**（包内不写死用户菜单项），例如：

```json
{
  "header": [
    {
      "type": "dropdown-button",
      "label": "系统管理员（admin）",
      "align": "right",
      "level": "link",
      "buttons": [
        { "type": "button", "label": "个人中心", "actionType": "link", "url": "/profile" },
        { "type": "button", "label": "退出登录", "level": "danger", "actionType": "proLogout" }
      ]
    }
  ]
}
```

注意两点：

1. **`logoutUrl` 必须写在外层挂载的 `pro-admin` 节点上**（即传给 `VamisRoot` / `vamis.embed` 的 `schema`）：`createAdminRuntime` 在 `setup` 初始化会话时只读 `props.schema.logoutUrl`，`schemaUrl` 远端返回 JSON 里的 `logoutUrl` 不会传进运行时初始化。远端 JSON 适合下发 `pages` 与外观插槽。宿主已有自己的登出实现时，可通过 `provideProAdminHost({ logout })` 注入，此时 `proLogout` 与 `useProSession().logout()` 都会优先调用宿主的 `logout`。
2. **登录页预填默认值是标准 Form 初值能力**：`pro-login` 的 `panel` 插槽表单可以在 `form.data` 里写初始值，方便演示与测试一键登录。`createCredentialForm` 返回的就是普通 `form` Schema，拿到后直接赋 `data` 即可（`panel`/`body` 插槽与 `mode` 互斥，不要同时传）：

```ts
import { createCredentialForm } from '@maxid-open/vamis-pro'

const form = createCredentialForm(
  { remember: { show: true } },
  { mode: 'password', submit: { url: '/api/auth/login' } },
)
// 仅演示/测试环境预填；生产环境不要预填密码，也不要把密码写进 rememberAccount 持久化
form.data = { username: 'admin', password: 'demo-admin-pwd', agreement: true }
// 作为 pro-login 的 panel 使用：{ type: 'pro-login', variant: 'center', panel: form }
```

`rememberAccount` 始终只按账号字段白名单持久化，绝不保存 `password`。当前两个演示站都已默认填好 `admin` / `demo-admin-pwd`（`/pro/demo` 同时预勾协议）可直接点登录，点右上角账号菜单「退出登录」即可验证完整退出闭环。

## 5. 下一步

- 想先看页面长什么样，可直接[打开全站示例](/pro/demo)。演示站前端目录 `playground/src/pro/` 只写 `type: 'pro-admin'` + `schemaUrl` 与演示测试台 UI；菜单、业务页与登录页 JSON 全部由后端目录 `playground/src/pro/server/` 的 `GET /api/pro-mock/bootstrap` 下发（本地改样式通过 `hooks.transformSchema` 叠加）。`/pro/demo` 的左侧菜单与「菜单权限」分配树同源（由同一份 `pages` 在后端投影权限码），统一由 `pro-admin` 内聚 `ProAccess` 驱动菜单显隐、URL 直达 403 与保存后 `proReloadMenus` 原地刷新，按生产级 RBAC 对待而非纯静态演示。两个 Pro 示例站（`/pro/demo` 与 `/pro/scene-demo`）都已开启 `schemaViewer`：业务页点顶栏「查看 Schema」、登录等 `bare` 页点右下角浮动「查看 Schema」，即可查看当前页 / 应用壳的 YAML/JSON Schema 并复制或下载（配置说明见[当前页 Schema 查看器](/pro/configuration) §1.2）。
- 想看「壳接口 → 菜单接口 → 页面 Schema 接口」三段式异步加载、后端图标映射、进入项目上下文后的场景转场侧栏与异步接口鉴权，请打开[异步菜单与场景转场示例](/pro/scene-demo)并阅读[异步菜单与场景转场](/pro/menu-transition)指南（其顶栏与登录页同样支持查看当前页 Schema）。
- 需要配置后台布局与资源页，请阅读[配置说明](/pro/configuration)。
- 后端返回结构不是默认 `{ status: 0, data }` 时，请看[企业协议接入](/pro/protocol-integration)。
- 登录方式、多步骤认证与密码加密见[认证模板与密码保护](/pro/auth-templates)。

[返回 Pro 宣传页](/pro)
