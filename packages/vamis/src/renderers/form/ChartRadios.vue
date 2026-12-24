<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, toRef, watch } from 'vue'
import {
  formItemStatic,
  formItemStaticSchema,
  statusStaticOf,
  useData,
  type OptionItem,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useOptionsControl } from '../../optionsControl'
import { optionValuesEqual } from '../../options'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import {
  isVamisDarkTheme,
  loadChartRuntime,
  VAMIS_CHART_PALETTE,
  VAMIS_CHART_PALETTE_DARK,
  VAMIS_CHART_TEXT_DARK,
} from '../chartRuntime'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const schemaRef = toRef(props, 'schema')
const locked = computed(() => {
  if (props.disabled || props.schema.readOnly === true) return true
  return false
})
const ctl = useOptionsControl(schemaRef, locked)
const currentValue = computed(() =>
  props.schema.name ? fieldApi.getValue(String(props.schema.name)) : props.schema.value,
)
const isStatic = computed(() =>
  formItemStatic(
    props.schema,
    data.value,
    form?.isStatic?.() === true,
    statusStaticOf(props.schema, data.value),
  ),
)
const staticSchema = computed(() => formItemStaticSchema(props.schema))
const formItemSchema = computed(() =>
  isStatic.value && staticSchema.value ? props.schema : { ...props.schema, static: false },
)
const labelField = computed(() => ctl.config.value.labelField || 'label')
const valueField = computed(() => ctl.config.value.valueField || 'value')
const chartValueField = computed(() => String(props.schema.chartValueField || valueField.value))

const staticDisplay = computed(() => {
  const options = ctl.options.value
  const selected = ctl.selected.value
  if (!options.length || !selected.length) return '-'
  const count = options.reduce((sum, item) => sum + Number(item[chartValueField.value] ?? 0), 0)
  const own = Number(selected[0]?.[chartValueField.value] ?? 0)
  if (!(count > 0)) return '-'
  const percent = ((own / count) * 100).toFixed(2)
  return `${selected[0]?.[labelField.value] ?? selected[0]?.label ?? ''}：${percent}%`
})

const el = ref<HTMLDivElement | null>(null)
interface ChartInstance {
  setOption: (option: unknown, notMerge?: boolean) => void
  dispose: () => void
  resize: () => void
  on?: (event: string, handler: (params: unknown) => void) => void
  dispatchAction?: (action: { type: string; [key: string]: unknown }) => void
}
let chart: ChartInstance | null = null
let currentOption: Record<string, unknown> | null = null
let highlightIndex = -1
let initSeq = 0
let disposed = false
let themeObserver: MutationObserver | undefined

function chartConfig(): Record<string, unknown> {
  const options = ctl.options.value
  const dimensions = [labelField.value || 'label', chartValueField.value || valueField.value]
  const formatter = (params: {
    name?: string
    value?: Record<string, unknown> | unknown[]
    percent?: number
  }) => {
    const raw = params.value
    const value =
      raw && typeof raw === 'object' && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)[dimensions[1]]
        : Array.isArray(raw)
          ? raw[1]
          : raw
    return `${params.name ?? ''}：${value ?? ''}（${params.percent ?? ''}%）`
  }
  const custom =
    props.schema.config && typeof props.schema.config === 'object' && !Array.isArray(props.schema.config)
      ? (props.schema.config as Record<string, unknown>)
      : {}
  const dark = isVamisDarkTheme()
  const legend: Record<string, unknown> = { top: 10 }
  const seriesItem: Record<string, unknown> = { type: 'pie', top: 30, bottom: 0 }
  if (dark) {
    legend.textStyle = { color: VAMIS_CHART_TEXT_DARK }
    seriesItem.label = { color: VAMIS_CHART_TEXT_DARK }
  }
  return {
    color: dark ? VAMIS_CHART_PALETTE_DARK : VAMIS_CHART_PALETTE,
    legend,
    tooltip: { formatter },
    series: [seriesItem],
    ...custom,
    dataset: {
      dimensions,
      source: options,
    },
  }
}

function selectedIndex(): number {
  const selected = ctl.selected.value
  if (!selected.length) return -1
  return ctl.options.value.findIndex((item) =>
    optionValuesEqual(item.value, selected[0]?.value, valueField.value),
  )
}

function highlight(index = highlightIndex) {
  if (!chart || isStatic.value) return
  if (index === highlightIndex) return
  if (highlightIndex >= 0 && chart.dispatchAction) {
    chart.dispatchAction({ type: 'downplay', seriesIndex: 0, dataIndex: highlightIndex })
  }
  if (index >= 0 && chart.dispatchAction) {
    chart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: index })
    if (props.schema.showTooltipOnHighlight === true) {
      chart.dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: index })
    }
  }
  highlightIndex = index
}

function applyOption() {
  currentOption = chartConfig()
  if (chart && !isStatic.value) {
    chart.setOption(currentOption, true)
    const index = selectedIndex()
    highlightIndex = -1
    if (index >= 0) highlight(index)
  }
}

async function ensureChart() {
  if (disposed || isStatic.value || !el.value) return
  if (chart) {
    applyOption()
    return
  }
  const seq = ++initSeq
  try {
    const echarts = await loadChartRuntime()
    if (disposed || seq !== initSeq || !el.value || isStatic.value) return
    const instance = echarts.init(el.value) as unknown as ChartInstance
    chart = instance
    instance.on?.('click', (params: unknown) => {
      if (locked.value || !params || typeof params !== 'object') return
      const rec = params as { componentType?: string; seriesType?: string; dataIndex?: number }
      if (rec.componentType && rec.componentType !== 'series') return
      if (rec.seriesType && rec.seriesType !== 'pie') return
      const index = Number(rec.dataIndex)
      const option = ctl.options.value[index]
      if (!option || option.disabled) return
      void ctl.toggle(option)
    })
    applyOption()
  } catch {
    chart = null
    /* chart lib unavailable: keep empty container */
  }
}

function disposeChart() {
  if (chart) {
    chart.dispose()
    chart = null
  }
  currentOption = null
  highlightIndex = -1
}

function onResize() {
  chart?.resize()
}

onMounted(() => {
  if (isStatic.value) return
  void nextTick(() => ensureChart())
  window.addEventListener('resize', onResize)
  if (typeof MutationObserver !== 'undefined') {
    themeObserver = new MutationObserver(() => {
      if (chart) applyOption()
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  }
})

watch(
  () => [ctl.options.value, ctl.selected.value, props.schema.config, props.schema.showTooltipOnHighlight] as const,
  () => {
    if (isStatic.value || !el.value) return
    if (chart) applyOption()
    else void ensureChart()
  },
  { deep: true },
)

watch(
  () => [isStatic.value, el.value] as const,
  async ([isStaticNow, node]) => {
    if (isStaticNow || !node) {
      disposeChart()
      return
    }
    await nextTick()
    void ensureChart()
  },
)

onBeforeUnmount(() => {
  disposed = true
  initSeq += 1
  themeObserver?.disconnect()
  themeObserver = undefined
  window.removeEventListener('resize', onResize)
  disposeChart()
})
</script>

<template>
  <FormItem :schema="formItemSchema">
    <div v-if="isStatic && !staticSchema" class="vamis-chart-radios__static">{{ staticDisplay }}</div>
    <div v-else class="vamis-chart-radios" :class="{ 'is-disabled': locked }">
      <div ref="el" class="vamis-chart-radios__chart" />
    </div>
  </FormItem>
</template>
