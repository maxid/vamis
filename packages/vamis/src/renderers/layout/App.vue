<script lang="ts">
import { computed as computedRef, defineComponent, type PropType } from 'vue'
import { provideDefinitions, useDefinitions } from '@maxid-open/vamis-core'
import type { SchemaObject as DefinitionsSchemaObject } from '@maxid-open/vamis-core'

/** 当前页 Schema 顶层的 `definitions` 就近优先、缺项回退外层根定义（对齐 Amis App.resolveDefinitions）。 */
const AppPageDefinitionsScope = defineComponent({
  name: 'AppPageDefinitionsScope',
  props: {
    definitions: {
      type: Object as PropType<Record<string, DefinitionsSchemaObject> | undefined>,
      default: undefined,
    },
  },
  setup(props, { slots }) {
    const parent = useDefinitions()
    const merged = computedRef<Record<string, DefinitionsSchemaObject>>(() => ({
      ...(parent?.value || {}),
      ...(props.definitions || {}),
    }))
    provideDefinitions(merged)
    return () => slots.default?.()
  },
})
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, type CSSProperties } from 'vue'
import {
  SchemaRenderer,
  appBrandName,
  appBreadcrumb,
  appDefaultPage,
  appFlat,
  appLayoutNav,
  appRouteTrail,
  appLocationKey,
  appMatchRoute,
  appNav,
  appNotFoundPage,
  appReplaceUrlParams,
  appRouteByPath,
  appRoutes,
  appSlot,
  applySchemaEnv,
  buildAppSearch,
  confirmEnvRouteGuard,
  createVamisEvent,
  eventEvalData,
  isRouteGuardBypassed,
  onEnvCacheInvalidate,
  parseAppLocation,
  parseAppQuery,
  provideAppRouteOwner,
  replaceSchemaText,
  requestApi,
  resolveIcon,
  runOnEvent,
  runWithRouteGuardBypass,
  schemaEnvIsMobile,
  translateSchemaText,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type AppCurrentPageSnapshot,
  type AppLocationState,
  type AppNavItem,
  type AppRouteOwner,
  type AppShellMotionConfig,
  type PlainObject,
  type ProgressBarConfig,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { VamisIcon } from '@maxid-open/vamis-ui'
import VamisOverlay from '../../overlay/VamisOverlay.vue'
import AppAsideNav from './AppAsideNav.vue'
import { createAppProgressController } from './appProgress'
import IconMark from '../IconMark.vue'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { APP_RUNTIME_LOCALES } from './App.locale'

registerComponentRuntimeLocales(APP_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()
const rt = (key: string) => translateComponentRuntime(env, key)
let mounted = false
let disposed = false

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.round(value)))
}

const progressBarConfig = computed(() => {
  const raw = props.schema.progressBar
  if (raw === true) {
    return { height: 2, showSpinner: false, delayMs: 120, minVisibleMs: 200, scope: 'shell' as const }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const cfg = raw as ProgressBarConfig
  if (cfg.enabled === false) return null
  const delayMs = typeof cfg.delayMs === 'number' && Number.isFinite(cfg.delayMs) && cfg.delayMs >= 0 ? cfg.delayMs : 120
  const minVisibleMs =
    typeof cfg.minVisibleMs === 'number' && Number.isFinite(cfg.minVisibleMs) && cfg.minVisibleMs >= 0
      ? cfg.minVisibleMs
      : 200
  return {
    height: clampInt(cfg.height, 1, 4, 2),
    showSpinner: cfg.showSpinner === true,
    delayMs,
    minVisibleMs,
    scope: cfg.scope === 'viewport' ? ('viewport' as const) : ('shell' as const),
  }
})
const progressBarCtl = createAppProgressController(() => ({
  delayMs: progressBarConfig.value?.delayMs ?? 120,
  minVisibleMs: progressBarConfig.value?.minVisibleMs ?? 200,
}))
const progressBarState = progressBarCtl.state

type AppLoadingInfo = {
  kind: 'route-schema' | 'route-nav' | 'app-api'
  key?: string
  phase: 'start' | 'success' | 'error' | 'skipped' | 'reset'
}

function emitAppLoading(loading: boolean, info: AppLoadingInfo) {
  if (progressBarConfig.value) {
    if (loading) progressBarCtl.start(info.kind === 'route-nav' ? { immediate: true } : undefined)
    else if (info.phase === 'reset') progressBarCtl.reset()
    else progressBarCtl.done()
  }
  if (typeof env.onAppSchemaLoadingChange === 'function') {
    env.onAppSchemaLoadingChange(loading, info)
  }
}

watch(
  () => !!progressBarConfig.value,
  (enabled, wasEnabled) => {
    if (!enabled && wasEnabled) progressBarCtl.reset()
  },
)

const resolvedMotion = computed(() => {
  const raw = props.schema.motion
  if (raw !== true && (!raw || typeof raw !== 'object' || Array.isArray(raw))) return null
  const cfg = (raw === true ? {} : raw) as AppShellMotionConfig
  const sidebar = cfg.sidebar !== false
  return {
    sidebar,
    submenu: cfg.submenu !== undefined ? cfg.submenu === true : sidebar,
    flyout: cfg.flyout !== undefined ? cfg.flyout === true : sidebar,
    page: cfg.page === 'fade' || cfg.page === 'fade-slide' ? cfg.page : false,
    durationMs: clampInt(cfg.durationMs, 100, 500, 280),
    collapseWidth: clampInt(cfg.collapseWidth, 48, 96, 64),
  }
})
const menuIndicator = computed(() => props.schema.menuStyle === 'indicator')

const brand = computed(() => appBrandName(props.schema, data.value))
const header = computed(() => appSlot(props.schema, 'header'))
const asideHeader = computed(() => appSlot(props.schema, 'asideHeader'))
const asideBefore = computed(() => appSlot(props.schema, 'asideBefore'))
const asideAfter = computed(() => appSlot(props.schema, 'asideAfter'))
const asideFooter = computed(() => appSlot(props.schema, 'asideFooter'))
const footer = computed(() => appSlot(props.schema, 'footer'))
const brandInAside = computed(() =>
  !!layout.value && layout.value !== 'top' && props.schema.brandPlacement === 'aside',
)
const breadcrumbInHeader = computed(() => !!layout.value && props.schema.breadcrumbPlacement === 'header')
const asideDark = computed(() => props.schema.asideDark === true)
const showHeaderVisible = computed(() => props.schema.showHeader !== false)
const menuVisible = computed(() => props.schema.showMenu !== false)
const menuHeaderVisible = computed(() => props.schema.menuHeader !== false)
const fixedHeaderEnabled = computed(() => props.schema.fixedHeader === true)
const fixedContentMaxWidth = computed(() => {
  if (props.schema.contentWidth !== 'fixed') return undefined
  const raw = props.schema.contentMaxWidth
  const n = typeof raw === 'number' && Number.isFinite(raw) ? raw : 1200
  return n > 0 ? n : 1200
})
const fixedHeaderStyle = computed<CSSProperties | undefined>(() =>
  fixedHeaderEnabled.value ? { position: 'sticky', top: '0px', zIndex: 30 } : undefined,
)
// 显式布局可单独用于嵌入区域；只有 viewport 才占用整个视口。旧 Schema 保持原样。
const viewport = computed(() => props.schema.viewport === true)
const layout = computed(() => {
  const value = props.schema.layout
  if (value === 'side' || value === 'top' || value === 'mix') return value
  return viewport.value ? 'side' : undefined
})
function pixelSize(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? `${value}px` : undefined
}
const shellStyle = computed(() => ({
  '--app-sidebar-width': pixelSize(props.schema.sidebarWidth),
  '--app-header-height': pixelSize(props.schema.headerHeight),
}))
const logoSrc = computed(() => {
  const logo = props.schema.logo
  if (typeof logo !== 'string') return ''
  if (!layout.value) return logo.startsWith('http') || logo.includes('/') ? logo : ''
  return logo.startsWith('<svg') ? `data:image/svg+xml,${encodeURIComponent(logo)}` : logo
})

/* ---------- api 拉 pages（json>data>pages） ---------- */
const remotePages = ref<unknown>(null)
const pagesReady = ref(true)
const apiLoading = ref(false)
let apiSerial = 0

function extractPages(value: unknown): unknown {
  if (!value || typeof value !== 'object') return undefined
  const rec = value as Record<string, unknown>
  if (rec.pages != null) return rec.pages
  if (rec.data && typeof rec.data === 'object' && (rec.data as Record<string, unknown>).pages != null) {
    return (rec.data as Record<string, unknown>).pages
  }
  if (Array.isArray(value)) return value
  return undefined
}

function localizeSchema<T>(schema: T): T {
  return replaceSchemaText(
    translateSchemaText(schema, env.translate),
    env.replaceText,
    env.replaceTextIgnoreKeys,
  )
}

const appSchema = computed<SchemaObject>(() => {
  void env.locale
  return localizeSchema({
    ...props.schema,
    pages: remotePages.value != null ? (remotePages.value as SchemaObject['pages']) : props.schema.pages,
  })
})
const nav = computed(() => appNav(appSchema.value, data.value))
const routes = computed(() => appRoutes(appSchema.value, data.value))

async function reloadApp(extra?: PlainObject) {
  if (extra && typeof extra === 'object' && !Array.isArray(extra)) setAppData(extra)
  const api = props.schema.api
  if (!api) return
  const serial = ++apiSerial
  apiLoading.value = true
  pagesReady.value = remotePages.value != null
  emitAppLoading(true, { kind: 'app-api', key: 'app-api', phase: 'start' })
  let outcome: 'success' | 'error' = 'success'
  try {
    const result = await requestApi(api, { env, data: data.value, reason: 'init' }, { defaultMethod: 'get' })
    if (serial !== apiSerial) return
    if (result.skipped) return
    if (!result.ok) {
      outcome = 'error'
      const msg = result.payload.msg || rt('App.runtime.loadFailed')
      env.notify('error', msg)
      return
    }
    const normalized = applySchemaEnv(result.data, env.locale, schemaEnvIsMobile())
    const pages = extractPages(normalized)
    if (pages != null) remotePages.value = pages
  } catch (error) {
    outcome = 'error'
    if (serial === apiSerial) {
      env.notify('error', error instanceof Error ? error.message : rt('App.runtime.loadFailed'))
    }
  } finally {
    if (serial === apiSerial) {
      apiLoading.value = false
      pagesReady.value = true
      emitAppLoading(false, { kind: 'app-api', key: 'app-api', phase: outcome })
    }
  }
}

/* ---------- 路由（位置契约：hash #/path?query 与宿主路由隔离；守卫通过后才提交本地位置） ---------- */
const hostRouter = typeof env.watchRouteChange === 'function' || !!env.location

function readCurrentLocation(): AppLocationState {
  if (hostRouter && env.location) return parseAppLocation(env.location)
  if (typeof window === 'undefined' || !window.location) return parseAppLocation('/')
  return parseAppLocation({
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
  })
}

function windowHref(): string {
  if (typeof window === 'undefined') return ''
  return `${window.location.pathname}${window.location.search}${window.location.hash}`
}

const rootEl = ref<HTMLElement | null>(null)
const inDocPreview = computed(() => !!rootEl.value?.closest('.doc-play__preview'))
const loc = ref<AppLocationState>(readCurrentLocation())

let committedBrowserHref = !hostRouter ? windowHref() : ''
let navIndexCounter = typeof window !== 'undefined' && Number.isInteger(Number(window.history.state?.__vamisNavIdx))
  ? Number(window.history.state.__vamisNavIdx)
  : 0
let committedNavIdx = navIndexCounter
let committedNavKey = typeof window !== 'undefined' && typeof window.history.state?.__vamisNavKey === 'string'
  ? String(window.history.state.__vamisNavKey)
  : ''
let entryKeySeed = 0
let revertingTo: { href: string; timer: ReturnType<typeof setTimeout> } | null = null
let locationFlushScheduled = false
let extNavToken = 0

function nextEntryKey(): string {
  return `vamis-${Date.now().toString(36)}-${++entryKeySeed}-${Math.floor(Math.random() * 1e6).toString(36)}`
}

function stampEntryState(idx: number, key: string) {
  if (typeof window === 'undefined' || !window.history?.replaceState) return
  try {
    window.history.replaceState(
      { ...(window.history.state || {}), __vamisNavIdx: idx, __vamisNavKey: key },
      '',
      window.location.href,
    )
  } catch {
    /* ignore */
  }
}

function stampInitialEntry() {
  if (hostRouter || typeof window === 'undefined') return
  const state = window.history.state || {}
  if (Number.isInteger(state.__vamisNavIdx) && typeof state.__vamisNavKey === 'string') {
    committedNavIdx = Number(state.__vamisNavIdx)
    committedNavKey = String(state.__vamisNavKey)
    navIndexCounter = Math.max(navIndexCounter, committedNavIdx)
  } else {
    committedNavKey = committedNavKey || nextEntryKey()
    committedNavIdx = navIndexCounter
    stampEntryState(committedNavIdx, committedNavKey)
  }
  committedBrowserHref = windowHref()
}

function adoptCurrentEntryStamp() {
  if (typeof window === 'undefined') return
  const state = window.history.state || {}
  if (Number.isInteger(state.__vamisNavIdx) && typeof state.__vamisNavKey === 'string') {
    committedNavIdx = Number(state.__vamisNavIdx)
    committedNavKey = String(state.__vamisNavKey)
    navIndexCounter = Math.max(navIndexCounter, committedNavIdx)
  } else {
    committedNavIdx = ++navIndexCounter
    committedNavKey = nextEntryKey()
    stampEntryState(committedNavIdx, committedNavKey)
  }
}

function clearReverting() {
  if (revertingTo) {
    clearTimeout(revertingTo.timer)
    revertingTo = null
  }
}

function revertToCommitted(currentIdx?: number) {
  if (typeof window === 'undefined') return
  const targetHref = committedBrowserHref
  const delta = typeof currentIdx === 'number' && currentIdx !== committedNavIdx
    ? committedNavIdx - currentIdx
    : 0
  clearReverting()
  const timer = setTimeout(() => {
    if (!revertingTo || revertingTo.timer !== timer) return
    revertingTo = null
    if (windowHref() !== targetHref) {
      runWithRouteGuardBypass(env, () => window.history.replaceState(window.history.state, '', targetHref))
    }
    const restored = readCurrentLocation()
    if (appLocationKey(restored) !== appLocationKey(loc.value)) loc.value = restored
  }, 500)
  revertingTo = { href: targetHref, timer }
  if (delta !== 0 && typeof window.history.go === 'function') {
    window.history.go(delta)
    return
  }
  if (windowHref() !== targetHref) {
    runWithRouteGuardBypass(env, () => window.history.replaceState(window.history.state, '', targetHref))
  }
  clearReverting()
}

async function flushWindowLocation() {
  if (disposed || typeof window === 'undefined') return
  const actualHref = windowHref()

  if (revertingTo) {
    if (actualHref === revertingTo.href || appLocationKey(readCurrentLocation()) === appLocationKey(loc.value)) {
      clearReverting()
    }
    return
  }

  if (isRouteGuardBypassed(env)) {
    const next = readCurrentLocation()
    loc.value = next
    committedBrowserHref = actualHref
    adoptCurrentEntryStamp()
    return
  }

  const next = readCurrentLocation()
  if (actualHref === committedBrowserHref || appLocationKey(next) === appLocationKey(loc.value)) {
    committedBrowserHref = actualHref
    adoptCurrentEntryStamp()
    return
  }

  const token = ++extNavToken
  const stateIdx = window.history.state?.__vamisNavIdx
  const currentIdx = typeof stateIdx === 'number' && Number.isFinite(stateIdx) ? stateIdx : undefined
  const ok = await confirmEnvRouteGuard(env, {
    path: next.path,
    query: next.query,
    raw: next.raw,
    from: loc.value.raw,
    type: 'popstate',
  })
  if (disposed) return
  if (token !== extNavToken) {
    if (!isRouteGuardBypassed(env) && windowHref() !== committedBrowserHref) revertToCommitted(currentIdx)
    return
  }
  if (ok) {
    loc.value = next
    committedBrowserHref = windowHref()
    adoptCurrentEntryStamp()
    return
  }
  revertToCommitted(currentIdx)
}

function scheduleLocationFlush() {
  if (disposed) return
  if (hostRouter) {
    const next = readCurrentLocation()
    if (appLocationKey(next) !== appLocationKey(loc.value)) loc.value = next
    return
  }
  if (locationFlushScheduled) return
  locationFlushScheduled = true
  queueMicrotask(() => {
    locationFlushScheduled = false
    void flushWindowLocation()
  })
}

type Resolved = {
  route: AppNavItem | null
  params: Record<string, string>
  query: Record<string, string>
  notFound: boolean
  redirect?: string
  viaRewrite?: string
  matchedPath?: string
}

function resolveLocation(): Resolved {
  const list = routes.value
  const current = loc.value
  const matched = appMatchRoute(list, current.path)
  let route: AppNavItem | undefined
  let params: Record<string, string> = {}
  let query: Record<string, string> = { ...current.query }
  let redirect: string | undefined
  let matchedPath: string | undefined
  let notFound = false
  // 文档 / Preview 宿主里常一页多个 App 示例：全局位置不属于某个示例时退回该示例首页，不把其它示例打成 404。
  // 显式 hash，或宿主 history 路由给出的内部 path，未命中时走 isDefaultPage / 「页面不存在」。
  const explicitRoute = !inDocPreview.value && (Boolean(current.hash) || hostRouter)

  if (matched && !matched.route.link) {
    route = matched.route
    params = matched.params
    matchedPath = route.path
  } else if (explicitRoute) {
    const fallback = appNotFoundPage(list)
    if (fallback) {
      route = fallback
      matchedPath = fallback.path
    } else {
      notFound = true
    }
  } else {
    // 无 hash 且非宿主路由：优先默认首页；无首页时再退 404。兼容文档 / 嵌入场景（文档示例没有应用路由根路径）。
    const home = appDefaultPage(list)
    if (home) {
      route = home
      matchedPath = home.path
    } else {
      const fallback = appNotFoundPage(list)
      if (fallback) {
        route = fallback
        matchedPath = fallback.path
      } else notFound = true
    }
  }

  let viaRewrite: string | undefined
  if (route) {
    const seen = new Set<string>()
    for (let hop = 0; hop < 12 && route; hop++) {
      if (route.redirect) {
        const to = route.redirect
        if (seen.has(route.path)) return { route: null, params: {}, query: {}, notFound: true }
        seen.add(route.path)
        if (/^(https?:)?\/\//i.test(to)) {
          return { route: null, params: {}, query, notFound: false, redirect: to }
        }
        const next = appMatchRoute(list, to.split('?')[0])
        redirect ??= to
        const qIdx = to.indexOf('?')
        if (qIdx >= 0) query = parseAppQuery(to.slice(qIdx + 1))
        if (!next) return { route: null, params: {}, query, notFound: false, redirect: to }
        route = next.route
        params = next.params
        continue
      }
      if (route.rewrite) {
        const target = appRouteByPath(list, route.rewrite)
        if (!target || seen.has(route.rewrite)) return { route: null, params: {}, query, notFound: true }
        seen.add(route.rewrite)
        viaRewrite ||= route.path
        route = target
        params = {}
        continue
      }
      break
    }
  }
  return { route: route || null, params, query, notFound: notFound && !route, redirect, viaRewrite, matchedPath }
}

const resolved = computed<Resolved>(() => resolveLocation())
const activeRoute = computed(() => resolved.value.route)
const activeRoutePath = computed(() => activeRoute.value?.path || '')
const activeParams = computed(() => resolved.value.params)
const activeQuery = computed(() => resolved.value.query)
const activeNavPath = computed(() => resolved.value.matchedPath || activeRoute.value?.path || '')
const notFound = computed(() => resolved.value.notFound || (!resolved.value.redirect && !activeRoute.value))
const isBarePage = computed(() => !notFound.value && activeRoute.value?.bare === true)

function cleanRouteInput(path: string): string {
  const raw = String(path || '/')
  const withoutHash = raw.startsWith('#') ? raw.slice(1) : raw
  return withoutHash.startsWith('/') ? withoutHash : `/${withoutHash}`
}

async function setRouteHash(path: string, replace = false): Promise<boolean> {
  if (/^(https?:)?\/\//i.test(String(path || ''))) {
    env.jumpTo(String(path), { blank: true })
    return true
  }
  const cleanRaw = cleanRouteInput(path)
  const useHashUrl = hostRouter ? loc.value.hash : true
  const targetLoc = parseAppLocation(cleanRaw, useHashUrl)
  if (appLocationKey(targetLoc) === appLocationKey(loc.value)) return false

  const to = useHashUrl ? `#${cleanRaw}` : cleanRaw
  const ok = await confirmEnvRouteGuard(env, {
    path: targetLoc.path,
    query: targetLoc.query,
    raw: targetLoc.raw,
    to,
    type: 'push',
  })
  if (!ok || disposed) return false

  runWithRouteGuardBypass(env, () => {
    if (env.updateLocation) {
      env.updateLocation(to, replace)
    } else if (!hostRouter && typeof window !== 'undefined') {
      try {
        const href = `${window.location.pathname}${window.location.search}${to}`
        if (replace) window.history.replaceState(window.history.state, '', href)
        else window.history.pushState(window.history.state, '', href)
        window.dispatchEvent(new HashChangeEvent('hashchange'))
      } catch {
        /* ignore */
      }
    }
  })

  if (hostRouter) {
    loc.value = targetLoc
    return true
  }

  const actual = readCurrentLocation()
  const urlCommitted = appLocationKey(actual) === appLocationKey(targetLoc)
  loc.value = urlCommitted ? actual : targetLoc
  if (urlCommitted && typeof window !== 'undefined') {
    committedBrowserHref = windowHref()
    if (replace) {
      committedNavKey = committedNavKey || nextEntryKey()
      stampEntryState(committedNavIdx, committedNavKey)
    } else {
      navIndexCounter = Math.max(navIndexCounter, committedNavIdx) + 1
      committedNavIdx = navIndexCounter
      committedNavKey = nextEntryKey()
      stampEntryState(committedNavIdx, committedNavKey)
    }
  }
  return true
}

function navigateRoute(path: string, replace = false) {
  if (/^(https?:)?\/\//i.test(String(path || ''))) {
    env.jumpTo(String(path || '/'), { blank: true })
    return
  }
  void setRouteHash(cleanRouteInput(path), replace)
}

function select(item: AppNavItem) {
  if (item.link) {
    if (/^https?:/i.test(item.link)) env.jumpTo(item.link, { blank: true })
    else env.jumpTo(item.link)
    return
  }
  if (!item.path) return
  navigateRoute(item.path)
}

/* ---------- 可选外壳：侧栏折叠与移动端抽屉 ---------- */
const narrow = ref(typeof window !== 'undefined' && window.innerWidth < 1024)
const drawer = computed(() => !!layout.value && narrow.value)
const menu = computed(() => appLayoutNav(drawer.value ? 'side' : layout.value, nav.value, routes.value, activeNavPath.value))
const showAside = computed(() => menuVisible.value && (!layout.value || (drawer.value || layout.value !== 'top') &&
  (menu.value.aside.length > 0 || asideBefore.value.length > 0 || asideAfter.value.length > 0
    || asideHeader.value.length > 0 || asideFooter.value.length > 0 || brandInAside.value)))
const collapsibleSidebar = computed(() => props.schema.collapsibleSidebar === true)
const sidebarFolded = ref(false)
const motionSuppressed = ref(true)
const isExpanding = ref(false)
let expandTimer: ReturnType<typeof setTimeout> | undefined
let suppressRafFirst: number | undefined
let suppressRafSecond: number | undefined
let suppressFallbackTimer: ReturnType<typeof setTimeout> | undefined

function clearExpandTimer() {
  if (expandTimer !== undefined) {
    clearTimeout(expandTimer)
    expandTimer = undefined
  }
}

function cancelSuppressRelease() {
  if (typeof window !== 'undefined') {
    if (suppressRafFirst !== undefined && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(suppressRafFirst)
    }
    if (suppressRafSecond !== undefined && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(suppressRafSecond)
    }
  }
  suppressRafFirst = undefined
  suppressRafSecond = undefined
  if (suppressFallbackTimer !== undefined) {
    clearTimeout(suppressFallbackTimer)
    suppressFallbackTimer = undefined
  }
}

function scheduleSuppressRelease() {
  cancelSuppressRelease()
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    suppressRafFirst = window.requestAnimationFrame(() => {
      suppressRafFirst = undefined
      suppressRafSecond = window.requestAnimationFrame(() => {
        suppressRafSecond = undefined
        motionSuppressed.value = false
      })
    })
    return
  }
  suppressFallbackTimer = setTimeout(() => {
    suppressFallbackTimer = undefined
    motionSuppressed.value = false
  }, 0)
}

function suppressMotionBriefly() {
  if (!resolvedMotion.value) return
  motionSuppressed.value = true
  scheduleSuppressRelease()
}

watch(
  () => props.schema.sidebarFolded,
  () => {
    if (!mounted) return
    suppressMotionBriefly()
  },
)
watch(
  () => !!layout.value && props.schema.sidebarFolded === true,
  (next) => { sidebarFolded.value = next },
  { immediate: true },
)
const canFold = computed(() => !drawer.value && showAside.value && collapsibleSidebar.value)
const folded = computed(() => canFold.value && sidebarFolded.value)
const navPrefixes = computed(() => !!layout.value)
const closedSubmenus = reactive<Record<string, boolean>>({})
const flyoutKey = ref('')
const flyoutItem = ref<AppNavItem | null>(null)
const flyoutTarget = ref<HTMLElement | null>(null)
let flyoutLeaveTimer: ReturnType<typeof setTimeout> | undefined
const asideNavTree = computed(() => {
  if (drawer.value || !layout.value || layout.value === 'side') return nav.value
  if (layout.value === 'top') return [] as AppNavItem[]
  const matched = activeNavPath.value ? appMatchRoute(routes.value, activeNavPath.value) : undefined
  const trailPath = matched?.route.path || activeNavPath.value
  const activeKey = trailPath ? appRouteTrail(routes.value, trailPath)?.[0]?.key : undefined
  return nav.value.find((item) => item.key === activeKey)?.children || []
})
const flyoutRows = computed(() =>
  flyoutItem.value ? appFlat(flyoutItem.value.children, 0, navPrefixes.value) : [],
)
const mobileNavOpen = ref(false)
const drawerOpen = computed(() => drawer.value && mobileNavOpen.value)
const mobileTriggerRef = ref<HTMLButtonElement | null>(null)
const mobileCloseRef = ref<HTMLButtonElement | null>(null)

// 与 CSS 的 1023px 断点一致；设计器 iframe 使用自己的窗口，不按外部宿主宽度选菜单。
watch([rootEl, layout], ([root, mode], _, onCleanup) => {
  const view = root?.ownerDocument.defaultView
  if (!mode || !view) return
  const sync = () => { narrow.value = view.innerWidth < 1024 }
  sync()
  view.addEventListener('resize', sync)
  onCleanup(() => view.removeEventListener('resize', sync))
})
watch([drawer, showAside], () => closeMobileNav(false))
watch(narrow, () => {
  if (!mounted) return
  suppressMotionBriefly()
})
watch(sidebarFolded, (next, prev) => {
  clearExpandTimer()
  isExpanding.value = false
  if (next === false && prev === true && resolvedMotion.value?.sidebar && !motionSuppressed.value) {
    isExpanding.value = true
    expandTimer = setTimeout(() => {
      expandTimer = undefined
      isExpanding.value = false
    }, resolvedMotion.value.durationMs)
  }
})
watch(
  () => !!resolvedMotion.value,
  (enabled) => {
    if (enabled) return
    clearExpandTimer()
    isExpanding.value = false
  },
)

const appRootClass = computed(() => [
  layout.value
    ? {
        'vamis-app--shell': !isBarePage.value,
        'vamis-app--viewport': viewport.value,
        'is-aside-brand': !isBarePage.value && brandInAside.value && !drawer.value,
        'is-breadcrumb-header': !isBarePage.value && breadcrumbInHeader.value,
      }
    : 'w-full min-w-0 overflow-hidden rounded-lg border',
  {
    'vamis-app--motion': !!resolvedMotion.value,
    'vamis-app--motion-sidebar': !!resolvedMotion.value?.sidebar,
    'is-expanding': !!resolvedMotion.value && isExpanding.value,
    'is-without-motion': !!resolvedMotion.value && motionSuppressed.value,
    'vamis-app--progress-viewport': progressBarConfig.value?.scope === 'viewport',
  },
])
const appRootStyle = computed(() => {
  const base = layout.value && !isBarePage.value ? { ...shellStyle.value } : {}
  const extra: Record<string, string> = {}
  if (resolvedMotion.value) {
    extra['--pro-motion-duration'] = `${resolvedMotion.value.durationMs}ms`
    if (resolvedMotion.value.collapseWidth !== 64) {
      extra['--app-folded-width'] = `${resolvedMotion.value.collapseWidth}px`
    }
  }
  if (fixedContentMaxWidth.value) {
    extra['--pro-content-max-width'] = `${fixedContentMaxWidth.value}px`
  }
  const merged = { ...base, ...extra }
  return Object.keys(merged).length ? merged : undefined
})
const flyoutLayerClass = computed(() =>
  resolvedMotion.value?.flyout
    ? 'vamis-app__submenu-flyout vamis-app__submenu-flyout--motion'
    : 'vamis-app__submenu-flyout',
)
const pageTransitionName = computed(() => {
  const mode = resolvedMotion.value?.page
  return mode === 'fade' || mode === 'fade-slide' ? `vamis-page-${mode}` : ''
})
const pageRoutePath = computed(() => loc.value.path || '/')

const appLayoutClass = computed(() =>
  layout.value || collapsibleSidebar.value
    ? ['vamis-app__layout', 'grid', 'gap-0', { 'is-folded': folded.value, 'is-single': !showAside.value }]
    : ['grid', 'gap-0', 'lg:grid-cols-[13rem_minmax(0,1fr)]'],
)
const appAsideClass = computed(() =>
  layout.value
    ? ['vamis-app__aside', { 'is-open': mobileNavOpen.value, 'is-dark': asideDark.value }]
    : collapsibleSidebar.value
    ? ['vamis-app__aside', 'space-y-1', 'border-b', 'p-2', { 'is-open': mobileNavOpen.value }]
    : ['space-y-1', 'border-b', 'p-2', 'lg:border-r', 'lg:border-b-0'],
)
const showHeaderFold = computed(() => breadcrumbInHeader.value && canFold.value)
const showAsideFold = computed(() => !!layout.value && canFold.value && !breadcrumbInHeader.value)

function shellIcon(name: string) {
  return resolveIcon(`fa fa-${name}`, {})
}

function toggleSidebarFold() {
  if (!canFold.value) return
  sidebarFolded.value = !sidebarFolded.value
}

function navItemStyle(item: AppNavItem, depth: number): Record<string, string | number> | undefined {
  if (layout.value) return { '--app-nav-depth': depth }
  if (folded.value && item.icon) return undefined
  return { paddingInlineStart: `${0.5 + depth}rem` }
}

function focusFirstAsideItem() {
  const root = rootEl.value
  if (!root) return
  const first = root.querySelector<HTMLButtonElement>('.vamis-app__aside.is-open .vamis-app__nav:not(.is-group)')
    || mobileCloseRef.value
  first?.focus()
}

function openMobileNav() {
  mobileNavOpen.value = true
  void nextTick(() => focusFirstAsideItem())
}

function closeMobileNav(returnFocus = true) {
  if (!mobileNavOpen.value) return
  mobileNavOpen.value = false
  if (returnFocus) {
    void nextTick(() => mobileTriggerRef.value?.focus())
  }
}

function loopDrawerFocus(event: KeyboardEvent) {
  if (!drawerOpen.value || event.defaultPrevented) return
  const aside = event.currentTarget as HTMLElement
  const focusable = [...aside.querySelectorAll<HTMLElement>('button, a[href], input, textarea, select, [tabindex]')]
    .filter(el => el.tabIndex >= 0 && !el.matches(':disabled, [type="hidden"]') && !el.closest('[hidden], [inert]'))
  const first = focusable[0]
  const last = focusable.at(-1)
  if (!first || !last || event.target !== (event.shiftKey ? first : last)) return
  event.preventDefault()
  ;(event.shiftKey ? last : first).focus()
}

function closeFlyout() {
  if (flyoutLeaveTimer) {
    clearTimeout(flyoutLeaveTimer)
    flyoutLeaveTimer = undefined
  }
  flyoutKey.value = ''
  flyoutItem.value = null
  flyoutTarget.value = null
}

function cancelFlyoutClose() {
  if (!flyoutLeaveTimer) return
  clearTimeout(flyoutLeaveTimer)
  flyoutLeaveTimer = undefined
}

function scheduleCloseFlyout() {
  cancelFlyoutClose()
  flyoutLeaveTimer = setTimeout(closeFlyout, 180)
}

function openFlyout(item: AppNavItem, el: HTMLElement) {
  if (!folded.value) return
  cancelFlyoutClose()
  flyoutKey.value = item.key
  flyoutItem.value = item
  flyoutTarget.value = el
}

function onAsideToggle(item: AppNavItem) {
  closedSubmenus[item.key] = closedSubmenus[item.key] !== true
}

function onAsideFlyout(item: AppNavItem, el: HTMLElement) {
  if (flyoutKey.value === item.key) closeFlyout()
  else openFlyout(item, el)
}

function onAsideEnter(item: AppNavItem, el: HTMLElement) {
  if (!folded.value) return
  openFlyout(item, el)
}

function onNavSelect(item: AppNavItem) {
  closeFlyout()
  const wasMobileOpen = mobileNavOpen.value
  if (wasMobileOpen) closeMobileNav(true)
  select(item)
}

watch(folded, () => closeFlyout())

watch(
  () => loc.value.raw,
  () => {
    closeFlyout()
    if (mobileNavOpen.value) closeMobileNav(false)
  },
)

function navigateBreadcrumb(item: { path: string }) {
  if (!item.path) return
  if (item.path === '/') {
    const home = appDefaultPage(routes.value)
    navigateRoute(home?.path || '/')
    return
  }
  navigateRoute(item.path)
}

watch(
  () => resolved.value.redirect,
  (to) => {
    if (!to) return
    if (/^(https?:)?\/\//i.test(to)) env.jumpTo(to)
    else void setRouteHash(to, true)
  },
  { immediate: true },
)

/* ---------- 列表查询桥：CRUD 只读写白名单 query，不碰外层 location.search ---------- */
function currentRouteAddressPath(): string {
  if (loc.value.hash) return loc.value.path
  const route = activeRoute.value
  if (!route?.path) return loc.value.path
  if (route.path.includes(':')) return appReplaceUrlParams(route.path, activeParams.value) || loc.value.path
  return route.path
}

const appRouteOwner: AppRouteOwner = {
  readListQuery(allowedKeys, defaults) {
    const q = loc.value.query
    const pageNum = q.page != null && q.page !== '' ? Number(q.page) : NaN
    const page = Number.isInteger(pageNum) && pageNum >= 1 ? pageNum : 1
    let perPage = defaults.perPage
    if (q.perPage != null && q.perPage !== '') {
      const pp = Number(q.perPage)
      const opts = defaults.perPageOptions
      if (Number.isInteger(pp) && pp >= 1 && (!opts || !opts.length || opts.includes(pp))) perPage = pp
    }
    const filters: Record<string, string> = {}
    for (const key of allowedKeys) {
      if (key === 'page' || key === 'perPage') continue
      if (Object.hasOwn(q, key) && q[key] !== '') filters[key] = q[key]
    }
    return { page, perPage, filters }
  },
  writeListQuery(next, allowedKeys, defaults) {
    if (disposed) return
    const currentCanonical = buildAppSearch(parseAppQuery(loc.value.queryString))
    // 只同步白名单字段：未声明的 query 键与空筛选一并清理。
    const merged: Record<string, unknown> = {}
    for (const key of allowedKeys) {
      const val = next.filters[key]
      if (val != null && val !== '') merged[key] = val
    }
    if (next.page > 1) merged.page = next.page
    if (next.perPage !== defaults.perPage) merged.perPage = next.perPage
    const nextQs = buildAppSearch(merged)
    if (nextQs === currentCanonical) return

    const useHashUrl = hostRouter ? loc.value.hash : true
    const targetLoc = parseAppLocation(`${currentRouteAddressPath()}${nextQs ? `?${nextQs}` : ''}`, useHashUrl)
    const to = useHashUrl ? `#${targetLoc.raw}` : targetLoc.raw
    runWithRouteGuardBypass(env, () => {
      if (env.updateLocation) {
        env.updateLocation(to, true)
      } else if (!hostRouter && typeof window !== 'undefined') {
        window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${to}`)
      }
    })
    loc.value = targetLoc
    if (!hostRouter && typeof window !== 'undefined') committedBrowserHref = windowHref()
  },
}
provideAppRouteOwner(appRouteOwner)

/* ---------- schemaApi（按实际路径参数区分缓存与请求身份；迟到结果按序号丢弃） ---------- */
type RemoteSchemaEntry = {
  apiKey: string
  serial: number
  loading: boolean
  schema?: SchemaObject
  error?: string
  version: number
}
const schemaStore = reactive<Record<string, RemoteSchemaEntry>>({})
let schemaSerial = 0
let schemaVersionSeed = 0

function apiKeyOf(api: unknown): string {
  try {
    return typeof api === 'string' ? api : JSON.stringify(api)
  } catch {
    return String(api)
  }
}

function stableParamsKey(params: Record<string, unknown>): string {
  const keys = Object.keys(params || {}).sort()
  return JSON.stringify(keys.map((k) => [k, params[k]]))
}

function routeSchemaKey(route: AppNavItem, params: Record<string, unknown>): string {
  return `${route.key || route.path}::${stableParamsKey(params)}`
}

function withReplaceFlag(api: unknown): unknown {
  const add = (url: string) =>
    /([?&])_replace=1(&|$)/.test(url) ? url : `${url}${url.includes('?') ? '&' : '?'}_replace=1`
  if (typeof api === 'string') return add(api)
  if (api && typeof api === 'object' && !Array.isArray(api)) {
    const rec = api as Record<string, unknown>
    if (typeof rec.url === 'string') return { ...rec, url: add(rec.url) }
  }
  return api
}

const activeSchemaEntry = computed(() => {
  const route = activeRoute.value
  return route ? schemaStore[routeSchemaKey(route, activeParams.value)] : undefined
})
const activeSchema = computed<SchemaObject | undefined>(() => {
  const route = activeRoute.value
  if (!route) return undefined
  if (route.schema) return route.schema
  const raw = activeSchemaEntry.value?.schema
  if (!raw) return undefined
  void env.locale
  return localizeSchema(raw)
})
const activeSchemaLoading = computed(() => {
  const route = activeRoute.value
  if (!route || route.schema || !route.schemaApi) return false
  const entry = activeSchemaEntry.value
  return entry ? entry.loading : true
})
const activeSchemaError = computed(() => activeSchemaEntry.value?.error || '')
const activeSchemaVersion = computed(() => activeSchemaEntry.value?.version || 0)

async function loadRouteSchema(
  route: AppNavItem,
  params: Record<string, string>,
  options: { force?: boolean } = {},
): Promise<void> {
  if (!route.schemaApi || route.schema || disposed) return
  const key = routeSchemaKey(route, params)
  const apiKey = apiKeyOf(route.schemaApi)
  const existing = schemaStore[key]
  if (!options.force && existing && existing.apiKey === apiKey && (existing.loading || existing.schema || existing.error === 'skipped')) return
  const serial = ++schemaSerial
  schemaStore[key] = {
    apiKey,
    serial,
    loading: true,
    schema: existing?.schema,
    error: '',
    version: existing?.version || 0,
  }
  emitAppLoading(true, { kind: 'route-schema', key, phase: 'start' })
  const reqParams = { ...params }
  const reqQuery = { ...loc.value.query }
  try {
    const result = await requestApi(
      withReplaceFlag(route.schemaApi) as never,
      { env, data: { ...data.value, params: reqParams, query: reqQuery }, reason: 'init' },
      { defaultMethod: 'post' },
    )
    if (disposed) return
    const current = schemaStore[key]
    if (!current || current.serial !== serial) return
    if (result.skipped) {
      current.loading = false
      current.error = 'skipped'
      emitAppLoading(false, { kind: 'route-schema', key, phase: 'skipped' })
      return
    }
    if (!result.ok) {
      const msg = result.payload.msg || rt('App.runtime.loadFailed')
      current.loading = false
      current.error = msg
      env.notify('error', msg)
      emitAppLoading(false, { kind: 'route-schema', key, phase: 'error' })
      return
    }
    const processed = applySchemaEnv(result.data, env.locale, schemaEnvIsMobile()) as unknown
    let schema: SchemaObject
    if (Array.isArray(processed)) schema = { type: 'wrapper', wrap: false, body: processed as never }
    else if (processed && typeof processed === 'object') {
      const rec = processed as SchemaObject
      schema = typeof (rec as Record<string, unknown>).type === 'string'
        ? rec
        : ({ type: 'wrapper', wrap: false, body: rec as never } as SchemaObject)
    } else schema = { type: 'tpl', tpl: String(processed ?? '') }
    current.schema = schema
    current.loading = false
    current.error = ''
    current.version = ++schemaVersionSeed
    emitAppLoading(false, { kind: 'route-schema', key, phase: 'success' })
  } catch (error) {
    if (disposed) return
    const current = schemaStore[key]
    if (!current || current.serial !== serial) return
    const msg = error instanceof Error ? error.message : rt('App.runtime.loadFailed')
    current.loading = false
    current.error = msg
    env.notify('error', msg)
    emitAppLoading(false, { kind: 'route-schema', key, phase: 'error' })
  }
}

function refreshCurrentSchema(): Promise<void> {
  const route = activeRoute.value
  if (!route) return Promise.resolve()
  return loadRouteSchema(route, activeParams.value, { force: true })
}

watch(
  () => {
    const route = activeRoute.value
    if (!route?.schemaApi || route.schema) return null
    return `${routeSchemaKey(route, activeParams.value)}|${apiKeyOf(route.schemaApi)}`
  },
  () => {
    const route = activeRoute.value
    if (route) void loadRouteSchema(route, { ...activeParams.value })
  },
  { immediate: true },
)

if (typeof env.onAppCurrentPageChange === 'function') {
  let lastEmitted: AppCurrentPageSnapshot | null = null
  watch(
    () => [
      activeRoute.value?.key,
      activeRoute.value?.path,
      activeRoute.value?.label,
      loc.value.path,
      stableParamsKey(activeParams.value),
      stableParamsKey(activeQuery.value),
      activeSchema.value,
      activeSchemaLoading.value,
      activeSchemaError.value,
      notFound.value,
      isBarePage.value,
      env.locale,
    ] as const,
    () => {
      if (typeof env.onAppCurrentPageChange !== 'function') return
      const route = activeRoute.value
      const next: AppCurrentPageSnapshot = {
        path: loc.value.path || activeRoutePath.value || '/',
        routePath: route?.path || loc.value.path || '/',
        label: route && typeof route.label === 'string' ? route.label : undefined,
        params: { ...activeParams.value },
        query: { ...activeQuery.value },
        bare: isBarePage.value,
        notFound: notFound.value,
        loading: activeSchemaLoading.value,
        error: activeSchemaError.value,
        ...(route?.schemaApi !== undefined ? { schemaApi: route.schemaApi } : {}),
        ...(activeSchema.value ? { schema: activeSchema.value } : {}),
      }
      const prev = lastEmitted
      if (
        prev
        && prev.path === next.path
        && prev.routePath === next.routePath
        && prev.label === next.label
        && prev.bare === next.bare
        && prev.notFound === next.notFound
        && prev.loading === next.loading
        && prev.error === next.error
        && prev.schema === next.schema
        && prev.schemaApi === next.schemaApi
        && stableParamsKey(prev.params) === stableParamsKey(next.params)
        && stableParamsKey(prev.query) === stableParamsKey(next.query)
      ) {
        return
      }
      lastEmitted = next
      env.onAppCurrentPageChange(next)
    },
    { immediate: true },
  )
  onBeforeUnmount(() => {
    env.onAppCurrentPageChange?.(null)
  })
}

/* ---------- 面包屑 ---------- */
const breadcrumb = computed(() =>
  appBreadcrumb(routes.value, activeRoute.value?.path || '', {
    showFullBreadcrumbPath: props.schema.showFullBreadcrumbPath === true,
    showBreadcrumbHomePath: props.schema.showBreadcrumbHomePath !== false,
    homeLabel: env.translate('App.home'),
    params: activeParams.value,
  }),
)
const showBreadcrumb = computed(() => props.schema.showBreadcrumb !== false && !notFound.value && breadcrumb.value.length > 0)
const showHeaderBreadcrumb = computed(() => showBreadcrumb.value && breadcrumbInHeader.value)
const showMainBreadcrumb = computed(() => showBreadcrumb.value && !breadcrumbInHeader.value)

function iconOf(item: AppNavItem) {
  return resolveIcon(item.icon, {})
}

const pageExtraData = computed<Record<string, unknown>>(() => ({ params: activeParams.value, query: activeQuery.value }))
const pageDefinitions = computed<Record<string, SchemaObject> | undefined>(() => {
  const defs = activeSchema.value?.definitions
  return defs && typeof defs === 'object' && !Array.isArray(defs) ? defs : undefined
})
const partitionVersion = ref(0)
const partitionResetting = ref(false)
let partitionResetSerial = 0
let activeRouteNavKey: string | undefined
let routeNavSeq = 0

function clearInlineRouteNav(emitReset: boolean) {
  routeNavSeq++
  const key = activeRouteNavKey
  activeRouteNavKey = undefined
  if (emitReset) emitAppLoading(false, { kind: 'route-nav', phase: 'reset' })
  else if (key) emitAppLoading(false, { kind: 'route-nav', key, phase: 'success' })
}

// 仅追踪 path 级路由切换（内联 pages）；同 path 仅 query 变化（CRUD 翻页/筛选）与表单提交不触发顶部进度条。
watch(() => loc.value.path, (next, prev) => {
  if (disposed || !mounted || !prev || next === prev) return
  clearInlineRouteNav(false)
  const route = activeRoute.value
  if (!route || (route.schemaApi && !route.schema)) return
  const seq = routeNavSeq
  activeRouteNavKey = next
  emitAppLoading(true, { kind: 'route-nav', key: next, phase: 'start' })
  void nextTick(() => {
    if (disposed || seq !== routeNavSeq || activeRouteNavKey !== next) return
    const finish = () => {
      if (disposed || seq !== routeNavSeq || activeRouteNavKey !== next) return
      activeRouteNavKey = undefined
      emitAppLoading(false, { kind: 'route-nav', key: next, phase: 'success' })
    }
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(finish)
    } else {
      setTimeout(finish, 16)
    }
  })
})
// 挂载时根域已有的键属于宿主会话/上下文（如权限标志），切换身份时保留；页面期间新增的草稿键清除。
const baselineScopeKeys = new Set<string>(Object.keys(scope.value?.data || {}))
const activePageKey = computed(
  () => `${activeRoute.value?.key || ''}|${stableParamsKey(activeParams.value)}:${activeSchemaVersion.value}:p${partitionVersion.value}`,
)

/* ---------- init 事件 / 生命周期 ---------- */

function setAppData(values: PlainObject, replace = false) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return
  scope.value?.merge(values, replace ? 'override' : 'merge')
}

async function runInitEvent() {
  const event = createVamisEvent('init', data.value)
  await runOnEvent(props.schema, 'init', {
    env,
    data: eventEvalData(data.value, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  return event
}

const scopedInstance = {
  name: typeof props.schema.name === 'string' ? props.schema.name : undefined,
  id: typeof props.schema.id === 'string' ? props.schema.id : undefined,
  type: 'app',
  schema: props.schema as unknown as PlainObject,
  reload: async (extra?: PlainObject) => reloadApp(extra),
  refreshSchema: () => refreshCurrentSchema(),
  reloadSchema: () => refreshCurrentSchema(),
  doAction: async (action: { actionType?: string }) => {
    if (action?.actionType === 'refreshSchema' || action?.actionType === 'reloadSchema') {
      await refreshCurrentSchema()
    }
  },
  getData: () => ({ ...data.value }),
  setData: (values: PlainObject, replace = false) => setAppData(values, replace),
}

let unwatchRouteChange: (() => void) | undefined
let unsubscribeCacheInvalidation: (() => void) | undefined
let stopRemoteMenuWatch: (() => void) | undefined

onMounted(async () => {
  mounted = true
  scheduleSuppressRelease()
  stampInitialEntry()
  scoped?.register(scopedInstance as never)
  unsubscribeCacheInvalidation = onEnvCacheInvalidate(env, () => {
    if (disposed) return
    // 先丢弃旧菜单/Schema 的在途回写，再清 Schema 缓存、远端菜单和页面实例（草稿随实例卸载清空）。
    apiSerial++
    emitAppLoading(false, { kind: 'route-schema', phase: 'reset' })
    emitAppLoading(false, { kind: 'app-api', phase: 'reset' })
    clearInlineRouteNav(true)
    for (const key of Object.keys(schemaStore)) delete schemaStore[key]
    if (props.schema.api) remotePages.value = null
    const resetToken = ++partitionResetSerial
    // 两阶段重置：先卸载旧页面（让卸载时的表单 lazy.flush 全部落回旧域），再在 nextTick 后清根域并挂新页，
    // 避免卸载 flush 把旧草稿写在新表单初始化之前。
    partitionResetting.value = true
    void nextTick(() => {
      if (disposed || resetToken !== partitionResetSerial) return
      const preserved: PlainObject = {}
      for (const [key, val] of Object.entries(scope.value?.data || {})) {
        if (baselineScopeKeys.has(key)) preserved[key] = val
      }
      scope.value?.merge(preserved, 'override')
      partitionVersion.value++
      partitionResetting.value = false
      const route = activeRoute.value
      if (route) void loadRouteSchema(route, { ...activeParams.value }, { force: true })
      if (props.schema.api) void reloadApp()
    })
  })
  stopRemoteMenuWatch = watch(
    () => remotePages.value,
    (next) => {
      if (disposed || next == null || !(loc.value.hash || hostRouter)) return
      // 新菜单移除了当前页：撤销当前地址展示并选择首个有权普通页（强制撤权优先于草稿确认）。
      const matched = appMatchRoute(routes.value, loc.value.path)
      if (matched) return
      const home = appDefaultPage(routes.value)
      if (home?.path) {
        runWithRouteGuardBypass(env, () => {
          void setRouteHash(home.path, true)
        })
      }
    },
  )
  if (hostRouter && typeof env.watchRouteChange === 'function') {
    unwatchRouteChange = env.watchRouteChange(scheduleLocationFlush)
  } else if (!hostRouter && typeof window !== 'undefined') {
    window.addEventListener('hashchange', scheduleLocationFlush)
    window.addEventListener('popstate', scheduleLocationFlush)
  }
  const event = await runInitEvent()
  if (!disposed && !event.prevented) await reloadApp()
})

onBeforeUnmount(() => {
  closeFlyout()
  const hadRouteLoading = Object.values(schemaStore).some((entry) => entry.loading)
  const hadApiLoading = apiLoading.value
  disposed = true
  clearExpandTimer()
  isExpanding.value = false
  cancelSuppressRelease()
  progressBarCtl.dispose()
  clearInlineRouteNav(false)
  if (hadRouteLoading) env.onAppSchemaLoadingChange?.(false, { kind: 'route-schema', phase: 'reset' })
  if (hadApiLoading) env.onAppSchemaLoadingChange?.(false, { kind: 'app-api', phase: 'reset' })
  env.onAppSchemaLoadingChange?.(false, { kind: 'route-nav', phase: 'reset' })
  extNavToken++
  clearReverting()
  apiSerial++
  scoped?.unregister(scopedInstance as never)
  unsubscribeCacheInvalidation?.()
  unsubscribeCacheInvalidation = undefined
  stopRemoteMenuWatch?.()
  stopRemoteMenuWatch = undefined
  unwatchRouteChange?.()
  unwatchRouteChange = undefined
  if (typeof window !== 'undefined') {
    window.removeEventListener('hashchange', scheduleLocationFlush)
    window.removeEventListener('popstate', scheduleLocationFlush)
  }
})

watch(
  () => apiKeyOf(props.schema.api),
  (next, prev) => {
    if (!mounted || next === prev) return
    if (!props.schema.api) remotePages.value = null
    else void reloadApp()
  },
)

defineExpose({
  reload: reloadApp,
  refreshSchema: refreshCurrentSchema,
  reloadSchema: refreshCurrentSchema,
  setValue: (value: PlainObject) => setAppData(value),
})
</script>

<template>
  <div
    ref="rootEl"
    data-vamis-app
    :data-app-layout="isBarePage ? undefined : layout"
    :data-menu-style="menuIndicator ? 'indicator' : undefined"
    :class="appRootClass"
    :style="appRootStyle"
  >
    <div
      v-if="progressBarConfig"
      class="vamis-pro-progress"
      :class="{
        'vamis-pro-progress--viewport': progressBarConfig.scope === 'viewport',
        'is-idle': progressBarState === 'idle',
        'is-active': progressBarState === 'active',
        'is-finishing': progressBarState === 'finishing',
      }"
      :data-progress-state="progressBarState"
      role="progressbar"
      :aria-label="rt('App.runtime.loading')"
      :style="{ height: `${progressBarConfig.height}px` }"
    >
      <div class="vamis-pro-progress__bar"></div>
      <span v-if="progressBarConfig.showSpinner" class="vamis-pro-progress__spinner" aria-hidden="true"></span>
    </div>
    <template v-if="isBarePage">
      <div v-if="activeSchemaLoading" class="vamis-app__empty" role="status">{{ rt('App.runtime.loading') }}</div>
      <p v-else-if="activeSchemaError" class="vamis-app__empty">{{ activeSchemaError }}</p>
      <AppPageDefinitionsScope
        v-else-if="!partitionResetting && !notFound && activeSchema && activeRoute"
        :key="activePageKey"
        :definitions="pageDefinitions"
      >
        <SchemaRenderer
          :schema="activeSchema"
          :extra-data="pageExtraData"
        />
      </AppPageDefinitionsScope>
      <div v-else-if="partitionResetting" class="vamis-app__empty" role="status">{{ rt('App.runtime.loading') }}</div>
      <p v-else class="vamis-app__empty">{{ rt('App.runtime.notFound') }}</p>
    </template>
    <template v-else>
    <div v-if="layout && showHeaderVisible" class="vamis-app__header" :inert="drawerOpen" :style="fixedHeaderStyle">
      <button
        v-if="drawer && showAside"
        ref="mobileTriggerRef"
        type="button"
        class="vamis-app__mobile-trigger"
        :aria-label="env.translate('App.openMenu')"
        :aria-expanded="mobileNavOpen"
        aria-haspopup="dialog"
        @click="openMobileNav"
      >
        <VamisIcon name="menu" />
      </button>
      <img v-if="logoSrc && !brandInAside && menuHeaderVisible" :src="logoSrc" alt="" class="vamis-app__logo" />
      <h1 v-if="brand && !brandInAside && menuHeaderVisible" class="vamis-app__brand">{{ brand }}</h1>
      <button
        v-if="showHeaderFold"
        type="button"
        class="vamis-app__header-fold"
        :class="{ 'is-folded': folded }"
        data-fold-icon="menu"
        :aria-label="env.translate(folded ? 'App.expandSidebar' : 'App.collapseSidebar')"
        :aria-expanded="!folded"
        @click="toggleSidebarFold"
      >
        <VamisIcon name="menu" />
      </button>
      <ul v-if="showHeaderBreadcrumb" class="vamis-app__breadcrumb" :aria-label="rt('App.runtime.breadcrumb')">
        <li v-for="(crumb, i) in breadcrumb" :key="i" class="vamis-app__breadcrumb-item">
          <button
            v-if="crumb.path"
            type="button"
            class="vamis-app__breadcrumb-link"
            @click="navigateBreadcrumb(crumb)"
          >
            {{ crumb.label }}
          </button>
          <span v-else>{{ crumb.label }}</span>
        </li>
      </ul>
      <div v-if="menu.top.length" class="vamis-app__top-nav" role="navigation">
        <button
          v-for="{ item, target, active } in menu.top"
          :key="item.key"
          type="button"
          class="vamis-app__nav"
          :class="{ 'is-active': active }"
          :data-app-path="item.path || undefined"
          :aria-current="active ? (activeNavPath === item.path ? 'page' : 'true') : undefined"
          @click="onNavSelect(target)"
        >
          <IconMark v-if="item.icon" :icon="iconOf(item)" img-class="vamis-app__nav-icon" />
          <span class="vamis-app__nav-label">{{ item.label }}</span>
        </button>
      </div>
      <div v-if="header.length" class="vamis-app__tools">
        <SchemaRenderer v-for="(node, i) in header" :key="i" :schema="node" />
      </div>
    </div>
    <div
      v-else-if="showHeaderVisible && ((menuHeaderVisible && (brand || logoSrc)) || header.length)"
      class="flex items-center gap-2 border-b px-4 py-3"
    >
      <img v-if="logoSrc" :src="logoSrc" alt="" class="h-6 w-6 rounded object-cover" />
      <h1 v-if="brand" class="vamis-app__brand">{{ brand }}</h1>
      <SchemaRenderer v-for="(node, i) in header" :key="i" :schema="node" />
    </div>
    <div :class="appLayoutClass">
      <button
        v-if="showAsideFold"
        type="button"
        class="vamis-app__desktop-fold"
        :aria-label="env.translate(folded ? 'App.expandSidebar' : 'App.collapseSidebar')"
        :aria-expanded="!folded"
        @click="toggleSidebarFold"
      >
        <VamisIcon :name="folded ? 'right-arrow' : 'left-arrow'" />
      </button>
      <div
        v-if="showAside"
        :class="appAsideClass"
        :inert="drawer && !mobileNavOpen"
        :role="drawer ? 'dialog' : layout ? 'navigation' : undefined"
        :aria-modal="drawerOpen || undefined"
        :aria-label="drawer ? env.translate('App.openMenu') : undefined"
        @keydown.tab="loopDrawerFocus"
        @keydown.esc="closeMobileNav(true)"
      >
        <div v-if="drawer || (!layout && collapsibleSidebar)" class="vamis-app__aside-head">
          <button
            v-if="!layout"
            type="button"
            class="vamis-app__desktop-fold"
            :aria-label="env.translate(sidebarFolded ? 'App.expandSidebar' : 'App.collapseSidebar')"
            :aria-expanded="!sidebarFolded"
            @click="toggleSidebarFold"
          >
            <IconMark :icon="shellIcon(sidebarFolded ? 'indent' : 'dedent')" img-class="vamis-app__toggle-icon" />
          </button>
          <button
            ref="mobileCloseRef"
            type="button"
            class="vamis-app__mobile-close"
            :aria-label="env.translate('App.closeMenu')"
            @click="closeMobileNav(true)"
          >
            <VamisIcon v-if="drawer" name="close" />
            <IconMark v-else :icon="shellIcon('times')" img-class="vamis-app__toggle-icon" />
          </button>
        </div>
        <div v-if="brandInAside && menuHeaderVisible" class="vamis-app__aside-brand">
          <img v-if="logoSrc" :src="logoSrc" alt="" class="vamis-app__logo" />
          <span v-if="brand" class="vamis-app__brand">{{ brand }}</span>
        </div>
        <div v-if="asideHeader.length" class="vamis-app__aside-header">
          <SchemaRenderer v-for="(node, i) in asideHeader" :key="`aside-header-${i}`" :schema="node" />
        </div>
        <SchemaRenderer v-for="(node, i) in asideBefore" :key="`before-${i}`" :schema="node" />
        <AppAsideNav
          :items="asideNavTree"
          :depth="0"
          :prefixes="navPrefixes"
          :folded="folded"
          :collapsible="collapsibleSidebar"
          :layout="!!layout"
          :active-path="activeNavPath"
          :closed="closedSubmenus"
          :flyout-key="flyoutKey"
          :icon-of="iconOf"
          :nav-item-style="navItemStyle"
          :motion-submenu="!!resolvedMotion?.submenu"
          :motion-duration-ms="resolvedMotion?.durationMs ?? 280"
          @toggle="onAsideToggle"
          @flyout="onAsideFlyout"
          @select="onNavSelect"
          @enter="onAsideEnter"
          @leave="scheduleCloseFlyout"
        />
        <SchemaRenderer v-for="(node, i) in asideAfter" :key="`after-${i}`" :schema="node" />
        <div v-if="asideFooter.length" class="vamis-app__aside-footer">
          <SchemaRenderer v-for="(node, i) in asideFooter" :key="`aside-footer-${i}`" :schema="node" />
        </div>
      </div>
      <VamisOverlay
        :show="folded && !!flyoutItem"
        :target="flyoutTarget"
        placement="right"
        :layer-class="flyoutLayerClass"
        @outside="closeFlyout"
      >
        <div
          class="vamis-app__submenu-flyout-list"
          @mouseenter="cancelFlyoutClose"
          @mouseleave="scheduleCloseFlyout"
        >
          <template v-for="row in flyoutRows" :key="row.item.key">
            <p v-if="row.group" class="vamis-app__group">{{ row.item.label }}</p>
            <button
              v-else
              type="button"
              class="vamis-app__nav"
              :class="{ 'is-active': activeNavPath === row.item.path }"
              :data-app-path="row.item.path"
              :aria-current="activeNavPath === row.item.path ? 'page' : undefined"
              @click="onNavSelect(row.item)"
            >
              <IconMark v-if="row.item.icon" :icon="iconOf(row.item)" img-class="vamis-app__nav-icon" />
              <span class="vamis-app__nav-label">{{ row.item.label }}</span>
            </button>
          </template>
        </div>
      </VamisOverlay>
      <div v-if="mobileNavOpen" class="vamis-app__backdrop" aria-hidden="true" @click="closeMobileNav(true)" />
      <div class="vamis-app__main" :class="layout ? undefined : 'min-w-0 space-y-3 p-4'" :inert="drawerOpen" :data-content-width="fixedContentMaxWidth ? 'fixed' : undefined">
        <div v-if="!layout && collapsibleSidebar" class="vamis-app__mobile-bar">
          <button
            ref="mobileTriggerRef"
            type="button"
            class="vamis-app__mobile-trigger"
            :aria-label="env.translate('App.openMenu')"
            :aria-expanded="mobileNavOpen"
            @click="mobileNavOpen ? closeMobileNav(true) : openMobileNav()"
          >
            <IconMark :icon="shellIcon('bars')" img-class="vamis-app__toggle-icon" />
            <span>{{ env.translate('App.openMenu') }}</span>
          </button>
        </div>
        <ul v-if="showMainBreadcrumb" class="vamis-app__breadcrumb" :aria-label="rt('App.runtime.breadcrumb')">
          <li v-for="(crumb, i) in breadcrumb" :key="i" class="vamis-app__breadcrumb-item">
            <button
              v-if="crumb.path"
              type="button"
              class="vamis-app__breadcrumb-link"
              @click="navigateBreadcrumb(crumb)"
            >
              {{ crumb.label }}
            </button>
            <span v-else>{{ crumb.label }}</span>
          </li>
        </ul>
        <template v-if="pageTransitionName">
          <Transition :name="pageTransitionName" mode="out-in">
            <div :key="pageRoutePath" class="vamis-app__page-transition">
              <div v-if="activeSchemaLoading" class="vamis-app__empty" role="status">{{ rt('App.runtime.loading') }}</div>
              <p v-else-if="activeSchemaError" class="vamis-app__empty">{{ activeSchemaError }}</p>
              <AppPageDefinitionsScope
                v-else-if="!partitionResetting && !notFound && activeSchema && activeRoute"
                :key="activePageKey"
                :definitions="pageDefinitions"
              >
                <SchemaRenderer
                  :schema="activeSchema"
                  :extra-data="pageExtraData"
                />
              </AppPageDefinitionsScope>
              <div v-else-if="partitionResetting" class="vamis-app__empty" role="status">{{ rt('App.runtime.loading') }}</div>
              <p v-else class="vamis-app__empty">{{ rt('App.runtime.notFound') }}</p>
            </div>
          </Transition>
        </template>
        <template v-else>
          <div v-if="activeSchemaLoading" class="vamis-app__empty" role="status">{{ rt('App.runtime.loading') }}</div>
          <p v-else-if="activeSchemaError" class="vamis-app__empty">{{ activeSchemaError }}</p>
          <AppPageDefinitionsScope
            v-else-if="!partitionResetting && !notFound && activeSchema && activeRoute"
            :key="activePageKey"
            :definitions="pageDefinitions"
          >
            <SchemaRenderer
              :schema="activeSchema"
              :extra-data="pageExtraData"
            />
          </AppPageDefinitionsScope>
          <div v-else-if="partitionResetting" class="vamis-app__empty" role="status">{{ rt('App.runtime.loading') }}</div>
          <p v-else class="vamis-app__empty">{{ rt('App.runtime.notFound') }}</p>
        </template>
      </div>
    </div>
    <div v-if="footer.length" :class="layout ? 'vamis-app__footer' : 'border-t px-4 py-3 text-center'" :inert="drawerOpen">
      <SchemaRenderer v-for="(node, i) in footer" :key="i" :schema="node" />
    </div>
    </template>
  </div>
</template>
