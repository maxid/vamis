<script lang="ts">
/** ProDemo 演示实例共享的缓存分区载体：`demoEnv.cacheScope` 与 `App` 订阅的失效目标指向同一 state。 */
export const proDemoCacheScope: Record<string, unknown> = { userId: 'admin' }
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VamisRoot } from '@maxid-open/vamis'
import {
  createAppSession,
  invalidateEnvCache,
  setEnvCacheIdentity,
  type ApiObject,
  type PlainObject,
  type RendererEnv,
} from '@maxid-open/vamis-core'
import '../register-pro-locales'
import { buildProDemoShellSchema } from '../pro-demo/demo-shell-schema'
import { demoRouteTargetFromInternalTo, internalLocationForDemoRoute } from '../pro-demo/host-location'
import { parseAppearanceConfig, readAppearanceConfig, writeAppearanceConfig } from '../pro-demo/appearance'
import type { AdminStyleConfig } from '@maxid-open/vamis-pro'

const SESSION_KEY = 'vamis-pro-demo-session'
const LOGIN_ROUTES = ['/pro/demo/login', '/pro/demo/login/sms', '/pro/demo/login/sso', '/pro/demo/login/verify'] as const

const route = useRoute()
const router = useRouter()
const style = ref<AdminStyleConfig>(readAppearanceConfig())
const designerOpen = ref(false)
const styleDraft = ref(JSON.stringify(style.value, null, 2))
const styleError = ref('')

function hostLocation() {
  const full = route.fullPath || '/pro/demo'
  const hash = full.indexOf('#')
  return hash >= 0 ? full.slice(0, hash) : full
}

function withHostQuery(target: string): string {
  const url = new URL(target, 'http://vamis.local')
  for (const key of ['locale', 'role'] as const) {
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

function localeBtnClass(target: 'zh-CN' | 'en-US'): string {
  return target === demoLocale.value
    ? 'rounded bg-primary px-2 py-0.5 text-primary-foreground'
    : 'rounded bg-muted px-2 py-0.5 text-foreground hover:bg-accent'
}

function switchLocale(next: 'zh-CN' | 'en-US') {
  const query = { ...route.query }
  if (next === 'zh-CN') delete query.locale
  else query.locale = 'en-US'
  void router.replace({ path: route.path, query }).catch(() => {})
}

const schema = computed(() =>
  buildProDemoShellSchema({
    style: style.value,
    role: currentRole.value,
    userName: demoDisplayUserName(session.identity.value?.name),
  }),
)
const rootData = computed(() => ({
  canApproveOrder: currentRole.value === 'admin',
  canViewAdminReport: currentRole.value === 'admin',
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
  return { ...api, url: qs ? `${base}?${qs}` : base }
}

const demoEnv: Partial<RendererEnv> = {
  location: locationSnapshot as RendererEnv['location'],
  parseLocation: false,
  cacheScope: proDemoCacheScope as PlainObject,
  fetcher: session.fetcher,
  apiRequestInterceptors: [attachRoleToApi],
  apiResponseInterceptors: [session.capture],
  actionHandlers: {
    proDemoLogout: async () => {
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
    proDemoControl: async () => ({ ok: true }),
    proDemoGuide: async () => {
      void router.push('/pro').catch(() => {})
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

function roleBtnClass(target: 'admin' | 'viewer'): string {
  return target === currentRole.value
    ? 'rounded bg-primary px-2 py-0.5 text-primary-foreground'
    : 'rounded bg-muted px-2 py-0.5 text-foreground hover:bg-accent'
}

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
  await postControl('/api/pro-mock/control/reset', {})
  roleRevision += 1
  setEnvCacheIdentity(proDemoCacheScope, { permissionRevision: `reset-rev-${roleRevision}` })
}

function openDesigner() {
  styleDraft.value = JSON.stringify(style.value, null, 2)
  styleError.value = ''
  designerOpen.value = true
}

function applyStyleDraft() {
  try {
    const next = parseAppearanceConfig(JSON.parse(styleDraft.value))
    style.value = next
    writeAppearanceConfig(next)
    styleDraft.value = JSON.stringify(next, null, 2)
    styleError.value = ''
  } catch (error) {
    styleError.value = error instanceof Error ? error.message : 'INVALID_STYLE'
  }
}

function patchStyle(partial: AdminStyleConfig) {
  const next = parseAppearanceConfig({
    ...style.value,
    ...partial,
    appearance: { ...style.value.appearance, ...partial.appearance },
  })
  style.value = next
  writeAppearanceConfig(next)
  styleDraft.value = JSON.stringify(next, null, 2)
  styleError.value = ''
}

const appearance = computed(() => style.value.appearance ?? {})

onBeforeUnmount(() => {
  stopRouteWatch()
  routeListeners.clear()
})
</script>

<template>
  <section data-pro-demo :data-pro-demo-path="subPath" class="flex h-full w-full min-h-0 min-w-0 flex-col overflow-y-auto">
    <div
      v-if="session.identity.value"
      class="mb-3 shrink-0 rounded-lg border bg-card px-3 py-2 text-card-foreground"
      data-pro-demo-control-bar
    >
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
        <span class="font-semibold">演示控制（Mock 数据）</span>
        <div class="flex items-center gap-1" role="group" aria-label="切换角色">
          <span>角色</span>
          <button type="button" data-demo-role-btn="admin" :class="roleBtnClass('admin')" :aria-pressed="currentRole === 'admin'" @click="switchRole('admin')">admin</button>
          <button type="button" data-demo-role-btn="viewer" :class="roleBtnClass('viewer')" :aria-pressed="currentRole === 'viewer'" @click="switchRole('viewer')">viewer</button>
        </div>
        <div class="flex items-center gap-1" role="group" aria-label="切换语言">
          <span>语言</span>
          <button type="button" data-demo-locale-btn="zh-CN" :class="localeBtnClass('zh-CN')" :aria-pressed="demoLocale === 'zh-CN'" @click="switchLocale('zh-CN')">中文</button>
          <button type="button" data-demo-locale-btn="en-US" :class="localeBtnClass('en-US')" :aria-pressed="demoLocale === 'en-US'" @click="switchLocale('en-US')">English</button>
        </div>
        <div class="flex items-center gap-1">
          <label for="pro-demo-delay">延时(ms)</label>
          <input id="pro-demo-delay" v-model="delayInput" type="number" min="0" max="10000" data-demo-delay-input class="w-20 rounded border bg-background px-1 py-0.5" />
          <button type="button" data-demo-delay-apply class="rounded border px-2 py-0.5 hover:bg-accent" @click="applyDelay">应用延时</button>
        </div>
        <div class="flex items-center gap-1">
          <label for="pro-demo-scenario">故障注入</label>
          <select id="pro-demo-scenario" v-model="scenarioInput" data-demo-scenario-select class="rounded border bg-background px-1 py-0.5">
            <option value="normal">正常</option>
            <option value="businessError">业务失败</option>
            <option value="fail500">500 HTML</option>
            <option value="unauthorized401">401 未登录</option>
            <option value="forbidden403">403 无权限</option>
            <option value="writeConflict">版本冲突</option>
          </select>
          <button type="button" data-demo-scenario-apply class="rounded border px-2 py-0.5 hover:bg-accent" @click="applyScenario">注入故障</button>
        </div>
        <button type="button" data-demo-reset class="rounded border px-2 py-0.5 hover:bg-accent" @click="resetDemoData">重置演示数据</button>
      </div>
    </div>
    <div v-if="designerOpen" data-pro-designer class="mb-3 shrink-0 rounded-lg border bg-card p-3 text-xs text-card-foreground">
      <div class="mb-2 grid grid-cols-2 gap-2 md:grid-cols-4">
        <label class="flex flex-col gap-1">布局
          <select data-style-layout class="rounded border bg-background px-1 py-0.5" :value="style.layout || 'side'" @change="patchStyle({ layout: ($event.target as HTMLSelectElement).value as AdminStyleConfig['layout'] })">
            <option value="side">side</option>
            <option value="top">top</option>
            <option value="mix">mix</option>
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
          <input data-style-brand type="color" class="h-7 w-full rounded border bg-background" :value="appearance.brandColor || '#2468f2'" @input="patchStyle({ appearance: { brandColor: ($event.target as HTMLInputElement).value } })" />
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
      </div>
      <label class="mb-1 block font-semibold" for="pro-demo-style">应用样式配置</label>
      <textarea id="pro-demo-style" v-model="styleDraft" data-style-config class="mb-2 h-28 w-full rounded border bg-background p-2 font-mono" />
      <div class="flex items-center gap-2">
        <button type="button" data-style-import class="rounded border px-2 py-0.5 hover:bg-accent" @click="applyStyleDraft">导入配置</button>
        <button type="button" class="rounded border px-2 py-0.5 hover:bg-accent" @click="designerOpen = false">关闭</button>
        <span v-if="styleError" data-style-error>{{ styleError }}</span>
      </div>
    </div>
    <div v-if="!session.identity.value" class="mb-3 flex shrink-0 items-center justify-end gap-2">
      <div class="flex items-center gap-1 text-xs" role="group" aria-label="切换语言">
        <button type="button" data-demo-locale-btn="zh-CN" :class="localeBtnClass('zh-CN')" :aria-pressed="demoLocale === 'zh-CN'" @click="switchLocale('zh-CN')">中文</button>
        <button type="button" data-demo-locale-btn="en-US" :class="localeBtnClass('en-US')" :aria-pressed="demoLocale === 'en-US'" @click="switchLocale('en-US')">English</button>
      </div>
      <button type="button" data-pro-style-open class="rounded border px-2 py-0.5 text-xs hover:bg-accent" @click="openDesigner">样式设计</button>
    </div>
    <div class="pro-demo-stage min-h-0 flex-1 overflow-hidden" style="--app-viewport-height: 100%">
      <VamisRoot :schema="schema" :data="rootData" :env="demoEnv" :locale="demoLocale" />
    </div>
  </section>
</template>
