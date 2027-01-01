import {
  Fragment,
  Teleport,
  computed,
  defineComponent,
  getCurrentInstance,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  reactive,
  ref,
  shallowReactive,
  shallowRef,
  watch,
  type PropType,
} from 'vue'
import {
  EnvKey,
  SchemaRenderer,
  appAppearance,
  applyRuntimeAppearance,
  applyThemeChrome,
  createAppHistoryBridge,
  createDefaultEnv,
  createScope,
  evalExpression,
  filterTpl,
  formatSchemaAs,
  provideEnv,
  provideScope,
  registerLocalePack,
  requestApi,
  setEnvCacheIdentity,
  syncAppAppearance,
  syncDocumentChromeRadius,
  useOverlay,
  useScope,
  type ApiEnvelopeConfig,
  type AppCurrentPageSnapshot,
  type AppIdentity,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { localizeProCompiledSchema } from './localize'
import { createAdminApp, type AdminAppConfig } from '../layouts/admin'
import {
  applyProAdminPagesChrome,
  applyProAdminShellChrome,
  normalizeProPageChrome,
} from '../layouts/page-chrome'
import { proLocalePack } from '../locale'
import {
  createAdminRuntime,
  createProPreferencesStore,
  pickAdminSchemaPayload,
  type AdminRuntime,
  type ProStorageAdapter,
} from '../runtime'
import {
  createProPreferencesForm,
  mergeProPreferences,
  toThemeChrome,
  type ProPreferenceExtensionField,
  type ProPreferences,
} from '../preferences/prefs'
import { createMustChangePasswordController, type MustChangePasswordConfig } from '../must-change-password'
import { joinBasePath, normalizeBasePath, stripBasePath, stripBasePathLocation } from '../path-prefix'
import {
  ProAccessContextKey,
  ProLoginDefaultsKey,
  ProProgressContextKey,
  ProSessionContextKey,
  mergeActionHandlers,
  useProExtensions,
  ProAdminHostKey,
  type ProAccessContext,
  type ProHookContext,
  type ProProgressContext,
  type ProSessionContext,
} from './context'
import {
  ProCompileError,
} from '../error'
import {
  evaluateAccess,
  compileNodeAccessInSchema,
  type ProAccessConfig,
  type ProAccessMode,
  type ProAccessOnDeny,
  type ProAccessRule,
  type ProAccessRuleInput,
  type ProAccessSubject,
} from '../access/rule'
import { assertSafeAccessExpr } from '../access/expression'
import { mergeMixedAdminPages, projectAdminMenuTree } from '../layouts/admin-menu'
import { createProProgressController, type ProProgressState } from '../progress-controller'
import { normalizeProMenuStyle, normalizeProMotion, normalizeProProgressBar } from '../progress-config'
import { mergeEnvelopeIntoProtocol } from '../envelope'
import {
  PRO_RELOAD_MENUS_ACTION,
  applyMenuTransitionToPages,
  buildMenuTransitionAsideHeader,
  compileBusinessMenuTree,
  extractMenuArrayFromData,
  normalizeProMenuSource,
  normalizeProMenuTransition,
  resolveMenuTransition,
  type BusinessMenuIndex,
  type ProMenuRuntimeHelpers,
  type ProMenuSourceOptions,
  type ProMenuTransitionConfig,
} from '../transition/menu-transition'
import { PRO_LOGOUT_ACTION, PRO_VIEW_SCHEMA_ACTION } from '../shell-actions'
import {
  normalizeProSchemaViewerConfig,
  toJsonSafeValue,
  tokenizeSchemaSource,
} from '../schema-viewer'
import {
  DEFAULT_PRO_LOGIN_ENDPOINTS,
  DEFAULT_PRO_LOGIN_ROUTES,
  collectProLoginRouteUrls,
  inferProFormEndpointsForRoute,
  inferProLoginEndpoints,
  normalizeProAdminPages,
} from './routes'

const PREFS_OPEN_ACTION = 'proPreferencesOpen'
const PREFS_SAVE_ACTION = 'proPreferencesSave'
const PREFS_DISCARD_ACTION = 'proPreferencesDiscard'

const PREFS_APPEARANCE_KEYS = ['theme', 'dark', 'density', 'chromeRadius', 'brandColor'] as const
const PREFS_LAYOUT_KEYS = [
  'layout',
  'brandPlacement',
  'breadcrumbPlacement',
  'asideDark',
  'sidebarFolded',
  'sidebarWidth',
  'headerHeight',
  'contentWidth',
  'contentMaxWidth',
  'showHeader',
  'showMenu',
  'menuHeader',
  'fixedHeader',
] as const

let proPreferencesInstanceSeq = 0

interface ProAdminPreferencesInput {
  enabled?: boolean
  namespace?: string
  storageKey?: string
  persistKeys?: string[]
  defaults?: Partial<ProPreferences>
  extensionFields?: ProPreferenceExtensionField[]
  entryLabel?: string
  entry?: 'header' | 'none'
  withC9?: boolean
  applyToDocument?: boolean
  storage?: unknown
}

type PreferenceActionHandler = (
  input: Record<string, unknown>,
  ctx?: { data?: Record<string, unknown> },
) => unknown

function setLocalPreferenceAction(env: RendererEnv, name: string, fn: PreferenceActionHandler): void {
  const handlers = env.actionHandlers
  if (handlers instanceof Map) handlers.set(name, fn as never)
  else if (handlers && typeof handlers === 'object') (handlers as Record<string, unknown>)[name] = fn
  else env.actionHandlers = { [name]: fn as never }
}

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
  'access',
  'preferences',
  'schemaViewer',
  'progressBar',
  'motion',
  'menuStyle',
  'menuApi',
  'menuOptions',
  'menuTransition',
  'apiEnvelope',
])

function stripUndefinedPageSchemaKey(pages: unknown): unknown {
  if (!Array.isArray(pages)) return pages
  return pages.map((item) => {
    if (!isPlainObject(item)) return item
    const out: Record<string, unknown> = { ...item }
    if (Array.isArray(out.children)) out.children = stripUndefinedPageSchemaKey(out.children)
    if (out.schema === undefined && out.schemaApi !== undefined) delete out.schema
    return out
  })
}

function deepCloneJson<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => deepCloneJson(item)) as T
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value)) out[key] = deepCloneJson(val)
    return out as T
  }
  return value
}

function joinRouteUrl(parent: string, raw: string): string {
  if (!raw) return parent || '/'
  if (raw.startsWith('/')) return raw
  if (!parent) return `/${raw}`.replace(/^\/+/, '/')
  return `${parent.replace(/\/+$/, '')}/${raw}`
}

function collectFullRouteUrls(pages: unknown, parentUrl = '', into = new Set<string>()): Set<string> {
  if (!Array.isArray(pages)) return into
  for (const item of pages) {
    if (!isPlainObject(item)) continue
    const raw = typeof item.url === 'string' ? item.url : ''
    const path = raw ? joinRouteUrl(parentUrl, raw) : parentUrl
    if (raw && !raw.includes(':')) into.add(path.split(/[?#]/)[0] || '/')
    if (Array.isArray(item.children)) {
      collectFullRouteUrls(item.children, path && !item.link ? path : parentUrl, into)
    }
  }
  return into
}

function coerceSubject(raw: unknown): ProAccessSubject {
  const rec = isPlainObject(raw) ? raw : {}
  const roles = Array.isArray(rec.roles) ? rec.roles.filter((v): v is string => typeof v === 'string') : []
  const codes = Array.isArray(rec.codes) ? rec.codes.filter((v): v is string => typeof v === 'string') : []
  const out: ProAccessSubject = { roles: [...roles], codes: [...codes] }
  if (typeof rec.userId === 'string' || typeof rec.userId === 'number') out.userId = rec.userId
  if (typeof rec.permissionRevision === 'string' || typeof rec.permissionRevision === 'number') {
    out.permissionRevision = rec.permissionRevision
  }
  if (isPlainObject(rec.attrs)) out.attrs = { ...(rec.attrs as ProAccessSubject['attrs']) }
  return out
}

function subjectFingerprint(s: ProAccessSubject): string {
  return JSON.stringify({
    userId: s.userId ?? null,
    roles: [...s.roles].sort(),
    codes: [...s.codes].sort(),
    attrs: s.attrs ?? null,
  })
}

function matchApiPrefix(rawUrl: string, prefix: string): boolean {
  if (rawUrl.startsWith(prefix)) return true
  if (/^https?:\/\//i.test(rawUrl)) {
    try {
      return new URL(rawUrl).pathname.startsWith(prefix)
    } catch {
      return false
    }
  }
  return false
}

function buildForbiddenSchema(): SchemaObject {
  return {
    type: 'page',
    className: 'vamis-pro-access-forbidden vamis-exception-page--403',
    body: [
      {
        type: 'alert',
        level: 'error',
        showClose: false,
        title: '403',
        body: [
          { type: 'tpl', tpl: 'Pro.access.denied' },
          { type: 'tpl', tpl: 'Pro.access.deniedNotice', className: 'mt-2 text-xs' },
        ],
      },
    ],
  }
}

function buildDefaultFallbackSchema(): SchemaObject {
  return {
    type: 'page',
    className: 'vamis-pro-access-fallback',
    body: [
      {
        type: 'alert',
        level: 'warning',
        showClose: false,
        body: [{ type: 'tpl', tpl: 'Pro.access.fallbackDefault' }],
      },
    ],
  }
}

function extractSubjectCandidate(result: { data?: unknown; payload?: unknown }): unknown {
  const payload = isPlainObject(result.payload) ? result.payload : {}
  const pool: unknown[] = [result.data, payload.data, payload]
  for (const item of pool) {
    if (!isPlainObject(item)) continue
    if (isPlainObject(item.data) && !('roles' in item || 'codes' in item || 'userId' in item || 'permissionRevision' in item)) {
      pool.push(item.data)
    }
    if ('roles' in item || 'codes' in item || 'userId' in item || 'permissionRevision' in item || 'attrs' in item) {
      return item
    }
  }
  return pool.find(isPlainObject) || {}
}

function compilePageBodyAccess(schema: unknown, rules: Record<string, ProAccessRule> | undefined): SchemaObject | undefined {
  if (!isPlainObject(schema)) return undefined
  const out = compileNodeAccessInSchema(schema, { rules, defaultOnDeny: 'hide' })
  if (Array.isArray(out)) return { type: 'wrapper', body: out }
  return out as SchemaObject
}

interface RouteAccessWalkOptions {
  mode: ProAccessMode
  accessCfg?: ProAccessConfig
  subject: ProAccessSubject
  loginRoutes: readonly string[]
  backendUrls: Set<string>
  applyBackendUnlisted: boolean
}

function walkProAdminPages(pages: unknown, opts: RouteAccessWalkOptions, path = 'pages', parentUrl = ''): unknown {
  if (!Array.isArray(pages)) return pages
  const loginSet = new Set(opts.loginRoutes)
  const rules = opts.accessCfg?.rules
  const defaultOnDeny = opts.accessCfg?.onDeny

  return pages.map((raw, index) => {
    if (!isPlainObject(raw)) return raw
    const item = { ...raw }
    const itemPath = `${path}[${index}]`
    const rawUrl = typeof item.url === 'string' ? item.url : ''
    const fullPath = rawUrl ? joinRouteUrl(parentUrl, rawUrl) : parentUrl
    if (Array.isArray(item.children)) {
      item.children = walkProAdminPages(item.children, opts, `${itemPath}.children`, rawUrl && !item.link ? fullPath : parentUrl)
    }

    const schemaBefore = isPlainObject(item.schema) ? item.schema : undefined
    const isPublic = item.bare === true || item.isDefaultPage === true || isLoginLikeSchema(schemaBefore) || (rawUrl !== '' && loginSet.has(rawUrl))
    const isGroup = Array.isArray(item.children)
    const routeRule = item.access as ProAccessRuleInput | undefined
    const routeExpr = typeof item.accessExpr === 'string' ? item.accessExpr : undefined
    const hasRule = routeRule !== undefined || routeExpr !== undefined
    const onDeny = (item.onDeny as ProAccessOnDeny | undefined)
      ?? (item.accessOnDeny as ProAccessOnDeny | undefined)
      ?? defaultOnDeny
      ?? 'hide'

    let denyAction: 'none' | 'hide' | 'forbidden' | 'fallback' = 'none'

    if (opts.mode === 'backend') {
      if (item.isDefaultPage === true && opts.applyBackendUnlisted && opts.accessCfg?.onRouteUnlisted !== 'allow') {
        item.schema = buildForbiddenSchema()
        delete item.schemaApi
      }
    } else if (opts.mode === 'mixed') {
      if (!isPublic) {
        const passesFrontend = !hasRule || evalRouteAccess(routeRule, routeExpr, opts.subject, rules, `${itemPath}.access`)
        const inBackend = rawUrl ? opts.backendUrls.has(fullPath.split(/[?#]/)[0] || fullPath) : true
        if (!inBackend || !passesFrontend) {
          if (onDeny === 'disable') {
            throw new ProCompileError('INVALID_ACCESS_RULE', `${itemPath}.onDeny`, '菜单不支持 disable 拒绝策略，请改用 forbidden')
          }
          denyAction = onDeny === 'fallback' ? 'fallback' : onDeny === 'forbidden' && inBackend ? 'forbidden' : 'hide'
        }
      }
    } else {
      if (hasRule && !isPublic) {
        const allowed = evalRouteAccess(routeRule, routeExpr, opts.subject, rules, `${itemPath}.access`)
        if (!allowed) {
          if (onDeny === 'disable') {
            throw new ProCompileError('INVALID_ACCESS_RULE', `${itemPath}.onDeny`, '菜单不支持 disable 拒绝策略，请改用 forbidden')
          }
          denyAction = onDeny === 'fallback' ? 'fallback' : onDeny === 'forbidden' ? 'forbidden' : 'hide'
        }
      }
    }

    if (denyAction !== 'none') {
      if (denyAction === 'hide') item.visible = false
      else if (item.visible === undefined) item.visible = true
      if (!isGroup) {
        if (denyAction === 'fallback') {
          item.schema = deepCloneJson((item.fallback as SchemaObject | undefined) ?? opts.accessCfg?.fallback ?? buildDefaultFallbackSchema())
        } else {
          item.schema = buildForbiddenSchema()
        }
        delete item.schemaApi
      }
    }

    if (item.schema !== undefined) {
      const compiledBody = compilePageBodyAccess(item.schema, rules)
      if (compiledBody) item.schema = compiledBody
    }

    delete item.access
    delete item.accessExpr
    delete item.accessOnDeny
    delete item.onDeny
    delete item.fallback
    delete item.flatMenu
    delete item.hideChildrenInMenu
    return item
  })
}

function isLoginLikeSchema(schema: Record<string, unknown> | undefined): boolean {
  if (!schema) return false
  return schema.type === 'pro-login' || schema.layout === 'login'
}

function evalRouteAccess(
  routeRule: ProAccessRuleInput | undefined,
  routeExpr: string | undefined,
  subject: ProAccessSubject,
  rules: Record<string, ProAccessRule> | undefined,
  path: string,
): boolean {
  const accessExprEvaluator = (expr: string, subj: ProAccessSubject) =>
    evalExpression(expr, { accessSubject: { ...subj } as Record<string, unknown> })
  if (routeRule !== undefined) {
    return evaluateAccess(routeRule, subject, {
      rules,
      path,
      accessExpr: routeExpr,
      accessExprEvaluator,
    })
  }
  if (routeExpr !== undefined) {
    const safe = assertSafeAccessExpr(routeExpr, path)
    return evalExpression(safe, { accessSubject: { ...subject } as Record<string, unknown> })
  }
  return true
}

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

    const innerRoutePos = ref<{ path: string; search: string }>({
      path: innerLocation.pathname || '/',
      search: innerLocation.search || '',
    })

    function refreshInnerRoutePos() {
      if (basePath) syncInner()
      const nextPath = innerLocation.pathname || '/'
      const nextSearch = innerLocation.search || ''
      if (innerRoutePos.value.path !== nextPath || innerRoutePos.value.search !== nextSearch) {
        innerRoutePos.value = { path: nextPath, search: nextSearch }
      }
    }

    watch(
      () => [outerLocation?.pathname, outerLocation?.search] as const,
      () => { refreshInnerRoutePos() },
    )

    // ---------- 壳偏好持久化（C5）：白名单 store + 实例内偏好状态 ----------
    const componentInstance = getCurrentInstance()
    const instanceSeq = ++proPreferencesInstanceSeq
    const preferencesInput = (): ProAdminPreferencesInput | null => {
      const raw = props.schema.preferences
      if (raw === true) return { enabled: true }
      if (isPlainObject(raw)) return raw as ProAdminPreferencesInput
      return null
    }
    const prefsEnabled = computed(() => {
      const raw = props.schema.preferences
      if (raw === true) return true
      if (isPlainObject(raw)) return raw.enabled !== false
      return false
    })
    const prefsEntryEnabled = computed(() => {
      if (!prefsEnabled.value) return false
      const input = preferencesInput()
      return input?.entry !== 'none'
    })
    const prefsApplyToDocument = computed(() => childEnv.appearanceScope !== 'local' && preferencesInput()?.applyToDocument === true)
    const prefsPersistKeys = (() => {
      const list = preferencesInput()?.persistKeys
      return Array.isArray(list) ? list.filter((k): k is string => typeof k === 'string') : undefined
    })()
    const prefsDefaults = mergeProPreferences(preferencesInput()?.defaults)
    const prefsNamespace = (() => {
      const ns = preferencesInput()?.namespace
      if (typeof ns === 'string' && ns.trim()) return ns.trim()
      return basePath ? `vamis-pro${basePath.replace(/[^a-zA-Z0-9_-]/g, '-')}` : 'vamis-pro'
    })()
    const prefStorageOption = (() => {
      const s = preferencesInput()?.storage as Record<string, unknown> | undefined
      if (s && typeof s.getItem === 'function' && typeof s.setItem === 'function' && typeof s.removeItem === 'function') {
        return s as unknown as ProStorageAdapter
      }
      return undefined
    })()
    const prefsStore = createProPreferencesStore({
      namespace: prefsNamespace,
      ...(preferencesInput()?.storageKey ? { storageKey: preferencesInput()!.storageKey } : {}),
      defaults: prefsDefaults,
      ...(prefsPersistKeys ? { persistKeys: prefsPersistKeys } : {}),
      ...(prefStorageOption !== undefined ? { storage: prefStorageOption } : {}),
    })
    const appliedPrefs = ref<ProPreferences>(prefsEnabled.value ? prefsStore.load() : mergeProPreferences(prefsDefaults))
    const preferencesOpen = ref(false)
    const prefsFormKey = ref(0)
    const currentPageSnapshot = shallowRef<AppCurrentPageSnapshot | null>(null)
    const localDarkActive = ref(false)
    const localFilterActive = ref(false)
    const localPortalEl = shallowRef<HTMLElement | null>(null)

    function ensureLocalPortalEl(): HTMLElement | null {
      if (typeof document === 'undefined') return null
      const shell = findShellRootEl()
      if (!shell) return localPortalEl.value
      if (localPortalEl.value && localPortalEl.value.parentElement === shell) return localPortalEl.value
      localPortalEl.value?.parentNode?.removeChild(localPortalEl.value)
      const el = document.createElement('div')
      el.setAttribute('data-pro-local-portal', '')
      shell.appendChild(el)
      localPortalEl.value = el
      return el
    }

    function releaseLocalPortalEl(): void {
      localPortalEl.value?.parentNode?.removeChild(localPortalEl.value)
      localPortalEl.value = null
      localDarkActive.value = false
    }

    const overlayBridge = useOverlay()
    function syncLocalModalPortalTarget(): void {
      if (!overlayBridge) return
      const mine = localPortalEl.value
      if (localDarkActive.value || localFilterActive.value) {
        const target = ensureLocalPortalEl()
        if (target) overlayBridge.state.modalPortalTarget = target
      } else if (mine && overlayBridge.state.modalPortalTarget === mine) {
        overlayBridge.state.modalPortalTarget = undefined
      }
    }

    function effectivePrefsFormDefaults(): ProPreferences {
      const appearanceIn = isPlainObject(props.schema.appearance) ? (props.schema.appearance as Record<string, unknown>) : {}
      const motionNorm = (() => { try { return normalizeProMotion(props.schema.motion) } catch { return normalizeProMotion(false) } })()
      const progressNorm = (() => { try { return normalizeProProgressBar(props.schema.progressBar) } catch { return normalizeProProgressBar(false) } })()
      const baseDefaults: Record<string, unknown> = {
        theme: typeof appearanceIn.theme === 'string' ? appearanceIn.theme : 'cxd',
        dark: typeof appearanceIn.dark === 'boolean' ? appearanceIn.dark : false,
        density: typeof appearanceIn.density === 'string' ? appearanceIn.density : 'compact',
        chromeRadius: typeof appearanceIn.chromeRadius === 'string' ? appearanceIn.chromeRadius : 'default',
        progressBar: progressNorm.enabled,
        motion: motionNorm.sidebar !== false,
        menuStyle: props.schema.menuStyle === 'indicator' ? 'indicator' : 'solid',
        contentWidth: props.schema.contentWidth === 'fixed' ? 'fixed' : 'fluid',
        contentMaxWidth: typeof props.schema.contentMaxWidth === 'number' ? props.schema.contentMaxWidth : 1200,
        showHeader: props.schema.showHeader !== false,
        showMenu: props.schema.showMenu !== false,
        menuHeader: props.schema.menuHeader !== false,
        fixedHeader: props.schema.fixedHeader === true,
        colorWeak: appearanceIn.colorWeak === true,
        grayMode: appearanceIn.grayMode === true,
      }
      if (typeof appearanceIn.brandColor === 'string' && appearanceIn.brandColor) {
        baseDefaults.brandColor = appearanceIn.brandColor
      }
      return mergeProPreferences(baseDefaults, prefsDefaults, prefsStore.load()) as ProPreferences
    }

    const prefsFormDefaults = ref<ProPreferences>(prefsEnabled.value ? effectivePrefsFormDefaults() : mergeProPreferences(prefsDefaults))
    const prefsFormName = `proPreferencesForm${instanceSeq}`

    function openPreferencesDrawer(): void {
      if (!prefsEnabled.value) return
      prefsFormDefaults.value = effectivePrefsFormDefaults()
      prefsFormKey.value += 1
      preferencesOpen.value = true
    }

    function closePreferencesDrawer(): void {
      preferencesOpen.value = false
      prefsFormKey.value += 1
    }

    watch(prefsEnabled, (enabled) => {
      if (!enabled) {
        preferencesOpen.value = false
        return
      }
      appliedPrefs.value = prefsStore.load()
    })

    // ---------- 壳进度条配置与纯 TS 状态机（只计壳任务，不绑普通业务请求） ----------
    const defaultDisabledProgress = normalizeProProgressBar(false)
    const progressBarState = computed(() => {
      try {
        return { cfg: normalizeProProgressBar(props.schema.progressBar), error: '' }
      } catch (err) {
        return { cfg: defaultDisabledProgress, error: err instanceof Error ? err.message : String(err) }
      }
    })
    const progressCfg = computed(() => {
      const base = progressBarState.value.cfg
      if (prefsEnabled.value && typeof appliedPrefs.value.progressBar === 'boolean') {
        return { ...base, enabled: appliedPrefs.value.progressBar }
      }
      return base
    })
    const progressController = createProProgressController({
      delayMs: progressCfg.value.delayMs,
      minVisibleMs: progressCfg.value.minVisibleMs,
    })
    const progressState = ref<ProProgressState>(progressController.getState())
    const unsubscribeProgress = progressController.subscribe((next) => {
      progressState.value = next
    })
    const pendingTokens = new Map<string, () => void>()
    const activeTaskReleases = new Set<() => void>()

    function startProgressTask(options?: { immediate?: boolean }): () => void {
      if (!progressCfg.value.enabled) return () => {}
      const releaseRaw = progressController.start(options)
      let released = false
      const release = () => {
        if (released) return
        released = true
        activeTaskReleases.delete(release)
        releaseRaw()
      }
      activeTaskReleases.add(release)
      return release
    }

    watch(
      () => [progressCfg.value.delayMs, progressCfg.value.minVisibleMs] as const,
      ([delayMs, minVisibleMs]) => progressController.updateConfig({ delayMs, minVisibleMs }),
    )
    watch(
      () => progressCfg.value.enabled,
      (enabled) => {
        if (!enabled) {
          for (const release of [...activeTaskReleases]) release()
          pendingTokens.clear()
          progressController.doneAll()
        }
      },
    )

    const wrapFetcherWithProgress: (next: NonNullable<RendererEnv['fetcher']>) => NonNullable<RendererEnv['fetcher']> = (next) => {
      const base = extensions.wrapFetcher ? extensions.wrapFetcher(next) : next
      return async (api, data, options) => {
        const cfg = progressCfg.value
        const prefixes = cfg.includeApiUrls
        const rawUrl = typeof api === 'string' ? api : String((api as { url?: unknown } | undefined)?.url || '')
        const matched = cfg.enabled && prefixes.length > 0 && prefixes.some((prefix) => prefix && matchApiPrefix(rawUrl, prefix))
        if (!matched) return base(api, data, options)
        const release = startProgressTask()
        try {
          return await base(api, data, options)
        } finally {
          release()
        }
      }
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
      fetcher = wrapFetcherWithProgress(baseFetcher)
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
        protocol: mergeEnvelopeIntoProtocol(
          isPlainObject(props.schema.apiEnvelope) ? (props.schema.apiEnvelope as unknown as ApiEnvelopeConfig) : undefined,
          isPlainObject(props.schema.protocol) ? (props.schema.protocol as Record<string, unknown>) : undefined,
        ) as never,
        registerLocales: false,
        wrapFetcher: wrapFetcherWithProgress,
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

    // ---------- apiEnvelope（宿主 fetcher 模式）与 menuApi 异步菜单 / menuTransition 转场模式 ----------
    watch(
      () => props.schema.apiEnvelope,
      (envCfg) => {
        if (isHostSession && isPlainObject(envCfg)) childEnv.apiEnvelope = envCfg as ApiEnvelopeConfig
        else delete childEnv.apiEnvelope
      },
      { immediate: true },
    )

    const menuTransitionNormState = computed(() => {
      try {
        return {
          cfg: normalizeProMenuTransition(props.schema.menuTransition as boolean | ProMenuTransitionConfig | undefined),
          error: '',
        }
      } catch (err) {
        return { cfg: null, error: err instanceof Error ? err.message : String(err) }
      }
    })
    const menuTransitionCfg = computed(() => menuTransitionNormState.value.cfg)
    const menuSourceNorm = computed(() => {
      const transitionEnabled = Boolean(menuTransitionCfg.value)
      try {
        return normalizeProMenuSource(
          isPlainObject(props.schema.menuOptions) ? (props.schema.menuOptions as ProMenuSourceOptions) : undefined,
          transitionEnabled,
        )
      } catch {
        return normalizeProMenuSource(undefined, transitionEnabled)
      }
    })
    const menuRuntimeHelpers: ProMenuRuntimeHelpers = {
      evaluateExpression: (expr, data) => evalExpression(expr, data as Parameters<typeof evalExpression>[1]),
      renderTemplate: (tpl, data) => filterTpl(tpl, data),
    }

    const remoteMenuTree = ref<unknown[] | null>(null)
    const remoteMenuError = ref('')
    const remoteMenuLoading = ref(false)
    let menuLoadSeq = 0

    async function fetchMenuTree(): Promise<void> {
      const spec = (() => {
        const raw = props.schema.menuApi
        if (!raw) return null
        if (typeof raw === 'string') return { method: menuTransitionCfg.value ? 'post' : 'get', url: raw, cache: 0 }
        if (isPlainObject(raw)) return { ...raw, cache: 0 }
        return null
      })()
      if (!spec) {
        remoteMenuTree.value = null
        remoteMenuError.value = ''
        remoteMenuLoading.value = false
        return
      }
      const seq = ++menuLoadSeq
      remoteMenuLoading.value = true
      const releaseMenu = startProgressTask()
      try {
        const queryObj = (() => {
          const out: Record<string, string> = {}
          const qs = String(innerLocation.search || '').replace(/^\?/, '')
          if (qs) new URLSearchParams(qs).forEach((v, k) => { if (!(k in out)) out[k] = v })
          return out
        })()
        const result = await requestApi(
          spec as Parameters<typeof requestApi>[0],
          { env: childEnv, data: { query: queryObj }, reason: 'init' },
          { defaultMethod: menuTransitionCfg.value ? 'post' : 'get' },
        )
        if (seq !== menuLoadSeq) return
        if (result.skipped) return
        if (!result.ok) throw new Error(result.payload.msg || 'MENU_API_FAILED')
        const arr = extractMenuArrayFromData(result.data, menuSourceNorm.value.dataPath)
        if (!arr) throw new Error('SCHEMA_INVALID_PAYLOAD: menuApi 响应未包含菜单数组（可配置 menuOptions.dataPath）')
        remoteMenuTree.value = arr
        remoteMenuError.value = ''
      } catch (err) {
        if (seq !== menuLoadSeq) return
        remoteMenuError.value = err instanceof Error ? err.message : String(err)
      } finally {
        releaseMenu()
        if (seq === menuLoadSeq) remoteMenuLoading.value = false
      }
    }

    watch(
      () => session.identity.value?.token,
      (token, prevToken) => {
        if (token !== prevToken && props.schema.menuApi) void fetchMenuTree()
      },
    )

    watch(
      () => props.schema.menuApi,
      (api) => {
        if (api) void fetchMenuTree()
        else {
          menuLoadSeq += 1
          remoteMenuTree.value = null
          remoteMenuError.value = ''
          remoteMenuLoading.value = false
        }
      },
      { immediate: true, deep: true },
    )

    setLocalPreferenceAction(childEnv, PRO_LOGOUT_ACTION, async () => {
      await logoutFn()
      return { ok: true }
    })

    setLocalPreferenceAction(childEnv, PRO_RELOAD_MENUS_ACTION, async () => {
      const tasks: Array<Promise<unknown>> = []
      if (props.schema.menuApi) tasks.push(fetchMenuTree())
      else if (typeof props.schema.schemaUrl === 'string' && props.schema.schemaUrl) {
        tasks.push(fetchRemoteSchema(props.schema.schemaUrl))
      }
      if (accessCfg.value?.subjectApi) tasks.push(loadSubject())
      await Promise.all(tasks)
      refreshInnerRoutePos()
      return { ok: true }
    })


    const prefsFormSchema = computed<SchemaObject>(() => {
      const input = preferencesInput()
      const base = createProPreferencesForm({
        name: prefsFormName,
        defaults: prefsFormDefaults.value,
        extensionFields: Array.isArray(input?.extensionFields) ? input.extensionFields : undefined,
        withC9: input?.withC9 !== false,
      })
      return {
        ...base,
        title: 'Pro.preferences.title',
        wrapWithPanel: true,
        className: 'pro-preferences-form',
        messages: { saveSuccess: 'Pro.preferences.saveSuccess' },
        actions: [
          {
            type: 'button',
            actionType: PREFS_DISCARD_ACTION,
            label: 'Pro.preferences.cancel',
            className: 'pro-preferences-cancel-btn',
          },
          {
            type: 'submit',
            actionType: 'submit',
            label: 'Pro.preferences.save',
            level: 'primary',
            className: 'pro-preferences-save-btn',
          },
        ],
        onEvent: {
          submit: { actions: [{ actionType: PREFS_SAVE_ACTION }] },
        },
      }
    })
    const prefsFormFieldNames = computed<string[]>(() => {
      const body = prefsFormSchema.value.body
      if (!Array.isArray(body)) return []
      return body
        .filter((item): item is SchemaObject => isPlainObject(item) && typeof item.name === 'string')
        .map((item) => String(item.name))
    })
    const localizedPrefsFormSchema = computed(() => {
      void childEnv.locale
      return localizeProCompiledSchema(prefsFormSchema.value, childEnv)
    })

    setLocalPreferenceAction(childEnv, PREFS_OPEN_ACTION, () => {
      if (!prefsEnabled.value) return { ok: false, msg: 'preferences disabled' }
      openPreferencesDrawer()
      return { ok: true }
    })
    setLocalPreferenceAction(childEnv, PREFS_DISCARD_ACTION, () => {
      closePreferencesDrawer()
      return { ok: true }
    })
    setLocalPreferenceAction(childEnv, PREFS_SAVE_ACTION, (actionInput, actionCtx) => {
      if (!prefsEnabled.value) return { ok: false, msg: 'preferences disabled' }
      const source: Record<string, unknown> = {
        ...(actionCtx?.data || {}),
        ...(actionInput && Object.keys(actionInput).length ? actionInput : {}),
      }
      const patch: Record<string, unknown> = {}
      for (const key of prefsFormFieldNames.value) {
        if (source[key] !== undefined) patch[key] = source[key]
      }
      try {
        toThemeChrome(mergeProPreferences(appliedPrefs.value, patch))
      } catch (err) {
        return { ok: false, msg: err instanceof Error ? err.message : String(err) }
      }
      const next = prefsStore.save(patch as Partial<ProPreferences> & Record<string, unknown>)
      appliedPrefs.value = next
      closePreferencesDrawer()
      hooks.onPreferencesChange?.(mergeProPreferences(next), hookCtx('preferences'))
      return { ok: true, value: mergeProPreferences(next) }
    })

    // ---------- ProAccess 主体、未就绪门控与权限修订缓存分区 ----------
    const accessCfg = computed<ProAccessConfig | undefined>(() =>
      isPlainObject(props.schema.access) ? (props.schema.access as ProAccessConfig) : undefined,
    )
    const accessMode = computed<ProAccessMode>(() => accessCfg.value?.accessMode ?? 'frontend')
    const initialStaticSubject = accessCfg.value?.subject
    const accessSubject = ref<ProAccessSubject | null>(
      initialStaticSubject ? coerceSubject(initialStaticSubject) : { roles: [], codes: [] },
    )
    const subjectReady = ref(!accessCfg.value?.subjectApi)
    const subjectLoading = ref(false)
    const subjectError = ref('')
    let subjectLoadSeq = 0
    let autoRevision = 0
    let lastPartitionIdentity = ''

    // Scope 链注入 accessSubject：穿透内部 page/form/crud（scope:self）的 parentScope.resolved()，
    // 让按钮/字段的 visibleOn/disabledOn 表达式随主体变化实时重算。
    const outerScope = useScope()
    const accessScope = createScope(
      { accessSubject: { ...(accessSubject.value || { roles: [], codes: [] }) } },
      outerScope.value,
    )
    if (props.schema.access) provideScope(accessScope)

    function applySubject(nextRaw: unknown): void {
      const next = coerceSubject(nextRaw)
      const prev = accessSubject.value
      const prevFp = prev ? subjectFingerprint(prev) : ''
      const fp = subjectFingerprint(next)
      if (next.permissionRevision === undefined) {
        if (!prev || fp !== prevFp) autoRevision += 1
        next.permissionRevision = prev && fp === prevFp && prev.permissionRevision !== undefined
          ? prev.permissionRevision
          : (autoRevision || (autoRevision = 1))
      }
      const partitionIdentity = JSON.stringify([next.userId ?? null, next.permissionRevision ?? null])
      const shouldUpdateCache = partitionIdentity !== lastPartitionIdentity
      lastPartitionIdentity = partitionIdentity
      accessSubject.value = next
      accessScope.merge(
        { accessSubject: { ...next, roles: [...next.roles], codes: [...next.codes] } },
        'override',
      )
      subjectError.value = ''
      if (shouldUpdateCache) {
        setEnvCacheIdentity(childEnv, {
          userId: next.userId ?? null,
          permissionRevision: next.permissionRevision ?? null,
        })
      }
      subjectReady.value = true
    }

    async function loadSubject(): Promise<void> {
      const subjectApi = accessCfg.value?.subjectApi
      if (!subjectApi) {
        subjectReady.value = true
        return
      }
      const seq = ++subjectLoadSeq
      subjectLoading.value = true
      subjectError.value = ''
      const release = startProgressTask()
      const apiSpec = typeof subjectApi === 'string'
        ? { url: subjectApi, method: 'get', cache: 0 }
        : { ...subjectApi, cache: 0 }
      try {
        const result = await requestApi(
          apiSpec as never,
          { env: childEnv, data: {}, reason: 'init' },
          { defaultMethod: 'get' },
        )
        if (seq !== subjectLoadSeq) return
        if (result.skipped) throw new Error('SUBJECT_API_SKIPPED')
        if (!result.ok) throw new Error(result.payload.msg || 'SUBJECT_API_FAILED')
        applySubject(extractSubjectCandidate(result))
      } catch (err) {
        if (seq !== subjectLoadSeq) return
        subjectError.value = err instanceof Error ? err.message : String(err)
        subjectReady.value = false
      } finally {
        release()
        if (seq === subjectLoadSeq) subjectLoading.value = false
      }
    }

    const accessContext: ProAccessContext = {
      subject: computed(() => accessSubject.value),
      ready: computed(() => subjectReady.value),
      setSubject(next: ProAccessSubject): void {
        applySubject(next)
      },
      async refresh(): Promise<void> {
        await loadSubject()
      },
    }
    provide(ProAccessContextKey, accessContext)
    host?.onAccessContext?.(accessContext)

    const progressContext: ProProgressContext = {
      start: () => startProgressTask(),
      doneAll: () => {
        if (!progressCfg.value.enabled) return
        progressController.doneAll()
      },
    }
    provide(ProProgressContextKey, progressContext)
    host?.onProgressContext?.(progressContext)

    const externalAppSchemaLoading = parentEnv?.onAppSchemaLoadingChange
    childEnv.onAppSchemaLoadingChange = (loading, info) => {
      try {
        const kind = info?.kind
        const key = info?.key
        const phase = info?.phase
        if (phase === 'reset') {
          const prefix = kind ? `${kind}:` : undefined
          for (const [id, release] of [...pendingTokens.entries()]) {
            if (!prefix || id.startsWith(prefix)) {
              pendingTokens.delete(id)
              release()
            }
          }
        } else if (loading === true && key !== undefined) {
          const id = `${kind || 'route-schema'}:${String(key)}`
          if (progressCfg.value.enabled) {
            pendingTokens.get(id)?.()
            pendingTokens.set(id, startProgressTask(kind === 'route-nav' ? { immediate: true } : undefined))
          }
        } else if (loading === false && key !== undefined) {
          const id = `${kind || 'route-schema'}:${String(key)}`
          pendingTokens.get(id)?.()
          pendingTokens.delete(id)
        }
      } finally {
        externalAppSchemaLoading?.(loading, info)
      }
    }

    const externalAppCurrentPageChange = childEnv.onAppCurrentPageChange
    const handleAppCurrentPageChange = (snapshot: AppCurrentPageSnapshot | null) => {
      const prev = currentPageSnapshot.value
      const same = prev === snapshot || (!!prev && !!snapshot
        && prev.path === snapshot.path
        && prev.routePath === snapshot.routePath
        && prev.label === snapshot.label
        && prev.bare === snapshot.bare
        && prev.notFound === snapshot.notFound
        && prev.loading === snapshot.loading
        && prev.error === snapshot.error
        && prev.schema === snapshot.schema
        && prev.schemaApi === snapshot.schemaApi
        && JSON.stringify(prev.params) === JSON.stringify(snapshot.params)
        && JSON.stringify(prev.query) === JSON.stringify(snapshot.query))
      if (same) return
      currentPageSnapshot.value = snapshot
      externalAppCurrentPageChange?.(snapshot)
    }
    childEnv.onAppCurrentPageChange = handleAppCurrentPageChange

    watch(
      () => (isPlainObject(props.schema.access) ? (props.schema.access as ProAccessConfig).subject : undefined),
      (next) => {
        if (next) applySubject(next)
      },
      { deep: true },
    )
    watch(
      () => accessCfg.value?.subjectApi,
      (api, prev) => {
        if (api === prev) return
        subjectLoadSeq += 1
        subjectReady.value = !api
        subjectError.value = ''
        if (api) void loadSubject()
      },
    )
    if (accessCfg.value?.subjectApi) void loadSubject()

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
      const releaseRemote = startProgressTask()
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
        releaseRemote()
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

    // ---------- 当前页 Schema 查看器（schemaViewer）：快照来自内层 App onAppCurrentPageChange，默认关闭 ----------
    function schemaViewerRaw(): unknown {
      if (props.schema.schemaViewer !== undefined) return props.schema.schemaViewer
      return isPlainObject(remoteConfig.value) ? (remoteConfig.value as Record<string, unknown>).schemaViewer : undefined
    }
    const schemaViewerCfg = computed(() => normalizeProSchemaViewerConfig(schemaViewerRaw()))
    const schemaViewerEnabled = computed(() => schemaViewerCfg.value.enabled)
    const schemaViewerEntryEnabled = computed(() => schemaViewerEnabled.value && schemaViewerCfg.value.entry !== 'none')
    const schemaViewerEntryLabel = computed(() => schemaViewerCfg.value.entryLabel || 'Pro.schemaViewer.entry')
    const schemaViewerOpen = ref(false)
    const schemaViewerFormat = ref<'yaml' | 'json'>('yaml')
    const schemaViewerScope = ref<'page' | 'shell'>('page')
    const schemaViewerCopied = ref(false)
    let schemaViewerCopyTimer: ReturnType<typeof setTimeout> | undefined

    function viewerText(key: string): string {
      return childEnv.translate(key) || key
    }

    function openSchemaViewer(input: Record<string, unknown> = {}): void {
      if (!schemaViewerEnabled.value) return
      const args = isPlainObject(input.args) ? input.args : undefined
      const merged = { ...input, ...(args || {}) }
      const format = merged.format ?? merged.tab
      if (format === 'yaml' || format === 'json') schemaViewerFormat.value = format
      const scope = merged.scope
      if (scope === 'page' || scope === 'shell') schemaViewerScope.value = scope
      schemaViewerCopied.value = false
      schemaViewerOpen.value = true
    }

    function closeSchemaViewerDrawer(): void {
      schemaViewerOpen.value = false
    }

    const schemaViewerSourceSchema = computed<SchemaObject | undefined>(() =>
      schemaViewerScope.value === 'shell' ? (compiledApp.value.schema || undefined) : currentPageSnapshot.value?.schema,
    )
    const schemaViewerHasValue = computed(() => schemaViewerSourceSchema.value !== undefined)
    const schemaViewerSafeValue = computed(() =>
      schemaViewerSourceSchema.value !== undefined ? toJsonSafeValue(schemaViewerSourceSchema.value) : {},
    )
    const schemaViewerText = computed(() => formatSchemaAs(schemaViewerSafeValue.value, schemaViewerFormat.value))

    function markSchemaViewerCopied(): void {
      schemaViewerCopied.value = true
      if (schemaViewerCopyTimer) clearTimeout(schemaViewerCopyTimer)
      schemaViewerCopyTimer = setTimeout(() => {
        schemaViewerCopied.value = false
        schemaViewerCopyTimer = undefined
      }, 1500)
    }

    async function copySchemaViewerText(): Promise<void> {
      const text = schemaViewerText.value
      let ok = false
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text)
          ok = true
        }
      } catch {
        ok = false
      }
      if (!ok && typeof document !== 'undefined' && typeof document.execCommand === 'function') {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        try {
          ok = document.execCommand('copy')
        } catch {
          ok = false
        } finally {
          ta.remove()
        }
      }
      if (ok) markSchemaViewerCopied()
    }

    function downloadSchemaViewerText(): void {
      if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return
      const ext = schemaViewerFormat.value === 'json' ? 'json' : 'yaml'
      const rawSlug = schemaViewerScope.value === 'shell'
        ? 'app-shell'
        : (currentPageSnapshot.value?.path || 'page').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'page'
      const blob = new Blob([schemaViewerText.value], {
        type: ext === 'json' ? 'application/json;charset=utf-8' : 'text/yaml;charset=utf-8',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${rawSlug}.${ext}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 0)
    }

    watch(schemaViewerEnabled, (enabled) => {
      if (!enabled) closeSchemaViewerDrawer()
    })

    setLocalPreferenceAction(childEnv, PRO_VIEW_SCHEMA_ACTION, (input) => {
      if (!schemaViewerEnabled.value) return { ok: false, msg: 'schemaViewer disabled' }
      openSchemaViewer(input || {})
      return { ok: true }
    })

    // ---------- 内层原生 App Schema 组装（菜单投影、三模式 access、motion/menuStyle/progressBar 下传） ----------
    const sceneContextQueryCache = new Map<string, Record<string, string>>()
    const menuCompiled = computed<{ pages: Array<Record<string, unknown>>; index: BusinessMenuIndex | null }>(() => {
      const tree = remoteMenuTree.value
      if (!tree) return { pages: [], index: null }
      return compileBusinessMenuTree(tree, { transition: menuTransitionCfg.value, menu: menuSourceNorm.value }, menuRuntimeHelpers)
    })

    function parseInnerQuery(search: string): Record<string, string> {
      const out: Record<string, string> = {}
      const qs = String(search || '').replace(/^\?/, '')
      if (!qs) return out
      new URLSearchParams(qs).forEach((v, k) => {
        if (!(k in out) && k !== '__proto__' && k !== 'constructor') out[k] = v
      })
      return out
    }

    const compiledApp = computed<{ schema: SchemaObject | null; error: string }>(() => {
      void childEnv.locale
      void accessSubject.value
      const effectiveLoginRoutes = loginRoutesList.length ? [...loginRoutesList] : [...DEFAULT_PRO_LOGIN_ROUTES]
      const inlineCfg = withoutRuntimeKeys(toJsonObject(props.schema))
      const remote = remoteConfig.value
      const progressBarCfg = progressCfg.value
      const cfgAccess = accessCfg.value
      const mode = accessMode.value
      const subject = accessSubject.value || { roles: [], codes: [] }

      try {
        if (progressBarState.value.error) throw new Error(progressBarState.value.error)
        if (menuTransitionNormState.value.error) throw new Error(menuTransitionNormState.value.error)
        const hasMenuApi = Boolean(props.schema.menuApi)
        const currentInnerPath = innerRoutePos.value.path || '/'
        const isCurrentLoginRoute = effectiveLoginRoutes.includes(currentInnerPath) || currentInnerPath === '/login'
        if (hasMenuApi && !remoteMenuTree.value && !remoteMenuError.value && !isCurrentLoginRoute) {
          return { schema: null, error: '' }
        }
        if (mode !== 'frontend' && mode !== 'backend' && mode !== 'mixed') {
          throw new ProCompileError('INVALID_ACCESS_RULE', 'access.accessMode')
        }
        const motionCfg = normalizeProMotion(props.schema.motion)
        const pageChrome = normalizeProPageChrome(props.schema.pageChrome)
        const menuStyleCfg = normalizeProMenuStyle(props.schema.menuStyle)
        const motionField = props.schema.motion === false ? false : motionCfg

        if ((mode === 'backend' || mode === 'mixed') && props.schema.schemaUrl && !remote && !remoteError.value) {
          return { schema: null, error: '' }
        }

        let appSchema: SchemaObject
        let backendPagesForUrls: unknown = undefined

        if (!hasMenuApi && remote && remote.type === 'app') {
          const pages = normalizeProAdminPages(remote.pages, { loginRoutes: effectiveLoginRoutes })
          appSchema = {
            viewport: true,
            ...inlineCfg,
            ...withoutRuntimeKeys(toJsonObject(remote)),
            type: 'app',
            pages,
          } as SchemaObject
          backendPagesForUrls = remote.pages
        } else {
          const remoteCfg = remote
            ? (() => {
                const rest = withoutRuntimeKeys(toJsonObject(remote))
                if (rest.type === 'pro-admin') delete rest.type
                return rest
              })()
            : {}
          const merged = { ...inlineCfg, ...remoteCfg } as Record<string, unknown>
          backendPagesForUrls = remoteCfg.pages

          if (mode === 'mixed' && Array.isArray(inlinePages) && remote && Array.isArray(remote.pages)) {
            const localNorm = normalizeProAdminPages(inlinePages, { loginRoutes: effectiveLoginRoutes })
            const remoteNorm = normalizeProAdminPages(remote.pages, { loginRoutes: effectiveLoginRoutes })
            merged.pages = mergeMixedAdminPages(
              localNorm as never,
              remoteNorm as never,
            )
            backendPagesForUrls = remote.pages
          } else if (mode === 'backend' && remote && Array.isArray(remote.pages)) {
            const backendPages = normalizeProAdminPages(remote.pages, { loginRoutes: effectiveLoginRoutes }) as unknown[]
            const backendUrls = collectFullRouteUrls(backendPages)
            const localArr = Array.isArray(inlinePages) ? inlinePages : []
            const missingLogins = localArr.filter((item) => {
              if (!isPlainObject(item) || typeof item.url !== 'string') return false
              const s = isPlainObject(item.schema) ? item.schema : undefined
              const loginish = s?.type === 'pro-login' || s?.layout === 'login' || item.bare === true
              return loginish && !backendUrls.has(item.url)
            })
            merged.pages = missingLogins.length ? [...backendPages, ...missingLogins] : backendPages
          }
          if (hasMenuApi && !menuCompiled.value.index) {
            merged.pages = Array.isArray(inlinePages) ? inlinePages : []
          } else if (hasMenuApi && menuCompiled.value.index) {
            const bizPages = menuCompiled.value.pages
            const bizUrls = collectFullRouteUrls(bizPages)
            const localArr = Array.isArray(inlinePages) ? inlinePages : []
            const extraLocal = localArr.filter((item) => {
              if (!isPlainObject(item) || typeof item.url !== 'string' || bizUrls.has(item.url)) return false
              const s = isPlainObject(item.schema) ? item.schema : undefined
              const loginish = s?.type === 'pro-login' || s?.layout === 'login' || item.bare === true
              return loginish
            })
            merged.pages = extraLocal.length ? [...bizPages, ...extraLocal] : bizPages
            backendPagesForUrls = bizPages
          }

          const normalizedPages = normalizeProAdminPages(merged.pages, { loginRoutes: effectiveLoginRoutes })

          if (!Array.isArray(normalizedPages) || !normalizedPages.length) {
            if (props.schema.schemaUrl) return { schema: null, error: '' }
            throw new Error('SCHEMA_INVALID_PAYLOAD: pro-admin 需要非空 pages 或可用 schemaUrl')
          }

          const config = {
            ...merged,
            pages: stripUndefinedPageSchemaKey(normalizedPages),
            brandName: merged.brandName || 'Vamis Pro',
            showFooter: merged.showFooter ?? merged.footer !== undefined,
            showAsideFooter: merged.showAsideFooter ?? merged.asideFooter !== undefined,
          } as unknown as AdminAppConfig
          if (hasMenuApi && menuCompiled.value.index) {
            // menuApi 业务树允许「节点自身是页面（url/schemaApi）同时挂 children」（如页面下挂转场容器），
            // 超出 createAdminApp 的纯分组/纯叶子二分契约；壳外观字段仍由 createAdminApp 组装，菜单树在此直接替换。
            appSchema = createAdminApp({
              ...config,
              pages: [{ label: 'menu', url: '/__pro_menu_shell__', schema: { type: 'page' } }] as unknown as AdminAppConfig['pages'],
            })
            appSchema.pages = stripUndefinedPageSchemaKey(normalizedPages) as SchemaObject['pages']
          } else {
            appSchema = createAdminApp(config)
          }
        }

        const projectedPages = projectAdminMenuTree(
          (Array.isArray(appSchema.pages) ? appSchema.pages : []) as Array<Record<string, unknown>>,
        )
        appSchema.pages = walkProAdminPages(projectedPages, {
          mode,
          accessCfg: cfgAccess,
          subject,
          loginRoutes: effectiveLoginRoutes,
          backendUrls: collectFullRouteUrls(backendPagesForUrls),
          applyBackendUnlisted: mode === 'backend' && (Boolean(props.schema.schemaUrl) ? Boolean(remote) : true),
        }) as SchemaObject['pages']

        const mtCfg = menuTransitionCfg.value
        if (mtCfg && menuCompiled.value.index) {
          const index = menuCompiled.value.index
          const tState = resolveMenuTransition(
            index,
            innerRoutePos.value.path || '/',
            parseInnerQuery(innerRoutePos.value.search),
            ((outerScope as unknown as { data?: Record<string, unknown> } | undefined)?.data || {}) as Record<string, unknown>,
            mtCfg,
            menuRuntimeHelpers,
            inferredHomeInternal || '/',
            sceneContextQueryCache,
          )
          appSchema.pages = applyMenuTransitionToPages(
            (Array.isArray(appSchema.pages) ? appSchema.pages : []) as Array<Record<string, unknown>>,
            index,
            tState,
          ) as SchemaObject['pages']
          if (tState.active) {
            const sceneEntry = tState.sceneKey ? index.entries[tState.sceneKey] : undefined
            const sceneAside = buildMenuTransitionAsideHeader(tState, mtCfg, sceneEntry?.icon)
            const prevAsideRaw = appSchema.asideHeader
            const prevAside: unknown[] = Array.isArray(prevAsideRaw) ? prevAsideRaw : prevAsideRaw ? [prevAsideRaw] : []
            appSchema.asideHeader = [...sceneAside, ...prevAside] as SchemaObject['asideHeader']
            appSchema.showBreadcrumbHomePath = mtCfg.showBreadcrumbHome
          }
        }

        if (prefsEntryEnabled.value) {
          const input = preferencesInput()
          const entryLabel = typeof input?.entryLabel === 'string' && input.entryLabel
            ? input.entryLabel
            : 'Pro.preferences.entry'
          const existingHeader = appSchema.header
          const headerList: unknown[] = Array.isArray(existingHeader)
            ? [...existingHeader]
            : existingHeader
              ? [existingHeader]
              : []
          headerList.push({
            type: 'button',
            label: entryLabel,
            level: 'default',
            className: 'pro-preferences-entry',
            actionType: PREFS_OPEN_ACTION,
          })
          appSchema.header = headerList as SchemaObject['header']
        }

        if (schemaViewerEntryEnabled.value) {
          const existingHeader = appSchema.header
          const headerList: unknown[] = Array.isArray(existingHeader)
            ? [...existingHeader]
            : existingHeader
              ? [existingHeader]
              : []
          headerList.push({
            type: 'button',
            label: schemaViewerEntryLabel.value,
            level: 'link',
            size: 'sm',
            className: 'pro-schema-viewer-entry',
            actionType: PRO_VIEW_SCHEMA_ACTION,
          })
          appSchema.header = headerList as SchemaObject['header']
        }

        if (prefsEnabled.value) {
          const prefs = appliedPrefs.value
          for (const key of PREFS_LAYOUT_KEYS) {
            const value = prefs[key]
            if (value === undefined) continue
            if (key === 'layout' && value !== 'side' && value !== 'top' && value !== 'mix') continue
            if (key === 'brandPlacement' && value !== 'header' && value !== 'aside') continue
            if (key === 'breadcrumbPlacement' && value !== 'main' && value !== 'header') continue
            if ((key === 'asideDark' || key === 'sidebarFolded' || key === 'showHeader' || key === 'showMenu' || key === 'menuHeader' || key === 'fixedHeader') && typeof value !== 'boolean') continue
            if ((key === 'sidebarWidth' || key === 'headerHeight' || key === 'contentMaxWidth') && (typeof value !== 'number' || !Number.isFinite(value))) continue
            if (key === 'contentWidth' && value !== 'fluid' && value !== 'fixed') continue
            appSchema[key] = value
          }
        }

        appSchema.motion = prefsEnabled.value && typeof appliedPrefs.value.motion === 'boolean'
          ? (appliedPrefs.value.motion ? (props.schema.motion === false ? normalizeProMotion(true) : motionCfg) : false)
          : motionField
        appSchema.menuStyle = prefsEnabled.value && (appliedPrefs.value.menuStyle === 'solid' || appliedPrefs.value.menuStyle === 'indicator')
          ? appliedPrefs.value.menuStyle
          : menuStyleCfg
        if (progressBarCfg.enabled) {
          appSchema.progressBar = false
        } else {
          delete appSchema.progressBar
        }

        if (appSchema.type === 'app' && Array.isArray(appSchema.pages)) {
          appSchema.pages = applyProAdminPagesChrome(appSchema.pages, pageChrome) as SchemaObject['pages']
          appSchema = applyProAdminShellChrome(appSchema, pageChrome)
        }

        return { schema: localizeProCompiledSchema(appSchema, childEnv), error: '' }
      } catch (err) {
        return { schema: null, error: err instanceof Error ? err.message : String(err) }
      }
    })

    // ---------- 主题 / 深色 / 密度 / 品牌色同步（默认全局；appearanceScope === 'local' 时经统一外观引擎只写外层包裹节点） ----------
    const chromeOwner = Symbol('vamis-pro-admin')
    const appearance = computed(() => (compiledApp.value.schema ? appAppearance(compiledApp.value.schema) : undefined))
    const localAppearanceScope = () => childEnv.appearanceScope === 'local'
    const localThemeWrapEl = ref<HTMLElement | null>(null)
    watch(appearance, (value) => {
      if (localAppearanceScope()) return
      syncAppAppearance(chromeOwner, value)
    }, { immediate: true })
    const chromeRadius = computed(
      () => appearance.value?.chromeRadius ?? (childEnv.chromeRadius === 'round' ? 'round' : undefined),
    )
    watch(chromeRadius, (value) => {
      if (localAppearanceScope()) return
      syncDocumentChromeRadius(chromeOwner, value === 'round')
    }, { immediate: true })
    watch([localThemeWrapEl, appearance, () => childEnv.appearanceScope], ([el], _old, onCleanup) => {
      if (!el || !localAppearanceScope()) return
      const a = appearance.value
      const cfg = {
        ...(a || {}),
        pack: a?.theme,
        chromeRadius: a?.chromeRadius ?? (childEnv.chromeRadius === 'round' ? 'round' : undefined),
      }
      onCleanup(applyRuntimeAppearance(el, cfg))
    }, { immediate: true, flush: 'post' })

    function findShellRootEl(): HTMLElement | null {
      const raw = componentInstance?.vnode.el as Node | null | undefined
      if (!raw) return null
      if (raw.nodeType === 1) {
        const el = raw as HTMLElement
        if (el.matches('[data-vamis-app]')) return el
        const nested = el.querySelector('[data-vamis-app]')
        if (nested) return nested as HTMLElement
      }
      let cursor: Node | null = raw
      for (let i = 0; i < 10 && cursor; i += 1, cursor = cursor.nextSibling) {
        if (cursor.nodeType === 1) {
          const el = cursor as HTMLElement
          if (el.matches('[data-vamis-app]')) return el
          const nested = el.querySelector('[data-vamis-app]')
          if (nested) return nested as HTMLElement
        }
      }
      return null
    }

    let prefsThemeObserver: MutationObserver | undefined
    let prefsThemeObservedEl: HTMLElement | null = null

    function localThemeCandidates(currentHost: HTMLElement, prefs: ProPreferences, baseAppearance: Record<string, unknown>) {
      return {
        theme: prefs.theme ?? (baseAppearance.theme as string | undefined) ?? currentHost.dataset.theme,
        dark: typeof prefs.dark === 'boolean'
          ? prefs.dark
          : typeof baseAppearance.dark === 'boolean'
            ? baseAppearance.dark
            : currentHost.classList.contains('dark'),
        density: prefs.density ?? (baseAppearance.density as string | undefined) ?? currentHost.dataset.density,
      }
    }

    function ensurePrefsThemeObserver(shell: HTMLElement): void {
      if (typeof MutationObserver === 'undefined') return
      if (prefsThemeObservedEl === shell && prefsThemeObserver) return
      prefsThemeObserver?.disconnect()
      prefsThemeObservedEl = shell
      prefsThemeObserver = new MutationObserver(() => {
        if (!prefsEnabled.value) return
        const baseAppearance = isPlainObject(compiledApp.value.schema?.appearance)
          ? (compiledApp.value.schema!.appearance as Record<string, unknown>)
          : {}
        const candidate = localThemeCandidates(shell, appliedPrefs.value, baseAppearance)
        const darkWanted = candidate.dark
        if (shell.classList.contains('dark') !== darkWanted) shell.classList.toggle('dark', darkWanted)
        if (darkWanted) ensureLocalPortalEl()
        localDarkActive.value = !prefsApplyToDocument.value && shell.classList.contains('dark')
        syncLocalModalPortalTarget()
      })
      prefsThemeObserver.observe(shell, { attributes: true, attributeFilter: ['class'] })
    }

    function applyLocalPreferencesTheme(): void {
      if (!prefsEnabled.value || typeof document === 'undefined') return
      const localTarget = findShellRootEl()
      if (!localTarget && !prefsApplyToDocument.value) return
      if (localTarget) ensurePrefsThemeObserver(localTarget)
      const baseAppearance = isPlainObject(compiledApp.value.schema?.appearance)
        ? (compiledApp.value.schema!.appearance as Record<string, unknown>)
        : {}
      const prefs = appliedPrefs.value
      const currentHost = prefsApplyToDocument.value ? document.documentElement : localTarget!
      const candidates = localThemeCandidates(currentHost, prefs, baseAppearance)
      try {
        const chrome = toThemeChrome({
          ...prefs,
          theme: candidates.theme as ProPreferences['theme'],
          dark: candidates.dark,
          density: candidates.density as ProPreferences['density'],
        })
        applyThemeChrome(chrome, prefsApplyToDocument.value ? undefined : localTarget!)
        if (typeof prefs.brandColor === 'string' && /^#[\da-f]{6}$/i.test(prefs.brandColor)) {
          currentHost.style.setProperty('--colors-brand-5', prefs.brandColor.toLowerCase())
        } else if (!prefsApplyToDocument.value) {
          currentHost.style.removeProperty('--colors-brand-5')
        }
        if (prefs.chromeRadius === 'round') currentHost.setAttribute('data-vamis-radius', 'round')
        else if (prefs.chromeRadius === 'default' || !prefsApplyToDocument.value) currentHost.removeAttribute('data-vamis-radius')
        if (!prefsApplyToDocument.value && localTarget?.classList.contains('dark')) ensureLocalPortalEl()
        localDarkActive.value = !prefsApplyToDocument.value && !!localTarget?.classList.contains('dark')
        syncLocalModalPortalTarget()
      } catch {
        // 非法主题输入由表单/编译层报错，已挂载壳保持原主题
      }
    }

    // ---------- 辅助模式滤镜（S2 colorWeak / grayMode）：作用于 pro-admin 壳根节点，壳内浮层自动走局部 portal ----------
    let filterHostEl: HTMLElement | null = null
    let filterHostPrevStyle = ''
    const shellFilterSource = computed(() => {
      const inner = compiledApp.value.schema
      const innerAppearance = inner && isPlainObject(inner.appearance) ? (inner.appearance as Record<string, unknown>) : {}
      const ownAppearance = isPlainObject(props.schema.appearance) ? (props.schema.appearance as Record<string, unknown>) : {}
      const appearanceIn = { ...ownAppearance, ...innerAppearance }
      const pick = (key: 'colorWeak' | 'grayMode') => prefsEnabled.value && typeof appliedPrefs.value[key] === 'boolean'
        ? appliedPrefs.value[key] === true
        : appearanceIn[key] === true
      const gray = pick('grayMode')
      const weak = pick('colorWeak')
      const parts: string[] = []
      if (gray) parts.push('grayscale(1)')
      if (weak) parts.push('saturate(0.2) contrast(1.2)')
      return { css: parts.join(' '), gray, weak }
    })

    function syncShellFilter(): void {
      if (typeof document === 'undefined') return
      const source = shellFilterSource.value
      const host = findShellRootEl() || localThemeWrapEl.value
      if (filterHostEl && filterHostEl !== host) {
        filterHostEl.style.filter = filterHostPrevStyle
        if (!filterHostEl.style.filter) filterHostEl.style.removeProperty('filter')
        filterHostEl = null
      }
      if (!host) return
      if (!filterHostEl) {
        filterHostEl = host
        filterHostPrevStyle = host.style.filter
      }
      if (source.css) {
        if (host.style.filter !== source.css) host.style.filter = source.css
        localFilterActive.value = true
        ensureLocalPortalEl()
        syncLocalModalPortalTarget()
      } else {
        if (host.style.filter) host.style.filter = filterHostPrevStyle
        if (!host.style.filter) host.style.removeProperty('filter')
        localFilterActive.value = false
        syncLocalModalPortalTarget()
      }
    }

    function restoreShellFilter(): void {
      if (filterHostEl) {
        if (filterHostPrevStyle) filterHostEl.style.filter = filterHostPrevStyle
        else filterHostEl.style.removeProperty('filter')
      }
      filterHostEl = null
      localFilterActive.value = false
      syncLocalModalPortalTarget()
    }

    watch(shellFilterSource, () => { syncShellFilter() }, { flush: 'post', immediate: true })
    onMounted(() => { syncShellFilter() })
    onBeforeUnmount(() => { restoreShellFilter() })

    watch(
      [appliedPrefs, () => compiledApp.value.schema, prefsEnabled],
      () => { applyLocalPreferencesTheme() },
      { flush: 'post', immediate: true },
    )

    function tagPreferenceDomHooks(): void {
      if ((!prefsEnabled.value && !schemaViewerEnabled.value) || typeof document === 'undefined') return
      const shell = findShellRootEl()
      const tagNode = (wrap: Element, attr: string) => {
        if (!wrap.hasAttribute(attr)) wrap.setAttribute(attr, '')
        const btn = wrap.tagName === 'BUTTON' ? wrap : wrap.querySelector('button')
        if (btn && !btn.hasAttribute(attr)) btn.setAttribute(attr, '')
      }
      if (shell && prefsEnabled.value) shell.querySelectorAll('.pro-preferences-entry').forEach((el) => tagNode(el, 'data-pro-preferences-entry'))
      if (shell && schemaViewerEnabled.value) {
        shell.querySelectorAll('.pro-schema-viewer-entry').forEach((el) => tagNode(el, 'data-pro-schema-viewer-entry'))
      }
      if (prefsEnabled.value) {
        document.querySelectorAll('[data-pro-preferences-drawer] .pro-preferences-save-btn')
          .forEach((el) => tagNode(el, 'data-pro-preferences-save'))
        document.querySelectorAll('[data-pro-preferences-drawer] .pro-preferences-cancel-btn')
          .forEach((el) => tagNode(el, 'data-pro-preferences-cancel'))
      }
    }

    let prefsDomObserver: MutationObserver | undefined
    onMounted(() => {
      if ((!prefsEnabled.value && !schemaViewerEnabled.value) || typeof MutationObserver === 'undefined' || typeof document === 'undefined') return
      tagPreferenceDomHooks()
      if (prefsEnabled.value) applyLocalPreferencesTheme()
      prefsDomObserver = new MutationObserver(() => { tagPreferenceDomHooks() })
      prefsDomObserver.observe(document.body, { childList: true, subtree: true })
    })
    onUpdated(() => {
      if (prefsEnabled.value || schemaViewerEnabled.value) {
        tagPreferenceDomHooks()
        applyLocalPreferencesTheme()
      }
    })

    function renderPreferencesDrawer() {
      const title = childEnv.translate('Pro.preferences.title') || 'Pro.preferences.title'
      const cancelLabel = childEnv.translate('Pro.preferences.cancel') || 'Pro.preferences.cancel'
      const drawerTarget = localDarkActive.value && localPortalEl.value ? localPortalEl.value : 'body'
      return h(Teleport, { to: drawerTarget }, [
        h(
          'div',
          {
            class: 'pro-preferences-drawer fixed inset-0 flex justify-end',
            style: { zIndex: 'var(--z-modal)' },
            'data-pro-preferences-drawer': '',
            role: 'presentation',
          },
          [
            h('div', {
              class: 'pro-preferences-drawer-mask absolute inset-0 bg-background/50',
              'data-pro-preferences-mask': '',
              onClick: () => { closePreferencesDrawer() },
            }),
            h(
              'section',
              {
                class: 'pro-preferences-drawer-panel relative flex h-full w-full max-w-md flex-col border-l border-border bg-card text-card-foreground shadow-2xl',
                role: 'dialog',
                'aria-modal': 'true',
                'aria-label': title,
                onKeydown: (event: KeyboardEvent) => {
                  if (event.key === 'Escape') {
                    event.stopPropagation()
                    closePreferencesDrawer()
                  }
                },
              },
              [
                h('div', { class: 'flex items-center justify-between border-b border-border px-5 py-4' }, [
                  h('h2', { class: 'text-base font-semibold' }, title),
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'rounded px-2 py-1 text-sm text-muted-foreground hover:bg-accent',
                      'data-pro-preferences-close': '',
                      'aria-label': cancelLabel,
                      onClick: () => { closePreferencesDrawer() },
                    },
                    '×',
                  ),
                ]),
                h('div', { class: 'min-h-0 flex-1 overflow-auto p-5' }, [
                  h(SchemaRenderer, { key: prefsFormKey.value, schema: localizedPrefsFormSchema.value }),
                ]),
              ],
            ),
          ],
        ),
      ])
    }

    function renderSchemaViewerDrawer() {
      const title = viewerText('Pro.schemaViewer.title')
      const closeLabel = viewerText('Pro.schemaViewer.close')
      const drawerTarget = localDarkActive.value && localPortalEl.value ? localPortalEl.value : 'body'
      const snap = currentPageSnapshot.value
      const metaParts: string[] = []
      if (snap?.label) metaParts.push(String(snap.label))
      if (schemaViewerScope.value === 'shell') {
        metaParts.push(viewerText('Pro.schemaViewer.shellSource'))
      } else if (snap?.schemaApi !== undefined) {
        const apiText = typeof snap.schemaApi === 'string' ? snap.schemaApi : JSON.stringify(toJsonSafeValue(snap.schemaApi))
        metaParts.push(`schemaApi: ${apiText}`)
      } else {
        metaParts.push(viewerText('Pro.schemaViewer.inlineSource'))
      }
      if (schemaViewerScope.value === 'page' && snap && Object.keys(snap.params || {}).length) {
        metaParts.push(`params: ${JSON.stringify(snap.params)}`)
      }

      const segClass = (active: boolean) => [
        'rounded px-2.5 py-1 font-medium transition-colors',
        active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
      ]
      const actionBtnClass = 'rounded border border-border bg-background px-2.5 py-1 text-foreground hover:bg-accent'

      const notices: ReturnType<typeof h>[] = []
      if (schemaViewerScope.value === 'page' && snap?.loading) {
        notices.push(
          h('div', {
            role: 'status',
            'data-pro-schema-viewer-loading': '',
            class: 'mb-3 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground',
          }, viewerText('Pro.schemaViewer.loading')),
        )
      }
      if (schemaViewerScope.value === 'page' && snap?.error && snap.error !== 'skipped') {
        notices.push(
          h('p', {
            role: 'alert',
            'data-pro-schema-viewer-error': '',
            class: 'mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive',
          }, snap.error),
        )
      }

      const bodyChildren = [...notices]
      if (schemaViewerHasValue.value) {
        const lines = tokenizeSchemaSource(schemaViewerText.value)
        bodyChildren.push(
          h(
            'div',
            {
              class: 'pro-schema-viewer-code overflow-hidden rounded-md border border-border',
              'data-pro-schema-viewer-code': '',
              'data-lang': schemaViewerFormat.value,
            },
            [
              h(
                'div',
                {
                  class: 'pro-schema-viewer-code__scroll',
                  style: { maxHeight: 'calc(100vh - 210px)' },
                },
                lines.map((tokens, idx) =>
                  h('div', { class: 'pro-schema-viewer-code__line', key: `${schemaViewerScope.value}-${schemaViewerFormat.value}-${idx}` }, [
                    h('span', { class: 'pro-schema-viewer-code__num', 'aria-hidden': 'true' }, String(idx + 1)),
                    h(
                      'span',
                      { class: 'pro-schema-viewer-code__content' },
                      tokens.map((token) =>
                        h('span', { class: `pro-schema-viewer-code__tok--${token.kind}` }, token.text),
                      ),
                    ),
                  ]),
                ),
              ),
            ],
          ),
        )
      } else {
        bodyChildren.push(
          h('p', {
            'data-pro-schema-viewer-empty': '',
            class: 'py-8 text-center text-sm text-muted-foreground',
          }, viewerText('Pro.schemaViewer.empty')),
        )
      }

      return h(Teleport, { to: drawerTarget }, [
        h(
          'div',
          {
            class: 'pro-schema-viewer-drawer fixed inset-0 flex justify-end',
            style: { zIndex: 'calc(var(--z-modal, 1050) + 10)' },
            'data-pro-schema-viewer-drawer': '',
            role: 'presentation',
          },
          [
            h('div', {
              class: 'pro-schema-viewer-mask absolute inset-0 bg-background/50',
              'data-pro-schema-viewer-mask': '',
              onClick: () => { closeSchemaViewerDrawer() },
            }),
            h(
              'section',
              {
                class: 'pro-schema-viewer-panel relative flex h-full w-full flex-col border-l border-border bg-card text-card-foreground shadow-2xl',
                style: { maxWidth: 'min(880px, 100vw)' },
                role: 'dialog',
                'aria-modal': 'true',
                'aria-label': title,
                onKeydown: (event: KeyboardEvent) => {
                  if (event.key === 'Escape') {
                    event.stopPropagation()
                    closeSchemaViewerDrawer()
                  }
                },
              },
              [
                h('div', { class: 'flex items-center justify-between gap-3 border-b border-border px-5 py-4' }, [
                  h('div', { class: 'flex min-w-0 items-baseline gap-2.5' }, [
                    h('h2', { class: 'shrink-0 text-base font-semibold' }, title),
                    schemaViewerScope.value === 'page' && snap?.path
                      ? h('span', {
                          class: 'truncate font-mono text-xs text-muted-foreground',
                          'data-pro-schema-viewer-path': snap.path,
                        }, snap.path)
                      : null,
                  ]),
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'rounded px-2 py-1 text-sm text-muted-foreground hover:bg-accent',
                      'data-pro-schema-viewer-close': '',
                      'aria-label': closeLabel,
                      onClick: () => { closeSchemaViewerDrawer() },
                    },
                    '×',
                  ),
                ]),
                h('div', { class: 'flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-2.5 text-xs' }, [
                  h('div', { class: 'flex items-center gap-1 rounded-md bg-muted/60 p-0.5', role: 'group' }, [
                    h('button', {
                      type: 'button',
                      class: segClass(schemaViewerScope.value === 'page'),
                      'data-pro-schema-viewer-scope': 'page',
                      'aria-pressed': schemaViewerScope.value === 'page',
                      onClick: () => { schemaViewerScope.value = 'page' },
                    }, viewerText('Pro.schemaViewer.scopePage')),
                    h('button', {
                      type: 'button',
                      class: segClass(schemaViewerScope.value === 'shell'),
                      'data-pro-schema-viewer-scope': 'shell',
                      'aria-pressed': schemaViewerScope.value === 'shell',
                      onClick: () => { schemaViewerScope.value = 'shell' },
                    }, viewerText('Pro.schemaViewer.scopeShell')),
                  ]),
                  h('div', { class: 'flex flex-wrap items-center gap-2' }, [
                    h('div', { class: 'flex items-center gap-1 rounded-md bg-muted/60 p-0.5', role: 'group' }, [
                      h('button', {
                        type: 'button',
                        class: segClass(schemaViewerFormat.value === 'yaml'),
                        'data-pro-schema-viewer-format': 'yaml',
                        'aria-pressed': schemaViewerFormat.value === 'yaml',
                        onClick: () => { schemaViewerFormat.value = 'yaml' },
                      }, 'YAML'),
                      h('button', {
                        type: 'button',
                        class: segClass(schemaViewerFormat.value === 'json'),
                        'data-pro-schema-viewer-format': 'json',
                        'aria-pressed': schemaViewerFormat.value === 'json',
                        onClick: () => { schemaViewerFormat.value = 'json' },
                      }, 'JSON'),
                    ]),
                    h('button', {
                      type: 'button',
                      class: actionBtnClass,
                      'data-pro-schema-viewer-copy': '',
                      onClick: () => { void copySchemaViewerText() },
                    }, schemaViewerCopied.value ? viewerText('Pro.schemaViewer.copied') : viewerText('Pro.schemaViewer.copy')),
                    h('button', {
                      type: 'button',
                      class: actionBtnClass,
                      'data-pro-schema-viewer-download': '',
                      onClick: () => { downloadSchemaViewerText() },
                    }, viewerText('Pro.schemaViewer.download')),
                  ]),
                ]),
                h('div', {
                  class: 'break-all border-b border-border bg-muted/30 px-5 py-2 font-mono text-[11px] text-muted-foreground',
                  'data-pro-schema-viewer-meta': '',
                }, metaParts.join(' · ')),
                h('div', { class: 'min-h-0 flex-1 overflow-auto p-5', 'data-pro-schema-viewer-body': '' }, bodyChildren),
              ],
            ),
          ],
        ),
      ])
    }

    function renderSchemaViewerBareEntry() {
      if (!schemaViewerEntryEnabled.value || schemaViewerOpen.value || currentPageSnapshot.value?.bare !== true) return null
      const label = schemaViewerEntryLabel.value === 'Pro.schemaViewer.entry'
        ? viewerText('Pro.schemaViewer.entry')
        : viewerText(schemaViewerEntryLabel.value)
      const drawerTarget = localDarkActive.value && localPortalEl.value ? localPortalEl.value : 'body'
      return h(Teleport, { to: drawerTarget }, [
        h('button', {
          type: 'button',
          class: 'pro-schema-viewer-floating fixed bottom-5 right-5 z-40 inline-flex items-center rounded-full border border-border bg-card px-4 py-2 text-xs font-medium text-card-foreground shadow-lg transition-colors hover:bg-accent',
          'data-pro-schema-viewer-floating': '',
          'aria-label': label,
          onClick: () => { openSchemaViewer() },
        }, label),
      ])
    }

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

    function isOuterWithinBasePath(): boolean {
      if (!basePath) return true
      const p = String(outerLocation?.pathname || '/').replace(/\/+$/, '') || '/'
      return p === basePath || p.startsWith(`${basePath}/`)
    }

    function onRouteNotify() {
      // 外层已离开本壳 basePath（宿主主动跳往其它顶层路由）：不作内层路由处理、不跑内层登录守卫，避免把宿主外层跳转拉回内层登录页
      if (!isOuterWithinBasePath()) {
        navSeq += 1
        return
      }
      refreshInnerRoutePos()
      const nextFull = readFullLocation()
      if (!nextFull || nextFull === lastCommitted) return
      const fromFull = lastCommitted
      const fromPath = fromFull.split(/[?#]/)[0] || '/'
      const toPath = nextFull.split(/[?#]/)[0] || '/'
      const seq = ++navSeq
      void (async () => {
        const releaseGuard = startProgressTask()
        try {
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
        } catch {
          lastCommitted = readFullLocation()
        } finally {
          releaseGuard()
        }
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
      prefsDomObserver?.disconnect()
      prefsDomObserver = undefined
      prefsThemeObserver?.disconnect()
      prefsThemeObserver = undefined
      prefsThemeObservedEl = null
      restoreShellFilter()
      if (overlayBridge && localPortalEl.value && overlayBridge.state.modalPortalTarget === localPortalEl.value) overlayBridge.state.modalPortalTarget = undefined
      releaseLocalPortalEl()
      loadSeq += 1
      navSeq += 1
      subjectLoadSeq += 1
      for (const release of [...pendingTokens.values()]) release()
      pendingTokens.clear()
      for (const release of [...activeTaskReleases]) release()
      activeTaskReleases.clear()
      sceneContextQueryCache.clear()
      unsubscribeProgress()
      progressController.dispose()
      accessScope.dispose()
      if (childEnv.onAppSchemaLoadingChange) childEnv.onAppSchemaLoadingChange = undefined
      if (childEnv.onAppCurrentPageChange === handleAppCurrentPageChange) {
        childEnv.onAppCurrentPageChange = externalAppCurrentPageChange
      }
      currentPageSnapshot.value = null
      if (schemaViewerCopyTimer) {
        clearTimeout(schemaViewerCopyTimer)
        schemaViewerCopyTimer = undefined
      }
      if (!localAppearanceScope()) {
        syncDocumentChromeRadius(chromeOwner, false)
        syncAppAppearance(chromeOwner)
      }
    })

    return () => {
      void childEnv.locale
      const progressBarCfg = progressCfg.value
      const progressChildren = progressBarCfg.enabled
        ? [
            h(
              'div',
              {
                class: [
                  'vamis-pro-progress',
                  progressBarCfg.scope === 'viewport' ? 'vamis-pro-progress--viewport' : '',
                  progressState.value.status === 'idle'
                    ? 'is-idle'
                    : progressState.value.status === 'finishing'
                      ? 'is-finishing'
                      : 'is-active',
                ],
                'data-progress-state': progressState.value.status,
                role: 'progressbar',
                'aria-label': childEnv.translate('Pro.progress.loading') || 'Pro.progress.loading',
                style: { height: `${progressBarCfg.height}px` },
              },
              [
                h('div', {
                  class: 'vamis-pro-progress__bar',
                  onTransitionend: (event: TransitionEvent) => {
                    if (!event.propertyName || event.propertyName === 'transform') progressController.ackFinished()
                  },
                }),
                ...(progressBarCfg.showSpinner
                  ? [h('span', { class: 'vamis-pro-progress__spinner', 'aria-hidden': 'true' })]
                  : []),
              ],
            ),
          ]
        : []

      const withProgress = (content: ReturnType<typeof h>) => {
        const prefsDrawer = prefsEnabled.value && preferencesOpen.value ? renderPreferencesDrawer() : null
        const viewerDrawer = schemaViewerEnabled.value && schemaViewerOpen.value ? renderSchemaViewerDrawer() : null
        const viewerBareEntry = renderSchemaViewerBareEntry()
        const extras = [
          ...(prefsDrawer ? [prefsDrawer] : []),
          ...(viewerDrawer ? [viewerDrawer] : []),
          ...(viewerBareEntry ? [viewerBareEntry] : []),
        ]
        const inner = !prefsEnabled.value && !extras.length
          ? (progressBarCfg.enabled ? h(Fragment, null, [...progressChildren, content]) : content)
          : h(Fragment, null, [...progressChildren, content, ...extras])
        return localAppearanceScope()
          ? h('div', { ref: localThemeWrapEl, style: { display: 'contents' }, 'data-pro-local-theme': '' }, [inner])
          : inner
      }

      if (accessCfg.value?.subjectApi && !subjectReady.value) {
        if (subjectError.value) {
          const errTitle = childEnv.translate('Pro.access.subjectLoadFailed') || 'Pro.access.subjectLoadFailed'
          return withProgress(
            h(
              'div',
              {
                class: 'vamis-pro-admin-error p-6 text-sm text-destructive',
                role: 'alert',
                'data-pro-access-error': '',
                'data-pro-admin-error': '',
              },
              `${errTitle}: ${subjectError.value}`,
            ),
          )
        }
        const loadingSubjectText = childEnv.translate('Pro.access.subjectLoading') || 'Pro.access.subjectLoading'
        return withProgress(
          h(
            'div',
            {
              class: 'vamis-pro-admin-loading p-6 text-sm text-muted-foreground',
              role: 'status',
              'data-pro-access-loading': '',
            },
            loadingSubjectText,
          ),
        )
      }

      const extraData = accessCfg.value !== undefined
        ? { accessSubject: accessSubject.value ? { ...accessSubject.value } : { roles: [], codes: [] } }
        : undefined
      const { schema, error } = compiledApp.value
      if (schema) {
        return withProgress(h(SchemaRenderer, { schema, ...(extraData ? { extraData } : {}) }))
      }
      const message = remoteError.value || remoteMenuError.value || error
      if (message) {
        return withProgress(
          h(
            'div',
            { class: 'vamis-pro-admin-error p-6 text-sm text-destructive', role: 'alert', 'data-pro-admin-error': '' },
            message,
          ),
        )
      }
      const loadingText = childEnv.translate('Pro.runtime.loading')
      return withProgress(
        h(
          'div',
          { class: 'vamis-pro-admin-loading p-6 text-sm text-muted-foreground', role: 'status', 'data-pro-admin-loading': '' },
          loadingText || 'Pro.runtime.loading',
        ),
      )
    }
  },
})
