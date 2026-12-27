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
import type { DebugDataLevel } from './debug'
import SchemaRenderer from './SchemaRenderer.vue'
import type { PlainObject, RendererEnv, SchemaNode, SchemaObject } from './types'

const props = defineProps<{
  schema: unknown
  data?: PlainObject
  locale?: string
  translate?: TranslateFn
  direction?: DirectionInput
  env?: Partial<RendererEnv>
}>()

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
const env = shallowReactive(createDefaultEnv({
  ...(props.env || {}),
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

defineExpose({ scoped })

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
const appearance = computed(() => appAppearance(widget.value))
const chromeRadius = computed(() => appearance.value?.chromeRadius ?? (env.chromeRadius === 'round' ? 'round' : undefined))
watch(chromeRadius, value => syncDocumentChromeRadius(chromeOwner, value === 'round'), { immediate: true })
watch(appearance, value => syncAppAppearance(chromeOwner, value), { immediate: true })
const density = computed(() => appearance.value?.density ?? ir.value.metadata.style?.density)
const rootVars = computed(() => resolveCssVars({
  ...themeTokens(env.theme),
  ...(ir.value.metadata.style?.cssVars || {}),
}))
</script>

<template>
  <div
    ref="rootEl"
    class="vamis-root w-full text-foreground"
    data-api-version="lcdp.ir/v1"
    :dir="rootDir"
    :data-density="density"
    :data-vamis-radius="chromeRadius"
    :style="rootVars"
  >
    <SchemaRenderer :schema="widget" />
    <slot />
  </div>
</template>
