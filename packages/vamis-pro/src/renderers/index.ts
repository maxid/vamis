import type { Component } from 'vue'
import { registerLocalePack, registerRenderer } from '@maxid-open/vamis-core'
import { proLocalePack } from '../locale'
import { globalProExtensions, mergeProExtensions, type RegisterProRenderersOptions } from './context'
import { ProAdminRenderer } from './pro-admin'
import { ProLoginRenderer } from './pro-login'
import { ProPageRenderer } from './pro-page'
import { ProResourceRenderer } from './pro-resource'
import { PRO_RENDERER_META } from './schema-meta'

export { PRO_RENDERER_META } from './schema-meta'
export { PRO_RELOAD_MENUS_ACTION } from '../transition/menu-transition'
export { PRO_LOGOUT_ACTION, PRO_VIEW_SCHEMA_ACTION } from '../shell-actions'
export type { ProSchemaViewerConfig } from '../schema-viewer'
export type { ProRendererTypeMeta } from './schema-meta'

export {
  ProAdminRenderer,
  ProLoginRenderer,
  ProPageRenderer,
  ProResourceRenderer,
}
export {
  ProAccessContextKey,
  ProAdminHostKey,
  ProExtensionsKey,
  ProLoginDefaultsKey,
  ProProgressContextKey,
  ProSessionContextKey,
  mergeProExtensions,
  provideProAccess,
  provideProAdminHost,
  provideProExtensions,
  provideProProgress,
  useProAccess,
  useProProgress,
  useProSession,
} from './context'
export type {
  ProAccessContext,
  ProAdminHostAdapter,
  ProExtensionOptions,
  ProFetcher,
  ProHookContext,
  ProProgressContext,
  ProRuntimeHooks,
  ProSessionContext,
  RegisterProRenderersOptions,
} from './context'
export {
  PRO_SCHEMA_TYPES,
  collectProLoginRouteUrls,
  inferProFormEndpointsForRoute,
  inferProLoginEndpoints,
  normalizeProAdminPages,
  normalizeProRouteSchema,
} from './routes'
export {
  joinBasePath,
  normalizeBasePath,
  stripBasePath,
  stripBasePathLocation,
  type PathPrefixLocation,
} from '../path-prefix'
export {
  createBrowserRememberAccountAdapter,
  normalizeRememberAccountConfig,
  type NormalizedRememberAccountConfig,
  type RememberAccountConfig,
  type RememberAccountStorageAdapter,
} from '../remember-account'
export {
  createMustChangePasswordController,
  normalizeMustChangePasswordConfig,
  safeMustChangePasswordTarget,
  type MustChangePasswordConfig,
  type MustChangePasswordController,
  type NormalizedMustChangePasswordConfig,
} from '../must-change-password'
export {
  compileProLoginNode,
  compileProPageNode,
  compileProResourceNode,
} from './compile'

const BASE_COMPONENTS: Record<string, Component> = {
  'pro-admin': ProAdminRenderer,
  'pro-login': ProLoginRenderer,
  'pro-page': ProPageRenderer,
  'pro-resource': ProResourceRenderer,
}

// 记录累计 override / wrap 列表：每次从原始基线组件重算，重复调用 registerProRenderers 不会重复叠包同一批包装器。
const overrides: Record<string, Component> = {}
const wrapChains: Record<string, Array<(base: Component) => Component>> = {}
const extraTypes: Record<string, Component> = {}

/**
 * 注册 Pro Schema Type 渲染器与全局扩展（幂等，可重复调用叠加扩展）：
 * - 注册内置 `pro-admin` / `pro-login` / `pro-page` / `pro-resource` 四个 schema type；
 * - `override` 替换内置根组件，`wrap` 高阶包装组件，`types` 追加新 `pro-*` type；
 * - `hooks` / `env` / `wrapFetcher` 作为全局默认扩展，组件树内可用 `provideProExtensions` 做局部合并覆盖。
 *
 * 业务组件中的嵌套 Schema 仍经 Vamis `SchemaRenderer` 渲染，注册前宿主需已加载基础运行时（`@maxid-open/vamis` 或 `sdk.js`）。
 */
export function registerProRenderers(options: RegisterProRenderersOptions = {}): void {
  registerLocalePack(proLocalePack)
  globalProExtensions.current = mergeProExtensions(globalProExtensions.current, options)

  for (const [type, comp] of Object.entries(options.override || {})) {
    if (comp) overrides[type] = comp
  }
  for (const [type, wrapFn] of Object.entries(options.wrap || {})) {
    if (typeof wrapFn !== 'function') continue
    const list = wrapChains[type] || (wrapChains[type] = [])
    if (!list.includes(wrapFn)) list.push(wrapFn)
  }
  for (const [type, comp] of Object.entries(options.types || {})) {
    if (comp) extraTypes[type] = comp
  }

  for (const type of Object.keys(BASE_COMPONENTS)) {
    let component: Component = overrides[type] || BASE_COMPONENTS[type]
    for (const wrapFn of wrapChains[type] || []) component = wrapFn(component)
    const meta = PRO_RENDERER_META[type]
    registerRenderer({
      type,
      component,
      wrap: false,
      name: meta.name,
      description: meta.description,
      schema: meta.schema,
    })
  }

  for (const [type, component] of Object.entries(extraTypes)) {
    if (Object.hasOwn(BASE_COMPONENTS, type)) continue
    registerRenderer({
      type,
      component,
      wrap: false,
      name: type,
    })
  }
}
