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
import { compileProApiBinding, type ProDictSpec } from './resource/dict'
import {
  DEFAULT_PRO_PERSIST_KEYS,
  mergeProPreferences,
  pickPersistablePreferences,
  type ProPreferences,
} from './preferences/prefs'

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
  /** 在 session.fetcher 外层包裹自定义 fetcher 中间件（加解密、链路日志等），不破坏协议解析与自动 Bearer。 */
  wrapFetcher?: (next: NonNullable<RendererEnv['fetcher']>) => NonNullable<RendererEnv['fetcher']>
  /** 外部路由桥（如宿主已有 vue-router 同步桥）：传入后 env.location / watchRouteChange / updateLocation 与 session 跳转均使用该桥。 */
  routeBridge?: {
    location: NonNullable<RendererEnv['location']>
    watchRouteChange: NonNullable<RendererEnv['watchRouteChange']>
    updateLocation: NonNullable<RendererEnv['updateLocation']>
    current?: () => string
    replace?: (to: string) => void
  }
  /**
   * 会话专用位置/跳转覆盖（可选）：当内层 `App` 在 `basePath` 子路径下使用剥离前缀的内部路径、
   * 而 `createAppSession` 需要完整外层路径做安全跳转白名单判定时，用该桥把会话读写路由到完整外层地址。
   */
  sessionRoute?: {
    current?: () => string
    replace?: (to: string) => void
  }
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
  /** 登录页路由列表（与 session 配置一致）。 */
  loginRoutes: readonly string[]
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

/** 按 `pickSchema` 或默认规则从接口响应体中提取 Schema / 配置对象。 */
export function pickAdminSchemaPayload(body: unknown, pickSchema?: (body: unknown) => unknown): unknown {
  return (pickSchema || defaultPickSchema)(body)
}

/**
 * 创建 Pro 后台运行时上下文：一次装好同源 History 桥、`createAppSession`（token 会话、登录捕获、401 过期跳登录）、
 * Pro 词包与认证 `fetcher`，宿主只需 `const schema = await rt.loadSchema(); rt.guard()` 后把 `rt.env` 交给挂载入口。
 */
export function createAdminRuntime(options: AdminRuntimeOptions = {}): AdminRuntime {
  const bridge = createAppHistoryBridge()
  const routeBridge = options.routeBridge
  const loginRoutes = options.loginRoutes ?? (['/login'] as [string, ...string[]])
  const loginEndpoints = options.loginEndpoints ?? ['/api/auth/login']
  const storage = options.storage ?? (typeof sessionStorage !== 'undefined' ? sessionStorage : undefined)
  const basePath = (options.basePath ?? '').replace(/\/+$/, '')

  if (options.registerLocales !== false) registerLocalePack(proLocalePack)
  for (const pack of options.localePacks || []) registerLocalePack(pack)

  const session = createAppSession({
    basePath,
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
    location: options.sessionRoute?.current
      ?? (routeBridge
        ? (routeBridge.current ?? (() => `${routeBridge.location.pathname}${routeBridge.location.search || ''}`))
        : bridge.current),
    replace: options.sessionRoute?.replace
      ?? (routeBridge
        ? (routeBridge.replace ?? ((to: string) => routeBridge.updateLocation(to, true)))
        : bridge.replace),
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

  const fetcher = options.wrapFetcher ? options.wrapFetcher(session.fetcher) : session.fetcher

  const env: Partial<RendererEnv> = {
    ...(options.env || {}),
    location: routeBridge ? routeBridge.location : bridge.location,
    watchRouteChange: routeBridge ? routeBridge.watchRouteChange : bridge.watchRouteChange,
    updateLocation: routeBridge ? routeBridge.updateLocation : bridge.updateLocation,
    fetcher,
    apiRequestInterceptors: [...(options.env?.apiRequestInterceptors || [])],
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
    loginRoutes,
    guard: () => session.guard(),
    logout: () => session.logout(),
    loadSchema,
  }
}

export interface DictCacheInvalidateMatcher {
  urlPrefix?: string | readonly string[]
  operation?: string | readonly string[]
}

export interface DictCacheInvalidateEnv {
  invalidateApiCache?: (matcher?: DictCacheInvalidateMatcher) => number
}

export interface DictCacheInvalidateTarget {
  urlPrefix?: string | readonly string[]
  operation?: string | readonly string[]
  url?: string
  api?: unknown
}

function matcherFromApi(api: Record<string, unknown>): DictCacheInvalidateMatcher | null {
  if (typeof api.url === 'string' && api.url.trim()) return { urlPrefix: api.url }
  if (typeof api.operation === 'string' && api.operation.trim()) return { operation: api.operation }
  return null
}

/**
 * 精确失效字典接口缓存（纯函数，内部只调 `env.invalidateApiCache`，不清空其它缓存分区）：
 * - 字符串以 `/` 或 `http(s)://` 开头：按 `{ urlPrefix }` 匹配；
 * - 字符串命中第三参 `dicts` 中的字典键：从该字典 `source`/`api` 显式绑定解析 `urlPrefix` 或 `operation`；
 * - 其余含 `.` 的字符串按 `{ operation }` 处理，其它非空字符串按 `{ urlPrefix }` 前缀处理；
 * - 对象形式支持 `{ urlPrefix }`、`{ operation }`、`{ url }` 或 `{ api: { url | operation } }`。
 * 返回实际清除的缓存条数；env 未提供 `invalidateApiCache` 或目标无法解析时返回 0。
 */
export function invalidateDictCache(
  env: DictCacheInvalidateEnv | null | undefined,
  target: string | DictCacheInvalidateTarget,
  dicts?: Record<string, ProDictSpec>,
): number {
  if (!env || typeof env.invalidateApiCache !== 'function') return 0
  let matcher: DictCacheInvalidateMatcher | null = null
  if (typeof target === 'string') {
    const key = target.trim()
    if (!key) return 0
    if (dicts && Object.prototype.hasOwnProperty.call(dicts, target)) {
      const spec = dicts[target]
      const binding = spec?.source ?? spec?.api
      if (binding !== undefined) {
        matcher = matcherFromApi(compileProApiBinding(binding, `dicts.${target}`, 'get'))
      }
    } else if (key.startsWith('/') || /^https?:\/\//i.test(key)) {
      matcher = { urlPrefix: key }
    } else if (key.includes('.')) {
      matcher = { operation: key }
    } else {
      matcher = { urlPrefix: key }
    }
  } else if (target && typeof target === 'object') {
    if (target.operation !== undefined) matcher = { operation: target.operation }
    else if (target.urlPrefix !== undefined) matcher = { urlPrefix: target.urlPrefix }
    else if (typeof target.url === 'string' && target.url.trim()) matcher = { urlPrefix: target.url }
    else if (target.api !== undefined) {
      matcher = matcherFromApi(compileProApiBinding(target.api as never, 'api', 'get'))
    }
  }
  if (!matcher) return 0
  return env.invalidateApiCache(matcher) ?? 0
}

export { createProProgressController, PROGRESS_FINISH_DURATION_MS } from './progress-controller'
export type {
  ProProgressConfigPatch,
  ProProgressController,
  ProProgressControllerOptions,
  ProProgressState,
  ProProgressStatus,
} from './progress-controller'

export interface ProStorageAdapter {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface ProPreferencesStoreOptions {
  namespace: string
  storageKey?: string
  defaults?: Partial<ProPreferences>
  persistKeys?: readonly string[]
  storage?: ProStorageAdapter | null
}

export interface ProPreferencesStore {
  readonly key: string
  load(): ProPreferences
  save(partial: Partial<ProPreferences> & Record<string, unknown>): ProPreferences
  clear(): void
}

function defaultPreferencesStorage(): ProStorageAdapter | null {
  try {
    const ls = globalThis.localStorage
    if (!ls) return null
    return {
      getItem: (key) => ls.getItem(key),
      setItem: (key, value) => ls.setItem(key, value),
      removeItem: (key) => ls.removeItem(key),
    }
  } catch {
    return null
  }
}

function isPlainPreferenceRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

export function createProPreferencesStore(options: ProPreferencesStoreOptions): ProPreferencesStore {
  const namespace = String(options?.namespace || 'vamis-pro')
  const key = options?.storageKey || `${namespace}:pro:prefs`
  const persistKeys = options?.persistKeys ?? DEFAULT_PRO_PERSIST_KEYS
  const storage = options?.storage !== undefined
    ? options.storage
    : defaultPreferencesStorage()
  let memoryValue: ProPreferences = mergeProPreferences(options?.defaults)
  let storageDirty = false

  function cloneCurrent(): ProPreferences {
    return mergeProPreferences(memoryValue)
  }

  return {
    key,
    load(): ProPreferences {
      if (!storage || storageDirty) return cloneCurrent()
      let raw: string | null = null
      try {
        raw = storage.getItem(key)
      } catch {
        return cloneCurrent()
      }
      if (raw === null) return cloneCurrent()
      let parsed: unknown
      try {
        parsed = JSON.parse(raw)
      } catch {
        parsed = undefined
      }
      if (!isPlainPreferenceRecord(parsed)) {
        try {
          storage.removeItem(key)
        } catch {
          // 存储不可写时仅回退内存默认
        }
        memoryValue = mergeProPreferences(options?.defaults)
        storageDirty = false
        return cloneCurrent()
      }
      memoryValue = mergeProPreferences(
        options?.defaults,
        pickPersistablePreferences(parsed, persistKeys),
      )
      storageDirty = false
      return cloneCurrent()
    },
    save(partial: Partial<ProPreferences> & Record<string, unknown>): ProPreferences {
      const cleanPartial = pickPersistablePreferences(partial, persistKeys)
      const next = mergeProPreferences(memoryValue, cleanPartial)
      memoryValue = next
      const serialized = JSON.stringify(pickPersistablePreferences(next, persistKeys))
      if (storage) {
        try {
          storage.setItem(key, serialized)
          storageDirty = false
        } catch {
          storageDirty = true
        }
      } else {
        storageDirty = true
      }
      return cloneCurrent()
    },
    clear(): void {
      if (storage) {
        try {
          storage.removeItem(key)
        } catch {
          // 忽略存储层清除失败
        }
      }
      memoryValue = mergeProPreferences(options?.defaults)
      storageDirty = false
    },
  }
}
