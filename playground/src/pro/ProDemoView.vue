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

const route = useRoute()
const router = useRouter()

registerProRenderers()

const {
  style,
  designerOpen,
  styleDraft,
  styleError,
  appearance,
  brandPickerValue,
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
const { delayInput, scenarioInput, applyDelay, applyScenario, resetDemoData } = createProDemoMockControls({
  onResetRevision: hostState.bumpResetRevision,
})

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
  return { ...s, schemaUrl: `${s.schemaUrl}&styleRev=${styleRev.value}` }
})

const identity = computed(() => proSessionCtx.value?.session.identity.value ?? null)

async function switchRole(nextRole: 'admin' | 'viewer') {
  const session = proSessionCtx.value?.session
  const current = session?.identity.value
  if (!session || !current || (nextRole !== 'admin' && nextRole !== 'viewer')) return
  setEnvCacheIdentity(proDemoCacheScope, { userId: nextRole, permissionRevision: `role-rev-${Date.now()}` })
  session.update({
    token: current.token,
    role: nextRole,
    name: nextRole === 'admin' ? '系统管理员' : '访客用户',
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
  delayInput,
  scenarioInput,
  designerOpen,
  style,
  styleDraft,
  styleError,
  appearance,
  brandPickerValue,
  onDesignerKeydown,
  pinChrome,
  closeChrome,
  switchRole: (r: 'admin' | 'viewer') => { void switchRole(r) },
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
      <VamisRoot :schema="schema" :data="rootData" :env="demoEnv" :locale="demoLocale" />
    </div>
  </section>
</template>
