<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowReactive, watch } from 'vue'
import { compileIrToWidget, jsonToIr } from './ir'
import { resolveCssVars } from './style'
import { createDefaultEnv } from './env'
import { getDefaultLocale, makeTranslator, normalizeLocale, type TranslateFn } from './locale'
import {
  isRtlLocale,
  normalizeDirection,
  readElementDirection,
  type Direction,
  type DirectionInput,
} from './direction'
import { applySchemaEnv, replaceSchemaText, schemaEnvIsMobile, translateSchemaText } from './utils/schema-locale'
import { syncDayjsLocale } from './utils/dayjs'
import { themeTokens } from './theme'
import {
  DebugActiveKey,
  DebugChainKey,
  provideEnv,
  provideData,
  provideScope,
  provideDefinitions,
  provideOverlayOwner,
  ParentStoreIdKey,
} from './context'
import { createScope, parseSearch, publicScopeData } from './scope'
import { provideScoped } from './scoped'
import { provideOverlay } from './overlay'
import { useRendererHub, createStoreId } from './store/hub'
import { isVamisDebugEnabled } from './diagnostic'
import { acquireDebugPanel } from './debug-host'
import { syncDocumentChromeRadius } from './chrome-radius'
import { appAppearance, syncAppAppearance } from './utils/app-appearance'
import {
  mergeRuntimeAppearance,
  runtimeAppearanceCssVars,
  type RuntimeAppearanceConfig,
} from './runtime-appearance'
import { provideRendererScope } from './renderer-scope'
import type { DebugDataLevel } from './debug'
import SchemaRenderer from './SchemaRenderer.vue'
import type { LocalRendererEntry, PlainObject, RendererEnv, SchemaNode, SchemaObject } from './types'

const props = defineProps<{
  schema: unknown
  data?: PlainObject
  locale?: string
  translate?: TranslateFn
  direction?: DirectionInput
  env?: Partial<RendererEnv>
  renderers?: Record<string, LocalRendererEntry>
  appearanceScope?: 'local' | 'document'
  /** 统一运行时外观配置（显式传入且未指定 appearanceScope 时默认按 `'local'` 作用域作用于当前实例）。 */
  appearance?: RuntimeAppearanceConfig
}>()

provideRendererScope(() => props.renderers)

const appearanceScopeMode = computed<'local' | 'document'>(
  () => props.appearanceScope || props.env?.appearanceScope || (props.appearance ? 'local' : 'document'),
)
const currentLocale = computed(() => normalizeLocale(props.locale || props.env?.locale || getDefaultLocale()))
const explicitDirection = computed<Direction | undefined>(() => normalizeDirection(props.direction))
const schemaDirection = computed<Direction | undefined>(() => {
  const raw = props.schema
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  return normalizeDirection((raw as Record<string, unknown>).direction as string | undefined)
})
const rootDir = computed<Direction | undefined>(
  () => explicitDirection.value ?? schemaDirection.value ?? (isRtlLocale(currentLocale.value) ? 'rtl' : undefined),
)
const rootEl = ref<HTMLElement | null>(null)
const localOverlayEl = ref<HTMLElement | null>(null)
const env = shallowReactive(createDefaultEnv({
  ...(props.env || {}),
  ...(!props.env?.getModalContainer
    ? {
        getModalContainer: () => {
          if (appearanceScopeMode.value === 'local') return localOverlayEl.value || rootEl.value || document.body
          return document.body
        },
      }
    : {}),
  appearanceScope: appearanceScopeMode.value,
  locale: currentLocale.value,
  direction: rootDir.value ?? 'ltr',
  translate: (str, data) => {
    const translate = props.translate || makeTranslator(currentLocale.value)
    return translate(str, data)
  },
}))
syncDayjsLocale(currentLocale.value, getDefaultLocale())
watch(currentLocale, (locale) => {
  env.locale = locale
  syncDayjsLocale(locale, getDefaultLocale())
})
function syncEnvDirection() {
  if (rootDir.value) {
    env.direction = rootDir.value
    return
  }
  env.direction = readElementDirection(rootEl.value || (typeof document !== 'undefined' ? document.documentElement : null))
}
watch([rootDir, currentLocale], () => {
  if (rootDir.value) syncEnvDirection()
  else void nextTick(syncEnvDirection)
})
provideEnv(env)
provideOverlayOwner()

const hub = useRendererHub()
const rootId = createStoreId('root')
const rootStore = hub.add({
  id: rootId,
  type: 'root',
  data: { ...(props.data || {}) },
})
provide(ParentStoreIdKey, rootId)

function rootSeed(): PlainObject {
  const fromQuery = env.parseLocation === false ? {} : parseSearch()
  return {
    ...fromQuery,
    ...(env.initialData || {}),
    ...(props.data || {}),
  }
}

const rootScope = createScope(rootSeed())
watch(
  () => [props.data, env.initialData] as const,
  () => {
    rootScope.merge(rootSeed(), 'override')
  },
  { deep: true },
)
const data = computed(() => rootScope.resolved())
provideScope(rootScope)
provideData(data)
const scoped = provideScoped()
provideOverlay()

const debugActive = computed(() => isVamisDebugEnabled(env))
provide(DebugActiveKey, debugActive)
const chromeOwner = Symbol('vamis-chrome-radius')
const rootDebugChain = computed<DebugDataLevel[]>(() => {
  if (!debugActive.value) return []
  const own = publicScopeData(rootScope.data)
  return Object.keys(own).length ? [{ data: own }] : []
})
provide(DebugChainKey, rootDebugChain)

let releaseDebugPanel: (() => void) | null = null
watch(
  debugActive,
  (enabled) => {
    if (enabled) {
      if (!releaseDebugPanel) releaseDebugPanel = acquireDebugPanel()
    } else if (releaseDebugPanel) {
      releaseDebugPanel()
      releaseDebugPanel = null
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  rootScope.dispose()
  releaseDebugPanel?.()
  releaseDebugPanel = null
  syncDocumentChromeRadius(chromeOwner, false)
  syncAppAppearance(chromeOwner)
})

const runtimeAppearanceState = ref<RuntimeAppearanceConfig>({})
function setAppearance(partial: Partial<RuntimeAppearanceConfig>): RuntimeAppearanceConfig {
  runtimeAppearanceState.value = mergeRuntimeAppearance(runtimeAppearanceState.value, partial)
  return runtimeAppearanceState.value
}
env.updateAppearance = setAppearance
{
  const localSetAppearance = (input: PlainObject) => {
    setAppearance((input?.appearance && typeof input.appearance === 'object' ? input.appearance : input) as Partial<RuntimeAppearanceConfig>)
    return { ok: true }
  }
  if (env.actionHandlers instanceof Map) {
    if (!env.actionHandlers.has('setAppearance')) env.actionHandlers.set('setAppearance', localSetAppearance as never)
  } else if (!env.actionHandlers?.setAppearance) {
    env.actionHandlers = { ...env.actionHandlers, setAppearance: localSetAppearance as never }
  }
}

defineExpose({ scoped, setAppearance })

const mobileViewport = ref(schemaEnvIsMobile())
let removeEnvMobileListener: (() => void) | undefined
let dirObserver: MutationObserver | undefined
onMounted(() => {
  syncEnvDirection()
  if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
    dirObserver = new MutationObserver(() => {
      if (!rootDir.value) syncEnvDirection()
    })
    dirObserver.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['dir'] })
  }
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
  const media = window.matchMedia('(max-width: 768px)')
  const onMedia = () => {
    mobileViewport.value = media.matches === true
  }
  onMedia()
  media.addEventListener?.('change', onMedia)
  removeEnvMobileListener = () => media.removeEventListener?.('change', onMedia)
})
onBeforeUnmount(() => {
  dirObserver?.disconnect()
  dirObserver = undefined
  removeEnvMobileListener?.()
  removeEnvMobileListener = undefined
})

const localizedSchema = computed(() => {
  const localized = applySchemaEnv(props.schema, currentLocale.value, mobileViewport.value)
  const translated = translateSchemaText(localized, env.translate)
  return replaceSchemaText(translated, env.replaceText, env.replaceTextIgnoreKeys)
})
const ir = computed(() => jsonToIr(localizedSchema.value))
const widget = computed<SchemaNode>(() => compileIrToWidget(ir.value))
const definitions = computed<Record<string, SchemaObject>>(() => {
  const current = widget.value
  if (!current || typeof current !== 'object') return {}
  const source = (current as SchemaObject).definitions
  return source && typeof source === 'object' && !Array.isArray(source) ? source : {}
})
provideDefinitions(definitions)
const documentAppearance = computed(() => appAppearance(widget.value))
const localAppearance = computed<RuntimeAppearanceConfig>(() => {
  const raw = props.schema
  const schemaAppearance = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as PlainObject).appearance
    : undefined
  return mergeRuntimeAppearance(mergeRuntimeAppearance(schemaAppearance, props.appearance), runtimeAppearanceState.value)
})
const appearance = computed(() => (appearanceScopeMode.value === 'local' ? localAppearance.value : documentAppearance.value))
const chromeRadius = computed(() => appearance.value?.chromeRadius ?? (env.chromeRadius === 'round' ? 'round' : undefined))
watch(appearanceScopeMode, scope => { env.appearanceScope = scope }, { immediate: true })
watch([chromeRadius, appearanceScopeMode], ([value, scope]) => {
  if (scope === 'local') {
    syncDocumentChromeRadius(chromeOwner, false)
    return
  }
  syncDocumentChromeRadius(chromeOwner, value === 'round')
}, { immediate: true })
watch([documentAppearance, appearanceScopeMode], ([value, scope]) => {
  if (scope === 'local') {
    syncAppAppearance(chromeOwner)
    return
  }
  syncAppAppearance(chromeOwner, value)
}, { immediate: true })
const localPack = computed(() => (appearanceScopeMode.value === 'local' ? localAppearance.value.pack : undefined))
const localAccent = computed(() => {
  const pack = localPack.value
  return pack ? (pack === 'green' || pack === 'amber' || pack === 'gold' ? pack : 'blue') : undefined
})
const localDark = computed(() => appearanceScopeMode.value === 'local' && localAppearance.value.dark === true)
const density = computed(() => appearance.value?.density ?? ir.value.metadata.style?.density)
const rootVars = computed(() => resolveCssVars({
  ...themeTokens(env.theme),
  ...(ir.value.metadata.style?.cssVars || {}),
  ...(appearanceScopeMode.value === 'local' ? runtimeAppearanceCssVars(localAppearance.value) : {}),
}))
</script>

<template>
  <div
    ref="rootEl"
    class="vamis-root w-full text-foreground"
    :class="localDark ? 'dark' : undefined"
    :data-theme="localPack"
    :data-accent="localAccent"
    data-api-version="lcdp.ir/v1"
    :dir="rootDir"
    :data-density="density"
    :data-vamis-radius="chromeRadius"
    :style="rootVars"
  >
    <SchemaRenderer :schema="widget" />
    <slot />
    <div ref="localOverlayEl" style="display: contents" />
  </div>
</template>
