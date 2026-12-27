<script lang="ts">
export { proDemoCacheScope } from '../pro-demo/demo-session'
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { VamisRoot } from '@maxid-open/vamis'
import { invalidateEnvCache, type PlainObject, type RendererEnv } from '@maxid-open/vamis-core'
import '../register-pro-locales'
import type { AdminStyleConfig } from '@maxid-open/vamis-pro'
import { buildProDemoShellSchema } from '../pro-demo/demo-shell-schema'
import { createProDemoSessionContext, demoDisplayUserName } from '../pro-demo/demo-session'
import { createProDemoMockControls } from '../pro-demo/demo-mock-controls'
import { createProDemoStyleDesigner } from '../pro-demo/demo-style-designer'
import { setFirstPasswordPending } from '../pro-demo/first-login'

const route = useRoute()
const router = useRouter()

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

const {
  session,
  cacheScope,
  subPath,
  currentRole,
  demoLocale,
  chromeHintLabel,
  localeSwitchLabel,
  loginLayout,
  rootData,
  routeEnv,
  apiRequestInterceptors,
  apiResponseInterceptors,
  switchRole,
  toggleDemoLocale,
  switchLoginLayout,
  bumpResetRevision,
  dispose: disposeSession,
} = createProDemoSessionContext({ route, router })

const { delayInput, scenarioInput, applyDelay, applyScenario, resetDemoData } = createProDemoMockControls({
  onResetRevision: bumpResetRevision,
})

const chromePinned = ref(false)
const chromeWrapEl = ref<HTMLElement | null>(null)
const chromeOpen = computed(() => chromePinned.value)

const schema = computed(() =>
  buildProDemoShellSchema({
    style: style.value,
    role: currentRole.value,
    userName: demoDisplayUserName(session.identity.value?.name),
    loginLayout: loginLayout.value,
  }),
)

const demoEnv: Partial<RendererEnv> = {
  ...routeEnv,
  cacheScope: cacheScope as PlainObject,
  fetcher: session.fetcher,
  apiRequestInterceptors,
  apiResponseInterceptors,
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

onMounted(() => {
  document.addEventListener('pointerdown', onChromePointerDown)
  document.addEventListener('keydown', onDesignerKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onChromePointerDown)
  document.removeEventListener('keydown', onDesignerKeydown)
  disposeSession()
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
