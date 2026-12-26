<script lang="ts">
/** ProDemo 演示实例共享的缓存分区载体：`demoEnv.cacheScope` 与 `App` 订阅的失效目标指向同一 state。 */
export const proDemoCacheScope: Record<string, unknown> = { userId: 'admin' }
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VamisRoot } from '@maxid-open/vamis'
import { invalidateEnvCache, setEnvCacheIdentity, type ApiObject, type PlainObject, type RendererEnv } from '@maxid-open/vamis-core'
import { buildProDemoShellSchema } from '../pro-demo/demo-shell-schema'
import { demoRouteTargetFromInternalTo, internalLocationForDemoRoute } from '../pro-demo/host-location'

const SESSION_KEY = 'vamis-pro-demo-session'

interface DemoSession {
  token: string
  role: 'admin' | 'viewer'
  name: string
}

function readSavedSession(): DemoSession {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return { token: '', role: 'admin', name: '' }
    const parsed = JSON.parse(raw) as Partial<DemoSession>
    if (typeof parsed.token !== 'string' || !parsed.token) return { token: '', role: 'admin', name: '' }
    return {
      token: parsed.token,
      role: parsed.role === 'viewer' ? 'viewer' : 'admin',
      name: typeof parsed.name === 'string' ? parsed.name : '',
    }
  } catch {
    return { token: '', role: 'admin', name: '' }
  }
}

const initialSession = readSavedSession()
const session = reactive<DemoSession>({ ...initialSession })

function applySession(next: DemoSession) {
  session.token = next.token
  session.role = next.role
  session.name = next.name
  try {
    if (next.token) sessionStorage.setItem(SESSION_KEY, JSON.stringify(next))
    else sessionStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore storage quota errors */
  }
}

const route = useRoute()
const router = useRouter()

function isLoginPath(p: string): boolean {
  const norm = String(p || '').replace(/\/+$/, '')
  return norm === '/pro/demo/login'
}

const subPath = computed(() => {
  const raw = route.params.path
  if (Array.isArray(raw)) return raw.filter(Boolean).join('/')
  return raw ? String(raw) : ''
})

const currentRole = computed<'admin' | 'viewer'>(() => {
  if (route.query.role === 'viewer' || route.query.role === 'admin') return route.query.role
  return session.role
})
const schema = computed(() =>
  buildProDemoShellSchema({
    role: currentRole.value,
    userName: session.name || (currentRole.value === 'admin' ? '系统管理员' : '访客用户'),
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

// VamisRoot 会对 props.env 做浅展开：location 用共享可变对象引用，保证后续原地更新能读到最新位置。
const locationSnapshot = internalLocationForDemoRoute(route.path, currentSearch())
const routeListeners = new Set<() => void>()

function syncSnapshot() {
  const next = internalLocationForDemoRoute(route.path, currentSearch())
  // 未登录且不在登录页时，内部位置锁定到 /login（bare 无壳），不闪现后台外壳
  if (!session.token && next.pathname !== '/login') {
    next.pathname = '/login'
  }
  locationSnapshot.pathname = next.pathname
  locationSnapshot.search = next.search
  locationSnapshot.hash = next.hash
}
syncSnapshot()

const routeListenersFlush = () => {
  for (const fn of [...routeListeners]) fn()
}

function enforceLoginGuard() {
  if (!session.token && !isLoginPath(route.path)) {
    const redirect = route.fullPath && route.fullPath !== '/pro/demo' ? route.fullPath : ''
    void router
      .replace({ path: '/pro/demo/login', ...(redirect ? { query: { redirect } } : {}) })
      .catch(() => {})
  }
}

function attachRoleToApi(api: ApiObject): ApiObject {
  const rawUrl = String(api.url || '')
  if (!rawUrl.startsWith('/api/pro-mock/')) return api
  const [base, queryPart = ''] = rawUrl.split('?')
  const params = new URLSearchParams(queryPart)
  params.set('role', currentRole.value)
  const qs = params.toString()
  return { ...api, url: qs ? `${base}?${qs}` : base }
}

// normalized 响应拦截器仅在业务成功（result.ok）时触发，payload 即响应 data（含 token/role）
const captureLoginInterceptor = (payload: unknown, _response: unknown, api: ApiObject) => {
  const url = String(api.url || '')
  if (
    (url.includes('/api/pro-mock/auth/login') || url.includes('/api/pro-mock/auth/sms-login') || url.includes('/api/pro-mock/auth/2fa/login')) &&
    payload &&
    typeof payload === 'object'
  ) {
    const data = payload as { token?: string; role?: string; name?: string }
    if (typeof data.token === 'string' && data.token) {
      applySession({
        token: data.token,
        role: data.role === 'viewer' ? 'viewer' : 'admin',
        name: typeof data.name === 'string' ? data.name : '',
      })
    }
  }
  return payload
}

const demoEnv: Partial<RendererEnv> = {
  location: locationSnapshot as RendererEnv['location'],
  cacheScope: proDemoCacheScope as PlainObject,
  apiRequestInterceptors: [attachRoleToApi],
  apiResponseInterceptors: [captureLoginInterceptor],
  actionHandlers: {
    proDemoLogout: async () => {
      try {
        await fetch('/api/pro-mock/auth/logout', { method: 'POST', body: '{}' })
      } catch {
        /* ignore logout transport errors in demo */
      }
      applySession({ token: '', role: 'admin', name: '' })
      await router.replace('/pro/demo/login').catch(() => {})
      syncSnapshot()
      routeListenersFlush()
      return { ok: true }
    },
    proDemoClearCache: async (_input, ctx) => {
      invalidateEnvCache(ctx.env)
      try {
        sessionStorage.removeItem('amis-schema-cache')
      } catch {
        /* ignore */
      }
      return { cleared: true }
    },
  },
  jumpTo(to: string) {
    if (String(to || '').startsWith('/pro/demo')) {
      void router.push(to).catch(() => {})
    }
  },
  watchRouteChange(fn: () => void) {
    routeListeners.add(fn)
    return () => {
      routeListeners.delete(fn)
    }
  },
  updateLocation(to: string, replace?: boolean) {
    const target = demoRouteTargetFromInternalTo(to)
    if (target === route.fullPath) {
      syncSnapshot()
      return
    }
    const nav = replace ? router.replace(target) : router.push(target)
    void nav.catch(() => {})
  },
}

const stopRouteWatch = watch(
  () => route.fullPath,
  () => {
    syncSnapshot()
    routeListenersFlush()
    enforceLoginGuard()
  },
)

const stopSessionWatch = watch(
  () => session.token,
  (token, prev) => {
    if (token && !prev) {
      const rawRedirect = typeof route.query.redirect === 'string' ? route.query.redirect : ''
      const target =
        rawRedirect.startsWith('/pro/demo') && !isLoginPath(rawRedirect.split('?')[0] || '')
          ? rawRedirect
          : '/pro/demo/dashboard'
      if (isLoginPath(route.path)) {
        void router.push(target).catch(() => {})
      }
    } else if (!token) {
      syncSnapshot()
      routeListenersFlush()
      enforceLoginGuard()
    }
  },
)

// 初次挂载即执行未登录守卫（与同步锁住的 /login 快照配合，后台壳不会闪现）
enforceLoginGuard()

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
  if (nextRole !== 'admin' && nextRole !== 'viewer') return
  roleRevision += 1
  // 走 S2 完整身份缓存失效：递增 epoch、中止在途请求、清 Schema 缓存并通知 App 卸载旧页面实例
  setEnvCacheIdentity(proDemoCacheScope, { userId: nextRole, permissionRevision: `role-rev-${roleRevision}` })
  applySession({
    token: session.token,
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
  // 重置后触发当前页重挂拉取最新 Mock 数据，清掉旧失败态
  setEnvCacheIdentity(proDemoCacheScope, { permissionRevision: `reset-rev-${roleRevision}` })
}

onBeforeUnmount(() => {
  stopRouteWatch()
  stopSessionWatch()
  routeListeners.clear()
})
</script>

<template>
  <section data-pro-demo :data-pro-demo-path="subPath" class="w-full min-w-0 overflow-y-auto">
    <div
      v-if="session.token"
      class="mb-3 rounded-lg border bg-card px-3 py-2 text-card-foreground"
      data-pro-demo-control-bar
    >
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
        <span class="font-semibold">演示控制（Mock 数据）</span>
        <div class="flex items-center gap-1" role="group" aria-label="切换角色">
          <span>角色</span>
          <button type="button" data-demo-role-btn="admin" :class="roleBtnClass('admin')" :aria-pressed="currentRole === 'admin'" @click="switchRole('admin')">admin</button>
          <button type="button" data-demo-role-btn="viewer" :class="roleBtnClass('viewer')" :aria-pressed="currentRole === 'viewer'" @click="switchRole('viewer')">viewer</button>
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
    <VamisRoot :schema="schema" :data="rootData" :env="demoEnv" />
  </section>
</template>
