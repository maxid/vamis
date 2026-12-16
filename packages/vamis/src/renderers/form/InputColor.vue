<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { VamisCaret, VamisClear } from '@vamis/ui'
import {
  INPUT_COLOR_PRESETS,
  colorAllowsAlpha,
  colorFormatOf,
  formatColor,
  hsvToRgb,
  parseColor,
  rgbToHsv,
  type RgbaColor,
  type SchemaObject,
} from '@vamis/core'
import { useFieldValue } from '../../formContext'
import FormItem from '../FormItem.vue'
import VamisOverlay from '../../overlay/VamisOverlay.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const fieldApi = useFieldValue()

const format = computed(() => colorFormatOf(props.schema))
const allowCustom = computed(() => props.schema.allowCustomColor !== false)
const clearable = computed(() => props.schema.clearable !== false)
const showAlpha = computed(() => colorAllowsAlpha(format.value))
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
const hsv = ref({ h: 0, s: 1, v: 1, a: 1 })

let dragging = false
watch(stored, (value) => {
  if (dragging) return
  if (!focused.value) draft.value = value
  const parsed = resolveColor(value)
  if (!parsed) return
  const next = rgbToHsv(parsed)
  hsv.value = { h: next.h, s: next.s, v: next.v, a: parsed.a }
}, { immediate: true })

const preview = computed(() => resolveColor(stored.value || draft.value))
const previewStyle = computed(() => ({
  background: preview.value ? formatColor(preview.value, 'rgba') : undefined,
}))
const checkerboard = {
  backgroundColor: '#fff',
  backgroundImage:
    'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
  backgroundSize: '8px 8px',
  backgroundPosition: '0 0, 0 4px, 4px -4px, -4px 0',
}
const rgba = computed(() => hsvToRgb(hsv.value.h, hsv.value.s, hsv.value.v, hsv.value.a))
const alphaFade = computed(() => {
  const solid = hsvToRgb(hsv.value.h, hsv.value.s, hsv.value.v, 1)
  return `linear-gradient(to right, rgba(${solid.r}, ${solid.g}, ${solid.b}, 0), rgb(${solid.r}, ${solid.g}, ${solid.b}))`
})
const hexField = computed(() => formatColor(rgba.value, 'hex').replace('#', '').toUpperCase())
const hueStyle = computed(() => ({ backgroundColor: formatColor(hsvToRgb(hsv.value.h, 1, 1, 1), 'hex') }))
const cursorStyle = computed(() => ({
  left: `${hsv.value.s * 100}%`,
  top: `${(1 - hsv.value.v) * 100}%`,
}))

function write(next: string) {
  draft.value = next
  if (fieldName.value) fieldApi.setValue(fieldName.value, next)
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
  write(parsed ? formatColor(parsed, format.value) : color)
}

function paintHsv() {
  write(formatColor(hsvToRgb(hsv.value.h, hsv.value.s, hsv.value.v, hsv.value.a), format.value))
}

let dragFrame = 0
let dragUpdate: (() => void) | null = null

function queueDrag(update: () => void) {
  dragging = true
  dragUpdate = update
  if (dragFrame) return
  dragFrame = requestAnimationFrame(() => {
    dragFrame = 0
    dragUpdate?.()
    dragUpdate = null
    draft.value = formatColor(hsvToRgb(hsv.value.h, hsv.value.s, hsv.value.v, hsv.value.a), format.value)
  })
}

function endDrag() {
  if (dragFrame) cancelAnimationFrame(dragFrame)
  dragFrame = 0
  dragUpdate?.()
  dragUpdate = null
  paintHsv()
  dragging = false
}

onBeforeUnmount(() => {
  if (dragFrame) cancelAnimationFrame(dragFrame)
})

function onHex(raw: string) {
  const parsed = parseColor(`#${raw.replace('#', '')}`)
  if (!parsed) return
  const next = rgbToHsv(parsed)
  hsv.value = { h: next.h, s: next.s, v: next.v, a: hsv.value.a }
  paintHsv()
}

function onChannel(channel: 'r' | 'g' | 'b' | 'a', raw: string) {
  const next = { ...rgba.value }
  const n = Number(raw)
  if (!Number.isFinite(n)) return
  if (channel === 'a') next.a = clamp01(n > 1 ? n / 100 : n)
  else next[channel] = Math.max(0, Math.min(255, n))
  const hsvNext = rgbToHsv(next)
  hsv.value = { h: hsvNext.h, s: hsvNext.s, v: hsvNext.v, a: next.a }
  paintHsv()
}

function onHue(event: PointerEvent) {
  trackPointer(event, (ev, rect) => {
    hsv.value = { ...hsv.value, h: clamp01((ev.clientX - rect.left) / rect.width) * 360 }
  })
}

function onAlpha(event: PointerEvent) {
  trackPointer(event, (ev, rect) => {
    hsv.value = { ...hsv.value, a: clamp01((ev.clientX - rect.left) / rect.width) }
  })
}

function onSv(event: PointerEvent) {
  trackPointer(event, (ev, rect) => {
    hsv.value = {
      ...hsv.value,
      s: clamp01((ev.clientX - rect.left) / rect.width),
      v: 1 - clamp01((ev.clientY - rect.top) / rect.height),
    }
  })
}

function trackPointer(event: PointerEvent, apply: (ev: PointerEvent, rect: DOMRect) => void) {
  const el = event.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  el.setPointerCapture?.(event.pointerId)
  const move = (ev: PointerEvent) => queueDrag(() => apply(ev, rect))
  const up = (ev: PointerEvent) => {
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    queueDrag(() => apply(ev, rect))
    endDrag()
  }
  move(event)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
}

function clearValue() {
  write(props.schema.resetValue != null ? String(props.schema.resetValue) : '')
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
      <button type="button" class="vamis-color-picker__preview" :disabled="disabled" @click="open = !open">
        <i class="vamis-color-picker__swatch" :class="{ 'is-empty': !preview }" :style="preview ? previewStyle : undefined" />
      </button>
      <input
        class="vamis-color-picker__input"
        type="text"
        autocomplete="off"
        :value="draft"
        :placeholder="schema.placeholder != null ? String(schema.placeholder) : '请选择颜色'"
        :disabled="disabled"
        :readonly="!allowCustom"
        @input="onDraft"
        @focus="focused = true; open = true"
        @blur="onBlur"
        @click="open = true"
      />
      <button
        v-if="clearable && stored && !disabled"
        type="button"
        class="vamis-select__clear"
        aria-label="清除"
        @click.stop="clearValue"
      >
        <VamisClear />
      </button>
      <span class="vamis-color-picker__arrow" @click="open = !open">
        <VamisCaret :open="open" />
      </span>
      <VamisOverlay :show="open && !disabled" :target="rootEl" layer-class="vamis-color-popover" @outside="open = false">
        <div v-if="allowCustom" class="vamis-color-plane" :style="hueStyle" @pointerdown.prevent="onSv">
          <i class="vamis-color-plane__white" style="background-image: linear-gradient(to right, #fff, transparent)" />
          <i class="vamis-color-plane__black" style="background-image: linear-gradient(to top, #000, transparent)" />
          <i class="vamis-color-plane__cursor" :style="cursorStyle" />
        </div>
        <div v-if="allowCustom" class="vamis-color-controls">
          <i class="vamis-color-controls__chip" :style="checkerboard">
            <i :style="{ background: formatColor(rgba, 'rgba') }" />
          </i>
          <div class="vamis-color-controls__sliders">
            <div
              class="vamis-color-hue"
              style="background-image: linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)"
              @pointerdown.prevent="onHue"
            >
              <i class="vamis-color-thumb" :style="{ left: `${(hsv.h / 360) * 100}%` }" />
            </div>
            <div v-if="showAlpha" class="vamis-color-alpha" :style="checkerboard" @pointerdown.prevent="onAlpha">
              <i class="vamis-color-alpha__fade" :style="{ backgroundImage: alphaFade }" />
              <i class="vamis-color-thumb" :style="{ left: `${hsv.a * 100}%` }" />
            </div>
          </div>
        </div>
        <div v-if="allowCustom" class="vamis-color-fields">
          <label>
            <input :value="hexField" maxlength="6" @change="onHex(($event.target as HTMLInputElement).value)" />
            <span>Hex</span>
          </label>
          <label>
            <input :value="rgba.r" @change="onChannel('r', ($event.target as HTMLInputElement).value)" />
            <span>R</span>
          </label>
          <label>
            <input :value="rgba.g" @change="onChannel('g', ($event.target as HTMLInputElement).value)" />
            <span>G</span>
          </label>
          <label>
            <input :value="rgba.b" @change="onChannel('b', ($event.target as HTMLInputElement).value)" />
            <span>B</span>
          </label>
          <label v-if="showAlpha">
            <input :value="Math.round(rgba.a * 100)" @change="onChannel('a', ($event.target as HTMLInputElement).value)" />
            <span>A</span>
          </label>
        </div>
        <div v-if="presets.length" class="vamis-color-presets">
          <button
            v-for="item in presets"
            :key="item.color + item.title"
            type="button"
            class="vamis-color-presets__item"
            :style="{ background: item.color }"
            :data-tooltip="item.title"
            data-position="top"
            @click="pickPreset(item.color)"
          />
        </div>
      </VamisOverlay>
    </div>
  </FormItem>
</template>
