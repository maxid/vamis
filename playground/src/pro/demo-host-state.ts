/**
 * 【前端演示宿主状态】只负责演示站自身的 URL 查询参数（role / locale / loginLayout）与 vue-router 位置透传。
 * 不创建会话、不写登录守卫、不做子路径前缀换算（这些已由 pro-admin 的 session + basePath 内聚处理）。
 */

import { computed, watch } from 'vue'
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router'
import { makeTranslator, setEnvCacheIdentity, type ApiObject, type RendererEnv } from '@maxid-open/vamis-core'
import { parseProDemoLoginLayout, proDemoCacheScope } from './schema'

export function createProDemoHostState(options: { route: RouteLocationNormalizedLoaded; router: Router; getIdentityRole?: () => string | undefined }) {
  const { route, router } = options

  const currentRole = computed<'admin' | 'manager' | 'viewer'>(() => {
    const q = route.query.role
    if (q === 'viewer' || q === 'admin' || q === 'manager') return q
    const ir = options.getIdentityRole?.()
    return ir === 'viewer' || ir === 'manager' ? ir : 'admin'
  })
  const demoLocale = computed<'zh-CN' | 'en-US'>(() => (route.query.locale === 'en-US' ? 'en-US' : 'zh-CN'))
  const chromeHintLabel = computed(() => makeTranslator(demoLocale.value)('ProDemo.chrome.hint'))
  const localeSwitchLabel = computed(() => makeTranslator(demoLocale.value)('ProDemo.header.localeSwitch'))
  const loginLayout = computed(() => parseProDemoLoginLayout(route.query.loginLayout))

  const subPath = computed(() => {
    const raw = route.params.path
    if (Array.isArray(raw)) return raw.filter(Boolean).join('/')
    return raw ? String(raw) : ''
  })

  function withHostQuery(target: string): string {
    const url = new URL(target || '/pro/demo', 'http://vamis.local')
    for (const key of ['locale', 'role', 'loginLayout'] as const) {
      const value = route.query[key]
      if (typeof value === 'string' && value && !url.searchParams.has(key)) {
        url.searchParams.set(key, value)
      }
    }
    const qs = url.searchParams.toString()
    return `${url.pathname}${qs ? `?${qs}` : ''}${url.hash || ''}`
  }

  function currentSearch(): string {
    const qIdx = (route.fullPath || '').indexOf('?')
    return qIdx >= 0 ? `?${(route.fullPath || '').slice(qIdx + 1).split('#')[0]}` : ''
  }

  // 传给外层 VamisRoot 的位置快照：始终是完整宿主子路径（如 /pro/demo/orders），pro-admin 内部再按 basePath 剥前缀。
  const locationSnapshot = { pathname: route.path || '/pro/demo', search: currentSearch(), hash: '' }
  const routeListeners = new Set<() => void>()

  function syncSnapshot() {
    locationSnapshot.pathname = route.path || '/pro/demo'
    locationSnapshot.search = currentSearch()
    locationSnapshot.hash = ''
  }

  function updateLocation(to: string, replace?: boolean) {
    const target = withHostQuery(to)
    if (target === route.fullPath) {
      syncSnapshot()
      return
    }
    const nav = replace ? router.replace(target) : router.push(target)
    void nav.catch(() => {})
  }

  function jumpTo(to: string, opts?: { blank?: boolean }) {
    if (/^(?:https?:)?\/\//i.test(String(to || '')) || opts?.blank) {
      try {
        window.open(to, opts?.blank ? '_blank' : '_self')
      } catch {
        /* 测试环境无窗口打开能力时忽略 */
      }
      return
    }
    void router.push(withHostQuery(to)).catch(() => {})
  }

  const stopRouteWatch = watch(
    () => route.fullPath,
    () => {
      syncSnapshot()
      for (const fn of [...routeListeners]) fn()
    },
  )

  function watchRouteChange(fn: () => void) {
    routeListeners.add(fn)
    return () => { routeListeners.delete(fn) }
  }

  /** 演示站模拟 RBAC：给 Mock 业务请求附加 `?role=` 查询参数（真实系统由后端按 Bearer token 识别身份）。 */
  function attachRoleToApi(api: ApiObject): ApiObject {
    const rawUrl = String(api.url || '')
    if (!rawUrl.startsWith('/api/pro-mock/')) return api
    const [base, queryPart = ''] = rawUrl.split('?')
    const params = new URLSearchParams(queryPart)
    params.set('role', currentRole.value)
    const qs = params.toString()
    return { ...api, url: qs ? `${base}?${qs}` : base }
  }

  const rootData = computed(() => ({
    canApproveOrder: currentRole.value === 'admin',
    canViewAdminReport: currentRole.value === 'admin',
  }))

  function switchLocale(next: 'zh-CN' | 'en-US') {
    const query = { ...route.query }
    if (next === 'zh-CN') delete query.locale
    else query.locale = 'en-US'
    void router.replace({ path: route.path, query }).catch(() => {})
  }

  function toggleDemoLocale() {
    switchLocale(demoLocale.value === 'zh-CN' ? 'en-US' : 'zh-CN')
  }

  function switchLoginLayout(next: 'split' | 'center' | 'background') {
    const query = { ...route.query }
    if (next === 'split') delete query.loginLayout
    else query.loginLayout = next
    void router.replace({ path: route.path, query }).catch(() => {})
  }

  function bumpResetRevision() {
    setEnvCacheIdentity(proDemoCacheScope, { permissionRevision: `reset-rev-${Date.now()}` })
  }

  function dispose() {
    stopRouteWatch()
    routeListeners.clear()
  }

  const routeEnv: Partial<RendererEnv> = {
    location: locationSnapshot as RendererEnv['location'],
    parseLocation: false,
    jumpTo,
    watchRouteChange,
    updateLocation,
  }

  return {
    subPath,
    currentRole,
    demoLocale,
    chromeHintLabel,
    localeSwitchLabel,
    loginLayout,
    rootData,
    routeEnv,
    attachRoleToApi,
    toggleDemoLocale,
    switchLoginLayout,
    bumpResetRevision,
    dispose,
  }
}
