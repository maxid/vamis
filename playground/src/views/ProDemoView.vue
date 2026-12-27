<script lang="ts">
/** ProDemo 演示实例共享的缓存分区载体：`demoEnv.cacheScope` 与 `App` 订阅的失效目标指向同一 state。 */
export const proDemoCacheScope: Record<string, unknown> = { userId: 'admin' }
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VamisRoot } from '@maxid-open/vamis'
import {
  createAppSession,
  invalidateEnvCache,
  makeTranslator,
  setEnvCacheIdentity,
  type ApiObject,
  type InterceptorApi,
  type PlainObject,
  type RendererEnv,
} from '@maxid-open/vamis-core'
import '../register-pro-locales'
import { buildProDemoShellSchema } from '../pro-demo/demo-shell-schema'
import { demoRouteTargetFromInternalTo, internalLocationForDemoRoute } from '../pro-demo/host-location'
import { parseAppearanceConfig, readAppearanceConfig, themeBrandColor, writeAppearanceConfig } from '../pro-demo/appearance'
import { parseLoginLayout } from '../pro-demo/login-pages'
import { persistRememberedAccount, readRememberedAccount } from '../pro-demo/remember-account'
import {
  clearFirstLoginState,
  demoAccountOf,
  firstLoginRequestFlags,
  isFirstPasswordPending,
  markFirstLoginCompleted,
  setFirstPasswordPending,
} from '../pro-demo/first-login'
import type { AdminStyleConfig, LoginShellVariant } from '@maxid-open/vamis-pro'

const SESSION_KEY = 'vamis-pro-demo-session'
const LOGIN_ROUTES = ['/pro/demo/login', '/pro/demo/login/sms', '/pro/demo/login/sso', '/pro/demo/login/verify'] as const
const LOGIN_ENDPOINTS = ['/api/pro-mock/auth/login', '/api/pro-mock/auth/sms-login', '/api/pro-mock/auth/2fa/login'] as const
const FIRST_PASSWORD_ENDPOINT = '/api/pro-mock/auth/first-password'
const FIRST_PASSWORD_PATH = '/pro/demo/first-password'

const route = useRoute()
const router = useRouter()
const style = ref<AdminStyleConfig>(readAppearanceConfig())
const designerOpen = ref(false)
const chromePinned = ref(false)
const chromeWrapEl = ref<HTMLElement | null>(null)
const styleDraft = ref(JSON.stringify(style.value, null, 2))
const styleError = ref('')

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
  loginEndpoints: ['/api/pro-mock/auth/login', '/api/pro-mock/auth/sms-login', '/api/pro-mock/auth/2fa/login'],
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
const chromeOpen = computed(() => chromePinned.value)
const chromeHintLabel = computed(() => makeTranslator(demoLocale.value)('ProDemo.chrome.hint'))
const localeSwitchLabel = computed(() => makeTranslator(demoLocale.value)('ProDemo.header.localeSwitch'))
const loginLayout = computed(() => parseLoginLayout(route.query.loginLayout))

const DEFAULT_IDENTITY_NAMES = new Set([
  '系统管理员',
  '访客用户',
  'Administrator',
  'Guest',
  'ProDemo.identity.admin',
  'ProDemo.identity.guest',
])

/** 默认身份走词包 key，切语言才会跟着变；宿主自定义姓名仍按字面量显示。 */
function demoDisplayUserName(name: string | undefined): string | undefined {
  if (!name || DEFAULT_IDENTITY_NAMES.has(name)) return undefined
  return name
}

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

const schema = computed(() =>
  buildProDemoShellSchema({
    style: style.value,
    role: currentRole.value,
    userName: demoDisplayUserName(session.identity.value?.name),
    loginLayout: loginLayout.value,
  }),
)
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

const demoEnv: Partial<RendererEnv> = {
  location: locationSnapshot as RendererEnv['location'],
  parseLocation: false,
  cacheScope: proDemoCacheScope as PlainObject,
  fetcher: session.fetcher,
  apiRequestInterceptors: [attachRoleToApi],
  apiResponseInterceptors: [captureAndFirstLogin],
  actionHandlers: {
    proDemoLogout: async () => {
      setFirstPasswordPending(false)
      await session.logout()
      return { ok: true }
    },
    proDemoClearCache: async (_input, ctx) => {
      invalidateEnvCache(ctx.env)
      try { sessionStorage.removeItem('amis-schema-cache') } catch { /* ignore */ }
      return { cleared: true }
    },
    proDemoStyle: async () => {
      openDesigner()
      return { ok: true }
    },
    proDemoControl: async () => {
      chromePinned.value = true
      return { ok: true }
    },
    proDemoGuide: async () => {
      goProductPage()
      return { ok: true }
    },
    proDemoToggleLocale: async () => {
      toggleDemoLocale()
      return { ok: true }
    },
  },
  jumpTo(to: string) {
    if (String(to || '').startsWith('/pro/demo')) void router.push(withHostQuery(to)).catch(() => {})
  },
  watchRouteChange(fn: () => void) {
    routeListeners.add(fn)
    return () => { routeListeners.delete(fn) }
  },
  updateLocation(to: string, replace?: boolean) {
    const target = withHostQuery(demoRouteTargetFromInternalTo(to))
    if (target === route.fullPath) {
      syncSnapshot()
      return
    }
    const nav = replace ? router.replace(target) : router.push(target)
    void nav.catch(() => {})
  },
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

const delayInput = ref(0)
const scenarioInput = ref('normal')
let roleRevision = 0

async function postControl(path: string, body: Record<string, unknown>) {
  await window.fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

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

async function applyDelay() {
  const ms = Math.max(0, Math.min(10000, Number(delayInput.value) || 0))
  delayInput.value = ms
  await postControl('/api/pro-mock/control/delay', { delayMs: ms })
}

async function applyScenario() {
  await postControl('/api/pro-mock/control/scenario', { scenario: scenarioInput.value })
}

async function resetDemoData() {
  delayInput.value = 0
  scenarioInput.value = 'normal'
  clearFirstLoginState()
  await postControl('/api/pro-mock/control/reset', {})
  roleRevision += 1
  setEnvCacheIdentity(proDemoCacheScope, { permissionRevision: `reset-rev-${roleRevision}` })
}

function openDesigner() {
  styleDraft.value = JSON.stringify(style.value, null, 2)
  styleError.value = ''
  designerOpen.value = true
}

function closeDesigner() {
  designerOpen.value = false
}

function pinChrome() {
  chromePinned.value = true
}

function goProductPage() {
  void router.push('/pro').catch(() => {})
}

function onChromePointerDown(event: PointerEvent) {
  if (!chromePinned.value) return
  const root = chromeWrapEl.value
  if (root && event.target instanceof Node && root.contains(event.target)) return
  chromePinned.value = false
}

function onDesignerKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && designerOpen.value) closeDesigner()
}

function applyStyleDraft() {
  try {
    persistStyle(parseAppearanceConfig(JSON.parse(styleDraft.value)))
  } catch (error) {
    styleError.value = error instanceof Error ? error.message : 'INVALID_STYLE'
  }
}

function persistStyle(next: AdminStyleConfig) {
  writeAppearanceConfig(next)
  style.value = readAppearanceConfig()
  styleDraft.value = JSON.stringify(style.value, null, 2)
  styleError.value = ''
}

function patchStyle(partial: AdminStyleConfig) {
  persistStyle(parseAppearanceConfig({
    ...style.value,
    ...partial,
    appearance: { ...style.value.appearance, ...partial.appearance },
  }))
}

function clearBrandColor() {
  const appearanceNext = { ...(style.value.appearance ?? {}) }
  delete appearanceNext.brandColor
  persistStyle(parseAppearanceConfig({ ...style.value, appearance: appearanceNext }))
}

const appearance = computed(() => style.value.appearance ?? {})
const brandPickerValue = computed(() => appearance.value.brandColor || themeBrandColor(appearance.value.theme))

onMounted(() => {
  document.addEventListener('pointerdown', onChromePointerDown)
  document.addEventListener('keydown', onDesignerKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onChromePointerDown)
  document.removeEventListener('keydown', onDesignerKeydown)
  stopRouteWatch()
  routeListeners.clear()
})
</script>

<template>
  <section data-pro-demo :data-pro-demo-path="subPath" class="relative h-full w-full min-h-0 min-w-0 overflow-hidden">
    <div ref="chromeWrapEl" class="pro-demo-chrome-wrap">
    <button
      type="button"
      class="pro-demo-chrome-hint"
      data-pro-demo-chrome-hint
      :aria-expanded="chromeOpen"
      aria-controls="pro-demo-chrome"
      @click="pinChrome"
    >
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" class="size-3.5 shrink-0 opacity-85" aria-hidden="true">
        <path d="M2.5 5h11M2.5 11h11" opacity=".5" />
        <path d="M5.5 3.2v3.6M10.5 9.2v3.6" stroke-width="1.8" />
      </svg>
      <span>{{ chromeHintLabel }}</span>
      <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-2.5 shrink-0 opacity-75" aria-hidden="true">
        <path d="M2.5 4.5L6 8l3.5-3.5" />
      </svg>
    </button>
    <div
      id="pro-demo-chrome"
      class="pro-demo-chrome"
      :class="{ 'is-open': chromeOpen }"
      data-pro-demo-chrome
    >
    <div
      v-if="session.identity.value"
      class="pro-demo-panel pro-demo-panel-surface rounded-xl"
      data-pro-demo-control-bar
    >
      <div class="pro-demo-panel-row flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 px-3.5 py-2 text-xs">
        <span class="pro-demo-title">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" class="size-3.5 shrink-0 opacity-85" aria-hidden="true">
            <path d="M2.5 5h11M2.5 11h11" opacity=".5" />
            <path d="M5.5 3.2v3.6M10.5 9.2v3.6" stroke-width="1.8" />
          </svg>
          <span class="font-semibold">演示控制</span>
          <span class="pro-demo-tag">Mock 数据</span>
        </span>
        <span class="pro-demo-sep" aria-hidden="true"></span>
        <div class="flex items-center gap-1.5" role="group" aria-label="切换角色">
          <span class="pro-demo-label">角色</span>
          <div class="pro-demo-seg-group">
            <button type="button" class="pro-demo-seg-btn" data-demo-role-btn="admin" :aria-pressed="currentRole === 'admin'" @click="switchRole('admin')">admin</button>
            <button type="button" class="pro-demo-seg-btn" data-demo-role-btn="viewer" :aria-pressed="currentRole === 'viewer'" @click="switchRole('viewer')">viewer</button>
          </div>
        </div>
        <div class="flex items-center gap-1.5">
          <label for="pro-demo-delay" class="pro-demo-label">延时(ms)</label>
          <input id="pro-demo-delay" v-model="delayInput" type="number" min="0" max="10000" data-demo-delay-input class="pro-demo-input" />
          <button type="button" data-demo-delay-apply class="pro-demo-action-btn" @click="applyDelay">应用延时</button>
        </div>
        <div class="flex items-center gap-1.5">
          <label for="pro-demo-scenario" class="pro-demo-label">故障注入</label>
          <select id="pro-demo-scenario" v-model="scenarioInput" data-demo-scenario-select class="pro-demo-select">
            <option value="normal">正常</option>
            <option value="businessError">业务失败</option>
            <option value="fail500">500 HTML</option>
            <option value="unauthorized401">401 未登录</option>
            <option value="forbidden403">403 无权限</option>
            <option value="writeConflict">版本冲突</option>
          </select>
          <button type="button" data-demo-scenario-apply class="pro-demo-action-btn" @click="applyScenario">注入故障</button>
        </div>
        <span class="pro-demo-sep" aria-hidden="true"></span>
        <div class="flex items-center gap-2">
          <button type="button" data-pro-style-open class="pro-demo-cta-btn" @click="openDesigner">样式设计</button>
          <button type="button" data-demo-reset class="pro-demo-action-btn" @click="resetDemoData">重置演示数据</button>
          <button type="button" data-pro-demo-back class="pro-demo-action-btn pro-demo-back-btn" @click="goProductPage">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-3 shrink-0" aria-hidden="true">
              <path d="M10 6H2M5 3L2 6l3 3" />
            </svg>
            <span>返回产品页</span>
          </button>
          <button type="button" data-pro-demo-chrome-close class="pro-demo-icon-btn" aria-label="收起演示控制" title="收起演示控制" @click="chromePinned = false">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-3" aria-hidden="true">
              <path d="M2.5 7.5L6 4l3.5 3.5" />
            </svg>
          </button>
        </div>
      </div>
    </div>
    <div v-if="!session.identity.value" class="pro-demo-panel pro-demo-panel-surface rounded-xl">
      <div class="pro-demo-panel-row flex flex-wrap items-center justify-center gap-x-3 gap-y-2 px-3.5 py-2 text-xs">
        <span class="pro-demo-title">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" class="size-3.5 shrink-0 opacity-85" aria-hidden="true">
            <path d="M2.5 5h11M2.5 11h11" opacity=".5" />
            <path d="M5.5 3.2v3.6M10.5 9.2v3.6" stroke-width="1.8" />
          </svg>
          <span class="font-semibold">演示控制</span>
          <span class="pro-demo-tag">登录页</span>
        </span>
        <span class="pro-demo-sep" aria-hidden="true"></span>
        <div class="flex items-center gap-1.5" role="group" aria-label="切换登录布局">
          <span class="pro-demo-label">布局</span>
          <div class="pro-demo-seg-group">
            <button type="button" class="pro-demo-seg-btn" data-demo-login-layout="split" :aria-pressed="loginLayout === 'split'" @click="switchLoginLayout('split')">左右</button>
            <button type="button" class="pro-demo-seg-btn" data-demo-login-layout="center" :aria-pressed="loginLayout === 'center'" @click="switchLoginLayout('center')">居中</button>
            <button type="button" class="pro-demo-seg-btn" data-demo-login-layout="background" :aria-pressed="loginLayout === 'background'" @click="switchLoginLayout('background')">背景</button>
          </div>
        </div>
        <span class="pro-demo-sep" aria-hidden="true"></span>
        <div class="flex items-center gap-2">
          <button type="button" data-pro-style-open class="pro-demo-cta-btn" @click="openDesigner">样式设计</button>
          <button type="button" data-pro-demo-back class="pro-demo-action-btn pro-demo-back-btn" @click="goProductPage">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-3 shrink-0" aria-hidden="true">
              <path d="M10 6H2M5 3L2 6l3 3" />
            </svg>
            <span>返回产品页</span>
          </button>
          <button type="button" data-pro-demo-chrome-close class="pro-demo-icon-btn" aria-label="收起演示控制" title="收起演示控制" @click="chromePinned = false">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-3" aria-hidden="true">
              <path d="M2.5 7.5L6 4l3.5 3.5" />
            </svg>
          </button>
        </div>
      </div>
    </div>
    </div>
    </div>
    <div class="pro-demo-stage absolute inset-0 overflow-hidden" style="--app-viewport-height: 100%">
      <VamisRoot :schema="schema" :data="rootData" :env="demoEnv" :locale="demoLocale" />
    </div>
    <button
      v-if="!session.identity.value"
      type="button"
      class="pro-login-locale-btn"
      data-demo-locale-toggle
      :aria-label="localeSwitchLabel"
      :title="localeSwitchLabel"
      @click="toggleDemoLocale"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </svg>
    </button>
    <div v-if="designerOpen" class="pro-style-drawer" data-pro-style-drawer>
      <button type="button" class="pro-style-drawer__mask" aria-label="关闭样式设计" @click="closeDesigner" />
      <aside
        data-pro-designer
        class="pro-style-drawer__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pro-style-drawer-title"
      >
        <div class="pro-style-drawer__head">
          <h2 id="pro-style-drawer-title">样式设计</h2>
          <button type="button" class="pro-style-drawer__close" @click="closeDesigner">关闭</button>
        </div>
        <div class="pro-style-drawer__body">
          <div class="mb-2 grid grid-cols-1 gap-2">
            <label class="flex flex-col gap-1">布局
              <select data-style-layout class="rounded border bg-background px-1 py-0.5" :value="style.layout || 'side'" @change="patchStyle({ layout: ($event.target as HTMLSelectElement).value as AdminStyleConfig['layout'] })">
                <option value="side">side</option>
                <option value="top">top</option>
                <option value="mix">mix</option>
              </select>
            </label>
            <label class="flex flex-col gap-1">品牌落点
              <select data-style-brand-placement class="rounded border bg-background px-1 py-0.5" :value="style.brandPlacement || 'header'" @change="patchStyle({ brandPlacement: ($event.target as HTMLSelectElement).value as AdminStyleConfig['brandPlacement'] })">
                <option value="header">顶栏</option>
                <option value="aside">侧栏</option>
              </select>
            </label>
            <label class="flex flex-col gap-1">面包屑落点
              <select data-style-breadcrumb class="rounded border bg-background px-1 py-0.5" :value="style.breadcrumbPlacement || 'main'" @change="patchStyle({ breadcrumbPlacement: ($event.target as HTMLSelectElement).value as AdminStyleConfig['breadcrumbPlacement'] })">
                <option value="main">内容区</option>
                <option value="header">顶栏</option>
              </select>
            </label>
            <label class="flex flex-col gap-1">主题包
              <select data-style-theme class="rounded border bg-background px-1 py-0.5" :value="appearance.theme || 'cxd'" @change="patchStyle({ appearance: { theme: ($event.target as HTMLSelectElement).value as NonNullable<AdminStyleConfig['appearance']>['theme'] } })">
                <option value="cxd">云舍</option>
                <option value="antd">仿 AntD</option>
                <option value="ang">ang</option>
                <option value="green">翠绿</option>
                <option value="amber">琥珀</option>
                <option value="gold">金色</option>
              </select>
            </label>
            <label class="flex flex-col gap-1">品牌色
              <span class="flex items-center gap-2">
                <input data-style-brand type="color" class="h-7 min-w-0 flex-1 rounded border bg-background" :value="brandPickerValue" @input="patchStyle({ appearance: { brandColor: ($event.target as HTMLInputElement).value } })" />
                <button
                  v-if="appearance.brandColor"
                  type="button"
                  data-style-brand-clear
                  class="shrink-0 rounded border px-2 py-0.5 hover:bg-accent"
                  @click="clearBrandColor"
                >取消</button>
              </span>
            </label>
            <label class="flex items-center gap-2">
              <input data-style-dark type="checkbox" :checked="appearance.dark === true" @change="patchStyle({ appearance: { dark: ($event.target as HTMLInputElement).checked } })" />
              深色
            </label>
            <label class="flex flex-col gap-1">密度
              <select data-style-density class="rounded border bg-background px-1 py-0.5" :value="appearance.density || 'compact'" @change="patchStyle({ appearance: { density: ($event.target as HTMLSelectElement).value as 'compact' | 'comfortable' } })">
                <option value="compact">紧凑</option>
                <option value="comfortable">舒适</option>
              </select>
            </label>
            <label class="flex flex-col gap-1">壳圆角
              <select data-style-radius class="rounded border bg-background px-1 py-0.5" :value="appearance.chromeRadius || 'default'" @change="patchStyle({ appearance: { chromeRadius: ($event.target as HTMLSelectElement).value as 'default' | 'round' } })">
                <option value="default">默认</option>
                <option value="round">圆角</option>
              </select>
            </label>
            <label class="flex flex-col gap-1">侧栏宽
              <input data-style-sidebar type="number" min="160" max="480" class="rounded border bg-background px-1 py-0.5" :value="style.sidebarWidth ?? 220" @change="patchStyle({ sidebarWidth: Number(($event.target as HTMLInputElement).value) })" />
            </label>
            <label class="flex flex-col gap-1">顶栏高
              <input data-style-header type="number" min="48" max="96" class="rounded border bg-background px-1 py-0.5" :value="style.headerHeight ?? 56" @change="patchStyle({ headerHeight: Number(($event.target as HTMLInputElement).value) })" />
            </label>
            <label class="flex items-center gap-2">
              <input data-style-folded type="checkbox" :checked="style.sidebarFolded === true" @change="patchStyle({ sidebarFolded: ($event.target as HTMLInputElement).checked })" />
              折叠侧栏
            </label>
            <label class="flex items-center gap-2">
              <input data-style-footer type="checkbox" :checked="style.showFooter === true" @change="patchStyle({ showFooter: ($event.target as HTMLInputElement).checked })" />
              显示页脚
            </label>
            <label class="flex items-center gap-2">
              <input data-style-aside-footer type="checkbox" :checked="style.showAsideFooter === true" @change="patchStyle({ showAsideFooter: ($event.target as HTMLInputElement).checked })" />
              显示侧栏下部区
            </label>
            <label class="flex items-center gap-2">
              <input data-style-aside-dark type="checkbox" :checked="style.asideDark === true" @change="patchStyle({ asideDark: ($event.target as HTMLInputElement).checked })" />
              侧栏深色
            </label>
          </div>
          <label class="mb-1 block font-semibold" for="pro-demo-style">应用样式配置</label>
          <textarea id="pro-demo-style" v-model="styleDraft" data-style-config class="mb-2 h-28 w-full rounded border bg-background p-2 font-mono" />
          <div class="flex items-center gap-2">
            <button type="button" data-style-import class="rounded border px-2 py-0.5 hover:bg-accent" @click="applyStyleDraft">导入配置</button>
            <span v-if="styleError" data-style-error>{{ styleError }}</span>
          </div>
        </div>
      </aside>
    </div>
  </section>
</template>
