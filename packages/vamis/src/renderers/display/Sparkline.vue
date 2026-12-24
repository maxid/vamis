<script setup lang="ts">
import { computed } from 'vue'
import {
  createVamisEvent,
  eventEvalData,
  runAction,
  runOnEvent,
  useEnv,
  useOverlay,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { readRaw } from './prop'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any>; disabled?: boolean }>()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()

function normalizeValue(item: unknown): number {
  const raw = typeof item === 'number' ? item : item && typeof item === 'object' && typeof (item as any).value === 'number' ? (item as any).value : Number(item) || 0
  return raw
}

const finalValue = computed<unknown>(() => {
  const raw = readRaw(props.schema, props.data)
  return raw || [1, 1]
})
const values = computed(() => (Array.isArray(finalValue.value) ? finalValue.value.map(normalizeValue) : []))
const width = computed(() => Number(props.schema.width) || 100)
const height = computed(() => Number(props.schema.height) || 50)
const geometry = computed(() => {
  const list = values.value
  if (list.length < 2) return null
  const w = width.value
  const h = height.value
  const max = Math.max(...list)
  const min = Math.min(...list)
  const duration = max - min || 1
  const gap = w / (list.length - 1)
  const points = list.map((value, index) => ({
    x: index * gap,
    y: h - ((value - min) * h) / duration,
  }))
  const lineD = points.map((p, index) => `${index === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  return { lineD, areaD: `${lineD} V ${h} L 0 ${h} Z` }
})
const placeholder = computed(() => {
  if (props.schema.placeholder != null) return String(props.schema.placeholder)
  return env.translate('placeholder.empty')
})

async function onClick(event: MouseEvent) {
  if (props.disabled === true) return
  const clickAction = props.schema.clickAction
  if (!clickAction) return
  const payload = { ...props.data }
  const vEvent = createVamisEvent('click', payload, event)
  if (props.schema.onEvent) {
    await runOnEvent(props.schema, 'click', {
      env,
      data: eventEvalData(payload, vEvent),
      scoped,
      overlay,
      event: vEvent,
    })
    if (vEvent.prevented) return
  }
  await runAction(clickAction as any, {
    env,
    data: payload,
    scoped,
    overlay,
    event: vEvent,
  })
}
</script>

<template>
  <div
    data-slot="sparkline"
    class="vamis-sparkline"
    :class="[schema.className, schema.clickAction ? 'vamis-sparkline--clickable' : '']"
    :style="schema.style"
    @click="onClick"
  >
    <svg
      v-if="geometry"
      class="vamis-sparkline__svg"
      :width="width"
      :height="height"
      :viewBox="`0 0 ${width} ${height}`"
    >
      <g>
        <path class="vamis-sparkline__area" :d="geometry.areaD" stroke="none" />
        <path class="vamis-sparkline__line" :d="geometry.lineD" fill="none" />
      </g>
    </svg>
    <template v-else>{{ placeholder }}</template>
  </div>
</template>
