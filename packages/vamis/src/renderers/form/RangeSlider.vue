<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { VamisIcon } from '@maxid-open/vamis-ui'
import { SchemaRenderer, useData, useEnv, type SchemaObject } from '@maxid-open/vamis-core'

interface RangePair {
  min: number
  max: number
}

const props = withDefaults(
  defineProps<{
    value: number | RangePair
    multiple?: boolean
    min: number
    max: number
    step: number
    disabled?: boolean
    showSteps?: boolean
    parts?: number | number[]
    marks?: Record<string, unknown>
    tooltipVisible?: boolean
    tooltipPlacement?: string
    tipFormatter?: (value: number | RangePair) => boolean
    unit?: string
    compact?: boolean
  }>(),
  {
    multiple: false,
    disabled: false,
    showSteps: false,
    parts: 1,
    marks: undefined,
    tooltipVisible: undefined,
    tooltipPlacement: 'auto',
    tipFormatter: undefined,
    unit: '',
    compact: false,
  },
)
const emit = defineEmits<{
  (e: 'change', value: number | RangePair): void
  (e: 'after-change'): void
}>()
const data = useData()
const env = useEnv()
const trackEl = ref<HTMLElement | null>(null)
const dragging = ref<'min' | 'max' | 'single' | null>(null)
const hover = ref<'min' | 'max' | 'single' | null>(null)
const internal = reactive<{ single: number; pair: RangePair }>({
  single: props.multiple ? props.min : Number(props.value) || 0,
  pair: props.multiple
    ? { ...(props.value as RangePair) }
    : { min: props.min, max: props.max },
})

function normalizeSingle(raw: unknown): number {
  const num = Number(raw)
  if (!Number.isFinite(num)) return props.min
  return Math.min(props.max, Math.max(props.min, num))
}

function normalizePair(raw: unknown): RangePair {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Partial<RangePair>
  const a = Number.isFinite(Number(rec.min)) ? Number(rec.min) : props.min
  const b = Number.isFinite(Number(rec.max)) ? Number(rec.max) : props.max
  return {
    min: Math.max(props.min, Math.min(props.max, Math.min(a, b))),
    max: Math.max(props.min, Math.min(props.max, Math.max(a, b))),
  }
}

watch(
  () => [props.value, props.multiple, props.min, props.max] as const,
  () => {
    if (dragging.value) return
    if (props.multiple) internal.pair = normalizePair(props.value)
    else internal.single = normalizeSingle(props.value)
  },
  { deep: true, immediate: true },
)

const current = computed<number | RangePair>(() =>
  props.multiple ? { ...internal.pair } : internal.single,
)

function stepPrecision(): number {
  const text = String(props.step)
  if (/^\d+\.\d+$/.test(text)) return text.split('.')[1].length
  return 0
}

function strip(num: number): number {
  return Number(num.toFixed(stepPrecision()))
}

function valueFromPointer(clientX: number): number {
  const el = trackEl.value
  if (!el) return props.min
  const rect = el.getBoundingClientRect()
  if (!(rect.width > 0)) return props.min
  const ratio = env.direction === 'rtl' ? (rect.right - clientX) / rect.width : (clientX - rect.left) / rect.width
  return props.min + ratio * (props.max - props.min)
}

function snap(raw: number): number {
  const step = props.step > 0 ? props.step : 1
  const precision = stepPrecision()
  const value = Number((raw / step).toFixed(6)) * step
  return Math.min(props.max, Math.max(props.min, Number(value.toFixed(precision))))
}

function clampStep(raw: number, type: 'min' | 'max' | 'single'): number {
  const step = props.step > 0 ? props.step : 1
  let value = snap(raw)
  if (props.multiple) {
    const pair = internal.pair
    if (type === 'min' && value >= pair.max) value = pair.max - step
    if (type === 'max' && value <= pair.min) value = pair.min + step
  }
  return value
}

function setFromPointer(clientX: number, type: 'min' | 'max' | 'single') {
  const raw = valueFromPointer(clientX)
  if (raw < props.min || raw > props.max) return
  const next = clampStep(raw, type)
  if (props.multiple) {
    const pair = { ...internal.pair, [type]: next }
    const sorted = { min: Math.min(pair.min, pair.max), max: Math.max(pair.min, pair.max) }
    if (sorted.min === internal.pair.min && sorted.max === internal.pair.max) return
    internal.pair = sorted
    emit('change', { ...sorted })
  } else {
    if (next === internal.single) return
    internal.single = next
    emit('change', next)
  }
}

function onTrackDown(event: PointerEvent) {
  if (props.disabled) return
  const raw = valueFromPointer(event.clientX)
  let type: 'min' | 'max' | 'single' = 'single'
  if (props.multiple) {
    type =
      Math.abs(raw - internal.pair.min) > Math.abs(raw - internal.pair.max)
        ? 'max'
        : 'min'
  }
  if (event.button === 0) {
    setFromPointer(event.clientX, type)
  }
}

let activePointer: number | null = null
let activeType: 'min' | 'max' | 'single' = 'single'

function onHandleDown(event: PointerEvent, type: 'min' | 'max' | 'single') {
  if (props.disabled || event.button !== 0) return
  event.stopPropagation()
  event.preventDefault()
  dragging.value = type
  activeType = type
  activePointer = event.pointerId
  window.addEventListener('pointermove', onWindowMove)
  window.addEventListener('pointerup', onWindowUp)
}

function onWindowMove(event: PointerEvent) {
  if (activePointer != null && event.pointerId !== activePointer) return
  setFromPointer(event.clientX, activeType)
}

function onWindowUp(event: PointerEvent) {
  if (activePointer != null && event.pointerId !== activePointer) return
  window.removeEventListener('pointermove', onWindowMove)
  window.removeEventListener('pointerup', onWindowUp)
  activePointer = null
  dragging.value = null
  emit('after-change')
}

function onKeydown(event: KeyboardEvent, type: 'min' | 'max' | 'single') {
  if (props.disabled) return
  const step = props.step > 0 ? props.step : 1
  let delta = 0
  const rtl = env.direction === 'rtl'
  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') delta = rtl ? -step : step
  else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') delta = rtl ? step : -step
  else if (event.key === 'Home') delta = props.min - (props.multiple ? internal.pair[type as 'min' | 'max'] : internal.single)
  else if (event.key === 'End') delta = props.max - (props.multiple ? internal.pair[type as 'min' | 'max'] : internal.single)
  else return
  event.preventDefault()
  const base = props.multiple ? internal.pair[type as 'min' | 'max'] : internal.single
  const target = clampStep(base + delta, type)
  if (props.multiple) {
    const pair = { ...internal.pair, [type]: target }
    const sorted = { min: Math.min(pair.min, pair.max), max: Math.max(pair.min, pair.max) }
    if (sorted.min === internal.pair.min && sorted.max === internal.pair.max) return
    internal.pair = sorted
    emit('change', { ...sorted })
  } else {
    if (target === internal.single) return
    internal.single = target
    emit('change', target)
  }
  emit('after-change')
}

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onWindowMove)
  window.removeEventListener('pointerup', onWindowUp)
})

function pct(value: number): number {
  if (!(props.max > props.min)) return 0
  return ((value - props.min) * 100) / (props.max - props.min)
}

function toCssPct(value: number): string {
  return `${Math.max(0, Math.min(100, pct(value)))}%`
}

const handles = computed(() => {
  if (props.multiple) {
    return [
      { type: 'min' as const, value: internal.pair.min, label: internal.pair.min },
      { type: 'max' as const, value: internal.pair.max, label: internal.pair.max },
    ]
  }
  return [{ type: 'single' as const, value: internal.single, label: internal.single }]
})

const activeTrackStyle = computed(() => {
  if (props.multiple) {
    return {
      insetInlineStart: toCssPct(internal.pair.min),
      width: toCssPct(internal.pair.max) === '0%' ? '0%' : `${Math.max(0, pct(internal.pair.max) - pct(internal.pair.min))}%`,
    }
  }
  return { insetInlineStart: '0%', width: toCssPct(internal.single) }
})

const stepDots = computed<number[]>(() => {
  const show =
    props.showSteps === true ||
    (typeof props.parts === 'number' && props.parts > 1) ||
    Array.isArray(props.parts)
  if (!show) return []
  const parts = props.parts
  if (Array.isArray(parts) && parts.length) {
    return parts
      .map((item) => Number(item) - props.min)
      .filter((item) => Number.isFinite(item))
      .map((item) => ((item * 100) / (props.max - props.min)))
  }
  const count = typeof parts === 'number' && parts > 1 ? parts : Math.floor((props.max - props.min) / props.step)
  if (!(count > 0)) return []
  const partLength = (props.max - props.min) / count
  const out: number[] = []
  for (let i = 1; i < count; i++) out.push((i * partLength * 100) / (props.max - props.min))
  return out
})

const MARK_REG = /^[0-9]+(\.?[0-9]+)?%$/

const markRows = computed(() => {
  const raw = props.marks
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return []
  const entries = Object.entries(raw).filter(
    ([key]) => Number.isFinite(Number(key.replace(/%$/, ''))),
  )
  const offsetOf = (key: string): number => {
    if (MARK_REG.test(key)) return parseFloat(key)
    const num = Math.min(props.max, Math.max(props.min, Number(key)))
    return pct(num)
  }
  const sorted = entries.slice().sort((a, b) => offsetOf(a[0]) - offsetOf(b[0]))
  const maxOf = (key: string): number => {
    const own = Number(key.replace(/%$/, ''))
    let best = Math.abs(props.max - props.min)
    for (const [other] of entries) {
      if (other === key) continue
      const num = Number(other.replace(/%$/, ''))
      if (Number.isFinite(num)) best = Math.min(best, Math.abs(own - num))
    }
    return Math.floor(best / 2)
  }
  return sorted.map(([key, value]) => {
    const rec =
      value && typeof value === 'object' && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null
    return {
      key,
      offset: `${offsetOf(key)}%`,
      width: `${maxOf(key)}%`,
      label: rec ? String(rec.label ?? '') : String(value ?? ''),
      style: rec && rec.style && typeof rec.style === 'object' ? (rec.style as Record<string, string>) : undefined,
      schema: rec && typeof rec.type === 'string' ? (rec as SchemaObject) : null,
    }
  })
})

function labelShowing(type: 'min' | 'max' | 'single'): boolean {
  const active = hover.value === type || dragging.value === type
  if (props.tooltipVisible !== undefined) {
    if (props.tooltipVisible && typeof props.tipFormatter === 'function') {
      return props.tipFormatter(current.value)
    }
    return props.tooltipVisible
  }
  return active
}

function placementFor(): string {
  const raw = String(props.tooltipPlacement || 'auto')
  if (raw === 'auto') return 'top'
  return raw
}
</script>

<template>
  <div
    class="vamis-range-slider"
    :class="{ 'is-disabled': disabled, 'is-compact': compact }"
  >
    <div class="vamis-range-slider__wrap">
      <div
        ref="trackEl"
        class="vamis-range-slider__track"
        @pointerdown="onTrackDown"
      >
        <div class="vamis-range-slider__track-active" :style="activeTrackStyle" />
        <div v-if="stepDots.length" class="vamis-range-slider__steps">
          <span
            v-for="(dot, i) in stepDots"
            :key="i"
            class="vamis-range-slider__track-dot"
            :style="{ insetInlineStart: `${dot}%` }"
          />
        </div>
        <div
          v-for="handle in handles"
          :key="handle.type"
          class="vamis-range-slider__handle"
          :class="{ 'is-dragging': dragging === handle.type }"
          :style="{ insetInlineStart: toCssPct(handle.value), zIndex: dragging === handle.type ? 2 : 1 }"
          role="slider"
          :tabindex="disabled ? -1 : 0"
          :aria-valuemin="min"
          :aria-valuemax="max"
          :aria-valuenow="handle.value"
          :aria-disabled="disabled ? 'true' : undefined"
          @pointerdown="onHandleDown($event, handle.type)"
          @mouseenter="hover = handle.type"
          @mouseleave="hover = hover === handle.type ? null : hover"
          @keydown="onKeydown($event, handle.type)"
        >
          <div class="vamis-range-slider__handle-icon" :class="{ 'is-dragging': dragging === handle.type }">
            <VamisIcon name="slider-handle-icon" class="vamis-range-slider__handle-svg" />
          </div>
          <div
            class="vamis-range-slider__label"
            :class="[
              `pos-${placementFor()}`,
              { 'is-visible': labelShowing(handle.type) },
            ]"
          >
            <span>{{ handle.label }}{{ unit }}</span>
          </div>
        </div>
      </div>
      <div v-if="markRows.length" class="vamis-range-slider__marks">
        <div
          v-for="row in markRows"
          :key="row.key"
          :style="{ insetInlineStart: row.offset, width: row.width }"
        >
          <span :style="row.style">
            <SchemaRenderer v-if="row.schema" :schema="row.schema" :extra-data="data" />
            <template v-else>{{ row.label }}</template>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
