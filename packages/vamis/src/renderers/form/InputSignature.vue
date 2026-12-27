<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  VamisIcon,
} from '@maxid-open/vamis-ui'
import { createVamisEvent, eventEvalData, runOnEvent, useData, useEnv, useFormApi, useOverlay, useScope, useScoped, type SchemaObject } from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import { INPUT_SIGNATURE_RUNTIME_LOCALES } from './InputSignature.locale'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const env = useEnv()
registerComponentRuntimeLocales(INPUT_SIGNATURE_RUNTIME_LOCALES)
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const value = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const isDataUrl = computed(() => typeof value.value === 'string' && value.value.startsWith('data:'))
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const readOnly = computed(() => props.schema.readOnly === true)
const embed = computed(() => props.schema.embed === true)
const open = ref(false)
const fullScreen = ref(false)
const container = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const size = reactive({ width: 320, height: 160 })
let drawing = false
let currentStroke: { x: number; y: number }[] | null = null
let strokes: { x: number; y: number }[][] = []
let resizeObserver: ResizeObserver | undefined

function cssNumber(raw: unknown): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : 0
}

function resolveSize() {
  const hostWidth = container.value?.clientWidth || 0
  const width = Math.max(cssNumber(props.schema.width) || hostWidth, 200)
  const height = Math.max(cssNumber(props.schema.height) || 160, 160)
  size.width = Math.round(width)
  size.height = Math.round(height)
}

function drawStroke(ctx: CanvasRenderingContext2D, points: { x: number; y: number }[]) {
  if (!points.length) return
  ctx.beginPath()
  if (points.length === 1) {
    ctx.moveTo(points[0].x, points[0].y)
    ctx.lineTo(points[0].x + 0.01, points[0].y + 0.01)
  } else {
    ctx.moveTo(points[0].x, points[0].y)
    for (let i = 1; i < points.length - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2
      const midY = (points[i].y + points[i + 1].y) / 2
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY)
    }
    const last = points[points.length - 1]
    ctx.lineTo(last.x, last.y)
  }
  ctx.stroke()
}

function paintCanvas() {
  const el = canvas.value
  if (!el) return
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  const width = fullScreen.value ? Math.max(window.innerWidth - 40, 300) : size.width
  const height = fullScreen.value ? Math.max(window.innerHeight - 140, 220) : size.height
  if (el.width !== Math.round(width * dpr) || el.height !== Math.round(height * dpr)) {
    el.width = Math.round(width * dpr)
    el.height = Math.round(height * dpr)
    el.style.width = `${width}px`
    el.style.height = `${height}px`
  }
  const ctx = el.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = String(props.schema.bgColor || '#efefef')
  ctx.fillRect(0, 0, width, height)
  ctx.strokeStyle = String(props.schema.color || '#000')
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const stroke of strokes) drawStroke(ctx, stroke)
}

function pointOf(event: PointerEvent) {
  const el = canvas.value
  if (!el) return { x: 0, y: 0 }
  const rect = el.getBoundingClientRect()
  const logicalWidth = fullScreen.value ? Math.max(window.innerWidth - 40, 300) : size.width
  const logicalHeight = fullScreen.value ? Math.max(window.innerHeight - 140, 220) : size.height
  const scaleX = rect.width ? logicalWidth / rect.width : 1
  const scaleY = rect.height ? logicalHeight / rect.height : 1
  return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY }
}

function onPointerDown(event: PointerEvent) {
  if (locked.value || readOnly.value) return
  event.preventDefault()
  const el = canvas.value
  if (!el) return
  try {
    el.setPointerCapture(event.pointerId)
  } catch {
    // pointer capture is best-effort (programmatic events may not have an active pointer)
  }
  drawing = true
  currentStroke = [pointOf(event)]
  strokes.push(currentStroke)
  paintCanvas()
}

function onPointerMove(event: PointerEvent) {
  if (!drawing || !currentStroke) return
  event.preventDefault()
  currentStroke.push(pointOf(event))
  paintCanvas()
}

function onPointerUp(event: PointerEvent) {
  if (!drawing) return
  drawing = false
  currentStroke = null
  const el = canvas.value
  if (el) {
    try {
      el.releasePointerCapture(event.pointerId)
    } catch {
      // ignore
    }
  }
}

function clear() {
  strokes = []
  currentStroke = null
  drawing = false
  paintCanvas()
  if (name.value) fieldApi.setValue(name.value, undefined)
}

function undo() {
  if (!strokes.length) return
  strokes = strokes.slice(0, -1)
  paintCanvas()
}

async function emitChange(next: unknown) {
  const payload = { ...data.value, value: next, ...(name.value ? { [name.value]: next } : {}) }
  const event = createVamisEvent('change', payload)
  await runOnEvent(props.schema, 'change', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  return !event.prevented
}

function confirm() {
  const el = canvas.value
  if (!el) return
  const base64 = el.toDataURL('image/png')
  if (!name.value) {
    if (embed.value) open.value = false
    return
  }
  void emitChange(base64).then(async (allowed) => {
    if (!allowed) return
    fieldApi.setValue(name.value, base64)
    if (embed.value) {
      await nextTick()
      open.value = false
    }
  })
}

function openEmbed() {
  if (locked.value || readOnly.value) return
  open.value = true
  void nextTick(() => {
    syncCanvas()
  })
}

function syncCanvas() {
  resolveSize()
  nextTick(() => paintCanvas())
}

function toggleFullScreen() {
  fullScreen.value = !fullScreen.value
  nextTick(() => paintCanvas())
}

watch(
  () => [props.schema.width, props.schema.height, props.schema.bgColor, props.schema.color],
  () => syncCanvas(),
)
watch(
  () => value.value,
  (next) => {
    if (!next && strokes.length) {
      strokes = []
      paintCanvas()
    }
  },
)

onMounted(() => {
  syncCanvas()
  if (typeof ResizeObserver !== 'undefined' && container.value) {
    resizeObserver = new ResizeObserver(() => {
      if (!fullScreen.value) syncCanvas()
    })
    resizeObserver.observe(container.value)
  }
})
onBeforeUnmount(() => resizeObserver?.disconnect())

const clearLabel = computed(() => (props.schema.clearBtnLabel ? String(props.schema.clearBtnLabel) : ''))
const undoLabel = computed(() => (props.schema.undoBtnLabel ? String(props.schema.undoBtnLabel) : ''))
const confirmLabel = computed(() => String(props.schema.confirmBtnLabel || env.translate('Signature.confirm')))
const cancelLabel = computed(() => String(props.schema.ebmedCancelLabel || env.translate('Signature.cancel')))
const embedConfirmLabel = computed(() => String(props.schema.embedConfirmLabel || env.translate('Signature.confirm')))
const embedBtnLabel = computed(() => {
  if (props.schema.embedBtnLabel) return String(props.schema.embedBtnLabel)
  return isDataUrl.value ? env.translate('Signature.embedUpdateLabel') : env.translate('Signature.embedLabel')
})

function onDialogToggle(next: boolean) {
  if (!next) {
    open.value = false
    fullScreen.value = false
  }
}
</script>

<template>
  <FormItem :schema="schema">
    <div v-if="embed" class="vamis-signature vamis-signature--embed">
      <div class="vamis-signature__embed">
        <Button type="button" variant="outline" :disabled="disabled || schema.disabled === true" @click="openEmbed">
          <VamisIcon name="pencil" class="vamis-signature__icon" />
          <span>{{ embedBtnLabel }}</span>
        </Button>
        <div v-if="isDataUrl" class="vamis-signature__embed-preview">
          <img :src="String(value)" alt="" />
          <button
            v-if="!locked && !readOnly"
            type="button"
            class="vamis-signature__embed-clear"
            :aria-label="env.translate('Dialog.close')"
            @click="clear"
          >
            <VamisIcon name="close" />
          </button>
        </div>
      </div>
      <Dialog :open="open" @update:open="onDialogToggle">
        <DialogContent class="vamis-signature__dialog">
          <DialogHeader>
            <DialogTitle>{{ schema.label || env.translate('Signature.confirm') }}</DialogTitle>
          </DialogHeader>
          <div class="vamis-signature__dialog-body">
            <canvas
              ref="canvas"
              class="vamis-signature__canvas"
              @pointerdown="onPointerDown"
              @pointermove="onPointerMove"
              @pointerup="onPointerUp"
              @pointercancel="onPointerUp"
              @pointerleave="onPointerUp"
            />
            <div class="vamis-signature__toolbar">
              <Button type="button" variant="outline" size="sm" :aria-label="env.translate('Signature.clear')" @click="clear">
                <span v-if="clearLabel">{{ clearLabel }}</span>
                <VamisIcon name="close" :class="{ 'ms-1': !!clearLabel }" />
              </Button>
              <Button type="button" variant="outline" size="sm" :aria-label="env.translate('Signature.undo')" @click="undo">
                <span v-if="undoLabel">{{ undoLabel }}</span>
                <VamisIcon name="undo" :class="{ 'ms-1': !!undoLabel }" />
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" @click="open = false">{{ cancelLabel }}</Button>
            <Button type="button" @click="confirm">{{ embedConfirmLabel }}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    <div
      v-else
      ref="container"
      class="vamis-signature"
      :class="{ 'is-fullscreen': fullScreen }"
    >
      <canvas
        ref="canvas"
        class="vamis-signature__canvas"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
        @pointerleave="onPointerUp"
      />
      <div class="vamis-signature__toolbar">
        <div class="vamis-signature__actions-left">
          <Button type="button" variant="outline" size="sm" :disabled="disabled || schema.disabled === true" :aria-label="env.translate('Signature.clear')" @click="clear">
            <span v-if="clearLabel">{{ clearLabel }}</span>
            <VamisIcon name="close" :class="{ 'ms-1': !!clearLabel }" />
          </Button>
          <Button type="button" variant="outline" size="sm" :disabled="disabled || schema.disabled === true" :aria-label="env.translate('Signature.undo')" @click="undo">
            <span v-if="undoLabel">{{ undoLabel }}</span>
            <VamisIcon name="undo" :class="{ 'ms-1': !!undoLabel }" />
          </Button>
          <Button type="button" variant="outline" size="sm" :aria-label="fullScreen ? env.translate('Dialog.reset') : env.translate('Dialog.screen')" @click="toggleFullScreen">
            <VamisIcon :name="fullScreen ? 'unfullscreen' : 'fullscreen'" />
          </Button>
        </div>
        <div class="vamis-signature__actions-right">
          <Button type="button" :disabled="disabled || schema.disabled === true" @click="confirm">
            {{ confirmLabel }}
          </Button>
        </div>
      </div>
    </div>
  </FormItem>
</template>
