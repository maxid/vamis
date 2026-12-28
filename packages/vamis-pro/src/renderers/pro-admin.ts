import {
  computed,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  reactive,
  ref,
  shallowReactive,
  watch,
  type PropType,
} from 'vue'
import {
  EnvKey,
  SchemaRenderer,
  appAppearance,
  createAppHistoryBridge,
  createDefaultEnv,
  provideEnv,
  registerLocalePack,
  syncAppAppearance,
  syncDocumentChromeRadius,
  type AppIdentity,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { localizeProCompiledSchema } from './localize'
import { createAdminApp, type AdminAppConfig } from '../layouts/admin'
import { proLocalePack } from '../locale'
import { createAdminRuntime, pickAdminSchemaPayload, type AdminRuntime } from '../runtime'
import { createMustChangePasswordController, type MustChangePasswordConfig } from '../must-change-password'
import { joinBasePath, normalizeBasePath, stripBasePath, stripBasePathLocation } from '../path-prefix'
import {
  ProLoginDefaultsKey,
  ProSessionContextKey,
  mergeActionHandlers,
  useProExtensions,
  ProAdminHostKey,
  type ProHookContext,
  type ProSessionContext,
} from './context'
import {
  DEFAULT_PRO_LOGIN_ENDPOINTS,
  DEFAULT_PRO_LOGIN_ROUTES,
  collectProLoginRouteUrls,
  inferProFormEndpointsForRoute,
  inferProLoginEndpoints,
  normalizeProAdminPages,
} from './routes'

const RUNTIME_CONFIG_KEYS = new Set([
  'type',
  'schemaUrl',
  'home',
  'loginRoutes',
  'loginEndpoints',
  'basePath',
  'logoutUrl',
  'storageKey',
  'storage',
  'protocol',
  'pickSchema',
  'registerLocales',
  'mustChangePassword',
  'rememberAccount',
])

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function readStringArray(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.length && value.every((v) => typeof v === 'string')
    ? (value as string[])
    : undefined
}

function toJsonObject(value: unknown): SchemaObject {
  if (!isPlainObject(value)) return {}
  return JSON.parse(JSON.stringify(value)) as SchemaObject
}

function firstContentRouteUrl(pages: unknown): string | undefined {
  if (!Array.isArray(pages)) return undefined
  for (const item of pages) {
    if (!isPlainObject(item)) continue
    if (Array.isArray(item.children)) {
      const found = firstContentRouteUrl(item.children)
      if (found) return found
      continue
    }
    if (item.visible === false || item.bare === true || typeof item.url !== 'string') continue
    const s = isPlainObject(item.schema) ? item.schema : undefined
    if (s && (s.type === 'pro-login' || s.layout === 'login')) continue
    return item.url
  }
  return undefined
}

function withoutRuntimeKeys(input: SchemaObject): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (!RUNTIME_CONFIG_KEYS.has(key)) out[key] = value
  }
  return out
}

function dedupeRefs<T>(list: readonly T[]): T[] {
  return list.filter((item, index, arr) => arr.indexOf(item) === index)
}

/**
 * `type: 'pro-admin'`：企业后台应用壳 Schema type。
 * 内聚会话、History 路由桥、Bearer fetcher、登录守卫与 Schema 拉取；内部输出原生 `type: 'app'` 壳交给 SchemaRenderer。
 */
export const ProAdminRenderer = defineComponent({
  name: 'VamisProAdmin',
  inheritAttrs: false,
  props: {
    schema: { type: Object as PropType<SchemaObject>, required: true },
  },
  setup(props) {
    const parentEnv = inject(EnvKey, null)
    const host = inject(ProAdminHostKey, null)
    const extensions = useProExtensions()
    const hooks = extensions.hooks || {}

    if (props.schema.registerLocales !== false) registerLocalePack(proLocalePack)

    const basePath = normalizeBasePath(props.schema.basePath)
    const inlineLoginRoutes = readStringArray(props.schema.loginRoutes)
    const inlineLoginEndpoints = readStringArray(props.schema.loginEndpoints)
    const inlinePages = props.schema.pages as unknown

    // 内部路由白名单（供内层 App 与内层守卫比较，统一不含 basePath 前缀）；响应式数组供子组件 computed 跟踪。
    const initialLoginUrls = collectProLoginRouteUrls(inlinePages)
    const initialLoginEndpoints = inferProLoginEndpoints(inlinePages)
    const loginRoutesList = reactive<string[]>((
      inlineLoginRoutes ?? (initialLoginUrls.length ? initialLoginUrls : [...DEFAULT_PRO_LOGIN_ROUTES])
    ).map((r) => stripBasePath(basePath, r)))
    const loginEndpointsList = reactive<string[]>([
      ...(inlineLoginEndpoints ?? (initialLoginEndpoints.length ? initialLoginEndpoints : DEFAULT_PRO_LOGIN_ENDPOINTS)),
    ])
    // 会话安全跳转白名单（完整外层路径，与 createAppSession 的 basePath safeTarget 规则一致）。
    const sessionLoginRoutes = reactive<string[]>(loginRoutesList.map((r) => joinBasePath(basePath, r)))

    const defaultHomeInternal =
      (typeof props.schema.home === 'string' && props.schema.home ? stripBasePath(basePath, props.schema.home) : undefined) ||
      firstContentRouteUrl(inlinePages) ||
      '/dashboard'
    let inferredHomeInternal = defaultHomeInternal

    // ---------- 外层完整路径桥 vs 内层去前缀路由桥 ----------
    const hasOuterRouteBridge = Boolean(
      (host?.watchRouteChange || parentEnv?.watchRouteChange) &&
      (host?.location || parentEnv?.location),
    )
    const fallbackBridge = createAppHistoryBridge()
    const outerLocation = (hasOuterRouteBridge ? (host?.location ?? parentEnv?.location) : undefined) ?? fallbackBridge.location
    const outerUpdate = hasOuterRouteBridge
      ? (host?.updateLocation ?? parentEnv?.updateLocation)
      : undefined
    const outerJumpTo = hasOuterRouteBridge
      ? (host?.jumpTo ?? parentEnv?.jumpTo ?? fallbackBridge.updateLocation)
      : fallbackBridge.updateLocation
    const outerWatch = (hasOuterRouteBridge ? (host?.watchRouteChange ?? parentEnv?.watchRouteChange) : undefined) ?? fallbackBridge.watchRouteChange

    function outerCurrentFull(): string {
      if (!hasOuterRouteBridge) return fallbackBridge.current()
      if (host?.current) return host.current()
      const p = outerLocation?.pathname || '/'
      const s = outerLocation?.search || ''
      return `${p}${s}`
    }

    function outerReplaceFull(to: string): void {
      if (!hasOuterRouteBridge) {
        fallbackBridge.replace(to)
        return
      }
      if (host?.replace) {
        host.replace(to)
        return
      }
      if (outerUpdate) {
        outerUpdate(to, true)
        return
      }
      outerJumpTo(to)
    }

    function innerUpdateImpl(to: string, replace?: boolean): void {
      const target = joinBasePath(basePath, to)
      if (outerUpdate) outerUpdate(target, replace === true)
      else outerReplaceFull(target)
      if (basePath) syncInner()
    }

    const innerLocation: NonNullable<RendererEnv['location']> = basePath
      ? stripBasePathLocation(basePath, outerLocation, inferredHomeInternal)
      : outerLocation

    function syncInner(): void {
      if (!basePath) return
      const next = stripBasePathLocation(basePath, outerLocation, inferredHomeInternal)
      innerLocation.pathname = next.pathname
      innerLocation.search = next.search
      innerLocation.hash = next.hash
    }

    const innerUpdate = (to: string, replace?: boolean) => innerUpdateImpl(to, replace)
    const innerWatch = basePath
      ? (fn: () => void) => outerWatch(() => { syncInner(); fn() })
      : outerWatch
    const outerJumpToLoose = outerJumpTo as (to: string, opts?: { blank?: boolean }) => void
    const innerJumpTo: RendererEnv['jumpTo'] = (to: string, opts?: { blank?: boolean }) => {
      if (!basePath) {
        outerJumpToLoose(to, opts)
        return
      }
      if (opts?.blank || /^(?:https?:)?\/\//i.test(String(to || ''))) {
        outerJumpToLoose(to, opts)
        return
      }
      innerUpdate(to, false)
    }

    if (basePath && outerLocation) {
      watch(
        () => [outerLocation.pathname, outerLocation.search] as const,
        () => { syncInner() },
      )
    }

    const isHostSession = Boolean(host?.session || host?.runtime)
    let runtime: AdminRuntime | null = null
    let session: AdminRuntime['session']
    let logoutFn: () => Promise<void>
    let guardFn: () => boolean
    let routeEnvFields: Partial<RendererEnv> = {}
    let fetcher: RendererEnv['fetcher']

    if (isHostSession) {
      // 宿主显式提供已有会话时直接复用；位置接口仍统一走 inner*（有 basePath 时内层为去前缀路径）。
      session = (host?.session ?? host?.runtime?.session)!
      runtime = host?.runtime ?? null
      logoutFn = host?.logout ?? (() => session.logout())
      guardFn = host?.guard ?? (() => session.guard())
      routeEnvFields = {
        location: innerLocation,
        watchRouteChange: innerWatch,
        updateLocation: innerUpdate,
        jumpTo: innerJumpTo,
        parseLocation: parentEnv?.parseLocation,
      }
      for (const k of Object.keys(routeEnvFields) as (keyof RendererEnv)[]) {
        if (routeEnvFields[k] === undefined) delete routeEnvFields[k]
      }
      const baseFetcher = host?.env?.fetcher || parentEnv?.fetcher || session.fetcher
      fetcher = extensions.wrapFetcher ? extensions.wrapFetcher(baseFetcher) : baseFetcher
    } else {
      const requestInterceptors = [
        ...(parentEnv?.apiRequestInterceptors || []),
        ...(host?.env?.apiRequestInterceptors || []),
        ...(extensions.env?.apiRequestInterceptors || []),
      ]
      const responseInterceptors = [
        ...(parentEnv?.apiResponseInterceptors || []),
        ...(host?.env?.apiResponseInterceptors || []),
        ...(extensions.env?.apiResponseInterceptors || []),
      ]
      runtime = createAdminRuntime({
        home: joinBasePath(basePath, defaultHomeInternal),
        loginRoutes: sessionLoginRoutes as unknown as [string, ...string[]],
        loginEndpoints: loginEndpointsList,
        basePath: props.schema.basePath as string | undefined,
        logoutUrl: typeof props.schema.logoutUrl === 'string' ? props.schema.logoutUrl : undefined,
        storage: isPlainObject(props.schema.storage) ? (props.schema.storage as Storage) : undefined,
        storageKey: typeof props.schema.storageKey === 'string' ? props.schema.storageKey : undefined,
        protocol: isPlainObject(props.schema.protocol) ? (props.schema.protocol as never) : undefined,
        registerLocales: false,
        wrapFetcher: extensions.wrapFetcher,
        routeBridge: {
          location: innerLocation,
          watchRouteChange: innerWatch,
          updateLocation: innerUpdate,
        },
        sessionRoute: {
          current: outerCurrentFull,
          replace: (to: string) => outerReplaceFull(joinBasePath(basePath, to)),
        },
        env: {
          ...parentEnv,
          ...host?.env,
          ...extensions.env,
          actionHandlers: mergeActionHandlers(parentEnv?.actionHandlers, host?.env?.actionHandlers, extensions.env?.actionHandlers),
          apiRequestInterceptors: requestInterceptors,
          apiResponseInterceptors: responseInterceptors,
        },
      })
      session = runtime.session
      logoutFn = runtime.logout
      guardFn = runtime.guard
      routeEnvFields = { ...runtime.env, location: innerLocation, watchRouteChange: innerWatch, updateLocation: innerUpdate, jumpTo: innerJumpTo }
      fetcher = runtime.env.fetcher || session.fetcher
    }

    // ---------- 首登强制改密（mustChangePassword） ----------
    const mcpRaw = props.schema.mustChangePassword
    const mcpEnabled = mcpRaw === true || isPlainObject(mcpRaw)
    const sessionStorageKey =
      typeof props.schema.storageKey === 'string' && props.schema.storageKey
        ? props.schema.storageKey
        : `vamis-session:${basePath}`
    const mcpController = mcpEnabled
      ? createMustChangePasswordController({
          config: (isPlainObject(mcpRaw) ? mcpRaw : true) as MustChangePasswordConfig | true,
          sessionStorageKey,
          loginEndpoints: loginEndpointsList,
          getPasswordEndpoints: () =>
            inferProFormEndpointsForRoute(remotePagesForMcp(), isPlainObject(mcpRaw) && typeof mcpRaw.url === 'string' ? mcpRaw.url : '/change-password'),
          isAuthenticated: () => Boolean(session.identity.value),
          isLoginPath: (p) => loginRoutesList.some((r) => (String(r).split(/[?#]/)[0].replace(/\/+$/, '') || '/') === p),
          getInnerLocation: () => ({ pathname: innerLocation.pathname || '/', search: innerLocation.search || '' }),
          replaceInner: (to) => innerUpdate(to, true),
          home: defaultHomeInternal,
          evaluate: hooks.mustChangePassword
            ? (payload, info) => hooks.mustChangePassword!(payload, { ...hookCtx('mustChangePassword'), endpoint: info.endpoint, kind: info.kind })
            : undefined,
          onChange: (pending) => hooks.onMustChangePasswordChange?.(pending, hookCtx('mustChangePassword')),
        })
      : null

    function remotePagesForMcp(): unknown {
      return remoteConfig.value?.pages ?? inlinePages
    }

    const sessionContext: ProSessionContext = {
      runtime,
      session,
      logout: logoutFn,
      ...(mcpController
        ? { mustChangePassword: { pending: mcpController.pending, clear: mcpController.clear } }
        : {}),
    }
    provide(ProSessionContextKey, sessionContext)
    provide(ProLoginDefaultsKey, {
      get rememberAccount() { return props.schema.rememberAccount },
      get loginEndpoints() { return loginEndpointsList as readonly string[] },
      basePath,
    })
    host?.onSessionContext?.(sessionContext)

    const responseInterceptors = isHostSession
      ? dedupeRefs([
          ...(parentEnv?.apiResponseInterceptors || []),
          ...(host?.env?.apiResponseInterceptors || []),
          ...(extensions.env?.apiResponseInterceptors || []),
        ])
      : dedupeRefs([
          ...(routeEnvFields.apiResponseInterceptors || []),
          ...(host?.env?.apiResponseInterceptors || []),
          ...(extensions.env?.apiResponseInterceptors || []),
        ])

    // 子树 env：createDefaultEnv 一次性传入最终数组，保证其 addRequest/ResponseInterceptor 闭包操作同一数组。
    const childEnv = shallowReactive<RendererEnv>(
      createDefaultEnv({
        ...(parentEnv || {}),
        ...host?.env,
        ...extensions.env,
        ...routeEnvFields,
        ...(parentEnv?.bus ? { bus: parentEnv.bus } : {}),
        fetcher,
        actionHandlers: mergeActionHandlers(parentEnv?.actionHandlers, host?.env?.actionHandlers, extensions.env?.actionHandlers),
        operations: {
          ...((parentEnv?.operations || {}) as Record<string, unknown>),
          ...((host?.env?.operations || {}) as Record<string, unknown>),
          ...((extensions.env?.operations || {}) as Record<string, unknown>),
        } as RendererEnv['operations'],
        apiRequestInterceptors: dedupeRefs([
          ...(parentEnv?.apiRequestInterceptors || []),
          ...(host?.env?.apiRequestInterceptors || []),
          ...(extensions.env?.apiRequestInterceptors || []),
        ]),
        apiResponseInterceptors: mcpController ? [...responseInterceptors, mcpController.interceptor] : responseInterceptors,
      }) as RendererEnv,
    )
    if (parentEnv?.cacheScope || host?.env?.cacheScope) {
      childEnv.cacheScope = host?.env?.cacheScope ?? parentEnv?.cacheScope
    }
    // 注意：必须放进传给 createDefaultEnv 的 apiResponseInterceptors 初始数组，不能调 addResponseInterceptor（该闭包绑定外层 env）。
    provideEnv(childEnv)

    if (parentEnv) {
      watch(
        () => [parentEnv.locale, parentEnv.translate, parentEnv.theme, parentEnv.direction] as const,
        ([locale, translate, theme, direction]) => {
          if (locale !== undefined) childEnv.locale = locale
          if (translate) childEnv.translate = translate
          if (theme !== undefined) childEnv.theme = theme
          if (direction !== undefined) childEnv.direction = direction
        },
        { immediate: true },
      )
    }

    function hookCtx(source: string, schema?: SchemaObject): ProHookContext {
      return { session: sessionContext.session, env: childEnv as Partial<RendererEnv>, schema: schema ?? props.schema, source }
    }

    // ---------- 远端 Schema 拉取与 transformSchema ----------
    const remoteConfig = ref<SchemaObject | null>(null)
    const remoteError = ref('')
    const remoteLoading = ref(Boolean(props.schema.schemaUrl))
    let loadSeq = 0

    async function fetchRemoteSchema(url: string) {
      const seq = ++loadSeq
      remoteLoading.value = true
      remoteError.value = ''
      try {
        const token = session.identity.value?.token
        const res = await fetch(url, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        })
        if (!res.ok) throw new Error(`SCHEMA_FETCH_FAILED: HTTP ${res.status}`)
        const body = await res.json()
        const pick = typeof props.schema.pickSchema === 'function'
          ? (props.schema.pickSchema as (b: unknown) => unknown)
          : undefined
        const picked = pickAdminSchemaPayload(body, pick)
        if (!isPlainObject(picked)) throw new Error('SCHEMA_INVALID_PAYLOAD')
        let next: SchemaObject = toJsonObject(picked)
        if (hooks.transformSchema) {
          next = await hooks.transformSchema(next, hookCtx('schemaUrl'))
        }
        if (seq !== loadSeq) return
        if (!isPlainObject(next)) throw new Error('SCHEMA_INVALID_PAYLOAD')
        remoteConfig.value = next

        // 未显式固定 loginRoutes / loginEndpoints 时，用接口下发的登录页推导并原地更新 session 白名单。
        const nextPages = (isPlainObject(next) && Array.isArray(next.pages) ? next.pages : undefined) ?? inlinePages
        if (!inlineLoginRoutes) {
          const urls = collectProLoginRouteUrls(nextPages).map((u) => stripBasePath(basePath, u))
          if (urls.length) {
            loginRoutesList.splice(0, loginRoutesList.length, ...urls)
            sessionLoginRoutes.splice(0, sessionLoginRoutes.length, ...urls.map((u) => joinBasePath(basePath, u)))
          }
        }
        if (!inlineLoginEndpoints) {
          const endpoints = inferProLoginEndpoints(nextPages)
          if (endpoints.length) loginEndpointsList.splice(0, loginEndpointsList.length, ...endpoints)
        }
        if (props.schema.home === undefined) {
          const remoteHome = firstContentRouteUrl(nextPages)
          if (remoteHome) inferredHomeInternal = remoteHome
        }
        if (basePath) syncInner()
        runGuard()
      } catch (err) {
        if (seq !== loadSeq) return
        remoteError.value = err instanceof Error ? err.message : String(err)
        remoteConfig.value = null
      } finally {
        if (seq === loadSeq) remoteLoading.value = false
      }
    }

    watch(
      () => (typeof props.schema.schemaUrl === 'string' ? props.schema.schemaUrl : ''),
      (url) => {
        if (url) void fetchRemoteSchema(url)
        else {
          loadSeq += 1
          remoteConfig.value = null
          remoteError.value = ''
          remoteLoading.value = false
        }
      },
      { immediate: true },
    )

    // ---------- 内层原生 App Schema 组装 ----------
    const compiledApp = computed<{ schema: SchemaObject | null; error: string }>(() => {
      const effectiveLoginRoutes = loginRoutesList.length ? [...loginRoutesList] : [...DEFAULT_PRO_LOGIN_ROUTES]
      const inlineCfg = withoutRuntimeKeys(toJsonObject(props.schema))
      const remote = remoteConfig.value

      try {
        if (remote && remote.type === 'app') {
          const pages = normalizeProAdminPages(remote.pages, { loginRoutes: effectiveLoginRoutes })
          const appSchema = {
            viewport: true,
            ...inlineCfg,
            ...toJsonObject(remote),
            type: 'app',
            pages,
          } as SchemaObject
          return { schema: localizeProCompiledSchema(appSchema, childEnv), error: '' }
        }

        const remoteCfg = remote
          ? (() => {
              const rest = { ...remote }
              if (rest.type === 'pro-admin') delete rest.type
              return rest
            })()
          : {}
        const merged = { ...inlineCfg, ...remoteCfg } as Record<string, unknown>
        const normalizedPages = normalizeProAdminPages(merged.pages, { loginRoutes: effectiveLoginRoutes })

        if (!Array.isArray(normalizedPages) || !normalizedPages.length) {
          if (props.schema.schemaUrl) return { schema: null, error: '' }
          throw new Error('SCHEMA_INVALID_PAYLOAD: pro-admin 需要非空 pages 或可用 schemaUrl')
        }

        const config = {
          ...merged,
          pages: normalizedPages,
          brandName: merged.brandName || 'Vamis Pro',
          showFooter: merged.showFooter ?? merged.footer !== undefined,
          showAsideFooter: merged.showAsideFooter ?? merged.asideFooter !== undefined,
        } as unknown as AdminAppConfig
        const appSchema = createAdminApp(config)
        return { schema: localizeProCompiledSchema(appSchema, childEnv), error: '' }
      } catch (err) {
        return { schema: null, error: err instanceof Error ? err.message : String(err) }
      }
    })

    // ---------- 主题 / 深色 / 密度 / 品牌色同步（与 VamisRoot 的 appAppearance 同一实现） ----------
    const chromeOwner = Symbol('vamis-pro-admin')
    const appearance = computed(() => (compiledApp.value.schema ? appAppearance(compiledApp.value.schema) : undefined))
    watch(appearance, (value) => syncAppAppearance(chromeOwner, value), { immediate: true })
    const chromeRadius = computed(
      () => appearance.value?.chromeRadius ?? (childEnv.chromeRadius === 'round' ? 'round' : undefined),
    )
    watch(chromeRadius, (value) => syncDocumentChromeRadius(chromeOwner, value === 'round'), { immediate: true })

    // ---------- 会话生命周期钩子 ----------
    watch(
      () => session.identity.value,
      (next: AppIdentity | null, prev: AppIdentity | null) => {
        hooks.onSessionChange?.(next, hookCtx('session'))
        if (!prev && next) hooks.onLoginSuccess?.(next, hookCtx('login'))
        else if (prev && !next) hooks.onLogout?.(hookCtx('logout'))
      },
    )

    // ---------- 路由守卫与 beforeRouteChange ----------
    function readFullLocation(): string {
      const loc = childEnv.location
      if (loc) return `${loc.pathname || '/'}${loc.search || ''}`
      if (host?.current) return host.current()
      return typeof window !== 'undefined' ? `${window.location.pathname}${window.location.search}` : '/'
    }

    let lastCommitted = readFullLocation()
    let navSeq = 0

    function runGuard() {
      try {
        guardFn()
        mcpController?.guard()
        lastCommitted = readFullLocation()
      } catch {
        /* 守卫内部跳转失败不阻断渲染 */
      }
    }

    function onRouteNotify() {
      const nextFull = readFullLocation()
      if (!nextFull || nextFull === lastCommitted) return
      const fromFull = lastCommitted
      const fromPath = fromFull.split(/[?#]/)[0] || '/'
      const toPath = nextFull.split(/[?#]/)[0] || '/'
      const seq = ++navSeq
      void (async () => {
        if (hooks.beforeRouteChange) {
          const verdict = await hooks.beforeRouteChange(toPath, fromPath, hookCtx('route'))
          if (seq !== navSeq) return
          if (verdict === false) {
            childEnv.updateLocation?.(fromFull, true)
            return
          }
          if (typeof verdict === 'string' && verdict.trim() && verdict !== nextFull) {
            childEnv.updateLocation?.(verdict, true)
            return
          }
        }
        if (seq !== navSeq) return
        lastCommitted = nextFull
        runGuard()
      })()
    }

    let unwatchRoute: (() => void) | undefined
    onMounted(() => {
      if (typeof childEnv.watchRouteChange === 'function') {
        unwatchRoute = childEnv.watchRouteChange(onRouteNotify)
      }
      runGuard()
    })

    onBeforeUnmount(() => {
      unwatchRoute?.()
      loadSeq += 1
      navSeq += 1
      syncDocumentChromeRadius(chromeOwner, false)
      syncAppAppearance(chromeOwner)
    })

    return () => {
      const { schema, error } = compiledApp.value
      if (schema) return h(SchemaRenderer, { schema })
      const message = remoteError.value || error
      if (message) {
        return h(
          'div',
          { class: 'vamis-pro-admin-error p-6 text-sm text-destructive', role: 'alert', 'data-pro-admin-error': '' },
          message,
        )
      }
      // 读 childEnv.locale 建立响应式依赖，语言切换即时更新；词包走 core registerLocalePack，保留宿主覆盖。
      void childEnv.locale
      const loadingText = childEnv.translate('Pro.runtime.loading')
      return h(
        'div',
        { class: 'vamis-pro-admin-loading p-6 text-sm text-muted-foreground', role: 'status', 'data-pro-admin-loading': '' },
        loadingText || 'Pro.runtime.loading',
      )
    }
  },
})
