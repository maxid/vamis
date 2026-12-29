<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { VamisCaret, VamisClear } from '@maxid-open/vamis-ui'
import {
  INPUT_COLOR_PRESETS,
  colorFormatOf,
  formatColor,
  hsvToRgb,
  overlayContainerFrom,
  overlayIsMobile,
  parseColor,
  useEnv,
  type RgbaColor,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { useFieldValue } from '../../formContext'
import { INPUT_COLOR_RUNTIME_LOCALES } from './InputColor.locale'
import FormItem from '../FormItem.vue'
import VamisOverlay from '../../overlay/VamisOverlay.vue'
import VamisPopUp from '../../overlay/VamisPopUp.vue'
import ColorSketch from './ColorSketch.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const env = useEnv()
registerComponentRuntimeLocales(INPUT_COLOR_RUNTIME_LOCALES)
const fieldApi = useFieldValue(() => props.schema)

/** 与 core `rgbToHsv` 相同，但不取整 hue：避免色值往返产生 ±1 的 RGB 偏差（react-color 保留浮点 hsv）。 */
function rgbToHsvExact(color: RgbaColor) {
  const r = color.r / 255
  const g = color.g / 255
  const b = color.b / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max ? d / max : 0, v: max }
}

const format = computed(() => colorFormatOf(props.schema))
const allowCustom = computed(() => props.schema.allowCustomColor !== false)
const clearable = computed(() => props.schema.clearable !== false)
const defaultPlaceholder = computed(() => translateComponentRuntime(env, 'InputColor.runtime.placeholder', { fallback: '请选择颜色' }))
const clearAriaLabel = computed(() => translateComponentRuntime(env, 'InputText.runtime.clear', { fallback: '清除' }))
/** Amis SketchPicker `disableAlpha={!!~['rgb','hex'].indexOf(format)}`。 */
const showAlpha = computed(() => format.value !== 'rgb' && format.value !== 'hex')
const isMobile = computed(() => overlayIsMobile(props.schema, env))
const overlayContainer = computed(() => overlayContainerFrom(props.schema, env))
const fieldName = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const stored = computed(() => {
  const raw = fieldName.value ? fieldApi.getValue(fieldName.value) : props.schema.value
  return raw == null ? '' : String(raw)
})
const presets = computed(() => {
  const raw = props.schema.presetColors
  if (raw == null) return INPUT_COLOR_PRESETS.map((color) => ({ color, title: color }))
  if (!Array.isArray(raw)) return []
  return raw.flatMap((item) => {
    if (typeof item === 'string') return [{ color: item, title: item }]
    if (item && typeof item === 'object' && 'color' in item) {
      const color = String((item as { color?: unknown }).color ?? '')
      const title = String((item as { title?: unknown }).title ?? color)
      return color ? [{ color, title }] : []
    }
    return []
  })
})

const open = ref(false)
const focused = ref(false)
const draft = ref(stored.value)
const rootEl = ref<HTMLElement | null>(null)
const hsv = ref({ h: 0, s: 0, v: 0, a: 1 })
const mobileSnapshot = ref<{ draft: string; hsv: { h: number; s: number; v: number; a: number } } | null>(null)

watch(stored, (value) => {
  if (!focused.value) draft.value = value
  const parsed = resolveColor(value)
  if (parsed) {
    const next = rgbToHsvExact(parsed)
    hsv.value = { h: next.h, s: next.s, v: next.v, a: parsed.a }
  } else if (!open.value) {
    hsv.value = { h: 0, s: 0, v: 0, a: 1 }
  }
}, { immediate: true })

const preview = computed(() => resolveColor(stored.value || draft.value))
const previewStyle = computed(() => ({
  background: preview.value ? formatColor(preview.value, 'rgba') : 'rgb(204, 204, 204)',
}))
const rgba = computed(() => hsvToRgb(hsv.value.h, hsv.value.s, hsv.value.v, hsv.value.a))
const hexField = computed(() => formatColor(rgba.value, 'hex').replace('#', '').toUpperCase())

function write(next: string) {
  draft.value = next
  if (fieldName.value && !isMobile.value) fieldApi.setValue(fieldName.value, next)
}

function commitMobile() {
  if (fieldName.value) fieldApi.setValue(fieldName.value, draft.value)
  open.value = false
}

function cancelMobile() {
  if (mobileSnapshot.value) {
    draft.value = mobileSnapshot.value.draft
    hsv.value = { ...mobileSnapshot.value.hsv }
  }
  open.value = false
}

function startOpen() {
  if (props.disabled) return
  if (!open.value) {
    mobileSnapshot.value = { draft: draft.value, hsv: { ...hsv.value } }
  }
  open.value = true
}

function resolveColor(input: string): RgbaColor | null {
  return parseColor(input) ?? namedColor(input)
}

function namedColor(input: string): RgbaColor | null {
  if (!input || typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const probe = 'rgb(1, 2, 3)'
  ctx.fillStyle = probe
  ctx.fillStyle = input
  if (ctx.fillStyle === probe) return null
  return parseColor(String(ctx.fillStyle))
}

function onDraft(event: Event) {
  const next = (event.target as HTMLInputElement).value
  draft.value = next
  if (!allowCustom.value) return
  if (next === '' || resolveColor(next)) write(next)
}

function onBlur() {
  focused.value = false
  draft.value = stored.value
}

function pickPreset(color: string) {
  const parsed = resolveColor(color)
  if (parsed) {
    const nextHsv = rgbToHsvExact(parsed)
    hsv.value = { h: nextHsv.h, s: nextHsv.s, v: nextHsv.v, a: parsed.a }
  }
  write(parsed ? formatColor(parsed, format.value) : color)
}

function paintHsv() {
  write(formatColor(hsvToRgb(hsv.value.h, hsv.value.s, hsv.value.v, hsv.value.a), format.value))
}

function onHex(raw: string) {
  const parsed = parseColor(`#${raw.replace('#', '')}`)
  if (!parsed) return
  const next = rgbToHsvExact(parsed)
  hsv.value = { h: next.h, s: next.s, v: next.v, a: hsv.value.a }
  paintHsv()
}

function onChannel(channel: 'r' | 'g' | 'b' | 'a', raw: string) {
  const next = { ...rgba.value }
  const n = Number(raw)
  if (!Number.isFinite(n)) return
  if (channel === 'a') next.a = clamp01(n > 1 ? n / 100 : n)
  else next[channel] = Math.max(0, Math.min(255, n))
  const hsvNext = rgbToHsvExact(next)
  hsv.value = { h: hsvNext.h, s: hsvNext.s, v: hsvNext.v, a: next.a }
  paintHsv()
}

function applySv(s: number, v: number) {
  hsv.value = { ...hsv.value, s: clamp01(s), v: clamp01(v) }
  paintHsv()
}

function applyHue(h: number) {
  hsv.value = { ...hsv.value, h: h % 360 }
  paintHsv()
}

function applyAlpha(a: number) {
  hsv.value = { ...hsv.value, a: clamp01(a) }
  paintHsv()
}

function clearValue() {
  const next = props.schema.resetValue != null ? String(props.schema.resetValue) : ''
  mobileSnapshot.value = null
  draft.value = next
  if (fieldName.value) fieldApi.setValue(fieldName.value, next)
  open.value = false
}

function clamp01(n: number) {
  return Math.max(0, Math.min(1, n))
}
</script>

<template>
  <FormItem :schema="schema">
    <div
      ref="rootEl"
      class="vamis-color-picker"
      :class="{ 'is-open': open, 'is-focused': focused, 'is-disabled': disabled }"
    >
      <button type="button" class="vamis-color-picker__preview" :disabled="disabled" @click="open ? (open = false) : startOpen()">
        <i class="vamis-color-picker__swatch" :style="previewStyle" />
      </button>
      <input
        class="vamis-color-picker__input"
        type="text"
        size="10"
        autocomplete="off"
        :value="draft"
        :placeholder="schema.placeholder != null ? String(schema.placeholder) : defaultPlaceholder"
        :disabled="disabled"
        :readonly="!allowCustom || isMobile"
        @input="onDraft"
        @focus="focused = true; startOpen()"
        @blur="onBlur"
        @click="startOpen()"
      />
      <button
        v-if="clearable && stored && !disabled"
        type="button"
        class="vamis-select__clear"
        :aria-label="clearAriaLabel"
        @click.stop="clearValue"
      >
        <VamisClear />
      </button>
      <span class="vamis-color-picker__arrow" @click="open ? (open = false) : startOpen()">
        <VamisCaret :open="open" />
      </span>
      <VamisOverlay
        v-if="!isMobile"
        :show="open && !disabled"
        :target="rootEl"
        layer-class="vamis-color-popover vamis-overlay--popover"
        @outside="open = false"
      >
        <ColorSketch
          :hsv="hsv"
          :rgba="rgba"
          :hex-field="hexField"
          :allow-custom="allowCustom"
          :show-alpha="showAlpha"
          :presets="presets"
          @sv="applySv"
          @hue="applyHue"
          @alpha="applyAlpha"
          @hex="onHex"
          @channel="onChannel"
          @preset="pickPreset"
        />
      </VamisOverlay>
      <VamisPopUp
        v-if="isMobile"
        :show="open && !disabled"
        :container="overlayContainer"
        :height="500"
        panel-class-name="vamis-color-picker-popup"
        @cancel="cancelMobile"
        @confirm="commitMobile"
      >
        <ColorSketch
          :hsv="hsv"
          :rgba="rgba"
          :hex-field="hexField"
          :allow-custom="allowCustom"
          :show-alpha="showAlpha"
          :presets="presets"
          @sv="applySv"
          @hue="applyHue"
          @alpha="applyAlpha"
          @hex="onHex"
          @channel="onChannel"
          @preset="pickPreset"
        />
      </VamisPopUp>
    </div>
  </FormItem>
</template>
