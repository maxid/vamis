<script setup lang="ts">
import { computed } from 'vue'
import type { RgbaColor } from '@maxid-open/vamis-core'

const props = defineProps<{
  hsv: { h: number; s: number; v: number; a: number }
  rgba: RgbaColor
  hexField: string
  allowCustom: boolean
  showAlpha: boolean
  presets: Array<{ color: string; title: string }>
}>()

const emit = defineEmits<{
  sv: [s: number, v: number]
  hue: [h: number]
  alpha: [a: number]
  hex: [value: string]
  channel: [channel: 'r' | 'g' | 'b' | 'a', value: string]
  preset: [color: string]
}>()

const CHECKER_DATA_URL = 'url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAPUlEQVR4AeySywkAMAhDH52h+0/YIRoH8IMnD0JyCgSe5gA3sWJfVuCnhWQLYMYNnr4VOdzJDAQR9LUI8AEAAP//ViLpiAAAAAZJREFUAwBk7gjBheCOvgAAAABJRU5ErkJggg==) center left'

const hueBackground = computed(() => `hsl(${props.hsv.h}, 100%, 50%)`)
const alphaGradient = computed(() =>
  `linear-gradient(to right, rgba(${props.rgba.r},${props.rgba.g},${props.rgba.b}, 0) 0%, rgba(${props.rgba.r},${props.rgba.g},${props.rgba.b}, 1) 100%)`
)
const activeColor = computed(() =>
  `rgba(${props.rgba.r},${props.rgba.g},${props.rgba.b},${props.rgba.a})`
)
const cursorStyle = computed(() => ({
  top: `${-(props.hsv.v * 100) + 100}%`,
  left: `${props.hsv.s * 100}%`,
}))
const huePointerStyle = computed(() => ({
  left: `${(props.hsv.h * 100) / 360}%`,
}))
const alphaPointerStyle = computed(() => ({
  left: `${props.rgba.a * 100}%`,
}))
const checkerStyle = computed(() => ({
  background: CHECKER_DATA_URL,
}))

function track(target: HTMLElement, event: PointerEvent, apply: (x: number, y: number) => void) {
  const rect = target.getBoundingClientRect()
  const run = (ev: PointerEvent) => {
    apply(
      Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height)),
    )
  }
  target.setPointerCapture?.(event.pointerId)
  const up = (ev: PointerEvent) => {
    run(ev)
    target.removeEventListener('pointermove', run)
    target.removeEventListener('pointerup', up)
  }
  run(event)
  target.addEventListener('pointermove', run)
  target.addEventListener('pointerup', up)
}

function onSv(event: PointerEvent) {
  track(event.currentTarget as HTMLElement, event, (x, y) => emit('sv', x, 1 - y))
}

function onHue(event: PointerEvent) {
  track(event.currentTarget as HTMLElement, event, (x) => emit('hue', x * 360))
}

function onAlpha(event: PointerEvent) {
  track(event.currentTarget as HTMLElement, event, (x) => emit('alpha', x))
}

function onHex(event: Event) {
  emit('hex', (event.target as HTMLInputElement).value)
}

function onChannel(channel: 'r' | 'g' | 'b' | 'a', event: Event) {
  emit('channel', channel, (event.target as HTMLInputElement).value)
}
</script>

<template>
  <div class="vamis-color-sketch sketch-picker">
    <div v-if="allowCustom" class="vamis-sketch-plane">
      <div class="vamis-sketch-plane-hue" :style="{ background: hueBackground }">
        <div class="vamis-sketch-saturation" @pointerdown.prevent="onSv">
          <div class="vamis-sketch-saturation-black">
            <div class="vamis-sketch-sv-pointer" :style="cursorStyle">
              <div class="vamis-sketch-sv-circle" />
            </div>
          </div>
        </div>
      </div>
    </div>
    <div v-if="allowCustom" class="flexbox-fix vamis-sketch-controls">
      <div class="vamis-sketch-sliders">
        <div class="vamis-sketch-hue-track">
          <div class="hue-horizontal vamis-sketch-hue" @pointerdown.prevent="onHue">
            <div class="vamis-sketch-pointer" :style="huePointerStyle">
              <div class="vamis-sketch-slider-hue" />
            </div>
          </div>
        </div>
        <div v-if="showAlpha" class="vamis-sketch-alpha vamis-color-alpha">
          <div class="vamis-sketch-checker" :style="checkerStyle" />
          <div class="vamis-sketch-alpha-fade vamis-color-alpha__fade" :style="{ background: alphaGradient }" />
          <div class="vamis-sketch-alpha-inner" @pointerdown.prevent="onAlpha">
            <div class="vamis-sketch-pointer" :style="alphaPointerStyle">
              <div class="vamis-sketch-slider-alpha" />
            </div>
          </div>
        </div>
      </div>
      <div class="vamis-sketch-color" :class="{ 'is-alpha': showAlpha }">
        <div class="vamis-sketch-checker" :style="checkerStyle" />
        <div class="vamis-sketch-active-color" :style="{ background: activeColor }" />
      </div>
    </div>
    <div v-if="allowCustom" class="flexbox-fix vamis-sketch-fields">
      <div class="vamis-sketch-field is-hex">
        <div class="vamis-sketch-field-wrap">
          <input :value="hexField" spellcheck="false" @input="onHex">
          <label>hex</label>
        </div>
      </div>
      <div class="vamis-sketch-field">
        <div class="vamis-sketch-field-wrap">
          <input :value="rgba.r" spellcheck="false" @input="onChannel('r', $event)">
          <label>r</label>
        </div>
      </div>
      <div class="vamis-sketch-field">
        <div class="vamis-sketch-field-wrap">
          <input :value="rgba.g" spellcheck="false" @input="onChannel('g', $event)">
          <label>g</label>
        </div>
      </div>
      <div class="vamis-sketch-field">
        <div class="vamis-sketch-field-wrap">
          <input :value="rgba.b" spellcheck="false" @input="onChannel('b', $event)">
          <label>b</label>
        </div>
      </div>
      <div v-if="showAlpha" class="vamis-sketch-field">
        <div class="vamis-sketch-field-wrap">
          <input :value="Math.round(rgba.a * 100)" spellcheck="false" @input="onChannel('a', $event)">
          <label>a</label>
        </div>
      </div>
    </div>
    <div v-if="presets.length" class="flexbox-fix vamis-color-presets">
      <div v-for="item in presets" :key="item.color + item.title" class="vamis-color-preset-wrap">
        <div
          :title="item.title"
          class="vamis-color-presets__item"
          tabindex="0"
          role="button"
          :style="{ background: item.color }"
          @click="emit('preset', item.color)"
          @keydown.enter="emit('preset', item.color)"
        />
      </div>
    </div>
  </div>
</template>
