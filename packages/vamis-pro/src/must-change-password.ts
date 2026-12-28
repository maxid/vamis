/**
 * 首登强制改密（`mustChangePassword`）控制器纯逻辑（零 Vue 依赖）：
 * - 登录响应携带的布尔标记字段（默认 `mustChangePassword`，可配 `field` 支持点路径）驱动「待改密」状态；
 * - 待改密标记写入 `sessionStorage`（键随会话 `storageKey` 隔离），硬刷新后守卫仍强制留在改密页；
 * - 改密接口（`endpoints` 白名单，缺省由改密页表单接口推导）协议成功后自动清除标记并跳回原目标或首页；
 * - 判定与放行均可经 JS `hooks.mustChangePassword` 覆盖，适配复杂后端票据模型。
 */

import type { ApiResponseInterceptor } from '@maxid-open/vamis-core'

export interface MustChangePasswordConfig {
  /** 登录响应数据中表示「需强制改密」的字段名（支持点路径，默认 `'mustChangePassword'`）。 */
  field?: string
  /** 强制改密页的内部路由地址（须存在于 `pages` 中），默认 `'/change-password'`。 */
  url?: string
  /** 改密提交接口白名单（url 或 operation，不带 query）；缺省自动从 `url` 对应页面的表单接口推导。 */
  endpoints?: string[]
  /** sessionStorage 中保存待改密标记的键名，缺省 `${会话 storageKey}:must-change-password`。 */
  storageKey?: string
  /** 是否把待改密标记持久化到 sessionStorage 以支持刷新恢复，默认 true。 */
  persist?: boolean
  /** 非待改密状态下访问改密页是否强制跳回 `home`，默认 false（允许用户主动进改密页自助改密）。 */
  strict?: boolean
}

export interface NormalizedMustChangePasswordConfig {
  field: string
  url: string
  endpoints?: string[]
  storageKey: string
  persist: boolean
  strict: boolean
}

export interface MustChangePasswordEvaluateInfo {
  endpoint: string
  kind: 'login' | 'password'
}

export interface MustChangePasswordControllerOptions {
  config: MustChangePasswordConfig | true
  sessionStorageKey: string
  loginEndpoints: readonly string[]
  getPasswordEndpoints: () => string[]
  isAuthenticated: () => boolean
  isLoginPath: (pathname: string) => boolean
  getInnerLocation: () => { pathname: string; search: string }
  replaceInner: (to: string) => void
  home: string
  /** 自定义标记求值：返回 boolean 直接采用；返回 undefined 走内置字段判定（login）/ 协议成功即放行（password）。 */
  evaluate?: (payload: unknown, info: MustChangePasswordEvaluateInfo) => boolean | undefined
  onChange?: (pending: boolean) => void
  /** 测试或宿主可注入自定义 sessionStorage；默认 window.sessionStorage。 */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null
}

export interface MustChangePasswordController {
  readonly url: string
  readonly storageKey: string
  pending: () => boolean
  setPending: (next: boolean) => void
  clear: () => void
  guard: () => boolean
  interceptor: ApiResponseInterceptor
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function normalizeMustChangePasswordConfig(
  input: MustChangePasswordConfig | true,
  sessionStorageKey: string,
): NormalizedMustChangePasswordConfig {
  const raw = isPlainObject(input) ? input : {}
  const urlRaw = typeof raw.url === 'string' && raw.url.trim() ? raw.url.trim() : '/change-password'
  const url = urlRaw.startsWith('/') ? urlRaw : `/${urlRaw}`
  return {
    field: typeof raw.field === 'string' && raw.field.trim() ? raw.field.trim() : 'mustChangePassword',
    url: url.replace(/\/+$/, '') || '/change-password',
    ...(Array.isArray(raw.endpoints)
      ? { endpoints: raw.endpoints.filter((e): e is string => typeof e === 'string' && e.trim().length > 0).map((e) => e.trim().split('?')[0]) }
      : {}),
    storageKey: typeof raw.storageKey === 'string' && raw.storageKey.trim() ? raw.storageKey.trim() : `${sessionStorageKey}:must-change-password`,
    persist: raw.persist !== false,
    strict: raw.strict === true,
  }
}

function readDotPath(value: unknown, path: string): unknown {
  let cur: unknown = value
  for (const part of path.split('.')) {
    if (!isPlainObject(cur) || !Object.prototype.hasOwnProperty.call(cur, part)) return undefined
    cur = cur[part]
  }
  return cur
}

function pathOf(to: string): string {
  return String(to || '/').split(/[?#]/)[0].replace(/\/+$/, '') || '/'
}

/** 校验内部 `redirect` 目标安全且不形成循环（拒绝外站、协议相对、登录页自身与改密页自身）。 */
export function safeMustChangePasswordTarget(
  raw: string | null | undefined,
  opts: { url: string; isLoginPath: (pathname: string) => boolean },
): string {
  if (!raw || typeof raw !== 'string' || raw.length > 2000) return ''
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\') || /[\x00-\x1f]/.test(raw)) return ''
  const p = pathOf(raw)
  if (p === opts.url || opts.isLoginPath(p)) return ''
  return raw
}

export function createMustChangePasswordController(
  opts: MustChangePasswordControllerOptions,
): MustChangePasswordController {
  const cfg = normalizeMustChangePasswordConfig(opts.config, opts.sessionStorageKey)

  function storage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
    if (opts.storage !== undefined) return opts.storage
    try {
      return typeof window !== 'undefined' ? window.sessionStorage : null
    } catch {
      return null
    }
  }

  function readPersisted(): boolean {
    if (!cfg.persist) return false
    try {
      return storage()?.getItem(cfg.storageKey) === '1'
    } catch {
      return false
    }
  }

  let state = readPersisted()
  /** 登录被拦截时记下的原始目标（内部路径，可带 query），防止会话拦截器先跳转把 URL redirect 参数消费掉。 */
  let pendingReturnTo = ''

  function setPending(next: boolean): void {
    const changed = state !== next
    state = next
    if (!next) pendingReturnTo = ''
    if (cfg.persist) {
      try {
        const s = storage()
        if (next) s?.setItem(cfg.storageKey, '1')
        else s?.removeItem(cfg.storageKey)
      } catch {
        /* 存储不可用仍保留内存标记 */
      }
    }
    if (changed) opts.onChange?.(next)
  }

  function currentRedirectParam(): string {
    const search = opts.getInnerLocation().search || ''
    try {
      return new URLSearchParams(search.replace(/^\?/, '')).get('redirect') || ''
    } catch {
      return ''
    }
  }

  function passwordPageTarget(extraInnerTo?: string): string {
    const redirect =
      safeMustChangePasswordTarget(extraInnerTo, { url: cfg.url, isLoginPath: opts.isLoginPath }) ||
      safeMustChangePasswordTarget(currentRedirectParam(), { url: cfg.url, isLoginPath: opts.isLoginPath }) ||
      safeMustChangePasswordTarget(pendingReturnTo, { url: cfg.url, isLoginPath: opts.isLoginPath })
    return redirect ? `${cfg.url}?redirect=${encodeURIComponent(redirect)}` : cfg.url
  }

  function homeOrRedirectTarget(): string {
    return (
      safeMustChangePasswordTarget(currentRedirectParam(), { url: cfg.url, isLoginPath: opts.isLoginPath }) ||
      safeMustChangePasswordTarget(pendingReturnTo, { url: cfg.url, isLoginPath: opts.isLoginPath }) ||
      opts.home
    )
  }

  function scheduleNavigate(target: string, requireAuthenticated: boolean): void {
    queueMicrotask(() => {
      if (requireAuthenticated && !opts.isAuthenticated()) return
      if (pathOf(opts.getInnerLocation().pathname) === pathOf(target)) return
      opts.replaceInner(target)
    })
  }

  const interceptor: ApiResponseInterceptor = (payload, _response, api) => {
    const endpoint = String(api.operation ?? String(api.url || '').split('?')[0])
    if (opts.loginEndpoints.includes(endpoint)) {
      const decided = opts.evaluate?.(payload, { endpoint, kind: 'login' })
      const required = decided !== undefined ? decided === true : readDotPath(payload, cfg.field) === true
      if (required) {
        const loc = opts.getInnerLocation()
        const fromQuery = safeMustChangePasswordTarget(currentRedirectParam(), { url: cfg.url, isLoginPath: opts.isLoginPath })
        const p = pathOf(loc.pathname)
        // 若会话拦截器已先于本拦截器同步跳回原目标（URL 上 redirect 已消失），直接取当前非登录、非改密的内部路径。
        const fromPath =
          !opts.isLoginPath(p) && p !== cfg.url
            ? safeMustChangePasswordTarget(`${loc.pathname || '/'}${loc.search || ''}`, { url: cfg.url, isLoginPath: opts.isLoginPath })
            : ''
        pendingReturnTo = fromQuery || fromPath
      }
      setPending(required)
      if (required && pathOf(opts.getInnerLocation().pathname) !== cfg.url) {
        scheduleNavigate(passwordPageTarget(), true)
      }
      return payload
    }
    if (cfg.endpoints ? cfg.endpoints.includes(endpoint) : opts.getPasswordEndpoints().includes(endpoint)) {
      const decided = opts.evaluate?.(payload, { endpoint, kind: 'password' })
      if (decided !== false) {
        const target = homeOrRedirectTarget()
        setPending(false)
        scheduleNavigate(target, true)
      }
    }
    return payload
  }

  return {
    url: cfg.url,
    storageKey: cfg.storageKey,
    pending: () => state,
    setPending,
    clear: () => setPending(false),
    guard() {
      if (!opts.isAuthenticated()) return true
      const loc = opts.getInnerLocation()
      const p = pathOf(loc.pathname)
      if (state) {
        if (p !== cfg.url) {
          const target = passwordPageTarget(`${loc.pathname || '/'}${loc.search || ''}`)
          pendingReturnTo = safeMustChangePasswordTarget(`${loc.pathname || '/'}${loc.search || ''}`, { url: cfg.url, isLoginPath: opts.isLoginPath })
          opts.replaceInner(target)
          return false
        }
        return true
      }
      if (cfg.strict && p === cfg.url) {
        opts.replaceInner(homeOrRedirectTarget())
        return false
      }
      return true
    },
    interceptor,
  }
}
