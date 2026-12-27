<script setup lang="ts">
import { computed, nextTick, onBeforeMount, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { Button } from '@maxid-open/vamis-ui'
import ChromeSwitch from './components/ChromeSwitch.vue'
import SiteSearch from './components/SiteSearch.vue'
import { withBase } from './docs/base'
import { hydrateDocProgress, setShowDocProgress, showDocProgress } from './docs/doc-progress-pref'
import { docViewport, hydrateDocViewport, setDocViewport } from './docs/doc-viewport'
import { publishPreviewChrome, withoutThemeTransition } from './docs/preview-frame'
import { applyThemeChrome } from '@maxid-open/vamis-core'
import { buildSiteLogoFaviconHref, hydrateSiteChrome, writeSiteChrome, type ThemePack } from './docs/site-chrome'

const GITHUB_REPO = 'https://github.com/maxid/vamis'
const compareHref = withBase('/sdk/compare.html')

const route = useRoute()

function navClass(prefix: string, exact = false) {
  const active = exact ? route.path === prefix : route.path === prefix || route.path.startsWith(`${prefix}/`)
  return active ? 'bg-primary text-primary-foreground hover:bg-primary' : ''
}

function docsNavClass() {
  const path = route.path
  const active =
    path === '/' ||
    path === '/docs' ||
    (path.startsWith('/docs/') && !path.startsWith('/docs/style'))
  return active ? 'bg-primary text-primary-foreground hover:bg-primary' : ''
}

const packs: { id: ThemePack; label: string; color: string }[] = [
  { id: 'cxd', label: '云舍', color: '#2468f2' },
  { id: 'antd', label: '仿 AntD', color: '#1677ff' },
  { id: 'ang', label: 'ang', color: '#7266ba' },
  { id: 'green', label: '翠绿', color: '#007617' },
  { id: 'amber', label: '琥珀', color: '#9b4500' },
  { id: 'gold', label: '金色', color: '#8f6a00' },
]

const dark = ref(false)
const density = ref<'compact' | 'comfortable'>('compact')
const pack = ref<ThemePack>('cxd')

function isProDemoRoute() {
  return route.name === 'pro-demo' || route.name === 'pro-demo-sub'
}

const isProLanding = computed(() => route.name === 'pro')

/** /pro 宣传页：站点顶栏默认收起，鼠标滑到顶部热区或顶栏本身时展开，移出后延迟收回。 */
const proNavVisible = ref(false)
const proHeaderRef = ref<HTMLElement | null>(null)
/** 收起时整数像素 top（底边停在视口上方 4px），避免 transform 合成层文字模糊与半像素抖动 */
const proNavHiddenTop = ref(-120)
let proNavResizeObs: ResizeObserver | undefined
let proNavHideTimer: ReturnType<typeof setTimeout> | undefined
let lastProPointerY = 9999

function syncProNavHiddenTop() {
  const h = proHeaderRef.value?.offsetHeight
  if (h) proNavHiddenTop.value = -(Math.ceil(h) + 4)
}

function bindProNavResizeObserver(active: boolean) {
  if (typeof ResizeObserver === 'undefined') return
  proNavResizeObs?.disconnect()
  proNavResizeObs = undefined
  if (!active) return
  void nextTick(() => {
    syncProNavHiddenTop()
    if (!isProLanding.value || !proHeaderRef.value) return
    proNavResizeObs = new ResizeObserver(() => syncProNavHiddenTop())
    proNavResizeObs.observe(proHeaderRef.value)
  })
}

function clearProNavHideTimer() {
  if (proNavHideTimer !== undefined) {
    clearTimeout(proNavHideTimer)
    proNavHideTimer = undefined
  }
}

function showProNav() {
  if (!isProLanding.value) return
  clearProNavHideTimer()
  proNavVisible.value = true
}

function scheduleHideProNav() {
  if (!isProLanding.value || proNavHideTimer !== undefined) return
  proNavHideTimer = setTimeout(() => {
    proNavHideTimer = undefined
    if (!isProLanding.value) return
    // 复查指针仍在顶栏完整 footprint 内则不收，避免滑出动画中误收吞掉用户点击
    const openH = proHeaderRef.value?.offsetHeight || 72
    if (lastProPointerY <= openH + 4) return
    proNavVisible.value = false
  }, 180)
}

/** 按指针真实坐标与顶栏最终完整高度判定，避免滑出动画中途位置造成误判。 */
function onProNavPointer(event: Event) {
  if (!isProLanding.value) return
  const y = (event as MouseEvent).clientY
  if (typeof y !== 'number' || Number.isNaN(y)) return
  lastProPointerY = y
  if (y <= 12) {
    showProNav()
    return
  }
  if (!proNavVisible.value) return
  const openH = proHeaderRef.value?.offsetHeight || 72
  if (y > openH + 4) scheduleHideProNav()
  else clearProNavHideTimer()
}

function bindProNavListeners(bind: boolean) {
  if (typeof window === 'undefined') return
  if (bind) {
    window.addEventListener('pointermove', onProNavPointer, { passive: true })
    window.addEventListener('pointerdown', onProNavPointer, { passive: true })
  } else {
    window.removeEventListener('pointermove', onProNavPointer)
    window.removeEventListener('pointerdown', onProNavPointer)
  }
}

watch(
  isProLanding,
  (active) => {
    clearProNavHideTimer()
    proNavVisible.value = false
    proNavHiddenTop.value = -120
    bindProNavListeners(active)
    bindProNavResizeObserver(active)
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('pro-landing-page', active)
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  clearProNavHideTimer()
  bindProNavListeners(false)
  bindProNavResizeObserver(false)
  if (typeof document !== 'undefined') {
    document.documentElement.classList.remove('pro-landing-page')
  }
})

function applySiteChromeRefs() {
  const chrome = hydrateSiteChrome()
  dark.value = chrome.dark
  density.value = chrome.density
  pack.value = chrome.pack
}

function applyChrome() {
  // 全屏演示由 App.appearance 接管文档主题；宿主顶栏此时不在场，不能再写回 cxd。
  if (isProDemoRoute()) return
  withoutThemeTransition(() => {
    applyThemeChrome({ dark: dark.value, density: density.value, pack: pack.value })
  })
  publishPreviewChrome()
}

onBeforeMount(() => {
  applySiteChromeRefs()
  hydrateDocViewport()
  hydrateDocProgress()
  applyChrome()
})

watch([dark, density, pack], () => {
  writeSiteChrome({ dark: dark.value, density: density.value, pack: pack.value })
})

watch(density, () => {
  if (isProDemoRoute()) return
  document.documentElement.dataset.density = density.value
  publishPreviewChrome()
})

const goldProBadgeStyle = {
  background: 'linear-gradient(135deg, #fef3c7 0%, #fbbf24 45%, #d97706 100%)',
  color: '#451a03',
  boxShadow: '0 0 0 2px var(--card), 0 2px 6px rgb(180 83 9 / 28%)',
}

const proHeaderGoldBgStyle = {
  backgroundImage: [
    'radial-gradient(ellipse 26% 150% at 4% 50%, rgb(251 191 36 / 0.16), transparent 75%)',
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 16 16'%3E%3Cpath d='M-4 4L4 -4M0 16L16 0M12 20L20 12' stroke='%23d97706' stroke-opacity='0.07' stroke-width='1'/%3E%3C/svg%3E\")",
  ].join(', '),
}

const proGoldHairlineStyle = {
  background: 'linear-gradient(90deg, transparent 0%, rgb(245 158 11 / 0.6) 25%, #fbbf24 50%, rgb(217 119 6 / 0.6) 75%, transparent 100%)',
}

function syncFavicon() {
  if (typeof document === 'undefined') return
  const color = packs.find((item) => item.id === pack.value)?.color ?? packs[0]!.color
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (link) link.href = buildSiteLogoFaviconHref(color, isProLanding.value)
}

watch([pack, isProLanding], syncFavicon, { immediate: true })

watch(() => route.name, (name, prev) => {
  const demo = name === 'pro-demo' || name === 'pro-demo-sub'
  const wasDemo = prev === 'pro-demo' || prev === 'pro-demo-sub'
  if (wasDemo && !demo) {
    void nextTick(() => {
      applySiteChromeRefs()
      applyChrome()
    })
  }
})

/** 等 switch 先画出滑块过渡，再关色/边动画。否则 theme-changing 会把密度/外观开关掐成瞬切。 */
watch(
  [dark, pack],
  () => {
    requestAnimationFrame(() => applyChrome())
  },
  { flush: 'post' },
)
</script>

<template>
  <RouterView v-if="route.name === 'pro-demo' || route.name === 'pro-demo-sub'" />
  <div
    v-else
    :class="isProLanding ? 'min-h-full w-full bg-background text-foreground' : 'flex h-full flex-col overflow-hidden bg-background text-foreground'"
  >
    <!-- /pro 顶部悬停热区：站点导航收起时常驻顶部 12px 隐形触发条 -->
    <div
      v-if="isProLanding && !proNavVisible"
      data-pro-nav-hotzone
      class="fixed inset-x-0 top-0 z-[60] h-3"
      aria-hidden="true"
      @mouseenter="showProNav"
      @click="showProNav"
    />
    <header
      ref="proHeaderRef"
      :data-pro-auto-hide="isProLanding ? (proNavVisible ? 'open' : 'closed') : undefined"
      :style="isProLanding ? { top: proNavVisible ? '0px' : `${proNavHiddenTop}px`, ...proHeaderGoldBgStyle } : undefined"
      :class="isProLanding
        ? [
            'fixed inset-x-0 z-50 bg-card transition-[top] duration-200 ease-out',
            proNavVisible ? 'shadow-lg' : 'shadow-none',
          ]
        : 'shrink-0 border-b bg-card'"
      @mouseenter="showProNav"
      @mouseleave="scheduleHideProNav"
    >
      <div
        :class="isProLanding
          ? 'mx-auto flex w-full max-w-[1800px] flex-wrap items-center justify-between gap-3 px-4 py-3 xl:flex-nowrap'
          : 'mx-auto flex w-full max-w-[1800px] flex-wrap items-center justify-between gap-3 px-4 py-3'"
      >
        <div
          :class="isProLanding
            ? 'flex min-w-0 items-center gap-4 xl:[&_button]:min-w-0 xl:[&_button]:overflow-hidden xl:[&_button>span:first-child]:min-w-0 xl:[&_button>span:first-child]:overflow-hidden xl:[&_button>span:first-child>span:last-child]:truncate'
            : 'flex min-w-0 items-center gap-4'"
        >
          <div :class="isProLanding ? 'flex shrink-0 items-center gap-2.5 whitespace-nowrap' : 'flex items-center gap-2.5'">
            <!-- 品牌主标：01 棱切拼块 V 白边徽章，内层色块跟随 --primary 主题包换色，白边保证深色卡片轮廓；/pro 挂金角标 -->
            <span :class="isProLanding ? 'relative mr-2 inline-flex shrink-0' : 'relative inline-flex shrink-0'">
              <svg class="size-10" viewBox="0 0 64 64" aria-hidden="true" data-site-brand-logo="01-facet-v">
                <rect width="64" height="64" rx="12" fill="#ffffff" />
                <rect x="4" y="4" width="56" height="56" rx="8" style="fill: var(--primary)" />
                <g transform="translate(4 4) scale(0.875)" fill="#ffffff">
                  <path d="M6 16H18L30 38L36 27L46 34L38 52H22Z" />
                  <path d="M39 23L45 12H57L49 30Z" />
                </g>
              </svg>
              <span
                v-if="isProLanding"
                data-pro-logo-badge
                :style="goldProBadgeStyle"
                class="pointer-events-none absolute -right-2 -top-2 rounded-[5px] px-1 text-[9px] font-extrabold leading-[1.35] tracking-wide"
              >PRO</span>
            </span>
            <div>
              <p class="font-mono text-[11px] tracking-[0.22em] text-primary">VAMIS / lcdp.ir/v1</p>
              <h1 class="text-lg font-semibold tracking-tight">Schema 即页面</h1>
            </div>
          </div>
          <SiteSearch />
        </div>
        <div
          :class="isProLanding
            ? 'flex flex-wrap items-center gap-3 [&_nav]:flex-wrap [&_nav_a]:whitespace-nowrap xl:flex-nowrap xl:[&>*]:shrink-0 xl:[&_nav]:flex-nowrap xl:[&_nav_a]:shrink-0'
            : 'flex flex-wrap items-center gap-3'"
        >
          <div class="flex items-center gap-0.5" role="radiogroup" aria-label="主题">
            <button
              v-for="item in packs"
              :key="item.id"
              type="button"
              role="radio"
              class="doc-theme-dot flex size-5 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
              :aria-label="item.label"
              :aria-checked="pack === item.id"
              :data-label="item.label"
              @click="pack = item.id"
            >
              <span
                class="size-2.5 rounded-full transition"
                :class="pack === item.id ? 'ring-2 ring-foreground ring-offset-1 ring-offset-card' : ''"
                :style="{ background: item.color }"
              />
            </button>
          </div>
          <div class="flex items-center gap-2">
            <ChromeSwitch
              :model-value="density === 'comfortable'"
              off-text="紧凑"
              on-text="舒适"
              aria-label="密度"
              @update:model-value="density = $event ? 'comfortable' : 'compact'"
            />
            <ChromeSwitch
              :model-value="dark"
              off-text="浅色"
              on-text="深色"
              aria-label="外观"
              @update:model-value="dark = $event"
            />
            <ChromeSwitch
              :model-value="docViewport === 'mobile'"
              off-text="桌面"
              on-text="移动"
              aria-label="预览视口"
              @update:model-value="setDocViewport($event ? 'mobile' : 'desktop')"
            />
            <ChromeSwitch
              :model-value="showDocProgress"
              off-text="隐藏"
              on-text="进度"
              aria-label="侧栏进度"
              @update:model-value="setShowDocProgress($event)"
            />
          </div>
          <nav class="flex gap-2 text-sm">
            <RouterLink to="/" class="rounded-md px-3 py-1.5 hover:bg-accent" :class="docsNavClass()">
              文档
            </RouterLink>
            <RouterLink
              to="/components"
              class="rounded-md px-3 py-1.5 hover:bg-accent"
              :class="navClass('/components')"
            >
              组件
            </RouterLink>
            <RouterLink to="/style" class="rounded-md px-3 py-1.5 hover:bg-accent" :class="navClass('/style')">
              样式
            </RouterLink>
            <RouterLink to="/examples" class="rounded-md px-3 py-1.5 hover:bg-accent" :class="navClass('/examples')">
              示例
            </RouterLink>
            <RouterLink
              to="/pro"
              data-site-nav="pro"
              class="rounded-md px-3 py-1.5 hover:bg-accent"
              :class="navClass('/pro')"
            >
              Pro
            </RouterLink>
            <RouterLink
              to="/editor"
              class="rounded-md px-3 py-1.5 hover:bg-accent"
              :class="navClass('/editor', true)"
            >
              编辑器
            </RouterLink>
            <a :href="compareHref" class="rounded-md px-3 py-1.5 hover:bg-accent">对照</a>
          </nav>
          <Button
            as="a"
            variant="ghost"
            size="icon-xs"
            :href="GITHUB_REPO"
            target="_blank"
            rel="noreferrer"
            aria-label="GitHub 仓库"
            title="GitHub"
          >
            <svg class="size-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path
                d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
              />
            </svg>
          </Button>
        </div>
      </div>
      <div
        v-if="isProLanding"
        data-pro-header-gold-line
        class="pointer-events-none absolute inset-x-0 bottom-0 h-[2px]"
        :style="proGoldHairlineStyle"
        aria-hidden="true"
      ></div>
    </header>
    <main :class="isProLanding ? 'w-full' : 'mx-auto flex min-h-0 w-full max-w-[1800px] flex-1 flex-col px-4 py-3'">
      <RouterView v-slot="{ Component }">
        <component :is="Component" :class="isProLanding ? 'w-full' : 'min-h-0 flex-1'" />
      </RouterView>
    </main>
  </div>
</template>
