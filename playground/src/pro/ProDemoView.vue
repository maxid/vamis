<script lang="ts">
export { proDemoCacheScope } from './schema'
</script>

<script setup lang="ts">
/**
 * 【前端薄宿主】Pro 全站示例入口。
 * 业务后台完全由 <VamisRoot :schema="schema" /> 中 `type: 'pro-admin'` + `schemaUrl` 驱动；
 * 本文件只负责演示站测试台（角色/延时/故障注入/样式设计器）与外层 vue-router 透传。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VamisRoot } from '@maxid-open/vamis'
import { invalidateEnvCache, setEnvCacheIdentity, type PlainObject, type RendererEnv } from '@maxid-open/vamis-core'
import type { AdminStyleConfig, LoginShellVariant } from '@maxid-open/vamis-pro'
import '../register-pro-locales'
import {
  provideProAdminHost,
  provideProExtensions,
  registerProRenderers,
  type ProSessionContext,
} from '@maxid-open/vamis-pro/renderers'
import { buildProDemoAdminSchema, applyProDemoStyleOverlay, proDemoCacheScope } from './schema'
import { createProDemoHostState } from './demo-host-state'
import { createProDemoMockControls } from './demo-mock-controls'
import { createProDemoStyleDesigner } from './demo-style-designer'
import { buildKeylineLogoUri, proDemoBrandColor } from './brand-logo'
import ProDemoChrome, { type ProDemoChromeModel } from './ProDemoChrome.vue'
import { proDemoBlockRenderers } from './blocks'

const route = useRoute()
const router = useRouter()

registerProRenderers()

const {
  style,
  designerOpen,
  styleDraft,
  styleError,
  styleNotice,
  hasUrlPreview,
  appearance,
  brandPickerValue,
  brandPresets,
  brandContrastWarning,
  resetStyle,
  saveStyleNow,
  discardUrlPreview,
  applyStyleFromUrl,
  shareStyleUrl,
  copyStyleConfig,
  copyShareUrl,
  openDesigner,
  closeDesigner,
  applyStyleDraft,
  patchStyle,
  clearBrandColor,
  onDesignerKeydown,
} = createProDemoStyleDesigner()

const proSessionCtx = shallowRef<ProSessionContext | null>(null)
const hostState = createProDemoHostState({
  route,
  router,
  getIdentityRole: () => proSessionCtx.value?.session.identity.value?.role,
})
const {
  delayInput,
  scenarioInput,
  loginExpiredMode,
  setLoginExpiredMode,
  applyDelay,
  applyScenario,
  resetDemoData,
} = createProDemoMockControls({
  onResetRevision: hostState.bumpResetRevision,
})

const blockRenderers = proDemoBlockRenderers

// 模式 B 调用栈证据：
// pro-admin.ts:282 把 schema.protocol 传给 createAdminRuntime → runtime.ts:133 展开进 createAppSession.protocol →
// app-session.ts:100 createProtocolFetcher({ ...protocol, onClearSession: expire })；
// api-protocol.ts:254-258 sendTransport 优先调用 options.transport，而 HTTP 401 在 api-protocol.ts:299-307 内部触发
// handleSessionExpiredOnce → onClearSession(=expire) 清会话并跳登录（外层 wrapFetcher 在 session.fetcher 之外无法抢先拦截）。
// 因此宿主经 protocol.transport 在 HTTP 传输层注入：仅当模式为 modal 且 /api/pro-mock/ 非登录/控制接口返回 HTTP 401 时，
// 改投为 HTTP 200 + { status: 401, msg } 业务失败信封，使 session.fetcher 走普通业务失败分支而不清会话/不跳路由，并弹续登框。
// 非 401、非 pro-mock 或模式 A 一律原样透传给 window.fetch。
const loginExpiredDialogOpen = ref(false)
const reloginUsername = ref('')
const reloginPassword = ref('')
const reloginLoading = ref(false)
const reloginError = ref('')
const lastExpiredRequest = ref<{ method: string; url: string; msg: string } | null>(null)
const loginExpiredRetryHintVisible = ref(false)

let reloginGraceUntil = 0

function openLoginExpiredDialog(info: { method: string; url: string; msg: string }) {
  if (loginExpiredDialogOpen.value) return
  lastExpiredRequest.value = info
  loginExpiredRetryHintVisible.value = false
  reloginError.value = ''
  loginExpiredDialogOpen.value = true
}

function closeLoginExpiredDialog() {
  loginExpiredDialogOpen.value = false
  reloginPassword.value = ''
  reloginError.value = ''
}

async function submitRelogin() {
  if (reloginLoading.value) return
  reloginError.value = ''
  reloginLoading.value = true
  try {
    const res = await window.fetch('/api/pro-mock/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: reloginUsername.value.trim(), password: reloginPassword.value }),
    })
    const body = await res.json() as { status?: number; msg?: string; data?: { token?: string; role?: string; name?: string } }
    const data = body?.data
    if (!res.ok || body?.status !== 0 || !data?.token) {
      reloginError.value = body?.msg || '登录失败，请检查账号密码'
      return
    }
    const nextIdentity = {
      token: String(data.token),
      role: String(data.role || 'admin'),
      name: String(data.name || '系统管理员'),
    }
    try {
      sessionStorage.setItem('vamis-pro-demo-session', JSON.stringify(nextIdentity))
    } catch { /* storage unavailable */ }
    proSessionCtx.value?.session.update(nextIdentity)
    reloginPassword.value = ''
    loginExpiredDialogOpen.value = false
    reloginGraceUntil = Date.now() + 2000
    loginExpiredRetryHintVisible.value = true
  } catch (err) {
    reloginError.value = err instanceof Error && err.message ? err.message : '重新登录请求失败'
  } finally {
    reloginLoading.value = false
  }
}

async function proDemoTransport(url: string, init: RequestInit = {}): Promise<Response> {
  const response = await window.fetch(url, init)
  if (loginExpiredMode.value !== 'modal' || response.status !== 401) return response
  const pathname = new URL(url, window.location.origin).pathname
  if (
    !pathname.startsWith('/api/pro-mock/') ||
    pathname.startsWith('/api/pro-mock/auth/login') ||
    pathname.startsWith('/api/pro-mock/control/')
  ) {
    return response
  }
  const text = await response.text()
  let msg = '登录已过期，请重新登录'
  try {
    const parsed = JSON.parse(text) as { msg?: unknown } | null
    if (parsed && typeof parsed.msg === 'string' && parsed.msg) msg = parsed.msg
  } catch { /* keep fallback message */ }
  const method = String(init.method || 'GET').toUpperCase()
  if (Date.now() >= reloginGraceUntil) openLoginExpiredDialog({ method, url, msg })
  return new Response(JSON.stringify({ status: 401, msg }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  })
}

// 只读取 pro-admin 内建好的会话上下文（由 onSessionContext 同步回调），不在前端另建会话。
provideProAdminHost({
  onSessionContext: (ctx) => { proSessionCtx.value = ctx },
})

const adaptiveLogo = computed(() => buildKeylineLogoUri(proDemoBrandColor(style.value)))
provideProExtensions({
  hooks: {
    transformSchema: (raw) => applyProDemoStyleOverlay(raw, style.value, adaptiveLogo.value),
  },
})

// 本地样式变化时触发一次 schemaUrl 重拉，让 transformSchema 把最新样式合并进服务端下发的配置。
const styleRev = ref(0)
watch(style, () => { styleRev.value += 1 }, { deep: true })

const schema = computed(() => {
  const s = buildProDemoAdminSchema({
    role: hostState.currentRole.value,
    loginLayout: hostState.loginLayout.value,
    logo: adaptiveLogo.value,
  })
  return {
    ...s,
    protocol: { transport: proDemoTransport },
    schemaUrl: `${s.schemaUrl}&styleRev=${styleRev.value}`,
  }
})

const identity = computed(() => proSessionCtx.value?.session.identity.value ?? null)

async function switchRole(nextRole: 'admin' | 'manager' | 'viewer') {
  const session = proSessionCtx.value?.session
  const current = session?.identity.value
  if (!session || !current || (nextRole !== 'admin' && nextRole !== 'viewer' && nextRole !== 'manager')) return
  setEnvCacheIdentity(proDemoCacheScope, { userId: nextRole, permissionRevision: `role-rev-${Date.now()}` })
  session.update({
    token: current.token,
    role: nextRole,
    name: nextRole === 'admin' ? '系统管理员' : nextRole === 'manager' ? '部门主管' : '访客用户',
  })
  const leavingAdminOnlyPage = nextRole === 'viewer' && route.path.replace(/\/+$/, '') === '/pro/demo/reports'
  const targetPath = leavingAdminOnlyPage ? '/pro/demo/dashboard' : route.path
  await router.replace({ path: targetPath, query: { ...route.query, role: nextRole } }).catch(() => {})
}

const chromePinned = ref(false)
function pinChrome() { chromePinned.value = true }
function closeChrome() { chromePinned.value = false }

function goProductPage() {
  void router.push('/pro').catch(() => {})
}

const demoEnv: Partial<RendererEnv> = {
  ...hostState.routeEnv,
  cacheScope: proDemoCacheScope,
  apiRequestInterceptors: [hostState.attachRoleToApi],
  actionHandlers: {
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
      pinChrome()
      return { ok: true }
    },
    proDemoGuide: async () => {
      goProductPage()
      return { ok: true }
    },
    proDemoLogout: async () => {
      await proSessionCtx.value?.logout()
      return { ok: true }
    },
    proDemoToggleLocale: async () => {
      hostState.toggleDemoLocale()
      return { ok: true }
    },
    proDemoSwitchMenuPreviewRole: async (input: Record<string, unknown>) => {
      const raw = input?.role
      const nextRole = raw === 'viewer' || raw === 'manager' ? raw : 'admin'
      await switchRole(nextRole)
      return { ok: true, role: nextRole }
    },
  },
}

const {
  subPath,
  rootData,
  demoLocale,
} = hostState

const chromeModel: ProDemoChromeModel = reactive({
  chromeOpen: computed(() => chromePinned.value),
  chromeHintLabel: hostState.chromeHintLabel,
  localeSwitchLabel: hostState.localeSwitchLabel,
  identity,
  currentRole: hostState.currentRole,
  loginLayout: hostState.loginLayout,
  loginExpiredMode,
  setLoginExpiredMode,
  delayInput,
  scenarioInput,
  designerOpen,
  style,
  styleDraft,
  styleError,
  styleNotice,
  hasUrlPreview,
  appearance,
  brandPickerValue,
  brandPresets,
  brandContrastWarning,
  resetStyle,
  saveStyleNow,
  discardUrlPreview,
  applyStyleFromUrl,
  shareStyleUrl,
  copyStyleConfig,
  copyShareUrl,
  onDesignerKeydown,
  pinChrome,
  closeChrome,
  switchRole: (r: 'admin' | 'manager' | 'viewer') => { void switchRole(r) },
  switchLoginLayout: hostState.switchLoginLayout,
  applyDelay,
  applyScenario,
  openDesigner,
  closeDesigner,
  applyStyleDraft,
  patchStyle,
  clearBrandColor,
  resetDemoData,
  goProductPage,
  toggleDemoLocale: hostState.toggleDemoLocale,
})

onBeforeUnmount(() => {
  hostState.dispose()
})
</script>

<template>
  <section data-pro-demo :data-pro-demo-path="subPath" class="relative h-full w-full min-h-0 min-w-0 overflow-hidden">
    <ProDemoChrome :chrome="chromeModel" />
    <div class="pro-demo-stage absolute inset-0 overflow-hidden" style="--app-viewport-height: 100%">
      <VamisRoot :schema="schema" :data="rootData" :env="demoEnv" :renderers="blockRenderers" :locale="demoLocale" />
    </div>
    <div
      v-if="loginExpiredDialogOpen"
      class="fixed inset-0 z-[1300] flex items-center justify-center bg-background/70 p-4"
      data-login-expired-backdrop
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pro-login-expired-title"
        data-login-expired-dialog
        class="w-full max-w-sm rounded-xl border border-border bg-card p-5 text-card-foreground shadow-2xl"
      >
        <h3 id="pro-login-expired-title" class="text-base font-semibold text-foreground">登录状态已过期</h3>
        <p class="mt-1 text-xs text-muted-foreground">重新登录后留在当前页面继续操作，未保存的草稿不会丢失，原请求不会自动重发。</p>
        <p v-if="lastExpiredRequest" class="mt-2 break-all text-[11px] text-muted-foreground">
          {{ lastExpiredRequest.method }} {{ lastExpiredRequest.url }} · {{ lastExpiredRequest.msg }}
        </p>
        <form class="mt-4 space-y-3" @submit.prevent="submitRelogin">
          <label class="block text-xs font-medium text-foreground">
            账号
            <input
              v-model="reloginUsername"
              name="username"
              type="text"
              autocomplete="username"
              data-login-expired-username
              class="mt-1 w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground"
            >
          </label>
          <label class="block text-xs font-medium text-foreground">
            密码
            <input
              v-model="reloginPassword"
              name="password"
              type="password"
              autocomplete="current-password"
              data-login-expired-password
              class="mt-1 w-full rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground"
            >
          </label>
          <p v-if="reloginError" class="text-xs text-destructive" role="alert">{{ reloginError }}</p>
          <div class="flex justify-end gap-2 pt-1">
            <button
              type="button"
              data-login-expired-cancel
              class="rounded-md border border-border px-3 py-1.5 text-xs text-foreground hover:bg-accent"
              @click="closeLoginExpiredDialog"
            >取消</button>
            <button
              type="submit"
              data-login-expired-submit
              class="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              :disabled="reloginLoading"
            >{{ reloginLoading ? '登录中…' : '重新登录' }}</button>
          </div>
        </form>
      </div>
    </div>
    <div
      v-if="loginExpiredRetryHintVisible"
      data-login-expired-retry-hint
      role="status"
      class="fixed bottom-4 right-4 z-[1200] flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-xs text-foreground shadow-lg"
    >
      <span>原请求未自动重发，请确认后手动重试</span>
      <button
        type="button"
        aria-label="关闭提示"
        class="text-muted-foreground hover:text-foreground"
        @click="loginExpiredRetryHintVisible = false"
      >×</button>
    </div>
  </section>
</template>
