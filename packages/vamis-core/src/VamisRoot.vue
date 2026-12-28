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
import { appAppearance, brandScaleVars, normalizeAppearanceFields, syncAppAppearance } from './utils/app-appearance'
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
}>()

provideRendererScope(() => props.renderers)

const appearanceScopeMode = computed<'local' | 'document'>(
  () => props.appearanceScope || props.env?.appearanceScope || 'document',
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
const documentAppearance = computed(() => appAppearance(widget.value))
const localAppearance = computed(() => {
  const raw = props.schema
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  return normalizeAppearanceFields((raw as PlainObject).appearance)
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
watch([rootEl, localAppearance, appearanceScopeMode], ([el, value, scope], _old, onCleanup) => {
  if (scope !== 'local' || !el) return
  const undo: Array<() => void> = []
  const setAttr = (key: string, attrValue: string) => {
    const prev = el.getAttribute(key)
    undo.push(() => (prev === null ? el.removeAttribute(key) : el.setAttribute(key, prev)))
    el.setAttribute(key, attrValue)
  }
  if (value?.theme) {
    setAttr('data-theme', value.theme)
    setAttr('data-accent', ['green', 'amber', 'gold'].includes(value.theme) ? value.theme : 'blue')
  }
  if (value?.dark !== undefined) {
    const prevDark = el.classList.contains('dark')
    undo.push(() => el.classList.toggle('dark', prevDark))
    el.classList.toggle('dark', value.dark)
  }
  if (value?.brandColor) {
    const dark = value.dark ?? el.classList.contains('dark')
    for (const [key, color] of Object.entries(brandScaleVars(value.brandColor, dark))) {
      const prev = el.style.getPropertyValue(key)
      const priority = el.style.getPropertyPriority(key)
      undo.push(() => el.style.setProperty(key, prev, priority))
      el.style.setProperty(key, color)
    }
  }
  onCleanup(() => undo.forEach(fn => fn()))
}, { immediate: true, flush: 'post' })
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
    <div ref="localOverlayEl" style="display: contents" />
  </div>
</template>
