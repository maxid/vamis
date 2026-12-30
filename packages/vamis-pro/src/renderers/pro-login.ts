import { computed, defineComponent, h, inject, provide, ref, shallowReactive, watch, type PropType } from 'vue'
import {
  EnvKey,
  SchemaRenderer,
  provideEnv,
  useEnv,
  type PlainObject,
  type RendererEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { createAdminRuntime } from '../runtime'
import { compileProLoginNode } from './compile'
import { localizeProCompiledSchema } from './localize'
import {
  buildRememberedPayload,
  createBrowserRememberAccountAdapter,
  enhanceLoginFormsForRememberAccount,
  normalizeRememberAccountConfig,
  pickRememberedPrefill,
} from '../remember-account'
import {
  ProLoginDefaultsKey,
  ProSessionContextKey,
  useProExtensions,
  useProSession,
  type ProHookContext,
} from './context'
import { DEFAULT_PRO_LOGIN_ENDPOINTS } from './routes'

function readStringArray(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.length && value.every((v) => typeof v === 'string')
    ? (value as string[])
    : undefined
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function browserPath(): string {
  return typeof window !== 'undefined' && window.location ? window.location.pathname || '/login' : '/login'
}

let rememberInstanceSeq = 0

function lookupLocalHandler(source: Map<string, unknown> | Record<string, unknown> | undefined, key: string): unknown {
  if (!source) return undefined
  return source instanceof Map ? source.get(key) : source[key]
}

function hasLocalHandlerKey(source: Map<string, unknown> | Record<string, unknown> | undefined, key: string): boolean {
  if (!source) return false
  return source instanceof Map ? source.has(key) : Object.prototype.hasOwnProperty.call(source, key)
}

function localHandlerKeys(source: Map<string, unknown> | Record<string, unknown> | undefined): string[] {
  if (!source) return []
  return source instanceof Map ? [...source.keys()].map(String) : Object.keys(source)
}

/**
 * 合并 rememberAccount 内部 handler 与外层 env.actionHandlers（Map/Record 均可），同名以内部 remember handler 优先。
 * 用 Proxy 实时读两个来源：rememberHandlers 每次重编译原地增删键也能立即生效，同时不覆盖宿主 actionHandlers。
 */
function createLoginActionHandlers(
  hostHandlers: () => Map<string, unknown> | Record<string, unknown> | undefined,
  rememberHandlers: Record<string, unknown>,
): RendererEnv['actionHandlers'] {
  return new Proxy({}, {
    get(_target, prop) {
      if (typeof prop !== 'string') return undefined
      return lookupLocalHandler(rememberHandlers, prop) ?? lookupLocalHandler(hostHandlers(), prop)
    },
    getOwnPropertyDescriptor(_target, prop) {
      if (typeof prop !== 'string') return undefined
      if (!hasLocalHandlerKey(rememberHandlers, prop) && !hasLocalHandlerKey(hostHandlers(), prop)) return undefined
      return { enumerable: true, configurable: true, value: undefined }
    },
    ownKeys() {
      return [...new Set([...localHandlerKeys(hostHandlers()), ...localHandlerKeys(rememberHandlers)])]
    },
  }) as RendererEnv['actionHandlers']
}

/** `type: 'pro-login'`：登录壳与认证面板 Schema type；可独立挂载，也可作为 `pro-admin` 的登录页路由。 */
export const ProLoginRenderer = defineComponent({
  name: 'VamisProLogin',
  inheritAttrs: false,
  props: {
    schema: { type: Object as PropType<SchemaObject>, required: true },
  },
  setup(props) {
    const injectedSession = useProSession()
    const parentEnv = inject(EnvKey, null)
    const loginDefaults = inject(ProLoginDefaultsKey, null)
    const extensions = useProExtensions()
    const runtimeHooks = extensions.hooks || {}

    let session = injectedSession?.session ?? null
    let envForCtx: Partial<RendererEnv> | null = parentEnv

    if (!injectedSession) {
      // 独立挂载的 pro-login：自建轻量会话与路由桥，保证登录提交捕获与 Bearer 注入开箱可用。
      const currentPath = browserPath()
      const loginRoutes = readStringArray(props.schema.loginRoutes) ?? Array.from(new Set([currentPath, '/login']))
      const loginEndpoints =
        readStringArray(props.schema.loginEndpoints) ??
        inferStandaloneEndpoints(props.schema)
      const hasOuterRoute = Boolean(parentEnv?.watchRouteChange && parentEnv?.location)
      const rt = createAdminRuntime({
        home: typeof props.schema.home === 'string' ? props.schema.home : '/dashboard',
        loginRoutes: (loginRoutes.length ? loginRoutes : ['/login']) as [string, ...string[]],
        loginEndpoints,
        basePath: typeof props.schema.basePath === 'string' ? props.schema.basePath : undefined,
        storageKey: typeof props.schema.storageKey === 'string' ? props.schema.storageKey : undefined,
        logoutUrl: typeof props.schema.logoutUrl === 'string' ? props.schema.logoutUrl : undefined,
        wrapFetcher: extensions.wrapFetcher,
        routeBridge: hasOuterRoute
          ? {
              location: parentEnv!.location!,
              watchRouteChange: parentEnv!.watchRouteChange!,
              updateLocation: parentEnv!.updateLocation || ((to) => { parentEnv!.jumpTo?.(to) }),
            }
          : undefined,
        env: { ...(parentEnv || {}), ...(extensions.env || {}) },
      })
      const mergedEnv: Partial<RendererEnv> = { ...parentEnv, ...rt.env }
      provideEnv(mergedEnv as RendererEnv)
      session = rt.session
      envForCtx = mergedEnv
      provide(ProSessionContextKey, { runtime: rt, session: rt.session, logout: rt.logout })
    }

    const sessionRef = session!
    const outerEnv = useEnv()

    // 嵌套在 pro-admin 内时，会话生命周期钩子统一由外层 pro-admin 派发一次，避免登录回调双触发。
    function hookCtx(source: string): ProHookContext {
      return { session: sessionRef, env: envForCtx ?? (outerEnv as Partial<RendererEnv>), schema: props.schema, source }
    }
    if (!injectedSession) {
      watch(
        () => sessionRef.identity.value,
        (next, prev) => {
          runtimeHooks.onSessionChange?.(next, hookCtx('session'))
          if (!prev && next) runtimeHooks.onLoginSuccess?.(next, hookCtx('login'))
          else if (prev && !next) runtimeHooks.onLogout?.(hookCtx('logout'))
        },
      )
    }

    // ---------- rememberAccount：数据链回填 + 表单成功事件持久化 ----------
    const rememberConfig = computed(() =>
      normalizeRememberAccountConfig(
        props.schema.rememberAccount !== undefined ? props.schema.rememberAccount : loginDefaults?.rememberAccount,
        {
          basePath: typeof props.schema.basePath === 'string' ? props.schema.basePath : loginDefaults?.basePath,
          checkboxName: defaultCheckboxName(props.schema),
        },
      ),
    )

    function readSaved(): Record<string, unknown> | null {
      const cfg = rememberConfig.value
      if (!cfg) return null
      const defaultAdapter = createBrowserRememberAccountAdapter(cfg.storage)
      const loader = extensions.rememberAccount?.load ?? defaultAdapter.load
      try {
        const out = loader(cfg.storageKey)
        return isPlainObject(out) ? out : null
      } catch {
        return null
      }
    }

    const savedRecord = ref<Record<string, unknown> | null>(readSaved())
    watch(
      () => [rememberConfig.value?.storageKey, rememberConfig.value?.storage] as const,
      () => { savedRecord.value = readSaved() },
    )
    // 独立挂载时退出登录后回到表单视图，重新同步一次本地已存账号。
    if (!injectedSession) {
      watch(
        () => sessionRef.identity.value,
        (next, prev) => { if (prev && !next) savedRecord.value = readSaved() },
      )
    }

    const handlerPrefix = `vamisProRemember_${++rememberInstanceSeq}`
    // 稳定引用：每次重编译清空重填，已渲染表单按 handler 名字查表始终拿到最新闭包。
    const rememberHandlers: Record<string, (input: PlainObject) => unknown> = {}

    const childEnv = shallowReactive<RendererEnv>({
      ...outerEnv,
      actionHandlers: createLoginActionHandlers(() => outerEnv.actionHandlers, rememberHandlers),
    })
    provideEnv(childEnv)

    const compiled = computed(() => {
      const rawCompiled = compileProLoginNode(props.schema)
      const cfg = rememberConfig.value
      if (cfg) {
        const defaultAdapter = createBrowserRememberAccountAdapter(cfg.storage)
        const saver = extensions.rememberAccount?.save ?? defaultAdapter.save
        const explicitEndpoints = readStringArray(props.schema.loginEndpoints)
        const endpoints = explicitEndpoints ?? (loginDefaults?.loginEndpoints ? [...loginDefaults.loginEndpoints] : undefined)
        const prefillFields = cfg.fields ?? Object.keys(savedRecord.value || {})
        const prefill = pickRememberedPrefill(savedRecord.value, prefillFields, cfg.checkboxName)
        const plans = enhanceLoginFormsForRememberAccount(rawCompiled, {
          ...(cfg.fields ? { fields: cfg.fields } : {}),
          prefill,
          checkboxName: cfg.checkboxName,
          autoCheckbox: cfg.autoCheckbox,
          ...(endpoints ? { loginEndpoints: endpoints } : {}),
          handlerKeyFor: (i) => `${handlerPrefix}_${i}`,
        })
        for (const key of Object.keys(rememberHandlers)) delete (rememberHandlers as Record<string, unknown>)[key]
        for (const plan of plans) {
          const planFields = plan.fields
          ;(rememberHandlers as Record<string, unknown>)[plan.handlerName] = (input: PlainObject) => {
            const remember = input.remember === true
            const values = buildRememberedPayload(planFields, planFields.map((_, idx) => input[`f${idx}`]))
            const toSave = remember && Object.keys(values).length ? values : null
            try {
              saver(cfg.storageKey, toSave)
            } catch {
              /* 自定义适配器异常不阻断登录流程 */
            }
            runtimeHooks.onRememberAccountChange?.(toSave, hookCtx('rememberAccount'))
            return { ok: true }
          }
        }
      } else {
        for (const key of Object.keys(rememberHandlers)) delete (rememberHandlers as Record<string, unknown>)[key]
      }
      return localizeProCompiledSchema(rawCompiled, childEnv)
    })

    return () => h(SchemaRenderer, { schema: compiled.value })
  },
})

function defaultCheckboxName(schema: SchemaObject): string {
  const remember = isPlainObject(schema.remember) ? schema.remember.name : undefined
  if (typeof remember === 'string' && remember) return remember
  const fn = isPlainObject(schema.formFieldNames) ? schema.formFieldNames.remember : undefined
  if (typeof fn === 'string' && fn) return fn
  return 'rememberMe'
}

function inferStandaloneEndpoints(schema: SchemaObject): string[] {
  const fromForm = new Set<string>()
  const scan = (node: unknown) => {
    if (Array.isArray(node)) {
      for (const item of node) scan(item)
      return
    }
    if (!node || typeof node !== 'object') return
    const obj = node as Record<string, unknown>
    if (obj.type === 'form') {
      const api = obj.api
      const url = typeof api === 'string' ? api : api && typeof api === 'object' ? String((api as Record<string, unknown>).url || (api as Record<string, unknown>).operation || '') : ''
      const ep = (url || String(obj.operation || '')).split('?')[0]
      if (ep) fromForm.add(ep)
    }
    for (const key of ['panel', 'body']) if (key in obj) scan(obj[key])
  }
  if (typeof schema.api === 'string') fromForm.add(schema.api.split('?')[0])
  scan(schema.panel)
  scan(schema.body)
  return fromForm.size ? [...fromForm] : [...DEFAULT_PRO_LOGIN_ENDPOINTS]
}
