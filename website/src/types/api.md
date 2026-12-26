---
title: API
outline: deep
---

# API

::: info 实现进度 92% · 已完成
kernel D3 P0 已落地：`requestApi` 管线（sendOn / cache / adaptor / `responseData` / `replaceData` / `messages` / `dataType` / GraphQL）与文档主路径对齐。GET `initApi` 不把数据域拼进 query（对齐 Amis `buildApi`）。`qsOptions` 已接常用数组格式；全局与实例级请求/响应拦截器（`addApiRequestAdaptor` 等）已接入。Blob 响应已解析 `Content-Disposition` 文件名。
:::

接口配置与 Amis 同形：字符串或对象。所有数据请求走同一条 D3 管线 `requestApi`（normalize → sendOn → requestAdaptor → cache → fetch → payload → adaptor → responseData），由 `env.fetcher` 发出。渲染器禁止自己 `fetch`。数据取值见 [数据映射](/concepts/data-mapping)，按钮主动请求见 [事件动作](/concepts/event-action)。

## 简单配置

只需要地址时，用字符串：

```
[<method>:]<url>
```

- **method**：`get` / `post` / `put` / `patch` / `delete`，默认 `get`。表单提交接口未写 method 时默认 `post`。
- **url**：支持模板字符串。

```json
[
  { "api": "get:/api/initData" },
  { "api": "post:/api/initData" }
]
```

## 接口返回格式

约定：

```json
{
  "status": 0,
  "msg": "",
  "data": {}
}
```

- **status**：`0` 为成功，其它按失败处理
- **msg**：提交或失败时的提示
- **data**：给组件的数据对象

也兼容这些错误写法：`errorCode` + `errorMessage`、`errno` + `errmsg`、`error` / `error.code`、`message` 当作 `msg`。没有 `status` 字段时，把整个 JSON 当作成功的 `data`（无法用业务码表达错误，只能靠 HTTP 状态）。

可用 `msgTimeout`（毫秒）控制提示停留时间。

### 企业后端协议适配（`createProtocolFetcher`）

默认 `defaultFetcher` / `normalizePayload` 保持 Amis 兼容行为（解析失败可回落 `{}`、顶层 `code` 不参与成功判断、兼容 `status: 200`）。对接国内常见的严格 `{code, msg, data}` 或要求严格 HTTP 状态的后端时，不要给模板写字符串 `adaptor`，而是在宿主侧用 `createProtocolFetcher` 生成 `env.fetcher` 注入：

```ts
import { createProtocolFetcher } from '@maxid-open/vamis-core'

const fetcher = createProtocolFetcher({
  services: {
    defaultApi: { format: 'vamis', isList: true },
    legacyApi: { format: 'code-msg-data', successCode: 200, isList: true },
  },
  resolveService: (api) => (api.url.startsWith('/legacy') ? 'legacyApi' : 'defaultApi'),
  refreshSession: async () => false, // 宿主实现 token 续期；示例返回 false 表示续期失败
})
```

规则要点：

- **成功信封**：适配器统一向 `requestApi` 返回 `{ status: 0, msg, data }`；失败返回非 `0` 且非 `200` 的 `status` 信封，`msg` 为可展示信息，`data` 内含 `errorCategory`、`requestId`（以及可用的 `httpStatus` / `businessCode`），组件据此走失败分支（CRUD 失败时显示错误提示，不显示“暂无数据”空态）。
- **成功码严格区分类型**：`code-msg-data` 必须显式传 `successCode`，数字 `200` 与字符串 `'200'` 不通用；未声明协议时 `{code:200}` 或缺 `status` 的响应判为未映射协议失败，不会自动当成功。
- **列表校验**：`isList` 为真时，`items` 必须是数组且 `total` 必须是非负整数（负数、小数、字符串、`null` 均判 `invalid_list` 失败）；只有合法空数组（`items: []` 且 `total` 合法）展示空态。
- **HTTP 与无内容**：先查 HTTP 状态与 Content-Type，再解析 JSON；`500` HTML、非预期 HTML、空体、格式错误 JSON 都进错误态，错误提示不内嵌原始 HTML/响应体。`204` 仅在 `allowNoContent` 明确允许的非列表操作上通过。
- **401 / 403 / 重放**：同一会话并发 `401` 最多触发一次 `refreshSession`；续期成功后只有 `GET`/`HEAD` 且通过 `canReplayAfterRefresh` 的读取操作会重试一次，写操作永不自动重放；续期失败调用 `onClearSession` 与 `onRedirectLogin` 各一次。`403` 不续期；网络失败、超时和写操作均不自动重发。适配器自身不弹 toast，业务错误提示由 `requestApi` 调用方统一展示一次。
- **提示文案多语言**：适配器内置协议提示默认中文，可通过 `messages` 选项按类型覆盖（如 `{ messages: { timeout: 'Request timed out' } }`，`httpError` 支持 `{status}` 占位），宿主可按当前界面语言注入；业务接口返回的 `msg` 仍优先展示。
- **写请求体白名单与并发**：写表单或行操作的 `api.data` 只声明允许提交的可写白名单字段（如 `{ version: '${version}', reason: '${reason}' }`），声明后 `requestApi` 只映射并发送这些键，页面或行上的只读 `id`/`orderNo`/`status` 不会进入写 body；主键放在路径模板中（如 `/api/orders/${id}/approve`）。超时或网络中断（含服务端可能已受理但响应丢失）客户端不会自动重发写请求，应先重新查询最新状态再决定是否人工重试；携带 `version` 乐观锁的并发冲突由后端返回业务失败码与提示文案，表单保留输入且不关闭弹层。配置 `isList` 函数时用精确路径匹配列表端点（如 `pathname === '/api/orders'`），避免把同前缀的 `/api/orders/{id}/approve` 误判为列表而要求 `items`/`total`。

## 复杂配置

### 基本用法

```json
{
  "api": {
    "method": "get",
    "url": "/api/xxx",
    "data": {}
  }
}
```


### 请求方式与地址

`method` 支持 get / post / put / patch / delete，以及 `jsonp` / `js`（也可写成 `jsonp:` / `js:` 前缀）。`url` 支持 [模板](../concepts/template)。

- **`jsonp`**：动态插入 `<script>` 加载，自动追加 `_` 与 `_callback`；默认回调名 `axiosJsonpCallback` + 时间戳，可用 `query.callback` 或 URL 的 `callback` 指定。回调收到的数据直接走统一响应管线，脚本错误 / 未触发回调按失败处理；不发 `fetch`。
- **`js`**：先经 `env.fetcher` GET 下载 JS 源码，再 `new Function('api', source)(api)` 执行并把返回值作为响应 `data`。**只在 `env.trusted: true` 时下载与执行**（Playground / 文档预览默认开，SDK 默认关），未开启时跳过；源码不是字符串或执行抛错按失败处理。

### 请求数据

`data` 按 [数据映射](../concepts/data-mapping) 从当前域取值。GET 时这些字段拼进 query。

```schema: scope="body"
{
  "type": "form",
  "api": {
    "method": "post",
    "url": "/api/mock2/form/saveForm",
    "data": {
      "myName": "${name}",
      "myEmail": "${email}"
    }
  },
  "body": [
    { "type": "input-text", "name": "name", "label": "姓名：" },
    { "name": "email", "type": "input-email", "label": "邮箱：" }
  ]
}
```

未填写的值默认仍会作为空字符串发出。不想发时写成 `"${name|default:undefined}"`，映射结果为 `undefined` 的 key 会被丢掉。

对象 key 带路径（`a.b`、`c[d]`）默认转成嵌套对象。不想转就设 `convertKeyToPath: false`。

没写 `data` 时，form **提交**会带上全部表单项（`autoAppend`）。**GET `initApi` 默认不把当前数据域拼进 query**（对齐 Amis `buildApi`）：地址写成 `/api/mock2/page/initData` 就只请求这个地址，不会带上 `__super` / `__prev` 或页面其它字段。只有显式写了 `api.data`、`forceAppendDataToQuery`，或 CRUD 这类 `autoAppend` 且 url 不含 `$` 时，才会把字段接到 query。

### 数据体格式 dataType

默认 `json`（`application/json`）。`form` 为 `application/x-www-form-urlencoded`，`form-data` 为 `multipart/form-data`。数据里有文件时自动改用 `form-data`。

`&: $$`（或文档里偶见的 `$$$$`）表示把当前域全部铺进发送体。

```schema: scope="body"
{
  "type": "form",
  "title": "默认 JSON",
  "api": {
    "method": "post",
    "url": "/api/mock2/form/saveForm",
    "data": { "&": "$$" }
  },
  "body": [
    { "type": "input-text", "name": "name", "label": "姓名：" },
    { "name": "email", "type": "input-email", "label": "邮箱：" }
  ]
}
```

```schema: scope="body"
{
  "type": "form",
  "api": {
    "method": "post",
    "url": "/api/mock2/form/saveForm",
    "dataType": "form"
  },
  "body": [
    { "type": "input-text", "name": "name", "label": "姓名：" },
    { "name": "email", "type": "input-email", "label": "邮箱：" }
  ]
}
```

### 请求头

`headers` 同样走数据映射。

```schema: scope="body"
{
  "type": "form",
  "api": {
    "method": "post",
    "url": "/api/mock2/form/saveForm",
    "headers": { "my-header": "aaa" }
  },
  "body": [
    { "type": "input-text", "name": "name", "label": "姓名：" }
  ]
}
```

### 请求条件 sendOn

表达式为假时不发请求。

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "body": [
    {
      "label": "选项1",
      "type": "radios",
      "name": "a",
      "inline": true,
      "options": [
        { "label": "选项A", "value": 1 },
        { "label": "选项B", "value": 2 },
        { "label": "选项C", "value": 3 }
      ]
    },
    {
      "label": "选项2",
      "type": "select",
      "name": "b",
      "source": {
        "method": "get",
        "url": "/api/mock2/options/level2?a=${a}",
        "sendOn": "this.a === 2"
      },
      "description": "只有选项1选 B 时，才拉选项2 的 source"
    }
  ],
  "actions": []
}
```

### 接口缓存 cache

`cache` 为毫秒。相同分区 + method + url + body 在窗口内复用上次成功结果。适合列表每一行都打同一个 Service。

分区缓存与身份隔离（Pro §4.5）：数字 `cache` 的键默认包含当前应用实例标识以及宿主提供的非敏感身份分区（`userId` / `tenantId` / `permissionRevision`，通过 `env.cacheScope` 或 `setEnvCacheIdentity` 设置，键里绝不包含 token 等凭据）。失败结果与已作废请求不会写入缓存。宿主在用户登出、切换用户/租户、权限变更时调用 `setEnvCacheIdentity(env.cacheScope ?? env, { userId, tenantId, permissionRevision })` 或 `invalidateEnvCache(...)`，会立即中止/作废在途旧请求、清空数字缓存，并由 App 清空远程 Schema、重取菜单与当前 Schema、重建页面实例并清除旧草稿。宿主未调用失效接口直接改业务数据时仍应主动刷新列表（列表写后 `reload`），不要长期依赖 TTL。

```schema: scope="body"
{
  "type": "crud",
  "api": "/api/mock2/sample",
  "columns": [
    { "name": "id", "label": "ID" },
    {
      "type": "service",
      "label": "数据",
      "api": {
        "method": "get",
        "url": "/api/mock2/page/initData",
        "cache": 2000
      },
      "body": { "type": "tpl", "tpl": "当前日期是：${date}" }
    }
  ]
}
```

### 返回数据 responseData

对接口 `data` 再做一次映射。可映射的上下文是接口实际数据，外加 `api`（`api.query` / `api.body`）。`{"&": "$$"}` 先铺平原始字段。

假如接口返回 `{ items: [{a: 1}, {a: 2}] }`，下面会得到 `items` + `first`：

```json
{
  "initApi": {
    "url": "/api/xxx",
    "responseData": {
      "&": "$$",
      "first": "${items|first}"
    }
  }
}
```

数组直接放在 `data` 里时，会先包成 `{ items: [...] }` 再映射。

### 发送 / 接收适配器

`requestAdaptor` 在发出前改 `api`（`url` / `data` / `headers` / `query` / `context`）。`adaptor` 在收到后改 payload。

- **函数**：JS 里直接传函数
- **字符串函数体**：只在 `env.trusted: true` 时执行（Playground / 文档预览默认开；嵌入 SDK 默认关）。更推荐改 `env.fetcher` 或注册函数。

字符串 adaptor 会被包成 `function (payload, response, api, context) { ... }`，最后必须 `return`。

```schema: scope="body"
{
  "type": "form",
  "api": {
    "method": "post",
    "url": "/api/mock2/form/saveForm",
    "requestAdaptor": "return {\n  ...api,\n  data: { ...api.data, foo: 'bar' }\n}"
  },
  "body": [
    { "type": "input-text", "name": "name", "label": "姓名：" },
    { "name": "email", "type": "input-email", "label": "邮箱：" }
  ]
}
```

```schema: scope="body"
{
  "type": "form",
  "api": {
    "method": "post",
    "url": "/api/mock2/form/saveForm",
    "adaptor": "return { ...payload, status: payload.status == null ? 0 : payload.status }"
  },
  "body": [
    { "type": "input-text", "name": "name", "label": "姓名：" }
  ]
}
```

`requestAdaptor` 里给 api 加上 `mockResponse` 会拦住真实请求，直接用这份结果（便于本地模拟）。

#### 全局与实例级请求 / 响应拦截器

除了单个接口上的 `requestAdaptor` / `adaptor`，还可以用宿主函数对一批请求统一做请求头、签名字段或报文加解密处理。所有拦截器都是预先注册的函数引用，不走字符串编译，也不需要 `env.trusted`。

**1. 实例级（推荐，不同实例互不干扰）**

通过 `env` 传入数组或使用便捷添加方法（`addRequestInterceptor` / `addResponseInterceptor` 返回注销函数）：

```ts
import { createDefaultEnv } from '@maxid-open/vamis-core'

const env = createDefaultEnv({
  fetcher: myFetcher,
  // 直接给初始数组也可以：apiRequestInterceptors: [...]
})

// 添加请求拦截器：(api, context) => api，返回 undefined 时保留原 api 的修改
const offReq = env.addRequestInterceptor?.((api) => {
  return {
    ...api,
    data: api.data ? { ...api.data } : api.data, // 在拷贝上改写，不影响表单输入值
    headers: { ...api.headers, 'X-Trace': 'demo' },
  }
})
// 卸载时注销：offReq?.()

// 添加响应拦截器：默认 normalized 阶段处理业务 data
const offResp = env.addResponseInterceptor?.((data) => {
  return data // 返回新 data；返回 undefined / null 表示不改写
})

// 需要整体解密 / 还原后端原始 JSON 信封时指定 raw 阶段（在解析 status/data 之前执行）：
env.addResponseInterceptor?.((rawBody) => decryptEnvelopeToJson(rawBody), { stage: 'raw' })
```

也可以直接操作 `env.apiRequestInterceptors` 数组和 `env.apiResponseInterceptors` 数组（元素为函数，或 `{ fn, stage: 'raw' | 'normalized' }` 对象），动态 `push` / `splice` 立即对后续请求生效。

**2. 全局（Amis 6.13 同名 API）**

从 `@maxid-open/vamis-core` 导入 `addApiRequestAdaptor`、`removeApiRequestAdaptor`、`addApiResponseAdaptor`、`removeApiResponseAdaptor`（对页面内所有实例生效）：

```ts
import {
  addApiRequestAdaptor,
  removeApiRequestAdaptor,
  addApiResponseAdaptor,
  removeApiResponseAdaptor,
} from '@maxid-open/vamis-core'

const reqFn = (api, context) => ({ ...api, headers: { ...api.headers, 'X-Global': '1' } })
const dispose = addApiRequestAdaptor(reqFn) // 返回注销函数，也可调用 removeApiRequestAdaptor(reqFn)

const resFn = (payload, response, api, context) => payload // 默认 normalized 阶段
const disposeRes = addApiResponseAdaptor(resFn)
// 全局 raw 阶段可写第二个参数：addApiResponseAdaptor(fn, { stage: 'raw' })
```

**顺序、位置与行为边界（已按 Amis 6.13 源码核对签名）**

- 请求执行顺序：单接口 `requestAdaptor` → 实例级 `apiRequestInterceptors`（数组顺序）→ 全局 `addApiRequestAdaptor`（注册顺序）→ GET URL/query 规范化重建 → 诊断与发出请求。
- 响应执行顺序：`fetcher` 返回 → `raw` 阶段响应拦截器（先全局后实例）→ 单接口 `adaptor` → `normalizePayload` / `responseData` → `normalized` 阶段响应拦截器（默认阶段，先全局后实例）→ 返回结果。
- 返回值规则：请求拦截器返回新 `api` 对象时使用新对象属性，返回 `undefined` 等空值时保留已修改的原 `api`；响应拦截器返回 `undefined` 或 `null` 时保留当前 payload（`??` 语义，返回 `0`/`false`/`''` 仍会生效）。
- 请求拷贝与 URL 规范化：拦截器拿到的是 `data`/`query` 拷贝，不会把密文等改写回写到表单 `store.data` 或 `ctx.data`；重试是一次全新的 `requestApi`，会用最新输入重新执行拦截器。GET 请求在拦截器结束后统一按参数键去重合并重建 `api.url`，同名参数不会重复拼接，`query`/`data` 中显式改写的值或 `url` 中显式改写的值都会正确落到最终 `api.url`。
- 失败与过期保护：`raw` 阶段处理非跳过的原始响应；`normalized` 默认阶段只在业务成功（`ok: true` 且非 `skipped`）时处理业务 `data`（业务失败响应不被字段改写）；请求已过期/被取消（迟到 `skipped`）时不执行响应拦截器。`mockResponse` 本地模拟响应不走这组响应拦截器。
- 抛错处理：拦截器抛异常不会重复弹 toast 或重复打印错误，按普通请求失败处理向上抛出并记录失败诊断（由表单、`sequence` 或调用方按各自既有规则收口提示一次）。

### 文件下载

`responseType: "blob"` 时 fetcher 返回 Blob。完整下载还依赖响应头 `Content-Disposition`；跨域需暴露该头。覆盖 `env.fetcher` 时自己处理附件。

### 提示信息 messages

```schema: scope="body"
{
  "type": "form",
  "api": {
    "method": "post",
    "url": "/api/mock2/form/saveForm",
    "data": {
      "myName": "${name}",
      "myEmail": "${email}"
    },
    "messages": {
      "success": "好耶，成功了！",
      "failed": "糟糕，失败了！"
    }
  },
  "body": [
    { "type": "input-text", "name": "name", "label": "姓名：" },
    { "name": "email", "type": "input-email", "label": "邮箱：" }
  ]
}
```

### replaceData

返回数据默认**追加**到当前域。`replaceData: true` 则整份替换。

## 自动刷新

拉取类接口（page / form `initApi`、service `api`、select `source`、crud `api`、chart `api`、markdown `src`）对齐 Amis `isApiOutdated`：**url 里没有 `$` 时只在初始化拉一次**，数据域变了不会重拉。url / `trackExpression` 含 `${var}` 且插值结果变了，才会再请求。要定时重拉用组件自己的 `interval`，或显式 `reload`，不要指望 initApi 随数据更新自动轮询。

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "title": "监听表单内部的修改",
  "initApi": "/api/mock2/form/initData?tpl=${tpl}",
  "actions": [],
  "body": [
    {
      "label": "数据模板",
      "type": "select",
      "name": "tpl",
      "value": "tpl1",
      "inline": true,
      "options": [
        { "label": "模板1", "value": "tpl1" },
        { "label": "模板2", "value": "tpl2" },
        { "label": "模板3", "value": "tpl3" }
      ]
    },
    { "label": "名称", "type": "static", "name": "name" },
    { "label": "作者", "type": "static", "name": "author" },
    { "label": "请求时间", "type": "static", "name": "date" }
  ]
}
```

关掉自动刷新有两种办法：

1. 把依赖写进对象形式的 `data`，而不是 url：`{ method: 'get', url: '/api/xxx', data: { xx: '${xxx}' } }`
2. 设 `autoRefresh: false`

配合 `sendOn` 可以串行：接口 2 的 url 引用接口 1 才会返回的字段，并设 sendOn 为该字段存在。

## 跟踪数据 trackExpression

想跟踪 url 以外的变量时显式写。对象数据建议 `"${field|json}"`，避免 `[object Object]`。

```schema: scope="body"
{
  "type": "form",
  "mode": "horizontal",
  "body": [
    {
      "label": "选项1",
      "type": "radios",
      "name": "a",
      "inline": true,
      "options": [
        { "label": "选项A", "value": 1 },
        { "label": "选项B", "value": 2 },
        { "label": "选项C", "value": 3 }
      ]
    },
    {
      "label": "选项2",
      "type": "select",
      "name": "b",
      "source": {
        "method": "get",
        "url": "/api/mock2/options/level2?a=${a}",
        "trackExpression": "${a}"
      },
      "description": "切换选项1 会重新拉选项2"
    }
  ],
  "actions": []
}
```

## GraphQL

配了 `graphql` 时，发送体自动变成 `{ query, variables }`。`data` 当作 variables。

```schema: scope="body"
{
  "type": "form",
  "api": {
    "method": "post",
    "url": "/api/mock2/form/saveForm",
    "graphql": "mutation AddUser($name: String, $email: String) { insert_user(object: { name: $name, email: $email }) { name email } }"
  },
  "body": [
    { "type": "input-text", "name": "name", "label": "姓名：" },
    { "name": "email", "type": "input-email", "label": "邮箱：" }
  ]
}
```

## 属性表

| 字段 | 说明 | 类型 |
|------|------|------|
| method | 请求方式 | `get` / `post` / `put` / `patch` / `delete` / `jsonp` / `js`（`js` 需 `env.trusted`） |
| url | 地址，支持模板 | 字符串 |
| data | 发送数据，支持映射 | 对象 |
| dataType | `json`（默认）/ `form` / `form-data` | 字符串 |
| qsOptions | form / form-data 的序列化选项 | 对象 |
| headers | 请求头，支持映射 | 对象 |
| sendOn | 发送条件 | 表达式 |
| cache | 缓存毫秒 | 数字 |
| requestAdaptor | 发送适配器 | 函数或字符串函数体（需 `env.trusted`） |
| adaptor | 接收适配器 | 同上 |
| replaceData | 是否整份替换当前数据，默认追加 | 布尔 |
| responseType | 下载时设 `blob` | 字符串 |
| autoRefresh | 是否跟踪 url 自动刷新 | 布尔 |
| responseData | 对返回 data 再映射 | 对象 |
| trackExpression | 额外跟踪表达式 | 字符串 |
| graphql | GraphQL 查询，data 当 variables | 字符串 |
| messages | `success` / `failed` 提示 | 对象 |
| mockResponse | 适配器里拦截真实请求 | 对象 |
| convertKeyToPath | 映射 key 是否转路径，默认 true | 布尔 |

`qsOptions` 已支持 `indices` / `repeat` / `brackets` / `comma` 与 `encodeValuesOnly`。全局与实例级请求/响应拦截器已接入（见「发送 / 接收适配器」一节）。Blob 响应已支持从 `Content-Disposition` 解析文件名；自定义 fetcher 仍需返回对应 Blob / fileName。自动刷新已接 page / form `initApi`、service、select `source`、crud / crud2 `api`、chart `api`、markdown `src`。wizard / mapping / nav / log / tasks / app 的远程接口尚未接入，不走这条生命周期。
