<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch, type CSSProperties } from 'vue'
import {
  SchemaRenderer,
  asArray,
  filterTpl,
  resolveInlineStyle,
  useEnv,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { WATERMARK_RUNTIME_LOCALES } from './Watermark.locale'
import { buildWatermarkTileDataUrl, type WatermarkTileOptions } from './watermark-tile'

const props = defineProps<{ schema: SchemaObject; data: Record<string, any> }>()
registerComponentRuntimeLocales(WATERMARK_RUNTIME_LOCALES)

const env = useEnv()
const scoped = useScoped()
const rootEl = ref<HTMLElement | null>(null)
const tileDataUrl = ref('')

/** 运行时动作覆盖项（不改写 Schema；外部 Schema 对应字段变化时自动清除对应覆盖） */
const overrides = reactive<Partial<Pick<WatermarkTileOptions, 'text' | 'rotate' | 'opacity'>>>({})
let generation = 0
const redrawTick = ref(0)

const bodyNodes = computed(() => asArray(props.schema?.body))
const fullPage = computed(() => props.schema?.fullPage === true)
const zIndex = computed(() => {
  const z = Number(props.schema?.zIndex)
  return Number.isFinite(z) ? z : 10
})

function tplText(raw: unknown): string {
  if (raw == null) return ''
  const str = String(raw)
  return str.includes('$') ? filterTpl(str, props.data) : str
}

const effectiveSpec = computed<WatermarkTileOptions>(() => {
  const s = props.schema || {}
  const hasTextOverride = overrides.text !== undefined
  const schemaContent = tplText(s.content)
  const defaultText = translateComponentRuntime(env, 'Watermark.runtime.defaultContent')
  const text = hasTextOverride ? String(overrides.text || '') : schemaContent || String(s.content || '') || defaultText
  const rotateNum = overrides.rotate !== undefined ? Number(overrides.rotate) : Number(s.rotate)
  const opacityNum = overrides.opacity !== undefined ? Number(overrides.opacity) : Number(s.opacity)
  const fontSizeVal = Number(s.fontSize)
  const safeFontSize = Number.isFinite(fontSizeVal) && fontSizeVal > 0 ? fontSizeVal : 14
  const tileWidth = Number(s.tileWidth)
  const tileHeight = Number(s.tileHeight)
  const imageWidth = Number(s.imageWidth)
  const imageHeight = Number(s.imageHeight)
  return {
    text: tplText(text),
    imageUrl: tplText(s.image),
    rotate: Number.isFinite(rotateNum) ? rotateNum : -22,
    fontSize: safeFontSize,
    color: tplText(s.color) || undefined,
    fallbackColor: '',
    opacity: Number.isFinite(opacityNum) ? opacityNum : 0.15,
    tileWidth: Number.isFinite(tileWidth) && tileWidth > 0 ? tileWidth : 200,
    tileHeight: Number.isFinite(tileHeight) && tileHeight > 0 ? tileHeight : 120,
    imageWidth: Number.isFinite(imageWidth) && imageWidth > 0 ? imageWidth : 120,
    imageHeight: Number.isFinite(imageHeight) && imageHeight > 0 ? imageHeight : 60,
  }
})

watch(
  () => props.schema?.content,
  () => {
    overrides.text = undefined
  },
)
watch(
  () => props.schema?.rotate,
  () => {
    overrides.rotate = undefined
  },
)
watch(
  () => props.schema?.opacity,
  () => {
    overrides.opacity = undefined
  },
)

async function redraw(): Promise<void> {
  const current = ++generation
  void redrawTick.value
  const root = rootEl.value
  let fallbackColor = ''
  if (root && typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    try {
      const cs = window.getComputedStyle(root)
      fallbackColor = cs.getPropertyValue('--watermark-color').trim() || cs.color
    } catch {
      fallbackColor = ''
    }
  }
  const spec = { ...effectiveSpec.value, fallbackColor }
  const url = await buildWatermarkTileDataUrl(spec)
  if (current !== generation) return
  tileDataUrl.value = url
}

watch([effectiveSpec, redrawTick, rootEl], () => {
  void redraw()
}, { immediate: true, flush: 'post' })

const layerStyle = computed<CSSProperties>(() => ({
  zIndex: zIndex.value,
  ...(tileDataUrl.value
    ? {
        backgroundImage: `url("${tileDataUrl.value}")`,
        backgroundSize: `${Math.max(60, effectiveSpec.value.tileWidth)}px ${Math.max(40, effectiveSpec.value.tileHeight)}px`,
      }
    : {}),
}))

const rootStyle = computed<CSSProperties>(() => ({
  ...resolveInlineStyle(props.schema?.style, props.data),
}))

const scopedApi = {
  get name() {
    return String(props.schema?.name || props.schema?.id || '')
  },
  get id() {
    return props.schema?.id != null ? String(props.schema.id) : undefined
  },
  doAction: (action: Record<string, any>) => {
    const type = action?.actionType
    const rawArgs = action?.args && typeof action.args === 'object' ? action.args : {}
    const args = Object.fromEntries(
      Object.entries(rawArgs).map(([k, v]) => [k, typeof v === 'string' && v.includes('$') ? filterTpl(v, props.data) : v]),
    )
    if (type === 'updateWatermark') {
      if (args.content !== undefined) overrides.text = String(args.content)
      if (args.rotate !== undefined && Number.isFinite(Number(args.rotate))) overrides.rotate = Number(args.rotate)
      if (args.opacity !== undefined && Number.isFinite(Number(args.opacity))) overrides.opacity = Number(args.opacity)
      void redraw()
    } else if (type === 'refreshWatermark') {
      redrawTick.value += 1
    }
  },
}
scoped?.register(scopedApi as never)

onBeforeUnmount(() => {
  generation += 1
  scoped?.unregister(scopedApi as never)
})
</script>

<template>
  <div ref="rootEl" class="vamis-watermark" :style="rootStyle">
    <div class="vamis-watermark__content">
      <SchemaRenderer
        v-for="(child, index) in bodyNodes"
        :key="String((child as SchemaObject).$$id || (child as SchemaObject).id || index)"
        :schema="child"
      />
    </div>
    <div
      class="vamis-watermark__layer"
      :class="{ 'is-fixed': fullPage }"
      :style="layerStyle"
      data-vamis-watermark-layer
      aria-hidden="true"
    />
  </div>
</template>
