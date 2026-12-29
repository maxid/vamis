# 企业后端协议接入

Vamis 默认 HTTP 信封是 `{ status: 0, msg, data }`，但企业后端常见 `code: 2000000` 成功码、`message` 消息字段、`success: true` 布尔标记、`errno`/`errNo`、401 刷新令牌重放等协议。后端报文格式往往由既有平台统一规定，不应该为了适配前端低代码运行时专门改后端。

Vamis 提供两层**业务无关**的协议适配能力，按需求二选一或组合使用：

1. **声明式信封映射 `apiEnvelope`**（`ApiEnvelopeConfig`，纯 JSON，优先推荐）：只声明「成功码在哪个字段、什么值算成功、消息和数据在哪」，即可解开非标准响应，不写一行 fetcher 代码。
2. **`createProtocolFetcher` 协议 fetcher**（从 `@maxid-open/vamis-core` 导出）：处理 `apiEnvelope` 覆盖不到的复杂会话协议，如 401 后刷新令牌并仅对安全读请求自动重放、多微服务不同信封并存、反向代理返回 HTML 错误页识别等。

## 1. 声明式信封映射 `apiEnvelope`

`ApiEnvelopeConfig` 类型从 `@maxid-open/vamis-core` 导出（`packages/vamis-core/src/types.ts`），可在三个层级配置：

| 层级 | 写法 | 作用范围与优先级 |
| --- | --- | --- |
| 单个接口 | `api: { url: '/api/orders', envelope: { ... } }`（`ApiObject.envelope`） | 仅作用于该接口的响应报文解包；在 `requestApi` 内**优先级高于** `env.apiEnvelope`，且不依赖 `adaptor` 函数 |
| 实例环境 | `env.apiEnvelope = { ... }`（`RendererEnv.apiEnvelope`） | 当前环境内所有走 `requestApi`、未单独写 `api.envelope` 且未使用 `mockResponse` 的请求 |
| Pro 壳级 | `pro-admin` 节点上写 `apiEnvelope: { ... }` | 整个 `pro-admin` 子树统一信封（默认会话模式与宿主会话模式的分工见 §1.3） |

执行顺序：`requestApi` 先执行响应 `adaptor`（若配置），再把 `adaptor` 的输出交给 `normalizePayload(adapted, envelope)` 做信封解包；因此 `envelope` 作用在 `adaptor` 之后的对象上。

### 1.1 字段说明（`ApiEnvelopeConfig`）

所有字段路径（`codeField`、`successField`、`msgField`、`dataField`）都支持**点路径**（如 `'body.code'`、`'result.items'`）：先按完整键名精确匹配（兼容字段名本身带点的情况），找不到再按 `.` 逐段下钻。

| 字段 | 类型 / 默认值 | 说明 |
| --- | --- | --- |
| `codeField` | `string`，默认 `'status'` | 业务状态码字段路径。**配置 `codeField` 或 `successCode` 任一即启用业务码判定**；启用了业务码判定但没配 `successCode` 时，期望成功码默认 `0` |
| `successCode` | `string \| number \| Array<string \| number>` | 视为成功的业务码（单值或多值数组）。字符串/数字按 `String(...)` 等价匹配（如数字 `2000000` 与字符串 `'2000000'` 等价，`'0'` 与 `0` 等价）；只要有一侧是布尔值则严格 `===` 比较；字符串区分大小写（`'OK'` 不等于 `'ok'`） |
| `successField` | `string`，默认 `'success'` | 成功标记字段路径。**配置 `successField` 或 `successValue` 任一即启用成功标记判定** |
| `successValue` | `boolean \| string \| number`，默认 `true` | `successField` 的期望值（同样按上述标量规则匹配，如 `1` 与 `'1'` 等价，而 `'true'` 与布尔 `true` 不等价） |
| `msgField` | `string` | 消息字段路径；未配时依次回退读取 `body.msg`、`body.message` |
| `dataField` | `string`，默认 `'data'` | 业务数据字段路径；设为**空字符串 `''`** 表示整个响应体就是业务数据（适用于后端直接返回数组或裸对象的接口） |

判定与归一化规则（`normalizeEnvelopePayload`）：

- **组合关系**：业务码规则与成功标记规则同时启用时取 **AND**（两者都通过才算成功）；若两者都未启用，则回退看 `body.status`（是数字时 `status === 0` 算成功，否则视为成功）。
- **成功结果**：归一化为 `{ status: 0, msg, data, ok: true }`，上层 `Form` / `CRUD` / `Service` 拿到的 `result.data` 就是映射后的 `dataField` 内容。
- **失败结果**：归一化为 `ok: false`、`status` 取业务码数值（非数字、或数值为 `0`/`200` 时取 `1`，避免把 HTTP 成功语义误判成请求成功）、`msg` 取映射后的消息文案，并保留映射后的 `data`。页面按标准 Vamis 错误流程弹出提示，无需改组件。
- 当响应体不是普通对象（如直接返回数组或原始值）且配置了 `envelope` 时，`normalizePayload` 直接视为成功并返回 `{ status: 0, ok: true, data: raw }`。

```json
{
  "api": {
    "url": "/api/orders",
    "method": "get",
    "envelope": {
      "codeField": "code",
      "successCode": [0, "OK"],
      "msgField": "message",
      "dataField": "result"
    }
  }
}
```

### 1.2 在宿主 `env` 上使用 `apiEnvelope`

不用 `pro-admin`、直接用 `VamisRoot` 或 `vamis.embed` 挂载普通页面时，把 `apiEnvelope` 放进 `env` 即可让全树 `requestApi` 生效（例如后端返回 `{ errNo: 0, errMsg: 'ok', payload: [...] }`）：

```ts
import { createDefaultEnv } from '@maxid-open/vamis-core'

export function createEnvelopeEnv() {
  return createDefaultEnv({
    apiEnvelope: {
      codeField: 'errNo',
      successCode: 0,
      msgField: 'errMsg',
      dataField: 'payload',
    },
  })
}

// 传给 VamisRoot 的 :env 或 vamis.embed(el, schema, data, createEnvelopeEnv()) 即可
```

### 1.3 在 `pro-admin` 上配置 `apiEnvelope`（单次解包，不重复解包）

`pro-admin` 的 `apiEnvelope` 会根据当前会话来源自动选择解包位置，**保证响应只被解开一次**：

1. **`pro-admin` 自管会话（默认模式，推荐）**：`pro-admin` 通过 `createAdminRuntime` → `createAppSession` 建立 `createProtocolFetcher` 协议会话，`session.fetcher` 在 `requestApi` 之前就已经完成信封解析并输出标准 `{ status: 0, msg, data }`。此时 `pro-admin` 用包根纯函数 `mergeEnvelopeIntoProtocol(apiEnvelope, schema.protocol)` 把 `apiEnvelope` 合并进协议层 `protocol.defaultService`，并**主动移除子树 `env.apiEnvelope`**，防止 `requestApi` 对已解包的 `{ status: 0, data }` 再做一次 `code` 字段判定。
   - 同名优先级：显式 `schema.protocol.defaultService` 里的字段**优先于**由 `apiEnvelope` 推导出的默认值（原有 `protocol` 配置零漂移）。
   - 边界细节：`mergeEnvelopeIntoProtocol` 把 `successCode` 数组映射到 `defaultService` 时**取第一个元素**（协议层 `successCode` 是单值）；`dataField: ''` 不会写入协议层 `dataField`。如果你的后端需要多成功码列表或裸报文作为 `data`，请在 `schema.protocol.defaultService` 里显式配置协议参数，或在非协议路径使用 `requestApi` 的 `apiEnvelope`。
   - 因此默认会话模式下，**只需要在壳级 `pro-admin` 上配一次 `apiEnvelope`**，`menuApi`、`access.subjectApi`、页面 CRUD/Form 接口就都会按该信封解包；不要在页面单个 `api` 上重复写 `api.envelope` 去解已经解过的包。
2. **宿主会话模式（外层通过 `provideProAdminHost({ session })` 传入已有 `session`）**：此时业务请求走宿主自己的 `fetcher`（通常返回未解包的原始响应体），`pro-admin` 会把 `schema.apiEnvelope` 写到子树 `childEnv.apiEnvelope`，由 `requestApi` 的 `normalizePayload` 统一解包（优先级与边界同 §1.1）。

注意 **`schemaUrl` 壳配置拉取本身不走 `apiEnvelope`**：`pro-admin` 拉 `schemaUrl` 时直接用浏览器 `fetch` 发 `GET`（带 `Accept: application/json` 与当前会话的 `Authorization: Bearer <token>`），拿到 JSON 后用默认规则 `defaultPickSchema` 提取壳配置对象，依次接受以下任一位置（「Schema 形态」指含字符串 `type` 字段或含 `pages` 数组的对象）：

1. 响应体本身即是壳配置（含 `pages` 数组）；
2. `body.data.schema`；
3. `body.data`；
4. `body.schema`。

因此 `{ code: 2000000, message: 'ok', success: true, data: { ...proAdmin字段 } }` 或 `data: { schema: {...} }` 这类包装都能被默认识别（`defaultPickSchema` 不校验 `code` 值，只看上述位置的结构）；若壳接口外层的包装字段名特殊（不在以上位置），需由服务端按上述结构输出，或在宿主 JS 侧用 `createAdminRuntime({ schemaUrl, pickSchema })` 自定义提取。`apiEnvelope` 作用于 `menuApi`、`access.subjectApi`、页面 `schemaApi` 与页面内业务接口请求。

### 1.4 什么时候还需要 `createProtocolFetcher`

| 需求 | 推荐方案 |
| --- | --- |
| 只是字段名 / 成功码 / 消息字段 / 数据字段不同（如 `code: 2000000`、`message`、`success`） | **`apiEnvelope`**（纯 JSON 声明，零 fetcher 胶水） |
| 401 后调刷新令牌接口换新 token，并**只对可安全重放的读请求自动重发**（写请求永不自动重放） | **`createProtocolFetcher`**（`refreshSession`） |
| 同一前端要同时访问多套不同信封的微服务（按 `api.service` 或 URL 规则分流） | **`createProtocolFetcher`**（`services` + `resolveService`） |
| 严格区分 `successCode: 'OK'`（字符串）与 `0`（数字），类型不同即判失败 | **`createProtocolFetcher`**（协议层 `successCode` 严格区分类型；`requestApi` `apiEnvelope` 对字符串/数字做等价匹配） |
| 反向代理返回 HTTP 200 但正文是 HTML 错误页时识别为 `unexpected_html`、定制超时/HTTP 错误文案 | **`createProtocolFetcher`**（`messages` / HTML 识别） |

两者也可以组合：`createProtocolFetcher` 负责传输、鉴权头与刷新令牌，`pro-admin` 的 `protocol.defaultService` 显式指定信封字段。

## 2. 使用 `createProtocolFetcher`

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

## 3. 请求/响应拦截器与宿主路由

除协议信封外，常用扩展点还有：

- **请求拦截器**：实例级 `env.apiRequestInterceptors`（数组，按序执行，返回新的 `api` 对象）与全局 `addApiRequestAdaptor`（返回注销函数）。典型用途是在拷贝上给指定字段加密、附加追踪头，不污染页面表单数据。
- **响应拦截器**：支持 `raw` 阶段（拿到 `fetcher` 原始结果时，先全局后实例）与 `normalized` 阶段（标准化后），用于剥离外层网关包装或补充业务字段。
- **与文档站路由共存**：把 Pro 页面嵌入已有 `vue-router` 应用时，向 `App` 的 `env` 传入 `location`、`watchRouteChange(fn)`（返回注销函数）与 `updateLocation(to, replace)`，内部多页路由就跟随宿主地址栏同步，不需要另开 window hash 路由器。`pro-admin` 在外层 `env` 提供这些字段或调用 `provideProAdminHost` 时会自动复用并处理 `basePath` 内外换算。

## 4. HTTP 代理与 SDK 操作

页面继续写相对路径，例如 `api: '/api/orders'`。开发代理与生产网关使用同一前缀，示例见[接入指南](/pro/getting-started)。`createProtocolFetcher` 只替换传输和信封，不改页面上的路径；`apiEnvelope` 只改响应解析，同样不改请求路径。

已经封装好的 SDK 用 `operation` 调用，不要同时写 `url`：

```ts
api: { operation: 'orders.list', data: { page: '${page}' } }
```

`env.operations['orders.list']` 在宿主闭包里调用 SDK，并返回 `{ status, msg, data }`。core 会转发 `AbortSignal`。未登记、操作名为空、或与 `url` 同时出现时请求失败，不会退回网络。

相关说明：[异步菜单与场景转场](/pro/menu-transition) · [打开全站示例](/pro/demo) · [认证模板与密码保护](/pro/auth-templates) · [配置说明](/pro/configuration) · [返回接入指南](/pro/getting-started) · [返回 Pro 宣传页](/pro)
