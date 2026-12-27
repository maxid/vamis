/**
 * `@maxid-open/vamis-core/runtime`：纯 TS 运行时工具桶（不含任何 `.vue` 单文件组件或渲染器注册副作用）。
 * 供会话、History 路由桥、协议 fetcher、词包等非 SFC 场景（如 `@maxid-open/vamis-pro/runtime`）按需引用，
 * 避免从 core 包根引入时传递拉入 `VamisRoot.vue` / `SchemaRenderer.vue`。
 */

export type {
  ActionSchema,
  ApiObject,
  ApiResponseInterceptor,
  InterceptorApi,
  Payload,
  PlainObject,
  RendererEnv,
  SchemaObject,
} from './types'

export {
  registerLocale,
  extendLocale,
  removeLocaleData,
  setDefaultLocale,
  getDefaultLocale,
  makeTranslator,
  registerLocalePack,
  normalizeLocale,
} from './locale'
export type { LocaleConfig, LocalePack, TranslateFn } from './locale'

export { createProtocolFetcher } from './utils/api-protocol'
export type { ProtocolFetcherOptions } from './utils/api-protocol'

export { createAppSession } from './utils/app-session'
export type { AppIdentity, AppSessionOptions } from './utils/app-session'

export { createAppHistoryBridge } from './utils/app-location'
export type { AppHistoryBridge, AppHistoryBridgeLocation } from './utils/app-location'

export { setEnvCacheIdentity } from './utils/cache-scope'
