<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  VamisIcon,
  VamisSpinnerMark,
} from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  normalizeApi,
  requestApi,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaApi,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import IconMark from '../IconMark.vue'
import { resolveVamisIcon } from '../../icon-registry'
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
const hasPreview = computed(() => typeof value.value === 'string' && value.value.length > 0)
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const readOnly = computed(() => props.schema.readOnly === true)
const embed = computed(() => props.schema.embed === true)
const open = ref(false)
const fullScreen = ref(false)
const uploading = ref(false)
const container = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const size = reactive({ width: 320, height: 160 })
let drawing = false
let currentStroke: { x: number; y: number }[] | null = null
let strokes: { x: number; y: number }[][] = []

function isMobileDevice() {
  const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|Windows Phone|Opera Mini|IEMobile|Mobile/i.test(userAgent)
}

/** 对齐 Amis Signature：移动设备且视口 < 768 的内嵌弹窗直接进入全屏布局。 */
const embedMobile = computed(() => {
  if (!embed.value) return false
  const width = typeof window !== 'undefined' ? window.innerWidth : 1024
  return isMobileDevice() && width < 768
})

function cssNumber(raw: unknown): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : 0
}

function contentWidth(el: HTMLElement | null) {
  if (!el) return 0
  let width = el.clientWidth
  if (typeof getComputedStyle === 'function') {
    const cs = getComputedStyle(el)
    width -= (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)
  }
  return Math.max(width, 0)
}

function measureSize() {
  const explicitW = cssNumber(props.schema.width)
  const explicitH = cssNumber(props.schema.height)
  if (embed.value) {
    const body = container.value
    const bodyWidth = contentWidth(body)
    const bodyHeight = body?.clientHeight || 0
    if (fullScreen.value) {
      // Amis initCanvas：fullScreen 下宽减 40、高取父容器 clientHeight（显式 width 仍优先）。
      const width = explicitW || Math.max(bodyWidth - 40, 0)
      return {
        width: Math.max(Math.round(width || 200), 200),
        height: Math.max(Math.round(bodyHeight || 160), 160),
      }
    }
    const naturalWidth = explicitW || bodyWidth || 320
    const naturalHeight = explicitH || (bodyWidth > 0 ? bodyWidth / 2 - 40 : 160)
    const maxHeight = bodyHeight > 0 ? bodyHeight - 40 : naturalHeight
    return {
      width: Math.max(Math.round(naturalWidth), 200),
      height: Math.max(Math.round(Math.min(naturalHeight, maxHeight)), 160),
    }
  }
  if (fullScreen.value) {
    const width = typeof window !== 'undefined' ? Math.max(window.innerWidth - 48, 300) : 320
    const height = typeof window !== 'undefined' ? Math.max(window.innerHeight - 140, 220) : 160
    return { width: Math.round(width), height: Math.round(height) }
  }
  const hostWidth = container.value?.clientWidth || 0
  return {
    width: Math.max(Math.round(explicitW || hostWidth || 320), 200),
    height: Math.max(Math.round(explicitH || 160), 160),
  }
}

function resolveSize() {
  const next = measureSize()
  if (next.width !== size.width) size.width = next.width
  if (next.height !== size.height) size.height = next.height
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
  const width = size.width
  const height = size.height
  if (el.width !== Math.round(width * dpr) || el.height !== Math.round(height * dpr)) {
    el.width = Math.round(width * dpr)
    el.height = Math.round(height * dpr)
  }
  el.style.width = `${width}px`
  el.style.height = `${height}px`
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
  const scaleX = rect.width ? size.width / rect.width : 1
  const scaleY = rect.height ? size.height / rect.height : 1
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

function snapshotDataUrl() {
  const el = canvas.value
  if (!el) return ''
  if (!fullScreen.value) return el.toDataURL('image/png')
  try {
    const out = document.createElement('canvas')
    const w = el.width
    const h = el.height
    out.width = h
    out.height = w
    const ctx = out.getContext('2d')
    if (!ctx) return el.toDataURL('image/png')
    ctx.rotate(-Math.PI / 2)
    ctx.drawImage(el, -w, 0, w, h)
    return out.toDataURL('image/png')
  } catch {
    return el.toDataURL('image/png')
  }
}

function dataUrlToFile(dataUrl: string) {
  const comma = dataUrl.indexOf(',')
  const header = comma >= 0 ? dataUrl.slice(0, comma) : ''
  const body = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const mime = /^data:([^;,]+)/i.exec(header)?.[1] || 'image/png'
  const binary = typeof atob === 'function' ? atob(body) : ''
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  if (typeof File !== 'undefined') {
    return new File([bytes], 'signature.png', { type: mime })
  }
  return new Blob([bytes], { type: mime })
}

/** 对齐 Amis InputSignature.handleChange：内嵌 + uploadApi 时把签名 PNG 以 form-data 的 file 字段上传，
 * 成功后按 data.value || data.url || data 回写；失败写 '' 并 env.alert。 */
async function uploadSignature(base64: string): Promise<unknown> {
  const file = dataUrlToFile(base64)
  const ctxData = { ...data.value, file } as Record<string, unknown>
  const normalized = normalizeApi(props.schema.uploadApi as SchemaApi, ctxData, 'post')
  const hasCustomData =
    normalized &&
    typeof normalized === 'object' &&
    !Array.isArray(normalized) &&
    'data' in normalized &&
    (normalized as { data?: unknown }).data != null
  const api = hasCustomData
    ? normalized
    : { ...normalized, data: { file }, dataType: 'form-data' }
  const result = await requestApi(
    api as SchemaApi,
    { env, data: ctxData, reason: 'action' },
    { defaultMethod: 'post' },
  )
  if (!result.ok || result.data == null) {
    throw new Error(String(result.payload?.msg || env.translate('File.errorRetry')))
  }
  const payload = result.data
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const rec = payload as Record<string, unknown>
    return rec.value || rec.url || payload
  }
  return payload
}

function confirm() {
  const el = canvas.value
  if (!el) return
  const base64 = snapshotDataUrl()
  if (!name.value) {
    if (embed.value) closeModal()
    return
  }
  const useUpload = embed.value && !!props.schema.uploadApi
  if (!useUpload) {
    void emitChange(base64).then(async (allowed) => {
      if (!allowed) return
      fieldApi.setValue(name.value, base64)
      if (embed.value) {
        await nextTick()
        closeModal()
      }
    })
    return
  }
  // Amis 内嵌上传：确认即关闭弹窗，预览位显示 loading，完成后回写上传结果或失败清空并提示。
  closeModal()
  uploading.value = true
  void uploadSignature(base64).then(
    async (uploaded) => {
      const allowed = await emitChange(uploaded)
      if (allowed) fieldApi.setValue(name.value, uploaded)
      uploading.value = false
    },
    (error: unknown) => {
      fieldApi.setValue(name.value, '')
      uploading.value = false
      env.alert(error instanceof Error && error.message ? error.message : env.translate('File.errorRetry'))
    },
  )
}

function resetStrokes() {
  strokes = []
  currentStroke = null
  drawing = false
}

function closeModal() {
  open.value = false
  fullScreen.value = embedMobile.value
  resetStrokes()
}

function openEmbed() {
  if (locked.value || readOnly.value) return
  resetStrokes()
  fullScreen.value = embedMobile.value
  open.value = true
  void nextTick(() => syncCanvas())
}

function syncCanvas() {
  resolveSize()
  void nextTick(() => paintCanvas())
}

function toggleFullScreen() {
  fullScreen.value = !fullScreen.value
  void nextTick(() => syncCanvas())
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
watch(
  container,
  (el, _prev, onCleanup) => {
    if (typeof ResizeObserver !== 'undefined' && el) {
      const observer = new ResizeObserver(() => {
        syncCanvas()
      })
      observer.observe(el)
      onCleanup(() => observer.disconnect())
    }
    if (el) syncCanvas()
  },
  { flush: 'post' },
)

const clearLabel = computed(() => (props.schema.clearBtnLabel ? String(props.schema.clearBtnLabel) : ''))
const undoLabel = computed(() => (props.schema.undoBtnLabel ? String(props.schema.undoBtnLabel) : ''))
const confirmLabel = computed(() => String(props.schema.confirmBtnLabel || env.translate('Signature.confirm')))
const cancelLabel = computed(() => String(props.schema.ebmedCancelLabel || env.translate('Signature.cancel')))
const embedConfirmLabel = computed(() => String(props.schema.embedConfirmLabel || env.translate('Signature.confirm')))
const embedBtnLabel = computed(() => {
  if (props.schema.embedBtnLabel) return String(props.schema.embedBtnLabel)
  return hasPreview.value ? env.translate('Signature.embedUpdateLabel') : env.translate('Signature.embedLabel')
})
const clearAriaLabel = computed(() => clearLabel.value || env.translate('Signature.clear'))
const undoAriaLabel = computed(() => undoLabel.value || env.translate('Signature.undo'))
const clearIcon = computed(() => resolveVamisIcon(props.schema.clearBtnIcon || 'close'))
const undoIcon = computed(() => resolveVamisIcon(props.schema.undoBtnIcon || 'undo-normal'))
const confirmIcon = computed(() => (props.schema.confirmBtnIcon ? resolveVamisIcon(props.schema.confirmBtnIcon) : null))
const embedConfirmIcon = computed(() =>
  props.schema.embedConfirmIcon ? resolveVamisIcon(props.schema.embedConfirmIcon) : null,
)
const cancelIcon = computed(() =>
  props.schema.ebmedCancelIcon ? resolveVamisIcon(props.schema.ebmedCancelIcon) : null,
)
const embedBtnIcon = computed(() => resolveVamisIcon(props.schema.embedBtnIcon || 'fas fa-pen'))
const fullscreenIcon = computed(() => resolveVamisIcon(fullScreen.value ? 'un-fullscreen' : 'full-screen'))

function onDialogToggle(next: boolean) {
  if (!next) closeModal()
  else open.value = true
}
</script>

<template>
  <FormItem :schema="schema">
    <div v-if="embed" class="vamis-signature vamis-signature--embed">
      <div class="vamis-signature__embed">
        <Button type="button" variant="outline" :disabled="disabled || schema.disabled === true" @click="openEmbed">
          <IconMark :icon="embedBtnIcon" img-class="vamis-signature__icon" />
          <span>{{ embedBtnLabel }}</span>
        </Button>
        <div v-if="uploading || hasPreview" class="vamis-signature__embed-preview">
          <span v-if="uploading" class="vamis-signature__spinner"><VamisSpinnerMark /></span>
          <template v-else>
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
          </template>
        </div>
      </div>
      <Dialog :open="open" @update:open="onDialogToggle">
        <DialogContent
          class="vamis-signature__dialog"
          overlay-class="vamis-signature__overlay"
          :show-close-button="false"
        >
          <DialogHeader class="sr-only">
            <DialogTitle>{{ schema.label || env.translate('Signature.confirm') }}</DialogTitle>
          </DialogHeader>
          <div ref="container" class="vamis-signature__dialog-body" :class="{ 'is-fullscreen': fullScreen }">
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
              <div class="vamis-signature__toolbar-actions">
                <div class="vamis-signature__actions-left">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    :aria-label="clearAriaLabel"
                    @click="clear"
                  >
                    <span v-if="clearLabel">{{ clearLabel }}</span>
                    <IconMark
                      :icon="clearIcon"
                      :img-class="clearLabel ? 'vamis-signature__btn-icon ms-1' : 'vamis-signature__btn-icon'"
                    />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    :aria-label="undoAriaLabel"
                    @click="undo"
                  >
                    <span v-if="undoLabel">{{ undoLabel }}</span>
                    <IconMark
                      :icon="undoIcon"
                      :img-class="undoLabel ? 'vamis-signature__btn-icon ms-1' : 'vamis-signature__btn-icon'"
                    />
                  </Button>
                  <Button
                    v-if="!embedMobile"
                    type="button"
                    variant="outline"
                    size="sm"
                    :aria-label="fullScreen ? env.translate('Dialog.reset') : env.translate('Dialog.screen')"
                    @click="toggleFullScreen"
                  >
                    <IconMark :icon="fullscreenIcon" img-class="vamis-signature__btn-icon" />
                  </Button>
                </div>
                <div v-if="fullScreen" class="vamis-signature__actions-right">
                  <Button type="button" variant="outline" size="sm" @click="closeModal">
                    {{ cancelLabel }}
                    <IconMark v-if="cancelIcon" :icon="cancelIcon" img-class="vamis-signature__btn-icon ms-1" />
                  </Button>
                  <Button type="button" size="sm" @click="confirm">
                    {{ embedConfirmLabel }}
                    <IconMark
                      v-if="embedConfirmIcon"
                      :icon="embedConfirmIcon"
                      img-class="vamis-signature__btn-icon ms-1"
                    />
                  </Button>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter v-if="!fullScreen" class="vamis-signature__dialog-footer">
            <Button type="button" variant="outline" @click="closeModal">
              {{ cancelLabel }}
              <IconMark v-if="cancelIcon" :icon="cancelIcon" img-class="vamis-signature__btn-icon ms-1" />
            </Button>
            <Button type="button" @click="confirm">
              {{ embedConfirmLabel }}
              <IconMark
                v-if="embedConfirmIcon"
                :icon="embedConfirmIcon"
                img-class="vamis-signature__btn-icon ms-1"
              />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    <div v-else ref="container" class="vamis-signature" :class="{ 'is-fullscreen': fullScreen }">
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
        <div class="vamis-signature__toolbar-actions">
          <div class="vamis-signature__actions-left">
            <Button
              type="button"
              variant="outline"
              size="sm"
              :disabled="disabled || schema.disabled === true"
              :aria-label="clearAriaLabel"
              @click="clear"
            >
              <span v-if="clearLabel">{{ clearLabel }}</span>
              <IconMark
                :icon="clearIcon"
                :img-class="clearLabel ? 'vamis-signature__btn-icon ms-1' : 'vamis-signature__btn-icon'"
              />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              :disabled="disabled || schema.disabled === true"
              :aria-label="undoAriaLabel"
              @click="undo"
            >
              <span v-if="undoLabel">{{ undoLabel }}</span>
              <IconMark
                :icon="undoIcon"
                :img-class="undoLabel ? 'vamis-signature__btn-icon ms-1' : 'vamis-signature__btn-icon'"
              />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              :aria-label="fullScreen ? env.translate('Dialog.reset') : env.translate('Dialog.screen')"
              @click="toggleFullScreen"
            >
              <IconMark :icon="fullscreenIcon" img-class="vamis-signature__btn-icon" />
            </Button>
          </div>
          <div class="vamis-signature__actions-right">
            <Button type="button" :disabled="disabled || schema.disabled === true" @click="confirm">
              {{ confirmLabel }}
              <IconMark v-if="confirmIcon" :icon="confirmIcon" img-class="vamis-signature__btn-icon ms-1" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  </FormItem>
</template>
