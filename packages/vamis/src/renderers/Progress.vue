<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  eachResolvedValue,
  isProgressBgClass,
  progressCircleGeometry,
  progressCircleStroke,
  progressLabel,
  progressMapColor,
  resolveClassName,
  resolveValue,
  useData,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'

const props = defineProps<{ schema: SchemaObject; data?: Record<string, any> }>()
const viewData = useData()
const scoped = useScoped()
const data = computed(() => ({ ...viewData.value, ...(props.data || {}) }))
const override = ref<number | null>(null)

const value = computed(() => {
  const fromProp = eachResolvedValue(props.schema, data.value)
  const raw = override.value != null ? override.value : resolveValue(fromProp ?? 0, data.value)
  const n = Number(raw)
  return Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0
})
const mode = computed(() => {
  const raw = String(props.schema.mode || 'line')
  return raw === 'circle' || raw === 'dashboard' ? raw : 'line'
})
const strokeWidth = computed(() => {
  const n = Number(props.schema.strokeWidth)
  return Number.isFinite(n) && n > 0 ? n : 8
})
const showLabel = computed(() => props.schema.showLabel !== false)
const label = computed(() => {
  if (!showLabel.value) return ''
  return progressLabel(value.value, props.schema.valueTpl, data.value)
})
/** 对齐 Amis Progress.getLevelColor：字符串档位阈值 `(index+1)*span`，不是 floor。`bg-*` 是 class。 */
const mapColor = computed(() => progressMapColor(props.schema.map, value.value))
const barClass = computed(() => (isProgressBgClass(mapColor.value) ? mapColor.value : ''))
const barBackground = computed(() => (isProgressBgClass(mapColor.value) ? undefined : mapColor.value))
const circleStroke = computed(() => progressCircleStroke(mapColor.value))
const circle = computed(() =>
  progressCircleGeometry({
    value: value.value,
    strokeWidth: props.schema.strokeWidth,
    gapDegree: props.schema.gapDegree,
    gapPosition: props.schema.gapPosition,
    mode: mode.value,
  }),
)
const circleTransition =
  'stroke-dashoffset .3s ease 0s, stroke-dasharray .3s ease 0s, stroke .3s, stroke-width .06s ease .3s, opacity .3s ease 0s'
const trailStyle = computed(() => ({
  strokeDasharray: circle.value.dasharray,
  strokeDashoffset: circle.value.trailDashoffset,
  transform: circle.value.transform,
  transformOrigin: '0 0',
  transition: circleTransition,
  fillOpacity: 0,
}))
const pathStyle = computed(() => ({
  strokeDasharray: circle.value.dasharray,
  strokeDashoffset: circle.value.pathDashoffset,
  transform: circle.value.transform,
  transformOrigin: '0 0',
  transition: circleTransition,
  fillOpacity: 0,
}))
const thresholds = computed(() => {
  const raw = props.schema.threshold
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null
      const rec = item as Record<string, unknown>
      const value = String(rec.value ?? '').replace('%', '')
      const n = Number(value)
      if (!Number.isFinite(n)) return null
      return { value: Math.min(100, Math.max(0, n)), color: String(rec.color || 'var(--foreground)') }
    })
    .filter(Boolean) as Array<{ value: number; color: string }>
})
const showThresholdText = computed(() => props.schema.showThresholdText === true)
const stripe = computed(() => props.schema.stripe === true)
const animate = computed(() => props.schema.animate !== false)

const progressApi = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  getData: () => ({ value: value.value }),
  setData(values: Record<string, unknown>) {
    if (values && 'value' in values) override.value = Number(values.value)
  },
  async doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
    if (action?.actionType === 'reset') override.value = 0
    else if (action?.actionType === 'setValue') override.value = Number(action.args?.value ?? action.value)
  },
}
scoped?.register(progressApi as never)
onBeforeUnmount(() => scoped?.unregister(progressApi as never))
</script>

<template>
  <div
    data-vamis-progress
    class="vamis-progress"
    :class="resolveClassName(schema.progressClassName, data)"
    :data-mode="mode"
  >
    <template v-if="mode === 'line'">
      <div class="vamis-progress__line">
        <span
          v-for="(item, i) in thresholds"
          :key="i"
          class="vamis-progress__threshold"
          :style="{ insetInlineStart: `${item.value}%`, borderColor: item.color }"
        >
          <span v-if="showThresholdText" class="vamis-progress__threshold-text">{{ item.value }}%</span>
        </span>
        <div class="vamis-progress__inter">
          <div
            class="vamis-progress__bar"
            :class="[barClass, { 'vamis-progress__stripe': stripe, 'vamis-progress__animate': animate }]"
            :style="{ width: `${value}%`, height: `${strokeWidth}px`, background: barBackground }"
            :title="progressLabel(value, schema.valueTpl, data)"
          />
        </div>
      </div>
      <span v-if="showLabel" class="vamis-progress__text">{{ label }}</span>
    </template>
    <template v-else>
      <div
        class="vamis-progress__circle"
        :style="{ width: `${circle.size}px`, height: `${circle.size}px` }"
      >
        <svg
          class="vamis-progress__circle-svg"
          viewBox="-50 -50 100 100"
          role="presentation"
          :style="{ width: `${circle.size}px`, height: `${circle.size}px` }"
        >
          <circle
            class="vamis-progress__circle-trail"
            cx="0"
            cy="0"
            :r="circle.radius"
            fill="none"
            stroke="var(--progress-circle-trail)"
            :stroke-width="circle.strokeWidth"
            stroke-linecap="round"
            :style="trailStyle"
          />
          <circle
            class="vamis-progress__circle-path"
            cx="0"
            cy="0"
            :r="circle.radius"
            fill="none"
            :stroke="circleStroke"
            :stroke-width="circle.strokeWidth"
            stroke-linecap="round"
            :opacity="circle.opacity"
            :style="pathStyle"
          />
        </svg>
        <span v-if="showLabel" class="vamis-progress__circle-label">{{ label }}</span>
      </div>
    </template>
  </div>
</template>
