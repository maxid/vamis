<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  SchemaRenderer,
  appBrandName,
  appBreadcrumb,
  appDefaultPage,
  appFlat,
  appMatchRoute,
  appNav,
  appNotFoundPage,
  appRouteByPath,
  appRoutes,
  appSlot,
  applySchemaEnv,
  createVamisEvent,
  eventEvalData,
  replaceSchemaText,
  requestApi,
  resolveIcon,
  runOnEvent,
  schemaEnvIsMobile,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type AppNavItem,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import IconMark from '../IconMark.vue'

const props = defineProps<{ schema: SchemaObject }>()
const data = useData()
const env = useEnv()
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()

const brand = computed(() => appBrandName(props.schema, data.value))
const header = computed(() => appSlot(props.schema, 'header'))
const asideBefore = computed(() => appSlot(props.schema, 'asideBefore'))
const asideAfter = computed(() => appSlot(props.schema, 'asideAfter'))
const footer = computed(() => appSlot(props.schema, 'footer'))
const logoSrc = computed(() => {
  const logo = props.schema.logo
  return typeof logo === 'string' && (logo.startsWith('http') || logo.includes('/')) ? logo : ''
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

const appSchema = computed<SchemaObject>(() => ({
  ...props.schema,
  pages: remotePages.value != null ? (remotePages.value as SchemaObject['pages']) : props.schema.pages,
}))
const nav = computed(() => appNav(appSchema.value, data.value))
const routes = computed(() => appRoutes(appSchema.value, data.value))
const flat = computed(() => appFlat(nav.value))

async function reloadApp(extra?: PlainObject) {
  if (extra && typeof extra === 'object' && !Array.isArray(extra)) setAppData(extra)
  const api = props.schema.api
  if (!api) return
  const serial = ++apiSerial
  apiLoading.value = true
  pagesReady.value = remotePages.value != null
  try {
    const result = await requestApi(api, { env, data: data.value, reason: 'init' }, { defaultMethod: 'get' })
    if (serial !== apiSerial) return
    if (result.skipped) return
    if (!result.ok) {
      const msg = result.payload.msg || '加载失败'
      env.notify('error', msg)
      return
    }
    const normalized = replaceSchemaText(
      applySchemaEnv(result.data, env.locale, schemaEnvIsMobile()),
      env.replaceText,
      env.replaceTextIgnoreKeys,
    )
    const pages = extractPages(normalized)
    if (pages != null) remotePages.value = pages
  } catch (error) {
    if (serial === apiSerial) {
      env.notify('error', error instanceof Error ? error.message : '加载失败')
    }
  } finally {
    if (serial === apiSerial) {
      apiLoading.value = false
      pagesReady.value = true
    }
  }
}

/* ---------- 路由（hash #/path，路径匹配 :param；无 hash 时兼容 pathname / 默认页） ---------- */
type Loc = { path: string; hash: boolean }
function readLocation(): Loc {
  if (typeof window === 'undefined' || !window.location) return { path: '/', hash: false }
  const hash = window.location.hash || ''
  if (hash.startsWith('#/')) return { path: hash.slice(1).split('?')[0] || '/', hash: true }
  return { path: (window.location.pathname || '/').split('?')[0] || '/', hash: false }
}

const rootEl = ref<HTMLElement | null>(null)
const inDocPreview = computed(() => !!rootEl.value?.closest('.doc-play__preview'))
const loc = ref<Loc>(readLocation())
function onLocationChange() {
  loc.value = readLocation()
}

type Resolved = {
  route: AppNavItem | null
  params: Record<string, string>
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
  let redirect: string | undefined
  let matchedPath: string | undefined
  let notFound = false
  // 文档 / Preview 宿主里常一页多个 App 示例：全局 hash 不属于某个示例时退回该示例首页，不把其它示例打成 404。
  const hasHashRoute = current.hash && !inDocPreview.value

  if (matched && !matched.route.link) {
    route = matched.route
    params = matched.params
    matchedPath = route.path
  } else if (hasHashRoute) {
    const fallback = appNotFoundPage(list)
    if (fallback) {
      route = fallback
      matchedPath = fallback.path
    } else {
      notFound = true
    }
  } else {
    // 无 hash：优先默认首页；无首页时再退 404。兼容文档 / 嵌入场景（文档示例没有应用路由根路径）。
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
        if (seen.has(route.path)) return { route: null, params: {}, notFound: true }
        seen.add(route.path)
        if (/^(https?:)?\/\//i.test(to)) {
          return { route: null, params: {}, notFound: false, redirect: to }
        }
        const next = appMatchRoute(list, to.split('?')[0])
        redirect ??= to
        if (!next) return { route: null, params: {}, notFound: false, redirect: to }
        route = next.route
        params = next.params
        continue
      }
      if (route.rewrite) {
        const target = appRouteByPath(list, route.rewrite)
        if (!target || seen.has(route.rewrite)) return { route: null, params: {}, notFound: true }
        seen.add(route.rewrite)
        viaRewrite ||= route.path
        route = target
        params = {}
        continue
      }
      break
    }
  }
  return { route: route || null, params, notFound: notFound && !route, redirect, viaRewrite, matchedPath }
}

const resolved = computed<Resolved>(() => resolveLocation())
const activeRoute = computed(() => resolved.value.route)
const activeRoutePath = computed(() => activeRoute.value?.path || '')
const activeParams = computed(() => resolved.value.params)
const activeNavPath = computed(() => resolved.value.matchedPath || activeRoute.value?.path || '')
const notFound = computed(() => resolved.value.notFound || (!resolved.value.redirect && !activeRoute.value))

function setRouteHash(path: string, replace = false) {
  const clean = String(path || '/').split('?')[0] || '/'
  const hash = `#${clean}`
  if (env.updateLocation) env.updateLocation(hash, replace)
  else if (typeof window !== 'undefined') {
    try {
      if (replace) window.history.replaceState(window.history.state, '', hash)
      else window.history.pushState(window.history.state, '', hash)
      window.dispatchEvent(new HashChangeEvent('hashchange'))
    } catch {
      window.location.hash = clean
    }
  }
  loc.value = { path: clean, hash: true }
}

function navigateRoute(path: string, replace = false) {
  const clean = String(path || '/').split('?')[0] || '/'
  if (/^(https?:)?\/\//i.test(clean)) {
    env.jumpTo(clean, { blank: true })
    return
  }
  setRouteHash(clean, replace)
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
    else setRouteHash(to, true)
  },
  { immediate: true },
)

/* ---------- schemaApi（每页一个；默认 post + _replace=1；envOverwrite / replaceText） ---------- */
type RemoteSchemaEntry = {
  apiKey: string
  loading: boolean
  schema?: SchemaObject
  error?: string
  version: number
}
const schemaStore = reactive<Record<string, RemoteSchemaEntry>>({})
let schemaSerial = 0

function apiKeyOf(api: unknown): string {
  try {
    return typeof api === 'string' ? api : JSON.stringify(api)
  } catch {
    return String(api)
  }
}

function withReplaceFlag(api: unknown): unknown {
  const add = (url: string) => `${url}${url.includes('?') ? '&' : '?'}_replace=1`
  if (typeof api === 'string') return add(api)
  if (api && typeof api === 'object' && !Array.isArray(api)) {
    const rec = api as Record<string, unknown>
    if (typeof rec.url === 'string') return { ...rec, url: add(rec.url) }
  }
  return api
}

const activeSchemaEntry = computed(() => {
  const route = activeRoute.value
  return route ? schemaStore[route.path] : undefined
})
const activeSchema = computed<SchemaObject | undefined>(() => {
  const route = activeRoute.value
  if (!route) return undefined
  if (route.schema) return route.schema
  return activeSchemaEntry.value?.schema
})
const activeSchemaLoading = computed(() => {
  const route = activeRoute.value
  if (!route || route.schema || !route.schemaApi) return false
  return !!activeSchemaEntry.value?.loading
})
const activeSchemaError = computed(() => activeSchemaEntry.value?.error || '')
const activeSchemaVersion = computed(() => activeSchemaEntry.value?.version || 0)

async function loadRouteSchema(route: AppNavItem) {
  if (!route.schemaApi || route.schema) return
  const key = route.path
  const apiKey = apiKeyOf(route.schemaApi)
  const existing = schemaStore[key]
  if (existing && existing.apiKey === apiKey && (existing.loading || existing.schema || existing.error === 'skipped')) return
  schemaStore[key] = { apiKey, loading: true, schema: existing?.schema, error: '', version: existing?.version || 0 }
  try {
    const result = await requestApi(
      withReplaceFlag(route.schemaApi) as never,
      { env, data: { ...data.value, params: activeParams.value }, reason: 'init' },
      { defaultMethod: 'post' },
    )
    const current = schemaStore[key]
    if (!current || current.apiKey !== apiKey) return
    if (result.skipped) {
      current.loading = false
      current.error = 'skipped'
      return
    }
    if (!result.ok) {
      const msg = result.payload.msg || '加载失败'
      current.loading = false
      current.error = msg
      env.notify('error', msg)
      return
    }
    const processed = replaceSchemaText(
      applySchemaEnv(result.data, env.locale, schemaEnvIsMobile()),
      env.replaceText,
      env.replaceTextIgnoreKeys,
    ) as unknown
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
    current.version = ++schemaSerial
  } catch (error) {
    const current = schemaStore[key]
    if (current && current.apiKey === apiKey) {
      const msg = error instanceof Error ? error.message : '加载失败'
      current.loading = false
      current.error = msg
      env.notify('error', msg)
    }
  }
}

watch(
  () => {
    const route = activeRoute.value
    if (!route?.schemaApi || route.schema) return null
    return [route.path, apiKeyOf(route.schemaApi)] as const
  },
  () => {
    const route = activeRoute.value
    if (route) void loadRouteSchema(route)
  },
  { immediate: true },
)

/* ---------- 面包屑 ---------- */
const breadcrumb = computed(() =>
  appBreadcrumb(routes.value, activeRoute.value?.path || '', {
    showFullBreadcrumbPath: props.schema.showFullBreadcrumbPath === true,
    showBreadcrumbHomePath: props.schema.showBreadcrumbHomePath !== false,
    homeLabel: '首页',
  }),
)
const showBreadcrumb = computed(() => props.schema.showBreadcrumb !== false && !notFound.value && breadcrumb.value.length > 0)

function iconOf(item: AppNavItem) {
  return resolveIcon(item.icon, {})
}

const pageExtraData = computed<Record<string, unknown>>(() => ({ params: activeParams.value }))
const activePageKey = computed(() => `${activeRoute.value?.key || ''}:${activeSchemaVersion.value}`)

/* ---------- init 事件 / 生命周期 ---------- */
let mounted = false
let disposed = false

function setAppData(values: PlainObject, replace = false) {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return
  scope.value?.merge(values, replace ? 'override' : 'merge')
}

async function runInitEvent() {
  const event = createVamisEvent('init', data.value, { type: 'init' })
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
  getData: () => ({ ...data.value }),
  setData: (values: PlainObject, replace = false) => setAppData(values, replace),
}

onMounted(async () => {
  mounted = true
  scoped?.register(scopedInstance as never)
  window.addEventListener('hashchange', onLocationChange)
  window.addEventListener('popstate', onLocationChange)
  const event = await runInitEvent()
  if (!disposed && !event.prevented) await reloadApp()
})

onBeforeUnmount(() => {
  disposed = true
  apiSerial++
  scoped?.unregister(scopedInstance as never)
  if (typeof window !== 'undefined') {
    window.removeEventListener('hashchange', onLocationChange)
    window.removeEventListener('popstate', onLocationChange)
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

defineExpose({ reload: reloadApp, setValue: (value: PlainObject) => setAppData(value) })
</script>

<template>
  <div ref="rootEl" data-vamis-app class="w-full min-w-0 overflow-hidden rounded-lg border">
    <div
      v-if="brand || logoSrc || header.length"
      class="flex items-center gap-2 border-b px-4 py-3"
    >
      <img v-if="logoSrc" :src="logoSrc" alt="" class="h-6 w-6 rounded object-cover" />
      <h1 v-if="brand" class="vamis-app__brand">{{ brand }}</h1>
      <SchemaRenderer v-for="(node, i) in header" :key="i" :schema="node" />
    </div>
    <div class="grid gap-0 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <div class="space-y-1 border-b p-2 lg:border-r lg:border-b-0">
        <SchemaRenderer v-for="(node, i) in asideBefore" :key="`before-${i}`" :schema="node" />
        <template v-for="row in flat" :key="row.item.key">
          <p
            v-if="row.group"
            class="vamis-app__group px-2 pt-2 pb-1 font-mono tracking-[0.16em] uppercase"
            :style="{ paddingInlineStart: `${0.5 + row.depth}rem` }"
          >
            {{ row.item.label }}
          </p>
          <button
            v-else
            type="button"
            class="vamis-app__nav w-full rounded-md px-2 py-1.5 text-start"
            :class="activeNavPath === row.item.path ? 'is-active' : ''"
            :style="{ paddingInlineStart: `${0.5 + row.depth}rem` }"
            :data-app-path="row.item.path"
            @click="select(row.item)"
          >
            <IconMark v-if="row.item.icon" :icon="iconOf(row.item)" img-class="vamis-app__nav-icon" />
            <span class="vamis-app__nav-label">{{ row.item.label }}</span>
          </button>
        </template>
        <SchemaRenderer v-for="(node, i) in asideAfter" :key="`after-${i}`" :schema="node" />
      </div>
      <div class="min-w-0 space-y-3 p-4">
        <ul v-if="showBreadcrumb" class="vamis-app__breadcrumb" aria-label="breadcrumb">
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
        <div v-if="activeSchemaLoading" class="vamis-app__empty" role="status">加载中...</div>
        <p v-else-if="activeSchemaError" class="vamis-app__empty">{{ activeSchemaError }}</p>
        <SchemaRenderer
          v-else-if="!notFound && activeSchema && activeRoute"
          :key="activePageKey"
          :schema="activeSchema"
          :extra-data="pageExtraData"
        />
        <p v-else class="vamis-app__empty">页面不存在</p>
      </div>
    </div>
    <div v-if="footer.length" class="border-t px-4 py-3">
      <SchemaRenderer v-for="(node, i) in footer" :key="i" :schema="node" />
    </div>
  </div>
</template>
