# Vamis Pro 接入指南

Vamis Pro 的定位是**预置企业后台 Schema 模板与纯函数组装层**：用普通 JSON Schema 组合多页后台骨架、登录与认证面板、资源管理页，业务页面交给标准 Vamis 运行时渲染。它不是一个独立的黑盒运行时。

## 1. 包边界与当前交付形态（重要）

- `@maxid-open/vamis-pro` 当前是仓库内的 **`private: true` 内部工作区包，尚未公开发布到 npm**。公开 npm 安装属于后续 Pro-04 路线规划，不能在对外项目中直接 `npm install @maxid-open/vamis-pro`。
- **运行端零 Pro 包依赖**：预置模板函数只负责在构建期或宿主初始化时生成普通 Schema JSON（纯数据、无函数、无随机 ID）。把 JSON 序列化后交给 `@maxid-open/vamis-core` 的 `VamisRoot` 或 `@maxid-open/vamis-sdk` 的 `embed`，运行页面本身完全不需要安装或导入 `vamis-pro`。
- **通用运行时底座**：UI 渲染器来自 `@maxid-open/vamis`，样式与主题 token 来自 `@maxid-open/vamis-ui`，核心协议与动作引擎来自 `@maxid-open/vamis-core`。

## 2. 起步工程

新工程只提交一份配置。`createAdminApp` 把页面 `mode` 和 `layout` 编译成普通 Schema。生成之后，运行端不再依赖 `@maxid-open/vamis-pro`。下面的步骤按仓库内工作区包书写；公开 npm 安装仍未开放。

依赖：`vue`、`pinia`、`@maxid-open/vamis`、`@maxid-open/vamis-core`、`@maxid-open/vamis-pro`。样式只引入一份：

```ts
import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { VamisRoot } from '@maxid-open/vamis'
import { createAppSession } from '@maxid-open/vamis-core'
import { createAdminApp } from '@maxid-open/vamis-pro'
import '@maxid-open/vamis-pro/styles.css'
```

`@maxid-open/vamis-pro/styles.css` 会引入 `@maxid-open/vamis-ui/styles.css`，并补登录壳与后台内容区规则。不要再复制一份渲染器皮肤。直接挂普通 Schema、不经过 Pro 起步时，仍引入 `@maxid-open/vamis-ui/styles.css` 或 SDK 的 `sdk.css`。

```ts
const schema = createAdminApp({
  brandName: '订单中心',
  mode: 'admin',
  layout: 'side',
  collapsibleSidebar: true,
  pages: [
    { label: '登录', url: '/login', schema: { mode: 'password', api: '/api/auth/login' } },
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

const session = createAppSession({
  home: '/dashboard',
  loginRoutes: ['/login'],
  loginEndpoints: ['/api/auth/login'],
  location: () => location.pathname + location.search,
  replace: (to) => history.replaceState(null, '', to),
  storage: sessionStorage,
})

createApp(VamisRoot, {
  schema,
  env: {
    fetcher: session.fetcher,
    apiResponseInterceptors: [session.capture],
  },
}).use(createPinia()).mount('#app')

session.guard()
```

旧的两参数调用 `createAdminApp(brandName, pages)` 仍可用，但不输出整屏后台壳。页面已经写了 `type` 时，`mode` 仍按该渲染器解释，例如 `form.mode: 'horizontal'`。

展示文案写成字符串：可以是字面量，也可以是词包 key（例如 `Pro.login.username`）。未写时，生成器写入默认 key。宿主加载语言资源文件并 `registerLocalePack` 后，运行时按当前 `locale` 匹配 key。字段名、路由和提交原值保持不变。

```ts
import { registerLocalePack } from '@maxid-open/vamis-core'
import { proLocalePack } from '@maxid-open/vamis-pro'

registerLocalePack(proLocalePack)
```

业务词包按同样方式放进自己的语言资源文件再注册。宿主字面量不经过词包，未命中的字符串保持原样。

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
