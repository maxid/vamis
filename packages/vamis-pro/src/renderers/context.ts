import { getCurrentInstance, inject, provide, type Component, type InjectionKey, type Ref } from 'vue'
import type { AppIdentity, RendererEnv, SchemaObject } from '@maxid-open/vamis-core'
import type { AdminRuntime } from '../runtime'
import type { RememberAccountStorageAdapter } from '../remember-account'
import type { ProAccessSubject } from '../access/rule'
import type { ProPreferences } from '../preferences/prefs'

export type ProFetcher = NonNullable<RendererEnv['fetcher']>

/** Pro 会话上下文：由 `pro-admin`（或独立挂载的 `pro-login`）提供，`useProSession()` 在任意子组件中读取。 */
export interface ProSessionContext {
  runtime: AdminRuntime | null
  session: AdminRuntime['session']
  logout: () => Promise<void>
  /** 内置首登强制改密状态（未开启 `mustChangePassword` 时为 undefined）。 */
  mustChangePassword?: {
    pending(): boolean
    clear(): void
  }
}

/** 钩子调用上下文：只读当前会话、环境与来源，函数钩子只从 JS API 注入，绝不写进 JSON Schema。 */
export interface ProHookContext {
  session: AdminRuntime['session'] | null
  env: Partial<RendererEnv> | null
  schema?: SchemaObject
  source: string
}

export type MaybePromise<T> = T | Promise<T>

/** Pro 生命周期与数据加工钩子（函数型扩展点，经 `registerProRenderers({ hooks })` 或 `provideProExtensions({ hooks })` 注入）。 */
export interface ProRuntimeHooks {
  /** `schemaUrl` 拉到原始配置后、渲染前加工（例如按角色裁剪 `pages` 菜单、覆盖品牌名），支持返回 Promise。 */
  transformSchema?: (raw: SchemaObject, ctx: ProHookContext) => MaybePromise<SchemaObject>
  /** 路由切换后确认前回调：返回 `false` 撤销本次跳转，返回字符串重定向到目标地址，`void`/`true` 放行。 */
  beforeRouteChange?: (
    to: string,
    from: string,
    ctx: ProHookContext,
  ) => MaybePromise<boolean | string | void>
  /** 会话身份变化（登录、退出、过期清理）时触发。 */
  onSessionChange?: (identity: AppIdentity | null, ctx: ProHookContext) => void
  /** 从未登录变为已登录时触发。 */
  onLoginSuccess?: (identity: AppIdentity, ctx: ProHookContext) => void
  /** 从已登录变为未登录时触发。 */
  onLogout?: (ctx: ProHookContext) => void
  /**
   * 首登强制改密判定覆盖：在登录响应（`kind: 'login'`）或改密响应（`kind: 'password'`）到达时调用。
   * 返回 `true`/`false` 直接决定「是否需要改密 / 是否视为改密完成」；返回 `undefined` 回退内置字段/白名单规则。
   */
  mustChangePassword?: (
    payload: unknown,
    ctx: ProHookContext & { endpoint: string; kind: 'login' | 'password' },
  ) => boolean | undefined
  /** 首登强制改密待改密状态变化（登录捕获、改密完成、主动清除）时触发。 */
  onMustChangePasswordChange?: (pending: boolean, ctx: ProHookContext) => void
  /** 记住账号写入存储后触发；`values` 为已存账号字段（未勾选/清除时为 `null`），绝不包含密码。 */
  onRememberAccountChange?: (values: Record<string, unknown> | null, ctx: ProHookContext) => void
  /** 偏好抽屉点保存并写入持久化存储后触发一次；入参为合并后的纯数据偏好快照。 */
  onPreferencesChange?: (prefs: ProPreferences, ctx: ProHookContext) => void
}

/** 子树局部可扩展的项（通过 `provideProExtensions` 注入）。 */
export interface ProExtensionOptions {
  hooks?: ProRuntimeHooks
  /** 追加到子树 `env` 的默认字段；`actionHandlers`/`operations` 浅合并，请求/响应拦截器数组拼接而非覆盖。 */
  env?: Partial<RendererEnv>
  /** fetcher 中间件：在 runtime 会话 fetcher（含 Bearer 与协议解析）外层包裹；多层叠加时后注入层在请求阶段先执行、响应阶段后返回。 */
  wrapFetcher?: (next: ProFetcher) => ProFetcher
  /** 自定义记住账号存储适配器（可只覆盖 `load` 或 `save` 之一；未覆盖部分仍用浏览器默认 storage）。 */
  rememberAccount?: Partial<RememberAccountStorageAdapter>
}

/** `registerProRenderers(options)` 的完整注册选项。 */
export interface RegisterProRenderersOptions extends ProExtensionOptions {
  /** 整体替换某个内置 `pro-*` 类型的根组件（如自定义 `pro-login` 布局）。 */
  override?: Record<string, Component>
  /** 高阶组件包装内置（或 override 后）组件，用于注入权限外壳、埋点等。 */
  wrap?: Record<string, (base: Component) => Component>
  /** 追加新的自定义 `pro-*` schema type 组件（props 约定 `{ schema, data }`）。 */
  types?: Record<string, Component>
}

/** 宿主路由/会话适配器（例如外层 vue-router 子路径挂载 `pro-demo` 时注入已有 session 与位置同步函数）。 */
export interface ProAdminHostAdapter {
  session?: AdminRuntime['session']
  runtime?: AdminRuntime
  guard?: () => boolean
  logout?: () => Promise<void>
  location?: RendererEnv['location']
  watchRouteChange?: RendererEnv['watchRouteChange']
  updateLocation?: RendererEnv['updateLocation']
  jumpTo?: RendererEnv['jumpTo']
  current?: () => string
  replace?: (to: string) => void
  env?: Partial<RendererEnv>
  /**
   * `pro-admin` 建好内聚会话上下文后同步回调一次（纯读取复用入口）：
   * 宿主可借此拿到 `session` / `logout` / `mustChangePassword` 驱动外层演示控制或业务 UI，而无需自己另建会话。
   */
  onSessionContext?: (ctx: ProSessionContext) => void
  /** `pro-admin` 建好访问控制上下文后同步回调一次（宿主可借此在壳外调用 setSubject/refresh）。 */
  onAccessContext?: (ctx: ProAccessContext) => void
  /** `pro-admin` 建好壳进度条上下文后同步回调一次（宿主可借此手动 start/doneAll）。 */
  onProgressContext?: (ctx: ProProgressContext) => void
}

/** 壳进度条手动控制句柄：`useProProgress()` 在 `pro-admin` 子树内读取。 */
export interface ProProgressContext {
  /** 手动登记一个进度任务，返回幂等 done 释放函数；`progressBar` 关闭时返回 noop。 */
  start(): () => void
  doneAll(): void
}

/** 访问控制上下文：由 `pro-admin` provide，`useProAccess()` 在子树组件中读取并更新主体。 */
export interface ProAccessContext {
  subject: Readonly<Ref<ProAccessSubject | null>>
  ready: Readonly<Ref<boolean>>
  setSubject(next: ProAccessSubject): void
  refresh(): Promise<void>
}

export const ProSessionContextKey: InjectionKey<ProSessionContext> = Symbol('vamis-pro-session-context')
export const ProAccessContextKey: InjectionKey<ProAccessContext> = Symbol('vamis-pro-access-context')
export const ProProgressContextKey: InjectionKey<ProProgressContext> = Symbol('vamis-pro-progress-context')
export const ProLoginDefaultsKey: InjectionKey<{ rememberAccount?: unknown; loginEndpoints?: readonly string[]; basePath?: string }> = Symbol('vamis-pro-login-defaults')
export const ProExtensionsKey: InjectionKey<ProExtensionOptions> = Symbol('vamis-pro-extensions')
export const ProAdminHostKey: InjectionKey<ProAdminHostAdapter> = Symbol('vamis-pro-admin-host')

/** 合并 actionHandlers（兼容 Map 与普通对象两种 RendererEnv 形式）。 */
export function mergeActionHandlers(
  ...sources: Array<RendererEnv['actionHandlers'] | undefined>
): RendererEnv['actionHandlers'] | undefined {
  const present = sources.filter((s): s is NonNullable<RendererEnv['actionHandlers']> => Boolean(s))
  if (!present.length) return undefined
  if (present.some((s) => s instanceof Map)) {
    const map = new Map<string, unknown>()
    for (const s of present) {
      if (s instanceof Map) for (const [k, v] of s) map.set(k, v)
      else for (const [k, v] of Object.entries(s)) map.set(k, v)
    }
    return map as RendererEnv['actionHandlers']
  }
  const out: Record<string, unknown> = {}
  for (const s of present) Object.assign(out, s)
  return out as RendererEnv['actionHandlers']
}

function mergeEnvPartials(
  base?: Partial<RendererEnv>,
  extra?: Partial<RendererEnv>,
): Partial<RendererEnv> {
  if (!base && !extra) return {}
  const out: Partial<RendererEnv> = { ...(base || {}), ...(extra || {}) }
  const handlers = mergeActionHandlers(base?.actionHandlers, extra?.actionHandlers)
  if (handlers !== undefined) out.actionHandlers = handlers
  if (base?.operations || extra?.operations) {
    out.operations = { ...(base?.operations || {}), ...(extra?.operations || {}) } as RendererEnv['operations']
  }
  if (base?.apiRequestInterceptors || extra?.apiRequestInterceptors) {
    out.apiRequestInterceptors = [
      ...(base?.apiRequestInterceptors || []),
      ...(extra?.apiRequestInterceptors || []),
    ]
  }
  if (base?.apiResponseInterceptors || extra?.apiResponseInterceptors) {
    out.apiResponseInterceptors = [
      ...(base?.apiResponseInterceptors || []),
      ...(extra?.apiResponseInterceptors || []),
    ]
  }
  return out
}

export function mergeProExtensions(
  base: ProExtensionOptions | null | undefined,
  extra: ProExtensionOptions | null | undefined,
): ProExtensionOptions {
  if (!base && !extra) return {}
  const baseWrap = base?.wrapFetcher
  const extraWrap = extra?.wrapFetcher
  return {
    hooks: { ...(base?.hooks || {}), ...(extra?.hooks || {}) },
    env: mergeEnvPartials(base?.env, extra?.env),
    ...(base?.rememberAccount || extra?.rememberAccount
      ? { rememberAccount: { ...(base?.rememberAccount || {}), ...(extra?.rememberAccount || {}) } }
      : {}),
    ...(baseWrap || extraWrap
      ? {
          wrapFetcher: (next: ProFetcher) => {
            const inner = baseWrap ? baseWrap(next) : next
            return extraWrap ? extraWrap(inner) : inner
          },
        }
      : {}),
  }
}

/** 模块级全局默认扩展（`registerProRenderers` 写入），子树 `ProExtensionsKey` 在其之上叠加。 */
export const globalProExtensions: { current: ProExtensionOptions } = { current: {} }

/** 读取当前组件位置生效的扩展配置（全局 `registerProRenderers` + 最近 `provideProExtensions` 链）。 */
export function useProExtensions(): ProExtensionOptions {
  return mergeProExtensions(globalProExtensions.current, inject(ProExtensionsKey, null))
}

/**
 * 在任意 Vue 子树注入局部 hooks / env / wrapFetcher；与外层及同一 setup 内先前调用自动合并（不覆盖先前 hooks）。
 */
export function provideProExtensions(options: ProExtensionOptions): void {
  const parent = inject(ProExtensionsKey, null)
  const inst = getCurrentInstance() as unknown as { provides?: Record<symbol, unknown> } | null
  const providesMap = inst?.provides
  const own = providesMap && Object.prototype.hasOwnProperty.call(providesMap, ProExtensionsKey)
    ? (providesMap[ProExtensionsKey] as ProExtensionOptions)
    : null
  provide(ProExtensionsKey, mergeProExtensions(own || parent, options))
}

/** 在 Vue 子树注入宿主适配器（供已有路由/会话体系的 `pro-admin` 复用外层状态）。 */
export function provideProAdminHost(adapter: ProAdminHostAdapter): void {
  provide(ProAdminHostKey, adapter)
}

/** 读取外层 `pro-admin` 注入的会话上下文；不在 `pro-admin` / `pro-login` 内时返回 `null`。 */
export function useProSession(): ProSessionContext | null {
  return inject(ProSessionContextKey, null)
}

/** 在 `pro-admin` 子树读取访问控制上下文；外层不在 `pro-admin` 内时返回 `null`。 */
export function useProAccess(): ProAccessContext | null {
  return inject(ProAccessContextKey, null)
}

export function provideProAccess(ctx: ProAccessContext): void {
  provide(ProAccessContextKey, ctx)
}

/** 在 `pro-admin` 子树读取壳进度条手动控制句柄。 */
export function useProProgress(): ProProgressContext | null {
  return inject(ProProgressContextKey, null)
}

export function provideProProgress(ctx: ProProgressContext): void {
  provide(ProProgressContextKey, ctx)
}
