<script lang="ts">
import type { AdminStyleConfig, LoginShellVariant } from '@maxid-open/vamis-pro'

export interface ProDemoChromeModel {
  chromeOpen: boolean
  chromeHintLabel: string
  localeSwitchLabel: string
  identity: unknown
  currentRole: 'admin' | 'manager' | 'viewer'
  loginLayout: LoginShellVariant
  loginExpiredMode: 'page' | 'modal'
  setLoginExpiredMode: (mode: 'page' | 'modal') => void
  delayInput: number
  scenarioInput: string
  designerOpen: boolean
  style: AdminStyleConfig
  styleDraft: string
  styleError: string
  styleNotice: string
  hasUrlPreview: boolean
  appearance: NonNullable<AdminStyleConfig['appearance']>
  brandPickerValue: string
  brandPresets: readonly { theme: string; color: string }[]
  brandContrastWarning: string
  resetStyle: () => void
  saveStyleNow: () => void
  discardUrlPreview: () => void
  applyStyleFromUrl: (search?: string) => boolean
  shareStyleUrl: () => string
  copyStyleConfig: () => Promise<boolean>
  copyShareUrl: () => Promise<boolean>
  onDesignerKeydown: (event: KeyboardEvent) => void
  pinChrome: () => void
  closeChrome: () => void
  switchRole: (role: 'admin' | 'manager' | 'viewer') => void
  switchLoginLayout: (variant: LoginShellVariant) => void
  applyDelay: () => void
  applyScenario: () => void
  openDesigner: () => void
  closeDesigner: () => void
  applyStyleDraft: () => void
  patchStyle: (patch: AdminStyleConfig) => void
  clearBrandColor: () => void
  resetDemoData: () => void
  goProductPage: () => void
  toggleDemoLocale: () => void
}
</script>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps<{ chrome: ProDemoChromeModel }>()

const chromeWrapEl = ref<HTMLElement | null>(null)

function onDocumentPointerDown(event: PointerEvent) {
  if (!props.chrome.chromeOpen) return
  const root = chromeWrapEl.value
  if (root && event.target instanceof Node && root.contains(event.target)) return
  props.chrome.closeChrome()
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', props.chrome.onDesignerKeydown)
  props.chrome.applyStyleFromUrl()
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', props.chrome.onDesignerKeydown)
})
</script>

<template>
<div ref="chromeWrapEl" class="pro-demo-chrome-wrap">
  <button
    type="button"
    class="pro-demo-chrome-hint"
    data-pro-demo-chrome-hint
    :aria-expanded="chrome.chromeOpen"
    aria-controls="pro-demo-chrome"
    @click="chrome.pinChrome"
  >
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" class="size-3.5 shrink-0 opacity-85" aria-hidden="true">
      <path d="M2.5 5h11M2.5 11h11" opacity=".5" />
      <path d="M5.5 3.2v3.6M10.5 9.2v3.6" stroke-width="1.8" />
    </svg>
    <span>{{ chrome.chromeHintLabel }}</span>
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-2.5 shrink-0 opacity-75" aria-hidden="true">
      <path d="M2.5 4.5L6 8l3.5-3.5" />
    </svg>
  </button>
  <div
    id="pro-demo-chrome"
    class="pro-demo-chrome"
    :class="{ 'is-open': chrome.chromeOpen }"
    data-pro-demo-chrome
  >
  <div
    v-if="chrome.identity"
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
          <button type="button" class="pro-demo-seg-btn" data-demo-role-btn="admin" :aria-pressed="chrome.currentRole === 'admin'" @click="chrome.switchRole('admin')">admin</button>
          <button type="button" class="pro-demo-seg-btn" data-demo-role-btn="viewer" :aria-pressed="chrome.currentRole === 'viewer'" @click="chrome.switchRole('viewer')">viewer</button>
          <button type="button" class="pro-demo-seg-btn" data-demo-role-btn="manager" :aria-pressed="chrome.currentRole === 'manager'" @click="chrome.switchRole('manager')">manager</button>
        </div>
      </div>
      <div class="flex items-center gap-1.5">
        <label for="pro-demo-delay" class="pro-demo-label">延时(ms)</label>
        <input id="pro-demo-delay" v-model="chrome.delayInput" type="number" min="0" max="10000" data-demo-delay-input class="pro-demo-input" />
        <button type="button" data-demo-delay-apply class="pro-demo-action-btn" @click="chrome.applyDelay">应用延时</button>
      </div>
      <div class="flex items-center gap-1.5">
        <label for="pro-demo-scenario" class="pro-demo-label">故障注入</label>
        <select id="pro-demo-scenario" v-model="chrome.scenarioInput" data-demo-scenario-select class="pro-demo-select">
          <option value="normal">正常</option>
          <option value="businessError">业务失败</option>
          <option value="fail500">500 HTML</option>
          <option value="unauthorized401">401 未登录</option>
          <option value="forbidden403">403 无权限</option>
          <option value="writeConflict">版本冲突</option>
        </select>
        <button type="button" data-demo-scenario-apply class="pro-demo-action-btn" @click="chrome.applyScenario">注入故障</button>
      </div>
      <div class="flex items-center gap-1.5">
        <span class="pro-demo-label">登录过期</span>
        <button
          type="button"
          class="pro-demo-action-btn"
          data-demo-login-expired-toggle
          :data-demo-login-expired-mode="chrome.loginExpiredMode"
          :aria-pressed="chrome.loginExpiredMode === 'modal'"
          @click="chrome.setLoginExpiredMode(chrome.loginExpiredMode === 'modal' ? 'page' : 'modal')"
        >{{ chrome.loginExpiredMode === 'modal' ? '弹窗续登' : '跳登录页' }}</button>
      </div>
      <span class="pro-demo-sep" aria-hidden="true"></span>
      <div class="flex items-center gap-2">
        <button type="button" data-pro-style-open class="pro-demo-cta-btn" @click="chrome.openDesigner">样式设计</button>
        <button type="button" data-demo-reset class="pro-demo-action-btn" @click="chrome.resetDemoData">重置演示数据</button>
        <button type="button" data-pro-demo-back class="pro-demo-action-btn pro-demo-back-btn" @click="chrome.goProductPage">
          <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-3 shrink-0" aria-hidden="true">
            <path d="M10 6H2M5 3L2 6l3 3" />
          </svg>
          <span>返回产品页</span>
        </button>
        <button type="button" data-pro-demo-chrome-close class="pro-demo-icon-btn" aria-label="收起演示控制" title="收起演示控制" @click="chrome.closeChrome()">
          <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-3" aria-hidden="true">
            <path d="M2.5 7.5L6 4l3.5 3.5" />
          </svg>
        </button>
      </div>
    </div>
  </div>
  <div v-if="!chrome.identity" class="pro-demo-panel pro-demo-panel-surface rounded-xl">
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
          <button type="button" class="pro-demo-seg-btn" data-demo-login-layout="split" :aria-pressed="chrome.loginLayout === 'split'" @click="chrome.switchLoginLayout('split')">左右</button>
          <button type="button" class="pro-demo-seg-btn" data-demo-login-layout="center" :aria-pressed="chrome.loginLayout === 'center'" @click="chrome.switchLoginLayout('center')">居中</button>
          <button type="button" class="pro-demo-seg-btn" data-demo-login-layout="background" :aria-pressed="chrome.loginLayout === 'background'" @click="chrome.switchLoginLayout('background')">背景</button>
        </div>
      </div>
      <span class="pro-demo-sep" aria-hidden="true"></span>
      <div class="flex items-center gap-2">
        <button type="button" data-pro-style-open class="pro-demo-cta-btn" @click="chrome.openDesigner">样式设计</button>
        <button type="button" data-pro-demo-back class="pro-demo-action-btn pro-demo-back-btn" @click="chrome.goProductPage">
          <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-3 shrink-0" aria-hidden="true">
            <path d="M10 6H2M5 3L2 6l3 3" />
          </svg>
          <span>返回产品页</span>
        </button>
        <button type="button" data-pro-demo-chrome-close class="pro-demo-icon-btn" aria-label="收起演示控制" title="收起演示控制" @click="chrome.closeChrome()">
          <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="size-3" aria-hidden="true">
            <path d="M2.5 7.5L6 4l3.5 3.5" />
          </svg>
        </button>
      </div>
    </div>
  </div>
  </div>
  </div>
  <button
    v-if="!chrome.identity"
    type="button"
    class="pro-login-locale-btn"
    data-demo-locale-toggle
    :aria-label="chrome.localeSwitchLabel"
    :title="chrome.localeSwitchLabel"
    @click="chrome.toggleDemoLocale"
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18" />
    </svg>
  </button>
  <div v-if="chrome.designerOpen" class="pro-style-drawer" data-pro-style-drawer>
    <button type="button" class="pro-style-drawer__mask" aria-label="关闭样式设计" @click="chrome.closeDesigner" />
    <aside
      data-pro-designer
      class="pro-style-drawer__panel"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pro-style-drawer-title"
    >
      <div class="pro-style-drawer__head">
        <h2 id="pro-style-drawer-title">样式设计</h2>
        <button type="button" class="pro-style-drawer__close" @click="chrome.closeDesigner">关闭</button>
      </div>
      <div class="pro-style-drawer__body">
        <div class="mb-2 grid grid-cols-1 gap-2">
          <label class="flex flex-col gap-1">布局
            <select data-style-layout class="rounded border bg-background px-1 py-0.5" :value="chrome.style.layout || 'side'" @change="chrome.patchStyle({ layout: ($event.target as HTMLSelectElement).value as AdminStyleConfig['layout'] })">
              <option value="side">side</option>
              <option value="top">top</option>
              <option value="mix">mix</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">品牌落点
            <select data-style-brand-placement class="rounded border bg-background px-1 py-0.5" :value="chrome.style.brandPlacement || 'header'" @change="chrome.patchStyle({ brandPlacement: ($event.target as HTMLSelectElement).value as AdminStyleConfig['brandPlacement'] })">
              <option value="header">顶栏</option>
              <option value="aside">侧栏</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">面包屑落点
            <select data-style-breadcrumb class="rounded border bg-background px-1 py-0.5" :value="chrome.style.breadcrumbPlacement || 'main'" @change="chrome.patchStyle({ breadcrumbPlacement: ($event.target as HTMLSelectElement).value as AdminStyleConfig['breadcrumbPlacement'] })">
              <option value="main">内容区</option>
              <option value="header">顶栏</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">主题包
            <select data-style-theme class="rounded border bg-background px-1 py-0.5" :value="chrome.appearance.theme || 'cxd'" @change="chrome.patchStyle({ appearance: { theme: ($event.target as HTMLSelectElement).value as NonNullable<AdminStyleConfig['appearance']>['theme'] } })">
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
              <input data-style-brand type="color" class="h-7 min-w-0 flex-1 rounded border bg-background" :value="chrome.brandPickerValue" @input="chrome.patchStyle({ appearance: { brandColor: ($event.target as HTMLInputElement).value } })" />
              <button
                v-if="chrome.appearance.brandColor"
                type="button"
                data-style-brand-clear
                class="shrink-0 rounded border px-2 py-0.5 hover:bg-accent"
                @click="chrome.clearBrandColor"
              >取消</button>
            </span>
            <span class="mt-1 flex flex-wrap items-center gap-1.5" aria-label="预设品牌色">
              <button
                v-for="preset in chrome.brandPresets"
                :key="preset.theme"
                type="button"
                data-style-brand-preset
                :data-preset-color="preset.color"
                :title="preset.theme"
                :aria-label="'预设品牌色 ' + preset.theme"
                :aria-pressed="chrome.appearance.brandColor === preset.color"
                class="h-5 w-5 rounded-full border transition-transform hover:scale-110"
                :class="chrome.appearance.brandColor === preset.color ? 'ring-2 ring-primary ring-offset-2 ring-offset-background' : 'border-border'"
                :style="{ backgroundColor: preset.color }"
                @click="chrome.patchStyle({ appearance: { brandColor: preset.color } })"
              ></button>
            </span>
            <span v-if="chrome.brandContrastWarning" data-style-brand-warning class="text-xs leading-snug text-warning">{{ chrome.brandContrastWarning }}</span>
          </label>
          <label class="flex items-center gap-2">
            <input data-style-dark type="checkbox" :checked="chrome.appearance.dark === true" @change="chrome.patchStyle({ appearance: { dark: ($event.target as HTMLInputElement).checked } })" />
            深色
          </label>
          <label class="flex flex-col gap-1">密度
            <select data-style-density class="rounded border bg-background px-1 py-0.5" :value="chrome.appearance.density || 'compact'" @change="chrome.patchStyle({ appearance: { density: ($event.target as HTMLSelectElement).value as 'compact' | 'comfortable' } })">
              <option value="compact">紧凑</option>
              <option value="comfortable">舒适</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">壳圆角
            <select data-style-radius class="rounded border bg-background px-1 py-0.5" :value="chrome.appearance.chromeRadius || 'default'" @change="chrome.patchStyle({ appearance: { chromeRadius: ($event.target as HTMLSelectElement).value as 'default' | 'round' } })">
              <option value="default">默认</option>
              <option value="round">圆角</option>
            </select>
          </label>
          <label class="flex flex-col gap-1">侧栏宽
            <input data-style-sidebar type="number" min="160" max="480" class="rounded border bg-background px-1 py-0.5" :value="chrome.style.sidebarWidth ?? 220" @change="chrome.patchStyle({ sidebarWidth: Number(($event.target as HTMLInputElement).value) })" />
          </label>
          <label class="flex flex-col gap-1">顶栏高
            <input data-style-header type="number" min="48" max="96" class="rounded border bg-background px-1 py-0.5" :value="chrome.style.headerHeight ?? 56" @change="chrome.patchStyle({ headerHeight: Number(($event.target as HTMLInputElement).value) })" />
          </label>
          <label class="flex items-center gap-2">
            <input data-style-folded type="checkbox" :checked="chrome.style.sidebarFolded === true" @change="chrome.patchStyle({ sidebarFolded: ($event.target as HTMLInputElement).checked })" />
            折叠侧栏
          </label>
          <label class="flex items-center gap-2">
            <input data-style-footer type="checkbox" :checked="chrome.style.showFooter === true" @change="chrome.patchStyle({ showFooter: ($event.target as HTMLInputElement).checked })" />
            显示页脚
          </label>
          <label class="flex items-center gap-2">
            <input data-style-aside-footer type="checkbox" :checked="chrome.style.showAsideFooter === true" @change="chrome.patchStyle({ showAsideFooter: ($event.target as HTMLInputElement).checked })" />
            显示侧栏下部区
          </label>
          <label class="flex items-center gap-2">
            <input data-style-aside-dark type="checkbox" :checked="chrome.style.asideDark === true" @change="chrome.patchStyle({ asideDark: ($event.target as HTMLInputElement).checked })" />
            侧栏深色
          </label>
          <label class="flex flex-col gap-1">内容区宽度
            <select data-style-content-width class="rounded border bg-background px-1 py-0.5" :value="chrome.style.contentWidth || 'fluid'" @change="chrome.patchStyle({ contentWidth: ($event.target as HTMLSelectElement).value as 'fluid' | 'fixed' })">
              <option value="fluid">自适应</option>
              <option value="fixed">居中限宽</option>
            </select>
          </label>
          <label class="flex items-center gap-2">
            <input data-style-fixed-header type="checkbox" :checked="chrome.style.fixedHeader === true" @change="chrome.patchStyle({ fixedHeader: ($event.target as HTMLInputElement).checked })" />
            顶栏吸顶
          </label>
          <label class="flex items-center gap-2">
            <input data-style-show-header type="checkbox" :checked="chrome.style.showHeader !== false" @change="chrome.patchStyle({ showHeader: ($event.target as HTMLInputElement).checked })" />
            显示顶栏
          </label>
          <label class="flex items-center gap-2">
            <input data-style-show-menu type="checkbox" :checked="chrome.style.showMenu !== false" @change="chrome.patchStyle({ showMenu: ($event.target as HTMLInputElement).checked })" />
            显示菜单
          </label>
          <label class="flex items-center gap-2">
            <input data-style-color-weak type="checkbox" :checked="chrome.appearance.colorWeak === true" @change="chrome.patchStyle({ appearance: { colorWeak: ($event.target as HTMLInputElement).checked } })" />
            色弱辅助
          </label>
          <label class="flex items-center gap-2">
            <input data-style-gray-mode type="checkbox" :checked="chrome.appearance.grayMode === true" @change="chrome.patchStyle({ appearance: { grayMode: ($event.target as HTMLInputElement).checked } })" />
            灰色模式
          </label>
        </div>
        <div v-if="chrome.hasUrlPreview" class="mb-2 flex flex-wrap items-center gap-2 rounded border border-primary/40 bg-primary/5 p-2 text-xs" data-style-url-preview-bar>
          <span>URL 外观预览中（尚未落盘）</span>
          <button type="button" data-style-save class="rounded bg-primary px-2 py-0.5 text-primary-foreground" @click="chrome.saveStyleNow">保存外观</button>
          <button type="button" data-style-discard class="rounded border px-2 py-0.5 hover:bg-accent" @click="chrome.discardUrlPreview">放弃预览</button>
        </div>
        <label class="mb-1 block font-semibold" for="pro-demo-style">应用样式配置</label>
        <textarea id="pro-demo-style" v-model="chrome.styleDraft" data-style-config class="mb-2 h-28 w-full rounded border bg-background p-2 font-mono" />
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-style-import class="rounded border px-2 py-0.5 hover:bg-accent" @click="chrome.applyStyleDraft">导入配置</button>
          <button type="button" data-style-copy class="rounded border px-2 py-0.5 hover:bg-accent" @click="chrome.copyStyleConfig">复制配置</button>
          <button type="button" data-style-share-url class="rounded border px-2 py-0.5 hover:bg-accent" @click="chrome.copyShareUrl">复制分享链接</button>
          <button type="button" data-style-reset class="rounded border px-2 py-0.5 hover:bg-accent" @click="chrome.resetStyle">恢复默认</button>
          <span v-if="chrome.styleError" data-style-error class="text-xs text-destructive">{{ chrome.styleError }}</span>
          <span v-if="chrome.styleNotice" data-style-notice class="text-xs text-muted-foreground">{{ chrome.styleNotice }}</span>
        </div>
      </div>
    </aside>
  </div>
</template>
