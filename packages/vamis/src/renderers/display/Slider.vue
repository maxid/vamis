<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  SchemaRenderer,
  createVamisEvent,
  eventEvalData,
  overlayIsMobile,
  runOnEvent,
  useEnv,
  useOverlay,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { schemaNodes } from './prop'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const rootRef = ref<HTMLElement | null>(null)
const leftRef = ref<HTMLElement | null>(null)
const rightRef = ref<HTMLElement | null>(null)

const body = computed(() => schemaNodes(props.schema.body))
const left = computed(() => schemaNodes(props.schema.left))
const right = computed(() => schemaNodes(props.schema.right))
const mobileUI = computed(() => overlayIsMobile(props.schema, env))
const canSwitch = computed(() => props.schema.canSwitch !== false)
const bodyWidthRaw = computed(() =>
  props.schema.bodyWidth != null && props.schema.bodyWidth !== '' ? String(props.schema.bodyWidth) : '60%',
)
const defaultSideWidth = computed(() => (100 - parseInt(bodyWidthRaw.value || '60', 10)) / 2)

const leftOpen = ref(false)
const rightOpen = ref(false)
const dragLeft = ref<number | null>(null)
const dragRight = ref<number | null>(null)

const leftWidth = computed(() => {
  if (!mobileUI.value) return undefined
  if (dragLeft.value != null) return `${dragLeft.value}%`
  return leftOpen.value ? `${defaultSideWidth.value}%` : '0%'
})
const rightWidth = computed(() => {
  if (!mobileUI.value) return undefined
  if (dragRight.value != null) return `${dragRight.value}%`
  return rightOpen.value ? `${defaultSideWidth.value}%` : '0%'
})

async function emit(name: string) {
  const payload = { ...props.data }
  const event = createVamisEvent(name, payload)
  await runOnEvent(props.schema, name, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    event,
  })
}

async function applyWidths(nextLeftShown: boolean, nextRightShown: boolean) {
  // 对齐 Amis Slider.setWidth：先派发隐藏，再派发显示。
  if (leftOpen.value && !nextLeftShown) {
    leftOpen.value = false
    void emit('leftHide')
  }
  if (rightOpen.value && !nextRightShown) {
    rightOpen.value = false
    void emit('rightHide')
  }
  if (nextLeftShown && !leftOpen.value) {
    leftOpen.value = true
    void emit('leftShow')
  }
  if (nextRightShown && !rightOpen.value) {
    rightOpen.value = true
    void emit('rightShow')
  }
}

let isDown = false
let startX = 0
let direction: 'left' | 'right' | null = null

function currentPercent(ref: HTMLElement | null): number {
  if (!ref) return 0
  return Number((ref.style.width || '0').replace('%', '')) || 0
}

function onStart(e: MouseEvent | TouchEvent) {
  if (!mobileUI.value || !canSwitch.value || leftOpen.value || rightOpen.value) return
  isDown = true
  startX =
    'touches' in e && e.touches[0] ? e.touches[0].clientX : (e as MouseEvent).clientX
  if ('touches' in e) document.addEventListener('touchend', onUp)
  else document.addEventListener('mouseup', onUp)
}

function onMove(e: MouseEvent | TouchEvent) {
  if (!isDown) return
  const touch = 'changedTouches' in e && e.changedTouches[0] ? e.changedTouches[0] : null
  const currentX = touch ? touch.clientX : (e as MouseEvent).clientX
  const currentDirection: 'left' | 'right' = currentX < startX ? 'left' : 'right'
  let lw = currentPercent(leftRef.value)
  let rw = currentPercent(rightRef.value)
  if (currentDirection === 'right') {
    lw = Math.min(lw + 1, defaultSideWidth.value)
    if (rw > 0) rw = Math.max(rw - 1, 0)
  } else {
    rw = Math.min(rw + 1, defaultSideWidth.value)
    if (lw > 0) lw = Math.max(lw - 1, 0)
  }
  direction = currentDirection
  dragLeft.value = lw
  dragRight.value = rw
  leftRef.value?.style.setProperty('width', `${lw}%`)
  rightRef.value?.style.setProperty('width', `${rw}%`)
}

function onUp(e: MouseEvent | TouchEvent) {
  if (!isDown) {
    document.removeEventListener('mouseup', onUp)
    document.removeEventListener('touchend', onUp)
    return
  }
  isDown = false
  const touch = 'changedTouches' in e && e.changedTouches[0] ? e.changedTouches[0] : null
  const currentX = touch ? touch.clientX : (e as MouseEvent).clientX
  document.removeEventListener('mouseup', onUp)
  document.removeEventListener('touchend', onUp)
  const isMove = Math.abs(currentX - startX) > 10
  const nextLeft = isMove && direction === 'right'
  const nextRight = isMove && direction === 'left'
  dragLeft.value = null
  dragRight.value = null
  void applyWidths(nextLeft, nextRight)
}

function onDocClickUp(e: MouseEvent | TouchEvent) {
  if (!rootRef.value) return
  const target = e.target as Node | null
  if (target && !rootRef.value.contains(target) && (leftOpen.value || rightOpen.value)) {
    dragLeft.value = null
    dragRight.value = null
    void applyWidths(false, false)
  }
}

document.addEventListener('mouseup', onDocClickUp)
document.addEventListener('touchend', onDocClickUp)
onBeforeUnmount(() => {
  document.removeEventListener('mouseup', onDocClickUp)
  document.removeEventListener('touchend', onDocClickUp)
  document.removeEventListener('mouseup', onUp)
  document.removeEventListener('touchend', onUp)
})
watch(mobileUI, (isMobile) => {
  if (!isMobile) {
    dragLeft.value = null
    dragRight.value = null
    leftOpen.value = false
    rightOpen.value = false
  }
})
</script>

<template>
  <div ref="rootRef" data-slot="slider" class="vamis-slider" :class="schema.className" :style="schema.style">
    <div
      class="vamis-slider__body"
      :style="mobileUI ? undefined : { width: bodyWidthRaw }"
      @mousedown="onStart"
      @mousemove="onMove"
      @touchstart.passive="onStart"
      @touchmove.passive="onMove"
    >
      <SchemaRenderer v-for="(node, i) in body" :key="`b-${i}`" :schema="node" :data="data" />
    </div>
    <div
      v-if="left.length"
      ref="leftRef"
      class="vamis-slider__left"
      :style="mobileUI ? { width: leftWidth } : undefined"
    >
      <SchemaRenderer v-for="(node, i) in left" :key="`l-${i}`" :schema="node" :data="data" />
    </div>
    <div
      v-if="right.length"
      ref="rightRef"
      class="vamis-slider__right"
      :style="mobileUI ? { width: rightWidth } : undefined"
    >
      <SchemaRenderer v-for="(node, i) in right" :key="`r-${i}`" :schema="node" :data="data" />
    </div>
  </div>
</template>
