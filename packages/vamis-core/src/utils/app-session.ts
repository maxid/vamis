import { shallowRef } from 'vue'
import type { ApiResponseInterceptor, PlainObject } from '../types'
import { createProtocolFetcher, type ProtocolFetcherOptions } from './api-protocol'
import { setEnvCacheIdentity } from './cache-scope'

export interface AppIdentity {
  token: string
  role: string
  name: string
}

export interface AppSessionOptions {
  basePath?: string
  home: string
  loginRoutes: readonly [string, ...string[]]
  /** 相对接口路径或完整 SDK 操作名。只接受这些接口的成功响应。 */
  loginEndpoints: readonly string[]
  location(): string
  replace(to: string): void
  logout?(): Promise<unknown>
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  storageKey?: string
  cacheScope?: PlainObject
  protocol?: Omit<ProtocolFetcherOptions, 'onClearSession' | 'onRedirectLogin'>
}

function project(value: unknown): AppIdentity | null {
  const data = value as Partial<AppIdentity> | null
  if (!data || typeof data.token !== 'string' || !data.token) return null
  return {
    token: data.token,
    role: typeof data.role === 'string' ? data.role : '',
    name: typeof data.name === 'string' ? data.name : '',
  }
}

/** 每个应用一份。宿主提供路由、存储和协议，不把身份或客户端放进 Schema。 */
export function createAppSession(options: AppSessionOptions) {
  const { storage, loginRoutes, cacheScope = {} } = options
  const base = (options.basePath ?? '').replace(/\/+$/, '')
  const key = options.storageKey ?? `vamis-session:${base}`
  const identity = shallowRef<AppIdentity | null>(null)
  let entry = loginRoutes[0]
  const pathOf = (to: string) => to.split(/[?#]/)[0].replace(/\/+$/, '') || '/'
  const isLogin = (to: string) => loginRoutes.includes(pathOf(to))
  try {
    const saved = JSON.parse(storage?.getItem(key) || 'null')
    identity.value = project(saved)
    if (identity.value && loginRoutes.includes(saved.entry)) entry = saved.entry
  } catch { /* 存储不可用或损坏时回退到内存 */ }

  function update(value: AppIdentity | null) {
    identity.value = project(value)
    try {
      if (identity.value) storage?.setItem(key, JSON.stringify({ ...identity.value, entry }))
      else storage?.removeItem(key)
    } catch { /* 不依赖存储可写 */ }
    setEnvCacheIdentity(cacheScope, { userId: identity.value?.name || null, tenantId: null, permissionRevision: null })
  }

  function safeTarget(to: string | null) {
    if (!to || !to.startsWith(`${base}/`) || isLogin(to)) return ''
    const path = pathOf(to)
    if (!/^\/[\w/-]*$/.test(path) || to.includes('\\') || path.includes('//') || /[\x00-\x1f]/.test(to)) return ''
    return to
  }
  function redirect() {
    return safeTarget(new URLSearchParams(options.location().split('?').slice(1).join('?')).get('redirect'))
  }
  function loginTarget(route = entry) {
    const target = loginRoutes.includes(route) ? route : entry
    const to = isLogin(options.location()) ? redirect() : safeTarget(options.location())
    return to && to !== base ? `${target}?redirect=${encodeURIComponent(to)}` : target
  }
  function guard() {
    if (identity.value || isLogin(options.location())) return true
    options.replace(loginTarget())
    return false
  }
  const capture: ApiResponseInterceptor = (payload, _response, api) => {
    const location = options.location()
    const endpoint = api.operation ?? api.url.split('?')[0]
    if (isLogin(location) && options.loginEndpoints.includes(endpoint)) {
      const next = project(payload)
      if (next) {
        entry = pathOf(location)
        const target = redirect() || options.home
        update(next)
        options.replace(target)
      }
    }
    return payload
  }
  function expire() {
    if (!identity.value) return
    const target = loginTarget()
    update(null)
    options.replace(target)
  }
  const fetcher = createProtocolFetcher({ ...options.protocol, onClearSession: expire })
  async function logout() {
    try {
      await options.logout?.()
    } catch { /* 服务端不可达也必须丢弃本地会话 */ }
    if (!identity.value) return
    update(null)
    options.replace(entry)
  }
  return { identity, cacheScope, update, guard, loginTarget, isLogin, capture, fetcher, expire, logout }
}
