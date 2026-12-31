<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, type CSSProperties } from 'vue'
import {
  createVamisEvent,
  dataMapping,
  eventEvalData,
  filterTpl,
  hideEventFields,
  isApiOutdated,
  isEffectiveApi,
  LazyComponent,
  normalizeApiResponseData,
  prepareChartOption,
  publicScopeData,
  requestApi,
  resolveValue,
  runAction,
  runOnEvent,
  useCustomStyle,
  useEnv,
  useOverlay,
  useScoped,
  type CustomStyleClassName,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { isVamisDarkTheme, loadBaiduMap, loadChartBmapExtension, loadChartRuntime, type ChartRuntime } from './chartRuntime'
import { VAMIS_CHART_THEME } from './chartTheme'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { CHART_RUNTIME_LOCALES } from './Chart.locale'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
registerComponentRuntimeLocales(CHART_RUNTIME_LOCALES)

interface ChartInstance {
  setOption: (option: unknown, replace?: boolean) => void
  dispose: () => void
  resize: () => void
  on?: (event: string, handler: (params: unknown) => void) => void
  dispatchAction?: (payload: Record<string, unknown>) => void
  showLoading?: () => void
  hideLoading?: () => void
}

/** Amis Chart `DEFAULT_EVENT_PARAMS`：click / mouseover 事件数据只带这些 ECharts 参数。 */
const DEFAULT_EVENT_PARAMS = [
  'componentType',
  'seriesType',
  'seriesIndex',
  'seriesName',
  'name',
  'dataIndex',
  'data',
  'dataType',
  'value',
  'color',
]

const el = ref<HTMLDivElement>()
const missingKey = ref('')
const missingDetail = ref('')
const missing = computed(() => {
  if (missingDetail.value) return missingDetail.value
  if (!missingKey.value) return ''
  return translateComponentRuntime(env, missingKey.value, { fallback: missingKey.value })
})
let runtime: ChartRuntime | null = null
let chart: ChartInstance | null = null
let initPromise: Promise<void> | null = null
let mounted = false
let disposed = false
let fetchSeq = 0
let pollTimer: ReturnType<typeof setTimeout> | undefined
let themeObserver: MutationObserver | undefined
let resizeObserver: ResizeObserver | undefined
let activeThemeKey: string | undefined
let lastOption: unknown
let lastRawConfig: unknown
let lastRenderData: PlainObject | undefined
let pendingConfig: unknown = props.schema.config ?? props.schema.chart
let pendingCtx: PlainObject | undefined
let localPatch: PlainObject | null = null
let localData: PlainObject | null = null
let localOverride = false

const CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [{ key: 'baseControlClassName' }]
const { themeClass, wrapperClass } = useCustomStyle(() => props.schema, {
  classNames: CUSTOM_STYLE_CLASSES,
})
const rootClasses = computed(() => [themeClass('baseControlClassName'), wrapperClass.value])

function cssSize(value: unknown): string | undefined {
  if (value == null || value === '') return undefined
  if (typeof value === 'number' && Number.isFinite(value)) return `${value}px`
  return String(value)
}

// Amis Chart：style.width/height 优先，其次 schema width/height，默认 100% / 300px。
const rootStyle = computed<CSSProperties>(() => {
  const raw = props.schema.style
  const base: Record<string, any> =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...(raw as Record<string, unknown>) } : {}
  base.width = cssSize(base.width ?? props.schema.width ?? '100%')
  base.height = cssSize(base.height ?? props.schema.height ?? '300px')
  return base as CSSProperties
})

/** 对齐 Amis `ServiceStore.data`：schema.data 作默认值，父域覆盖，再叠 setValue/ reload 的本地更新。 */
function baseData(): PlainObject {
  const rawSchemaData = props.schema.data
  const mapped =
    rawSchemaData && typeof rawSchemaData === 'object' && !Array.isArray(rawSchemaData)
      ? (dataMapping(rawSchemaData, props.data) as PlainObject)
      : {}
  return { ...publicScopeData(mapped), ...publicScopeData(props.data) }
}

function currentData(): PlainObject {
  if (localOverride) return { ...(localData || {}) }
  const base = baseData()
  return localPatch ? { ...base, ...localPatch } : base
}

function setLocalData(values: PlainObject, replace = false): void {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return
  if (replace) {
    localOverride = true
    localData = { ...values }
    localPatch = null
  } else if (localOverride) {
    localData = { ...(localData || {}), ...values }
  } else {
    localPatch = { ...(localPatch || {}), ...values }
  }
}

function stopPolling(): void {
  if (pollTimer) clearTimeout(pollTimer)
  pollTimer = undefined
}

function schedulePoll(): void {
  stopPolling()
  const interval = Number(props.schema.interval)
  if (!Number.isFinite(interval) || interval <= 0 || !mounted || disposed) return
  pollTimer = setTimeout(() => {
    void reload()
  }, Math.max(interval, 1000))
}

function themeKey(): string {
  const custom = props.schema.chartTheme
  if (custom && typeof custom === 'object') return 'custom'
  return isVamisDarkTheme() ? 'dark' : 'light'
}

function registerChartTheme(rt: ChartRuntime): string | undefined {
  const custom = props.schema.chartTheme
  if (custom && typeof custom === 'object') {
    rt.registerTheme('custom', custom as Parameters<ChartRuntime['registerTheme']>[1])
    return 'custom'
  }
  if (themeKey() === 'light') {
    rt.registerTheme('vamis-cxd', VAMIS_CHART_THEME as Parameters<ChartRuntime['registerTheme']>[1])
    return 'vamis-cxd'
  }
  return undefined
}

async function loadChartMapData(
  rawUrl: unknown = props.schema.mapURL,
  rawName: unknown = props.schema.mapName,
  data: PlainObject = currentData(),
): Promise<void> {
  if (!rawUrl || rawName == null || rawName === '' || !runtime) return
  let name = rawName
  if (typeof name === 'string' && name.includes('$')) {
    const resolved = resolveValue(name, data)
    if (resolved != null && resolved !== '') name = resolved
  }
  try {
    const result = await requestApi(rawUrl as never, { env, data, reason: 'init' })
    if (result.skipped) return
    if (!result.ok) console.warn(`fetch map geo error ${String(rawUrl)}`)
    if (result.data != null) {
      runtime.registerMap(String(name), result.data as Parameters<ChartRuntime['registerMap']>[1])
    }
  } catch (error) {
    console.warn(`fetch map geo error ${String(rawUrl)}`, error)
  }
}

async function ensureChart(): Promise<void> {
  if (chart || !el.value || disposed) return
  if (initPromise) return initPromise
  initPromise = (async () => {
    if (!runtime) runtime = await loadChartRuntime()
    if (disposed || !el.value || chart) return
    if (props.schema.mapURL && props.schema.mapName) {
      await loadChartMapData()
      if (disposed || !el.value || chart) return
    }
    if (props.schema.loadBaiduMap) {
      const ak = String(resolveValue(props.schema.ak, currentData()) ?? '').trim()
      if (!ak) return
      try {
        await loadChartBmapExtension()
        if (disposed || !el.value || chart) return
        await loadBaiduMap(ak)
      } catch {
        chart = null
        missingKey.value = 'Chart.runtime.baiduMapFailed'
        missingDetail.value = ''
        return
      }
      if (disposed || !el.value || chart) return
    }
    activeThemeKey = themeKey()
    const themeName = registerChartTheme(runtime)
    const instance = runtime.init(el.value, themeName) as unknown as ChartInstance
    chart = instance
    bindChartEvents(instance)
  })()
    .catch(() => {
      chart = null
      missingKey.value = 'Chart.runtime.echartsMissing'
      missingDetail.value = ''
    })
    .finally(() => {
      initPromise = null
    })
  await initPromise
}

function disposeChart(): void {
  if (chart) {
    try {
      chart.dispose()
    } catch {
      /* 已销毁的 ECharts 实例不阻断卸载 */
    }
    chart = null
  }
}

function pickEventParams(params: unknown, keys: string[]): PlainObject {
  const out: PlainObject = {}
  if (!params || typeof params !== 'object') return out
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(params, key)) {
      out[key] = (params as PlainObject)[key]
    }
  }
  return out
}

async function dispatchChartEvent(type: string, payload: PlainObject): Promise<void> {
  if (disposed) return
  const event = createVamisEvent(type, payload)
  await runOnEvent(props.schema, type, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    event,
  })
}

async function handleClick(params: unknown): Promise<void> {
  if (disposed) return
  const data = currentData()
  const picked = { ...data, ...pickEventParams(params, DEFAULT_EVENT_PARAMS) }
  const event = createVamisEvent('click', picked)
  const actionCtx = { env, data: eventEvalData(picked, event), scoped, overlay, event }
  await runOnEvent(props.schema, 'click', actionCtx)
  if (event.prevented) return
  if (!props.schema.clickAction) return
  // Amis clickAction 拿完整 ECharts 参数（不只 DEFAULT_EVENT_PARAMS）。
  const full = {
    ...data,
    ...(params && typeof params === 'object' ? (params as PlainObject) : {}),
  }
  const clickEvent = createVamisEvent('click', full)
  await runAction(props.schema.clickAction, {
    env,
    data: eventEvalData(full, clickEvent),
    scoped,
    overlay,
    event: clickEvent,
  })
}

async function handleFinished(): Promise<void> {
  if (disposed || !chart) return
  const data = currentData()
  const payload: PlainObject = { ...data }
  hideEventFields(payload, { echarts: chart })
  const event = createVamisEvent('finished', payload)
  hideEventFields(event.data, { echarts: chart })
  await runOnEvent(props.schema, 'finished', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    event,
  })
}

function bindChartEvents(instance: ChartInstance): void {
  instance.on?.('click', (params: unknown) => {
    void handleClick(params)
  })
  instance.on?.('mouseover', (params: unknown) => {
    void dispatchChartEvent('mouseover', {
      ...currentData(),
      ...pickEventParams(params, DEFAULT_EVENT_PARAMS),
    })
  })
  instance.on?.('legendselectchanged', (params: unknown) => {
    void dispatchChartEvent('legendselectchanged', {
      ...currentData(),
      ...pickEventParams(params, ['name', 'selected']),
    })
  })
  instance.on?.('finished', () => {
    void handleFinished()
  })
}

async function renderChart(config?: unknown, data?: PlainObject): Promise<void> {
  if (config) pendingConfig = config
  if (data) pendingCtx = data
  const raw = config || pendingConfig
  const ctxData = data || pendingCtx || currentData()
  if (!raw) return
  lastRawConfig = raw
  lastRenderData = ctxData
  if (!el.value || disposed) return
  await ensureChart()
  if (!chart || disposed) return
  let option: unknown
  try {
    option = prepareChartOption(raw, ctxData, {
      echarts: runtime,
      dataFilter: props.schema.dataFilter,
      disableDataMapping: props.schema.disableDataMapping === true,
    })
  } catch (error) {
    console.warn(error)
    return
  }
  if (!option || typeof option !== 'object') {
    missingKey.value = 'Chart.runtime.configMissing'
    missingDetail.value = ''
    return
  }
  missingKey.value = ''
  missingDetail.value = ''
  lastOption = option
  try {
    chart.setOption(option, props.schema.replaceChartOption === true)
  } catch (error) {
    if (error instanceof Error) {
      missingDetail.value = error.message
      missingKey.value = ''
    } else {
      missingDetail.value = ''
      missingKey.value = 'Chart.runtime.renderFailed'
    }
  }
}

async function reload(extra?: PlainObject, replace = false): Promise<void> {
  if (extra && typeof extra === 'object' && !Array.isArray(extra)) setLocalData(extra, replace)
  const api = props.schema.api
  const data = currentData()
  if (!api || !isEffectiveApi(api, data)) return
  const seq = ++fetchSeq
  stopPolling()
  chart?.showLoading?.()
  try {
    const result = await requestApi(api, { env, data, reason: 'init' })
    if (seq !== fetchSeq || disposed) return
    if (result.skipped) {
      chart?.hideLoading?.()
      return
    }
    if (!result.ok) {
      chart?.hideLoading?.()
      const failed =
        (typeof api === 'object' ? (api as PlainObject).messages : undefined) as PlainObject | undefined
      const msg = failed?.failed || result.payload?.msg || 'fetchFailed'
      env.notify?.('error', String(msg))
      return
    }
    chart?.hideLoading?.()
    const raw = result.data
    const normalized = normalizeApiResponseData(raw)
    const config = props.schema.config ?? props.schema.chart
    if (!normalized.series && config) {
      await renderChart(config, { ...data, ...normalized })
    } else if (
      !normalized.series &&
      raw &&
      typeof raw === 'object' &&
      !Array.isArray(raw) &&
      (raw as PlainObject).config &&
      typeof (raw as PlainObject).config === 'object'
    ) {
      await renderChart((raw as PlainObject).config, data)
    } else {
      await renderChart(raw || {}, data)
    }
    schedulePoll()
  } catch (error) {
    if (seq !== fetchSeq) return
    chart?.hideLoading?.()
    if (error instanceof Error) {
      missingDetail.value = error.message
      missingKey.value = ''
    } else {
      missingDetail.value = ''
      missingKey.value = 'Chart.runtime.apiFailed'
    }
  }
}

function setData(values: PlainObject, replace = false): void {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return
  setLocalData(values, replace)
  const config = props.schema.config ?? props.schema.chart
  void renderChart(config ?? lastRawConfig ?? pendingConfig, currentData())
}

async function doAction(
  action: { actionType?: string; args?: Record<string, unknown> } | undefined,
  data?: PlainObject,
): Promise<void> {
  const type = String(action?.actionType || '')
  if (!type) return
  if (type === 'reload') {
    await reload()
    return
  }
  if (type === 'setValue' || type === 'setData') {
    const raw = action?.args?.value ?? action?.args ?? data ?? {}
    const values = dataMapping(raw, data || {}) as PlainObject
    setData(values, false)
    return
  }
  if (type === 'reset') {
    localPatch = null
    localData = null
    localOverride = false
    await renderChart(props.schema.config ?? props.schema.chart ?? pendingConfig, currentData())
    return
  }
  if (!chart?.dispatchAction) return
  const payload: PlainObject = {
    ...(data && typeof data === 'object' ? data : {}),
    ...(action?.args && typeof action.args === 'object' ? action.args : {}),
  }
  delete payload.event
  delete payload.__rendererData
  delete payload.__scoped
  delete payload.__env
  payload.type = type
  chart.dispatchAction(payload)
}

const chartApi = {
  get name() {
    return String(props.schema.name || props.schema.id || '')
  },
  get id() {
    const id = props.schema.id
    return id != null && id !== '' ? String(id) : undefined
  },
  reload,
  setData,
  getData: () => ({ ...currentData() }),
  doAction,
}
scoped?.register(chartApi as never)

function onResize(): void {
  chart?.resize()
}

function setupThemeObserver(): void {
  if (typeof MutationObserver === 'undefined') return
  themeObserver = new MutationObserver(() => {
    if (!chart || themeKey() === activeThemeKey) return
    const raw = lastRawConfig ?? pendingConfig
    const data = lastRenderData || currentData()
    disposeChart()
    if (raw !== undefined && el.value) void renderChart(raw, data)
  })
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
}

watch(el, (node) => {
  resizeObserver?.disconnect()
  resizeObserver = undefined
  if (!node) {
    disposeChart()
    return
  }
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => chart?.resize())
    resizeObserver.observe(node)
  }
  void renderChart()
})

watch(
  () => [props.schema.config, props.schema.chart] as const,
  (curr, prev) => {
    if (!prev) return
    if (curr[0] === prev[0] && curr[1] === prev[1]) return
    void renderChart(curr[0] ?? curr[1])
  },
)

watch(
  () => [props.schema.dataFilter, props.schema.disableDataMapping] as const,
  (curr, prev) => {
    if (!prev) return
    if (curr[0] === prev[0] && curr[1] === prev[1]) return
    const config = props.schema.config ?? props.schema.chart
    if (config != null) void renderChart(config, currentData())
  },
)

watch(
  () => [props.schema.trackExpression, props.data] as const,
  (curr, prev) => {
    if (!prev) return
    const config = props.schema.config ?? props.schema.chart
    if (!config || !curr[0]) return
    const before = filterTpl(String(prev[0] ?? ''), prev[1] || {})
    const after = filterTpl(String(curr[0]), curr[1] || {})
    if (before === after) return
    void renderChart(config, currentData())
  },
)

watch(
  () => [props.schema.source, props.data] as const,
  (curr, prev) => {
    if (!prev || curr[0] == null) return
    const before = prev[0] != null ? resolveValue(prev[0], prev[1]) : undefined
    const after = resolveValue(curr[0], curr[1])
    if (before === after) return
    void renderChart(after || {}, currentData())
  },
)

watch(
  () => [props.schema.api, props.data] as const,
  (curr, prev) => {
    if (!prev) return
    if (!isApiOutdated(prev[0], curr[0], prev[1], curr[1])) return
    void reload()
  },
)

watch(
  () => [props.schema.mapURL, props.schema.mapName, props.data] as const,
  async (curr, prev) => {
    if (!prev) return
    if (!isApiOutdated(prev[0], curr[0], prev[2], curr[2])) return
    await loadChartMapData(curr[0], curr[1], currentData())
    if (props.schema.source != null) {
      const ret = resolveValue(props.schema.source, currentData())
      if (ret) await renderChart(ret)
    } else if (props.schema.api) {
      await reload()
    } else if (props.schema.config ?? props.schema.chart) {
      await renderChart(props.schema.config ?? props.schema.chart)
    }
  },
)

watch(
  () => props.schema.interval,
  () => {
    if (pollTimer) schedulePoll()
  },
)

onMounted(async () => {
  mounted = true
  window.addEventListener('resize', onResize)
  setupThemeObserver()
  const initData = currentData()
  const event = createVamisEvent('init', initData)
  await runOnEvent(props.schema, 'init', {
    env,
    data: eventEvalData(initData, event),
    scoped,
    overlay,
    event,
  })
  if (event.prevented) {
    if (el.value && pendingConfig !== undefined) void renderChart()
    return
  }
  if (props.schema.source != null) {
    const sourceOption = resolveValue(props.schema.source, currentData())
    if (sourceOption) await renderChart(sourceOption)
    else if (el.value && pendingConfig !== undefined) void renderChart()
  } else if (props.schema.api && props.schema.initFetch !== false) {
    await reload()
  } else if (!pendingConfig && props.schema.api == null && props.schema.source == null) {
    missingKey.value = 'Chart.runtime.configMissing'
    missingDetail.value = ''
  } else if (el.value) {
    void renderChart()
  }
})

onBeforeUnmount(() => {
  disposed = true
  mounted = false
  fetchSeq += 1
  stopPolling()
  scoped?.unregister(chartApi as never)
  window.removeEventListener('resize', onResize)
  resizeObserver?.disconnect()
  resizeObserver = undefined
  themeObserver?.disconnect()
  themeObserver = undefined
  disposeChart()
})
</script>

<template>
  <div class="vamis-chart" :class="rootClasses" :style="rootStyle">
    <div v-if="missing" class="vamis-chart__empty">
      {{ missing }}
    </div>
    <LazyComponent
      v-else
      :un-mount-on-hidden="schema.unMountOnHidden === true"
      placeholder="..."
    >
      <div ref="el" class="vamis-chart__content" />
    </LazyComponent>
  </div>
</template>
