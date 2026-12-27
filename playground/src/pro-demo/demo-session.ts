import { computed, ref, watch } from 'vue'
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router'
import {
  createAppSession,
  makeTranslator,
  setEnvCacheIdentity,
  type ApiObject,
  type InterceptorApi,
  type PlainObject,
  type RendererEnv,
} from '@maxid-open/vamis-core'
import type { LoginShellVariant } from '@maxid-open/vamis-pro'
import { internalLocationForDemoRoute, demoRouteTargetFromInternalTo } from './host-location'
import { parseLoginLayout } from './login-pages'
import { persistRememberedAccount, readRememberedAccount } from './remember-account'
import {
  demoAccountOf,
  firstLoginRequestFlags,
  isFirstPasswordPending,
  markFirstLoginCompleted,
  setFirstPasswordPending,
} from './first-login'

export const SESSION_KEY = 'vamis-pro-demo-session'
export const LOGIN_ROUTES = ['/pro/demo/login', '/pro/demo/login/sms', '/pro/demo/login/sso', '/pro/demo/login/verify'] as const
export const LOGIN_ENDPOINTS = ['/api/pro-mock/auth/login', '/api/pro-mock/auth/sms-login', '/api/pro-mock/auth/2fa/login'] as const
export const FIRST_PASSWORD_ENDPOINT = '/api/pro-mock/auth/first-password'
export const FIRST_PASSWORD_PATH = '/pro/demo/first-password'

/** ProDemo 演示实例共享的缓存分区载体：`demoEnv.cacheScope` 与 `App` 订阅的失效目标指向同一 state。 */
export const proDemoCacheScope: Record<string, unknown> = { userId: 'admin' }

const DEFAULT_IDENTITY_NAMES = new Set([
  '系统管理员',
  '访客用户',
  'Administrator',
  'Guest',
  'ProDemo.identity.admin',
  'ProDemo.identity.guest',
])

/** 默认身份走词包 key，切语言才会跟着变；宿主自定义姓名仍按字面量显示。 */
export function demoDisplayUserName(name: string | undefined): string | undefined {
  if (!name || DEFAULT_IDENTITY_NAMES.has(name)) return undefined
  return name
}

function endpointOf(api: InterceptorApi): string {
  return String(api.operation || api.url || '').split('?')[0]
}

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { ...(parsed as Record<string, unknown>) }
    } catch {
      /* 非 JSON 字符串不并入请求体 */
    }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? { ...(value as Record<string, unknown>) } : {}
}

/**
 * 演示站会话与路由宿主状态：会话存储、登录/首登拦截器、角色切换、语言与登录外观参数、
 * vue-router 与内部 App 位置快照的同步守卫。只服务演示站，不属于 vamis-pro 包契约。
 */
export function createProDemoSessionContext(options: { route: RouteLocationNormalizedLoaded; router: Router }) {
  const { route, router } = options

  function hostLocation() {
    const full = route.fullPath || '/pro/demo'
    const hash = full.indexOf('#')
    return hash >= 0 ? full.slice(0, hash) : full
  }

  function withHostQuery(target: string): string {
    const url = new URL(target, 'http://vamis.local')
    for (const key of ['locale', 'role', 'loginLayout'] as const) {
      const value = route.query[key]
      if (typeof value === 'string' && value && !url.searchParams.has(key)) {
        url.searchParams.set(key, value)
      }
    }
    const qs = url.searchParams.toString()
    return qs ? `${url.pathname}?${qs}` : url.pathname
  }

  const session = createAppSession({
    basePath: '/pro/demo',
    home: '/pro/demo/dashboard',
    loginRoutes: LOGIN_ROUTES,
    loginEndpoints: LOGIN_ENDPOINTS,
    storage: sessionStorage,
    storageKey: SESSION_KEY,
    cacheScope: proDemoCacheScope,
    location: hostLocation,
    replace: (to) => { void router.replace(withHostQuery(to)).catch(() => {}) },
    logout: () => window.fetch('/api/pro-mock/auth/logout', { method: 'POST' }),
    protocol: {
      defaultService: {
        format: 'vamis',
        isList: (api) => {
          const url = String(api.url || '')
          return url.includes('/api/pro-mock/orders') && !url.includes('/approve')
        },
      },
    },
  })

  if (session.identity.value) {
    setEnvCacheIdentity(proDemoCacheScope, { userId: session.identity.value.role || session.identity.value.name })
  }

  const subPath = computed(() => {
    const raw = route.params.path
    if (Array.isArray(raw)) return raw.filter(Boolean).join('/')
    return raw ? String(raw) : ''
  })

  const currentRole = computed<'admin' | 'viewer'>(() => {
    if (route.query.role === 'viewer' || route.query.role === 'admin') return route.query.role
    return session.identity.value?.role === 'viewer' ? 'viewer' : 'admin'
  })

  const demoLocale = computed<'zh-CN' | 'en-US'>(() => (route.query.locale === 'en-US' ? 'en-US' : 'zh-CN'))
  const chromeHintLabel = computed(() => makeTranslator(demoLocale.value)('ProDemo.chrome.hint'))
  const localeSwitchLabel = computed(() => makeTranslator(demoLocale.value)('ProDemo.header.localeSwitch'))
  const loginLayout = computed(() => parseLoginLayout(route.query.loginLayout))

  function switchLocale(next: 'zh-CN' | 'en-US') {
    const query = { ...route.query }
    if (next === 'zh-CN') delete query.locale
    else query.locale = 'en-US'
    void router.replace({ path: route.path, query }).catch(() => {})
  }

  function toggleDemoLocale() {
    switchLocale(demoLocale.value === 'zh-CN' ? 'en-US' : 'zh-CN')
  }

  function switchLoginLayout(next: LoginShellVariant) {
    const query = { ...route.query }
    if (next === 'split') delete query.loginLayout
    else query.loginLayout = next
    void router.replace({ path: route.path, query }).catch(() => {})
  }

  const rememberedAccount = ref(readRememberedAccount())
  const rootData = computed(() => ({
    canApproveOrder: currentRole.value === 'admin',
    canViewAdminReport: currentRole.value === 'admin',
    ...rememberedAccount.value,
  }))

  function currentSearch(): string {
    const full = route.fullPath || ''
    const qIdx = full.indexOf('?')
    if (qIdx < 0) return ''
    const hIdx = full.indexOf('#', qIdx)
    return hIdx >= 0 ? full.slice(qIdx, hIdx) : full.slice(qIdx)
  }

  const locationSnapshot = internalLocationForDemoRoute(route.path, currentSearch())
  const routeListeners = new Set<() => void>()

  function syncSnapshot() {
    const next = internalLocationForDemoRoute(route.path, currentSearch())
    if (!session.identity.value && !next.pathname.startsWith('/login')) {
      next.pathname = '/login'
    }
    locationSnapshot.pathname = next.pathname
    locationSnapshot.search = next.search
    locationSnapshot.hash = next.hash
  }
  syncSnapshot()

  function attachRoleToApi(api: ApiObject): ApiObject {
    const rawUrl = String(api.url || '')
    if (!rawUrl.startsWith('/api/pro-mock/')) return api
    const [base, queryPart = ''] = rawUrl.split('?')
    const params = new URLSearchParams(queryPart)
    params.set('role', currentRole.value)
    const qs = params.toString()
    const next: ApiObject = { ...api, url: qs ? `${base}?${qs}` : base }
    const endpoint = base
    if ((LOGIN_ENDPOINTS as readonly string[]).includes(endpoint) || endpoint === FIRST_PASSWORD_ENDPOINT) {
      next.data = {
        ...asRecord(next.data),
        ...firstLoginRequestFlags(),
        ...(endpoint === FIRST_PASSWORD_ENDPOINT ? { account: currentRole.value } : {}),
      }
    }
    return next
  }

  function captureAndFirstLogin(payload: unknown, response: unknown, api: InterceptorApi, context: PlainObject) {
    const next = session.capture(payload, response, api, context)
    const endpoint = endpointOf(api)
    const data = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload as Record<string, unknown> : null
    if ((LOGIN_ENDPOINTS as readonly string[]).includes(endpoint) && data && typeof data.token === 'string' && data.token) {
      persistRememberedAccount(endpoint)
      rememberedAccount.value = readRememberedAccount()
      if (data.firstLogin === true) {
        setFirstPasswordPending(true)
        void router.replace(withHostQuery(FIRST_PASSWORD_PATH)).catch(() => {})
      } else {
        setFirstPasswordPending(false)
      }
    }
    if (endpoint === FIRST_PASSWORD_ENDPOINT && data && data.ok === true) {
      markFirstLoginCompleted(demoAccountOf(data.account || currentRole.value))
      setFirstPasswordPending(false)
      void router.replace(withHostQuery('/pro/demo/dashboard')).catch(() => {})
    }
    return next
  }

  function jumpTo(to: string) {
    if (String(to || '').startsWith('/pro/demo')) void router.push(withHostQuery(to)).catch(() => {})
  }

  function watchRouteChange(fn: () => void) {
    routeListeners.add(fn)
    return () => { routeListeners.delete(fn) }
  }

  function updateLocation(to: string, replace?: boolean) {
    const target = withHostQuery(demoRouteTargetFromInternalTo(to))
    if (target === route.fullPath) {
      syncSnapshot()
      return
    }
    const nav = replace ? router.replace(target) : router.push(target)
    void nav.catch(() => {})
  }

  function guardRoute() {
    session.guard()
    const path = route.path.replace(/\/+$/, '') || '/'
    if (session.identity.value && isFirstPasswordPending() && path !== FIRST_PASSWORD_PATH) {
      void router.replace(withHostQuery(FIRST_PASSWORD_PATH)).catch(() => {})
    } else if (session.identity.value && path === FIRST_PASSWORD_PATH && !isFirstPasswordPending()) {
      void router.replace(withHostQuery('/pro/demo/dashboard')).catch(() => {})
    }
    syncSnapshot()
  }

  const stopRouteWatch = watch(
    () => route.fullPath,
    () => {
      guardRoute()
      for (const fn of [...routeListeners]) fn()
    },
  )

  guardRoute()

  let roleRevision = 0

  async function switchRole(nextRole: 'admin' | 'viewer') {
    const current = session.identity.value
    if (!current || (nextRole !== 'admin' && nextRole !== 'viewer')) return
    roleRevision += 1
    setEnvCacheIdentity(proDemoCacheScope, { userId: nextRole, permissionRevision: `role-rev-${roleRevision}` })
    session.update({
      token: current.token,
      role: nextRole,
      name: nextRole === 'admin' ? '系统管理员' : '访客用户',
    })
    const nextQuery = { ...route.query, role: nextRole }
    const leavingAdminOnlyPage = nextRole === 'viewer' && route.path.replace(/\/+$/, '') === '/pro/demo/reports'
    const targetPath = leavingAdminOnlyPage ? '/pro/demo/dashboard' : route.path
    await router.replace({ path: targetPath, query: nextQuery }).catch(() => {})
  }

  function bumpResetRevision() {
    roleRevision += 1
    setEnvCacheIdentity(proDemoCacheScope, { permissionRevision: `reset-rev-${roleRevision}` })
  }

  function dispose() {
    stopRouteWatch()
    routeListeners.clear()
  }

  return {
    session,
    cacheScope: proDemoCacheScope,
    subPath,
    currentRole,
    demoLocale,
    chromeHintLabel,
    localeSwitchLabel,
    loginLayout,
    rootData,
    routeEnv: {
      location: locationSnapshot as RendererEnv['location'],
      parseLocation: false,
      jumpTo,
      watchRouteChange,
      updateLocation,
    },
    apiRequestInterceptors: [attachRoleToApi],
    apiResponseInterceptors: [captureAndFirstLogin],
    switchRole,
    toggleDemoLocale,
    switchLoginLayout,
    bumpResetRevision,
    dispose,
  }
}
