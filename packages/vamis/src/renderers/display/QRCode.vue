<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  filterTpl,
  resolveClassName,
  resolveInlineStyle,
  useEnv,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { translateComponentRuntime } from '../../component-runtime-locale'
import { computeQrRender, type QrLogoConfig } from './qr-render'
import { readRaw } from './prop'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
const env = useEnv()
const scoped = useScoped()
const rootRef = ref<HTMLElement | null>(null)
const canvasRef = ref<HTMLCanvasElement | null>(null)
let logoDrawToken = 0

const value = computed(() => {
  const raw = readRaw(props.schema, props.data, ['value'])
  return raw == null ? '' : String(raw)
})
const size = computed(() => {
  const n = Number(props.schema.codeSize)
  return Number.isFinite(n) && n > 0 ? n : 128
})
const mode = computed(() => (props.schema.mode === 'svg' ? 'svg' : 'canvas'))
const bgColor = computed(() =>
  props.schema.backgroundColor != null && props.schema.backgroundColor !== ''
    ? String(props.schema.backgroundColor)
    : '#fff',
)
const color = computed(() =>
  props.schema.foregroundColor != null && props.schema.foregroundColor !== ''
    ? String(props.schema.foregroundColor)
    : '#000',
)
const placeholder = computed(() => (props.schema.placeholder !== undefined ? String(props.schema.placeholder) : '-'))

function isNumeric(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value)
  return typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
}

const logoConfig = computed<QrLogoConfig | undefined>(() => {
  const raw = props.schema.imageSettings
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const settings = raw as Record<string, unknown>
  if (!settings.src || typeof settings.src !== 'string') return undefined
  const src = filterTpl(settings.src, props.data)
  if (!src) return undefined
  const out: QrLogoConfig = { src }
  for (const key of ['width', 'height', 'x', 'y'] as const) {
    if (Object.prototype.hasOwnProperty.call(settings, key)) {
      out[key] = isNumeric(settings[key]) ? Number(settings[key]) : (null as any)
    }
  }
  return out
})

const qr = computed(() => {
  if (!value.value) return null
  if (value.value.length > 2953) return null
  return computeQrRender({
    value: value.value,
    config: { level: String(props.schema.level || 'L'), minVersion: 2, boostLevel: true },
    styleConfig: {
      size: size.value,
      margin: 0,
      bgColor: bgColor.value,
      color: color.value,
      eyeType: props.schema.eyeType ? String(props.schema.eyeType) : undefined,
      eyeBorderColor: props.schema.eyeBorderColor ? String(props.schema.eyeBorderColor) : undefined,
      eyeBorderSize: props.schema.eyeBorderSize ? String(props.schema.eyeBorderSize) : undefined,
      eyeInnerColor: props.schema.eyeInnerColor ? String(props.schema.eyeInnerColor) : undefined,
      pointType: props.schema.pointType ? String(props.schema.pointType) : undefined,
      pointSize: props.schema.pointSize ? String(props.schema.pointSize) : undefined,
      pointSizeRandom: props.schema.pointSizeRandom === true,
    },
    logoConfig: logoConfig.value,
  })
})

const tooLong = computed(() => value.value.length > 2953 && !qr.value)
const tooLongText = computed(() =>
  translateComponentRuntime(env, 'QRCode.tooLong', {
    data: { max: 2953 },
    fallback: '二维码值过长，请设置2953个字符以下的文本',
  }),
)
const qrClassName = computed(() => resolveClassName(props.schema.qrcodeClassName, props.data))
const rootClass = computed(() => ['vamis-qrcode', resolveClassName(props.schema.className, props.data)])
const rootStyle = computed(() => resolveInlineStyle(props.schema.style, props.data))
const eyeBorderColor = computed(() =>
  props.schema.eyeBorderColor ? String(props.schema.eyeBorderColor) : color.value,
)
const eyeInnerColor = computed(() =>
  props.schema.eyeInnerColor ? String(props.schema.eyeInnerColor) : color.value,
)

const CANVAS_BASE = 'qr-container qr-canvas'
const SVG_BASE = 'qr-container qr-svg'

function drawCanvas() {
  const canvas = canvasRef.value
  const model = qr.value
  if (!canvas || !model) return
  let ctx: CanvasRenderingContext2D | null = null
  try {
    ctx = canvas.getContext('2d')
  } catch {
    ctx = null
  }
  if (!ctx) return
  const fillPath = (d: string, fillStyle: string) => {
    ctx!.fillStyle = fillStyle
    if (typeof Path2D !== 'undefined') {
      ctx!.fill(new Path2D(d))
    } else {
      // 测试 / 无 Path2D 宿主：跳过矢量填充，不影响 DOM 结构。
    }
  }
  ctx.clearRect(0, 0, size.value, size.value)
  ctx.fillStyle = bgColor.value
  ctx.fillRect(0, 0, size.value, size.value)
  fillPath(model.path.eyeBorder, eyeBorderColor.value)
  fillPath(model.path.eyeInner, eyeInnerColor.value)
  fillPath(model.path.points, color.value)
  const logo = model.logo
  if (logo && logo.src) {
    const token = ++logoDrawToken
    const img = new Image()
    img.onload = () => {
      if (token !== logoDrawToken || !canvasRef.value) return
      const c = canvasRef.value.getContext('2d')
      if (!c) return
      c.fillStyle = bgColor.value
      c.fillRect(logo.bg.x, logo.bg.y, logo.bg.width, logo.bg.height)
      const ratio = img.width / img.height
      let w = Number(logo.width) || 0
      let h = Number(logo.height) || 0
      if (ratio > 1) h = w / ratio
      else w = h * ratio
      try {
        c.drawImage(img, Number(logo.x) + (Number(logo.width) - w) / 2, Number(logo.y) + (Number(logo.height) - h) / 2, w, h)
      } catch {
        /* ignore */
      }
    }
    img.src = logo.src
  }
}

function redraw() {
  if (mode.value !== 'canvas') return
  void nextTick(() => {
    drawCanvas()
  })
}
onMounted(redraw)
watch([qr, mode, bgColor, color, eyeBorderColor, eyeInnerColor], redraw)

function downloadBlob(blob: Blob, filename: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

const componentApi = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  getData: () => ({ value: value.value }),
  doAction: (action: Record<string, any>, ctxData?: Record<string, any>) => {
    if (action?.actionType !== 'saveAs') return
    const args = (action.args && typeof action.args === 'object' ? action.args : ctxData) as Record<string, any> | undefined
    const rawName = args?.name != null ? String(args.name) : ''
    const root = rootRef.value
    if (!root) return
    if (mode.value === 'svg') {
      const svg = root.querySelector('svg')
      if (!svg) return
      const xml = svg.outerHTML
      const blob = new Blob([xml], { type: 'image/svg+xml' })
      downloadBlob(blob, rawName || 'qr-code.svg')
    } else {
      const canvas = root.querySelector('canvas')
      if (!canvas || typeof canvas.toBlob !== 'function') return
      const filename = rawName ? rawName.replace(/\.svg$/, '.png') : 'qr-code.png'
      canvas.toBlob((blob) => {
        if (blob) downloadBlob(blob, filename)
      }, 'image/png')
    }
  },
}
scoped?.register(componentApi as never)
onBeforeUnmount(() => {
  logoDrawToken += 1
  scoped?.unregister(componentApi as never)
})
</script>

<template>
  <div ref="rootRef" data-slot="qrcode" :class="rootClass" :style="rootStyle">
    <template v-if="!value">
      <span class="vamis-qrcode__placeholder">{{ placeholder }}</span>
    </template>
    <template v-else-if="tooLong">
      <span class="text-danger">{{ tooLongText }}</span>
    </template>
    <template v-else-if="qr">
      <canvas
        v-if="mode === 'canvas'"
        ref="canvasRef"
        :class="[CANVAS_BASE, qrClassName]"
        :width="size"
        :height="size"
      ></canvas>
      <svg
        v-else
        :class="[SVG_BASE, qrClassName]"
        :width="size"
        :height="size"
        :viewBox="`0 0 ${size} ${size}`"
        :style="{ backgroundColor: bgColor }"
        xmlns="http://www.w3.org/2000/svg"
      >
        <g :fill="color">
          <path :fill="eyeBorderColor" :d="qr.path.eyeBorder" />
          <path :fill="eyeInnerColor" :d="qr.path.eyeInner" />
          <path :d="qr.path.points" />
          <template v-if="qr.logo">
            <rect
              :fill="bgColor"
              :x="qr.logo.bg.x"
              :y="qr.logo.bg.y"
              :width="qr.logo.bg.width"
              :height="qr.logo.bg.height"
            />
            <image
              :href="qr.logo.src"
              :width="qr.logo.width ?? undefined"
              :height="qr.logo.height ?? undefined"
              :x="qr.logo.x"
              :y="qr.logo.y"
            />
          </template>
        </g>
      </svg>
    </template>
  </div>
</template>
