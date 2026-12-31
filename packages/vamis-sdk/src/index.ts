import '@maxid-open/vamis'
import './style.css'
import * as Vue from 'vue'
import {
  EnvKey,
  SchemaRenderer,
  appAppearance,
  applyRuntimeAppearance,
  applySchemaEnv,
  brandScaleVars,
  createAppHistoryBridge,
  createAppSession,
  createDefaultEnv,
  createProtocolFetcher,
  createScope,
  evalExpression,
  filterTpl,
  formatSchemaAs,
  provideEnv,
  provideScope,
  registerLocalePack,
  replaceSchemaText,
  requestApi,
  schemaEnvIsMobile,
  setEnvCacheIdentity,
  syncAppAppearance,
  syncDocumentChromeRadius,
  translateSchemaText,
  useEnv,
  useScope,
  useOverlay,
} from '@maxid-open/vamis-core'
import {
  embed,
  normalizeEmbedSchema,
  type EmbedEnv,
  type EmbedProps,
  type DirectionInput,
  type VamisScoped,
} from './embed'
import {
  registerRenderer,
  registerTheme,
  createThemeChrome,
  readThemeChrome,
  writeThemeChrome,
  applyThemeChrome,
  themeChromeKeys,
  parseThemePack,
  registerLocale,
  extendLocale,
  removeLocaleData,
  setDefaultLocale,
  getDefaultLocale,
  makeTranslator,
  addRule,
  parseSchemaText,
  yamlFromUnknown,
  jsonToIr,
  parseToIr,
  registerSchemaIntellisense,
  registerSchemaTypeDoc,
  registerSchemaPropertyDoc,
  registerSchemaTypeCatalog,
  mountFormEditor,
} from '@maxid-open/vamis'

export {
  embed,
  normalizeEmbedSchema,
  type EmbedEnv,
  type EmbedProps,
  type DirectionInput,
  type VamisScoped,
}
export {
  registerRenderer,
  registerTheme,
  createThemeChrome,
  readThemeChrome,
  writeThemeChrome,
  applyThemeChrome,
  themeChromeKeys,
  parseThemePack,
  registerLocale,
  extendLocale,
  removeLocaleData,
  setDefaultLocale,
  getDefaultLocale,
  makeTranslator,
  addRule,
  parseSchemaText,
  yamlFromUnknown,
  jsonToIr,
  parseToIr,
  registerSchemaIntellisense,
  registerSchemaTypeDoc,
  registerSchemaPropertyDoc,
  registerSchemaTypeCatalog,
  mountFormEditor,
}

/**
 * 供外置扩展包（如独立的 Pro 渲染器 bundle）复用当前 SDK 内部的同一 Vue 实例与 core 运行时单例：
 * 避免外置脚本二次打包 Vue / 上下文 Symbol / registerRenderer 注册表导致渲染器或 provide-inject 失效。
 * 这里只暴露基础运行时句柄，不包含也不依赖任何企业模板包代码。
 */
export const proCore = {
  EnvKey,
  SchemaRenderer,
  appAppearance,
  applyRuntimeAppearance,
  applySchemaEnv,
  applyThemeChrome,
  brandScaleVars,
  createAppHistoryBridge,
  createAppSession,
  createDefaultEnv,
  createProtocolFetcher,
  createScope,
  evalExpression,
  filterTpl,
  formatSchemaAs,
  provideEnv,
  provideScope,
  registerLocalePack,
  registerRenderer,
  replaceSchemaText,
  requestApi,
  schemaEnvIsMobile,
  setEnvCacheIdentity,
  syncAppAppearance,
  syncDocumentChromeRadius,
  translateSchemaText,
  useEnv,
  useScope,
  useOverlay,
}

const api = {
  Vue,
  proCore,
  embed,
  normalizeEmbedSchema,
  registerRenderer,
  registerTheme,
  createThemeChrome,
  readThemeChrome,
  writeThemeChrome,
  applyThemeChrome,
  themeChromeKeys,
  parseThemePack,
  registerLocale,
  extendLocale,
  removeLocaleData,
  setDefaultLocale,
  getDefaultLocale,
  makeTranslator,
  addRule,
  parseSchemaText,
  yamlFromUnknown,
  jsonToIr,
  parseToIr,
  registerSchemaIntellisense,
  registerSchemaTypeDoc,
  registerSchemaPropertyDoc,
  registerSchemaTypeCatalog,
  mountFormEditor,
}

declare global {
  interface Window {
    vamis?: typeof api
    __VAMIS_SDK_READY?: (next: typeof api) => void
    __vamisSdkReady?: boolean
  }
}

if (typeof window !== 'undefined') {
  const ready = window.__VAMIS_SDK_READY
  if (typeof ready === 'function') ready(api)
  else {
    window.vamis = api
    window.__vamisSdkReady = true
    window.dispatchEvent(new Event('vamis-sdk-ready'))
  }
}
