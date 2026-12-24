<script setup lang="ts">
import { computed } from 'vue'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  resolveClassName,
  resolveInlineStyle,
  runOnEvent,
  shapePaths,
  shapeStrokeProps,
  useEnv,
  useOverlay,
  useScoped,
  type SchemaObject,
  type ShapeStrokeType,
} from '@maxid-open/vamis-core'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any>; disabled?: boolean }>()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()

function resolveField(value: unknown, data: Record<string, any>) {
  if (typeof value === 'string') return filterTpl(value, data)
  return value
}

const kind = computed(() => resolveField(props.schema.shapeType, props.data) || props.schema.shapeType)
const radius = computed(() => {
  const resolved = resolveField(props.schema.radius, props.data)
  const num = Number(resolved)
  return resolved != null && resolved !== '' && Number.isFinite(num) ? num : undefined
})
const paths = computed(() => shapePaths(kind.value, { radius: radius.value, paths: props.schema.paths }))
const width = computed(() => {
  const raw = props.schema.width
  const n = Number(raw)
  return raw != null && raw !== '' && Number.isFinite(n) ? n : 200
})
const height = computed(() => {
  const raw = props.schema.height
  const n = Number(raw)
  return raw != null && raw !== '' && Number.isFinite(n) ? n : 200
})
const stroke = computed(() => (props.schema.stroke != null ? String(props.schema.stroke) : 'currentColor'))
const strokeWidth = computed(() => {
  const n = Number(props.schema.strokeWidth)
  return Number.isFinite(n) ? n : 0
})
const strokeType = computed<ShapeStrokeType>(() => {
  const raw = props.schema.strokeType
  return raw === 'dash' || raw === 'dot' ? raw : 'line'
})
const strokeProps = computed(() => shapeStrokeProps(stroke.value, strokeWidth.value, strokeType.value))
const fill = computed(() => (props.schema.color ? String(props.schema.color) : 'currentColor'))
const rootClass = computed(() => resolveClassName(props.schema.className, props.data))
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, props.data))
const svgStyle = computed(() => ({ transform: `scale(${width.value / 200}, ${height.value / 200})` }))

async function onClick(event: MouseEvent) {
  if (props.disabled === true) return
  const payload = { ...props.data }
  const vEvent = createVamisEvent('click', payload, event)
  await runOnEvent(props.schema, 'click', {
    env,
    data: eventEvalData(payload, vEvent),
    scoped,
    overlay,
    event: vEvent,
  })
}
</script>

<template>
  <div
    data-slot="shape"
    class="vamis-shape"
    :class="rootClass"
    :style="[{ width: `${width}px`, height: `${height}px` }, rootStyle]"
    @click="onClick"
  >
    <svg
      class="vamis-shape__svg"
      width="200"
      height="200"
      :style="svgStyle"
      :fill="fill"
      viewBox="0 0 200 200"
    >
      <path v-for="(d, index) in paths" :key="index" v-bind="strokeProps" :d="d" />
    </svg>
  </div>
</template>
