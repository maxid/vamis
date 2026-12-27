# 企业后端协议接入

Vamis 默认 HTTP 信封是 `{ status: 0, msg, data }`，但企业后端常见 `code`/`errNo` 成功码、自定义消息与数据字段、401 刷新令牌重放等协议。通用方案是在宿主 `env.fetcher` 注入 `createProtocolFetcher` 生成的适配 fetcher，不需要修改任何页面 Schema。

## 1. 使用 createProtocolFetcher

该函数从 `@maxid-open/vamis-core` 导出（`API-01` 协议适配层），只处理 HTTP 与信封解析，不绑定任何特定厂商：

```ts
import { createProtocolFetcher } from '@maxid-open/vamis-core'

let accessToken = 'token-initial'

export const protocolFetcher = createProtocolFetcher({
  defaultService: {
    format: 'code-msg-data',
    codeField: 'code',
    successCode: 'OK',
    msgField: 'msg',
    dataField: 'data',
  },
  headers: () => ({ Authorization: `Bearer ${accessToken}` }),
  refreshSession: async () => {
    // 调用宿主自己的刷新令牌接口并更新 accessToken；成功返回 true
    accessToken = 'token-refreshed'
    return true
  },
  messages: {
    timeout: '请求超时，请稍后重试',
    httpError: '服务异常（HTTP {status}）',
  },
})
```

把它传给运行环境的 `env.fetcher`（如 `vamis.embed(el, schema, undefined, { fetcher: protocolFetcher })` 或 `VamisRoot` 的 `env`）即可生效。关键规则：

- **严格区分成功码类型**：`successCode: 'OK'` 是字符串，`successCode: 0` 是数字，后端返回类型不一致会被判为协议不匹配，不会宽松相等放过。
- **非 GET/HEAD 写请求永不自动重放**：`refreshSession` 成功后只对可安全重放的请求自动重发；写操作遇到 401 交由上层处理，避免重复提交订单或重复扣款。
- **多服务隔离**：不同微服务信封不同时，用 `services` + `resolveService`（或 `api.service` 字段）分别配置，不要把多套判断写进模板。
- **HTML 错误页与空响应识别**：反向代理返回 200 但正文是 HTML 时会识别为 `unexpected_html`，不会被误当作业务成功。

## 2. 请求/响应拦截器与宿主路由

除协议信封外，常用扩展点还有：

- **请求拦截器**：实例级 `env.apiRequestInterceptors`（数组，按序执行，返回新的 `api` 对象）与全局 `addApiRequestAdaptor`（返回注销函数）。典型用途是在拷贝上给指定字段加密、附加追踪头，不污染页面表单数据。
- **响应拦截器**：支持 `raw` 阶段（拿到 `fetcher` 原始结果时，先全局后实例）与 `normalized` 阶段（标准化后），用于剥离外层网关包装或补充业务字段。
- **与文档站路由共存**：把 Pro 页面嵌入已有 `vue-router` 应用时，向 `App` 的 `env` 传入 `location`、`watchRouteChange(fn)`（返回注销函数）与 `updateLocation(to, replace)`，内部多页路由就跟随宿主地址栏同步，不需要另开 window hash 路由器。

## 3. HTTP 代理与 SDK 操作

页面继续写相对路径，例如 `api: '/api/orders'`。开发代理与生产网关使用同一前缀，示例见[接入指南](/pro/getting-started)。`createProtocolFetcher` 只替换传输和信封，不改页面上的路径。

已经封装好的 SDK 用 `operation` 调用，不要同时写 `url`：

```ts
api: { operation: 'orders.list', data: { page: '${page}' } }
```

`env.operations['orders.list']` 在宿主闭包里调用 SDK，并返回 `{ status, msg, data }`。core 会转发 `AbortSignal`。未登记、操作名为空、或与 `url` 同时出现时请求失败，不会退回网络。

相关说明：[打开全站示例](/pro/demo) · [认证模板与密码保护](/pro/auth-templates) · [配置说明](/pro/configuration) · [返回接入指南](/pro/getting-started) · [返回 Pro 宣传页](/pro)
