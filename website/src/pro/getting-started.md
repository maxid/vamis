# Vamis Pro 接入指南

Vamis Pro 的定位是**预置企业后台 Schema 模板与纯函数组装层**：用普通 JSON Schema 组合多页后台骨架、登录与认证面板、资源管理页，业务页面交给标准 Vamis 运行时渲染。它不是一个独立的黑盒运行时。

## 1. 包边界与当前交付形态（重要）

- `@maxid-open/vamis-pro` 当前是仓库内的 **`private: true` 内部工作区包，尚未公开发布到 npm**。公开 npm 安装属于后续 Pro-04 路线规划，不能在对外项目中直接 `npm install @maxid-open/vamis-pro`。
- **包根纯生成、运行端只消费 JSON**：包根 `createAdminApp` 等函数只负责在 Mock API、后端接口或构建脚本里生成普通 Schema JSON（纯数据、无函数、无随机 ID）。浏览器运行页面拿到的是接口下发的 JSON，**不需要导入 `@maxid-open/vamis-pro` 包根生成器**，用 `VamisRoot` 或 SDK `vamis.embed` 都能直接渲染。
- **运行时组装胶水已沉淀到 `vamis-pro/runtime`**：`@maxid-open/vamis-pro/runtime` 子路径提供 `createAdminRuntime`，把会话 token 存储与恢复、同源 History 路由桥、认证 `fetcher`（自动把当前会话 token 以 `Authorization: Bearer` 发到业务请求、登录成功捕获跳转、401 过期回登录）、Pro 词包注册和挂载前守卫一次装好，宿主不必手写路由桥与拦截器胶水。它不依赖 Vue 组件写法，产出的 `env` 同时兼容 `VamisRoot` 和 `vamis.embed`。
- **通用运行时底座**：UI 渲染器来自 `@maxid-open/vamis`，样式与主题 token 来自 `@maxid-open/vamis-ui`，核心协议与动作引擎来自 `@maxid-open/vamis-core`。

## 2. 起步工程（Schema 走 Mock API 下发）

接入分两侧：**Mock API / 服务端**用 `createAdminApp` 生成 Schema 并作为接口 JSON 下发；**浏览器端**用 `createAdminRuntime` 拉取这份 JSON 并挂载。这样跑通就证明下发的是可独立渲染的真 JSON Schema，而不是前端本地共享的内存对象。

样式只引入一份：Vue 工程引 `@maxid-open/vamis-pro/styles.css`（内含 `vamis-ui` 基底与 Pro 登录皮肤）。纯 HTML 用 JS SDK 时，跑 Pro 后台页引 SDK 预编译的 **`pro.css`**（构建脚本直接编译 `vamis-pro/styles.css` 得到的完整超集，Pro 皮肤源码只维护在 `vamis-pro/styles.css` 一处，不放进公共 `vamis-ui`）；只跑普通组件页时仍引基础 `sdk.css`。

### 2.1 Mock API（服务端 / 开发期模拟接口）

下面这份 `handleBootstrapApi` 提供三个接口：`GET /api/bootstrap/schema` 下发 `createAdminApp` 生成的整包纯 JSON Schema，`POST /api/auth/login` 校验演示账号发 token，`GET /api/orders` 校验 `Authorization` 头后返回订单列表。它可以挂在任何 Vite `configureServer` 中间件、MSW 或后端 Mock 路由里。

```js
// mock/bootstrap-api.mjs：只在 Mock 服务端运行，不进浏览器运行包
import { createAdminApp } from '@maxid-open/vamis-pro'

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
    const schema = createAdminApp({
      brandName: '订单中心',
      layout: 'side',
      collapsibleSidebar: true,
      pages: [
        {
          label: '登录',
          url: '/login',
          schema: {
            mode: 'password',
            api: '/api/auth/login',
            labels: { username: '账号', password: '密码', submitPassword: '登录' },
          },
        },
        { label: '工作台', url: '/dashboard', schema: { layout: 'page', title: '工作台', body: '从这里进入业务页' } },
        {
          label: '订单',
          url: '/orders',
          schema: {
            layout: 'list',
            title: '订单',
            body: { type: 'crud', api: '/api/orders', columns: [{ name: 'orderNo', label: '订单号' }] },
          },
        },
      ],
    })
    // 严格 JSON 序列化往返，保证经接口下发的是纯 JSON Schema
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

业务端只需要创建 runtime、拉 Schema、守卫、挂载四步（`createAdminRuntime` 默认已注册 Pro 词包 `proLocalePack`）：

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import { createAdminRuntime } from '@maxid-open/vamis-pro/runtime'
import '@maxid-open/vamis-pro/styles.css'

const runtime = createAdminRuntime({
  schemaUrl: '/api/bootstrap/schema',
  home: '/dashboard',
  loginRoutes: ['/login'],
  loginEndpoints: ['/api/auth/login'],
})

const schema = await runtime.loadSchema()
runtime.guard() // 挂载前先守卫，未登录首屏直接以登录页地址启动，不会先闪后台页

const app = createApp(VamisRoot, { schema, env: runtime.env }).use(createPinia())
app.mount('#app')
```

退出登录调 `await runtime.logout()`；读取当前身份用 `runtime.session.identity.value`。`createAdminRuntime` 的其它选项：`basePath`（子路径前缀）、`loginRoutes`（多登录页路由）、`loginEndpoints`（多登录接口）、`logoutUrl`（登出接口地址）、`protocol`（后端协议信封，见[企业协议接入](/pro/protocol-integration)）、`env`（追加 `actionHandlers` / `operations` 等自定义字段）、`storage` / `storageKey`（会话持久化位置）。

若应用已有 `vue-router` 或运行在既有站点的子路径前缀下（例如 `/pro/demo/...` 映射到内部 App 的 `/...`），可以不用默认 History 桥，自行传入宿主路由实现的 `env.location` / `watchRouteChange` / `updateLocation`（演示站 `ProDemoView` 就是这种场景）。旧的两参数调用 `createAdminApp(brandName, pages)` 仍可用，但不输出整屏后台壳。页面已经写了 `type` 时，`mode` 仍按该渲染器解释，例如 `form.mode: 'horizontal'`。

展示文案写成字符串：可以是字面量，也可以是词包 key（例如 `Pro.login.username`）。未写时，生成器写入默认 key；`createAdminRuntime` 默认注册的 `proLocalePack` 会按当前 `locale` 匹配 `Pro.*` key。字段名、路由和提交原值保持不变，业务词包通过 `localePacks` 选项传入即可。

### 2.3 用 JS SDK（`vamis.embed`）挂载

同一个 `createAdminRuntime` 产出的 `runtime.env` 也能直接传给 SDK 的 `vamis.embed`。浏览器端同样只从 Mock API 拉纯 JSON Schema，不 import `vamis-pro` 包根。

SDK 外链产物：`pro.css` 和 `sdk.js`（`pnpm --filter @maxid-open/vamis-sdk build` 产出在 `packages/vamis-sdk/dist/`；`pro.css` 由 SDK 构建脚本编译 `@maxid-open/vamis-pro/styles.css` 生成，是纯 `<link>` 场景下包含完整 Pro 登录皮肤与工具类的样式文件）。页面骨架：

```html
<link rel="stylesheet" href="./pro.css" />
<div id="app"></div>
<script src="./sdk.js"></script>
<script type="module" src="./app.js"></script>
```

`./app.js` 完整内容（`import` 由 Vite 或 import map 解析到 `@maxid-open/vamis-pro/runtime`，全局 `vamis` 来自 `sdk.js`）：

```js
import { createAdminRuntime } from '@maxid-open/vamis-pro/runtime'

const runtime = createAdminRuntime({
  schemaUrl: '/api/bootstrap/schema',
  home: '/dashboard',
  loginRoutes: ['/login'],
  loginEndpoints: ['/api/auth/login'],
})

const schema = await runtime.loadSchema()
runtime.guard()

const scoped = vamis.embed('#app', schema, {}, runtime.env)
// 退出登录：await runtime.logout()（scoped.unmount() 只卸载视图，不清会话）
```

注意：`sdk.js` 是异步加载真实运行时的 classic loader，直接调 `vamis.embed` 有同步代理会排队执行（上面写法可直接用）；若要在内联 `<script>` 里同步调用 `vamis.createThemeChrome()` 等有返回值的全局方法，放进 `window.addEventListener('vamis-sdk-ready', ...)` 回调里再调。如果连 `app.js` 的 `import` 都不想经过模块解析，也可以不用 `/runtime` 子路径，直接在 `vamis.embed` 第 4 参传 `{ fetcher }` 走默认 hash 路由（`#/login`、`#/dashboard`），但需要自行维护 token 与登录跳转。

本文档的 **Mock API 代码块、Vue `VamisRoot` 代码块、SDK `app.js` 代码块** 三段由 `packages/vamis-sdk/__tests__/pro-getting-started-doc-ui.test.ts` 直接从 Markdown 提取原样串联执行（前端代码发出的 schema / 登录 / 订单请求由文档里的 Mock API 函数真实处理并返回 HTTP Response），验收未登录守卫、接口 Schema 加载、登录跳回 `redirect`、刷新会话保持与退出闭环。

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

### SDK 操作

SDK 已经封装调用时，页面写 `operation`，不要再写 `url`。宿主在启动时登记完整操作名：

```ts
const schema = createAdminApp({
  brandName: '订单中心',
  pages: [
    {
      label: '订单',
      url: '/orders',
      schema: {
        layout: 'list',
        body: { type: 'crud', api: { operation: 'orders.list' }, columns: [{ name: 'orderNo', label: '订单号' }] },
      },
    },
  ],
})

env.operations = {
  'orders.list': async (data, { signal }) => {
    const page = await sdk.orders.list(data, { signal })
    return { status: 0, data: page }
  },
}
```

未登记的操作、空操作名、或同时带 `url` 都会失败，不会改走 HTTP。

登录、会话和布局的字段见[配置说明](/pro/configuration)。能力是否已支持，以包根 `PRO_CAPABILITY_MANIFEST` 为准。

## 3. 下一步

- 想先看页面长什么样，可直接[打开全站示例](/pro/demo)。演示壳由 `createAdminApp` 生成，业务页走文档站 Mock `/api/pro-mock/`。
- 需要配置后台布局与资源页，请阅读[配置说明](/pro/configuration)。
- 后端返回结构不是默认 `{ status: 0, data }` 时，请看[企业协议接入](/pro/protocol-integration)。
- 登录方式、多步骤认证与密码加密见[认证模板与密码保护](/pro/auth-templates)。

[返回 Pro 宣传页](/pro)
