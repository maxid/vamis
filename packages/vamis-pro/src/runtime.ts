import {
  createAppHistoryBridge,
  createAppSession,
  registerLocalePack,
  type AppSessionOptions,
  type PlainObject,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core/runtime'
import { proLocalePack } from './locale'

/**
 * `@maxid-open/vamis-pro/runtime`：Pro 后台运行端接入组装（会话 + History 路由桥 + 认证 fetcher + 守卫）。
 * 与包根纯 Schema 生成器分离：只有本子路径依赖 core 运行时，宿主不再手写 bridge/session/interceptor 胶水。
 * 产出的 `env` 同时兼容 `VamisRoot` 与 `vamis.embed`，Schema 可来自 `schemaUrl`（Mock API / 后端接口）下发的纯 JSON。
 */

export interface AdminRuntimeOptions {
  /** 构建期/服务端接口下发的纯 JSON Schema 地址（与 `schema` 二选一；两者都传时优先 `schema`）。 */
  schemaUrl?: string
  /** 直接给定的 Schema 对象或 JSON 字符串（本地内联场景）。 */
  schema?: unknown
  /** 自定义从接口响应 JSON 中取出 Schema 对象（默认自动识别 `data.schema` / `data` / `schema` / 裸 Schema）。 */
  pickSchema?: (body: unknown) => unknown
  /** 登录成功默认落地页（`redirect` 缺省时），默认 `'/dashboard'`。 */
  home?: string
  /** 登录页路由列表（支持密码/短信/SSO 多入口），默认 `['/login']`。 */
  loginRoutes?: readonly [string, ...string[]]
  /** 登录接口路径或 operation 名（只有这些接口成功响应才建立会话），默认 `['/api/auth/login']`。 */
  loginEndpoints?: readonly string[]
  /** 应用挂载子路径前缀（如 `'/admin'`），默认 `''`。 */
  basePath?: string
  /** 退出登录时调用的后端登出回调（失败也照样清本地会话），可选。 */
  logout?: () => Promise<unknown>
  /** 退出登录时 POST 的后端登出接口地址（与 `logout` 二选一，`logout` 优先），可选。 */
  logoutUrl?: string
  /** 会话持久化存储，默认浏览器 `sessionStorage`。 */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  /** 会话存储键名。 */
  storageKey?: string
  /** 协议信封配置（透传 `createAppSession` 的 `protocol`）。 */
  protocol?: AppSessionOptions['protocol']
  /** 是否自动注册 Pro 默认词包 `proLocalePack`，默认 `true`。 */
  registerLocales?: boolean
  /** 额外业务词包（按序注册）。 */
  localePacks?: Parameters<typeof registerLocalePack>[0][]
  /** 追加的自定义 `env` 字段（如 `actionHandlers` / `operations` / 业务响应拦截器），路由与会话字段由 runtime 统一管理。 */
  env?: Partial<RendererEnv>
}

export interface AdminRuntime {
  /** 直接传给 `VamisRoot` 的 `:env` 或 `vamis.embed` 第 4 参。 */
  env: Partial<RendererEnv>
  /** core 会话实例（`identity`、`update`、`expire` 等）。 */
  session: ReturnType<typeof createAppSession>
  /** 与 `env` 同源的 History 路由桥。 */
  bridge: ReturnType<typeof createAppHistoryBridge>
  /** 挂载前守卫：未登录且当前不在登录路由时 `replace` 到登录页并带 `redirect`，返回是否放行。 */
  guard: () => boolean
  /** 退出登录：清本地会话并跳回登录入口。 */
  logout: () => Promise<void>
  /** 从 `schema` 或 `schemaUrl` 获取纯 JSON Schema 对象，并对返回结构做基本契约校验。 */
  loadSchema: () => Promise<SchemaObject>
}

function isSchemaLike(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const obj = value as PlainObject
  return typeof obj.type === 'string' || Array.isArray(obj.pages)
}

function defaultPickSchema(body: unknown): unknown {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body
  const obj = body as Record<string, unknown>
  if (isSchemaLike(obj)) return obj
  const data = obj.data
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const dataObj = data as Record<string, unknown>
    if (isSchemaLike(dataObj.schema)) return dataObj.schema
    if (isSchemaLike(dataObj)) return dataObj
  }
  if (isSchemaLike(obj.schema)) return obj.schema
  return body
}

/**
 * 创建 Pro 后台运行时上下文：一次装好同源 History 桥、`createAppSession`（token 会话、登录捕获、401 过期跳登录）、
 * Pro 词包与认证 `fetcher`，宿主只需 `const schema = await rt.loadSchema(); rt.guard()` 后把 `rt.env` 交给挂载入口。
 */
export function createAdminRuntime(options: AdminRuntimeOptions = {}): AdminRuntime {
  const bridge = createAppHistoryBridge()
  const loginRoutes = options.loginRoutes ?? (['/login'] as [string, ...string[]])
  const loginEndpoints = options.loginEndpoints ?? ['/api/auth/login']
  const storage = options.storage ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : undefined)

  if (options.registerLocales !== false) registerLocalePack(proLocalePack)
  for (const pack of options.localePacks || []) registerLocalePack(pack)

  const session = createAppSession({
    basePath: options.basePath,
    home: options.home ?? '/dashboard',
    loginRoutes,
    loginEndpoints,
    storage,
    storageKey: options.storageKey,
    protocol: {
      ...(options.protocol || {}),
      headers: (api) => ({
        ...(options.protocol?.headers ? options.protocol.headers(api) : {}),
        ...(session.identity.value?.token ? { Authorization: `Bearer ${session.identity.value.token}` } : {}),
      }),
    },
    location: bridge.current,
    replace: bridge.replace,
    logout: options.logout
      ? options.logout
      : options.logoutUrl
        ? () => fetch(options.logoutUrl!, { method: 'POST', headers: sessionHeaders() }).then(() => undefined)
        : undefined,
  })

  function sessionHeaders(): Record<string, string> {
    const token = session.identity.value?.token
    return token ? { Authorization: `Bearer ${token}` } : {}
  }

  const env: Partial<RendererEnv> = {
    ...(options.env || {}),
    location: bridge.location,
    watchRouteChange: bridge.watchRouteChange,
    updateLocation: bridge.updateLocation,
    fetcher: session.fetcher,
    apiResponseInterceptors: [session.capture, ...(options.env?.apiResponseInterceptors || [])],
  }

  async function loadSchema(): Promise<SchemaObject> {
    let candidate: unknown
    if (options.schema !== undefined) {
      candidate = typeof options.schema === 'string' ? JSON.parse(options.schema) : options.schema
    } else if (options.schemaUrl) {
      const res = await fetch(options.schemaUrl, {
        method: 'GET',
        headers: { Accept: 'application/json', ...sessionHeaders() },
      })
      if (!res.ok) throw new Error(`SCHEMA_FETCH_FAILED: HTTP ${res.status}`)
      const body = await res.json()
      candidate = (options.pickSchema || defaultPickSchema)(body)
    } else {
      throw new Error('SCHEMA_SOURCE_REQUIRED: pass schema or schemaUrl')
    }
    if (!isSchemaLike(candidate)) throw new Error('SCHEMA_INVALID_PAYLOAD')
    return JSON.parse(JSON.stringify(candidate)) as SchemaObject
  }

  return {
    env,
    session,
    bridge,
    guard: () => session.guard(),
    logout: () => session.logout(),
    loadSchema,
  }
}
