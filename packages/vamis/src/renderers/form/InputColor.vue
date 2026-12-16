<script setup lang="ts">
import { computed, ref, watch } from 'vue'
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

watch(stored, (value) => {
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

function onSv(event: PointerEvent) {
  const el = event.currentTarget as HTMLElement
  const move = (ev: PointerEvent) => {
    const rect = el.getBoundingClientRect()
    hsv.value = {
      ...hsv.value,
      s: clamp01((ev.clientX - rect.left) / rect.width),
      v: 1 - clamp01((ev.clientY - rect.top) / rect.height),
    }
    paintHsv()
  }
  move(event)
  const up = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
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
      <button type="button" class="vamis-color-picker__arrow" :disabled="disabled" aria-label="打开色盘" @click="open = !open">
        <VamisCaret />
      </button>
      <VamisOverlay :show="open && !disabled" :target="rootEl" layer-class="vamis-color-popover" @outside="open = false">
        <div v-if="allowCustom" class="vamis-color-plane" :style="hueStyle" @pointerdown.prevent="onSv">
          <i class="vamis-color-plane__white" style="background-image: linear-gradient(to right, #fff, transparent)" />
          <i class="vamis-color-plane__black" style="background-image: linear-gradient(to top, #000, transparent)" />
          <i class="vamis-color-plane__cursor" :style="cursorStyle" />
        </div>
        <label v-if="allowCustom" class="vamis-color-slider">
          <input v-model.number="hsv.h" type="range" min="0" max="360" @input="paintHsv" />
        </label>
        <label v-if="allowCustom && showAlpha" class="vamis-color-slider">
          <input v-model.number="hsv.a" type="range" min="0" max="1" step="0.01" @input="paintHsv" />
        </label>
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
