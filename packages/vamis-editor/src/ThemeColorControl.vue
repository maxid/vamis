<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  SchemaRenderer,
  provideData,
  provideValueHost,
  useData,
  useValueHost,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'
import {
  Button,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  useModalPortalTarget,
} from '@maxid-open/vamis-ui'
import { readThemeFieldValue, writeThemeFieldValue } from './theme-css-keys'
import { themeInlineSelectSchema } from './theme-base-builder'
import { provideEditorPanelEnv, useEditorTranslate } from './editor-i18n'
import {
  THEME_COLOR_GROUPS,
  localizeThemeColorGroups,
  themeColorTriggerLabel,
} from './theme-color-tokens'
import {
  filterThemeTokens,
  formatColorWrite,
  formatGradientValue,
  formatImageBackground,
  hsvToRgb,
  localizeImageModeOptions,
  localizeImagePositionOptions,
  parseCssColor,
  parseGradientValue,
  parseImageBackground,
  presetColorTotal,
  readPresetColors,
  recordPresetColor,
  removePresetColor,
  rgbToHsv,
  swatchPreviewStyle,
  themeTokenSwatchBackground,
  type GradientModel,
  type PresetColorStore,
  type RgbColor,
} from './theme-color'
import type { ThemeColorGroup } from './theme-color-tokens'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const data = useData()
const host = useValueHost()
const outerHost = host
const modalPortal = useModalPortalTarget()

type TabKey = 'theme' | 'custom' | 'gradient' | 'image'
const TAB_LABEL_KEYS: Record<TabKey, string> = {
  theme: 'Editor.themeColor.tabTheme',
  custom: 'Editor.themeColor.tabCustom',
  gradient: 'Editor.themeColor.tabGradient',
  image: 'Editor.themeColor.tabImage',
}
const TAB_KEYS: TabKey[] = ['theme', 'custom', 'gradient', 'image']

provideEditorPanelEnv()
const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)

const triggerRef = ref<HTMLElement | null>(null)
const popupRef = ref<HTMLElement | null>(null)
const open = ref(false)
const activeTab = ref<TabKey>('theme')
const searchKeyword = ref('')
const popupPos = ref<{ left: number; top: number }>({ left: 0, top: 0 })
const presetStore = ref<PresetColorStore>(readPresetColors())
const presetEditing = ref(false)

const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const fieldName = computed(() => String(props.schema.name || ''))
const isInline = computed(() => props.schema.label === false || props.schema.inline === true)
const rowLabel = computed(() => (props.schema.label === false ? '' : String(props.schema.label || t('Editor.theme.colorLabel'))))
const placeholder = computed(() => (props.schema.placeholder !== undefined ? String(props.schema.placeholder) : t('Editor.themeColor.placeholder')))
const value = computed<unknown>(() =>
  fieldName.value ? readThemeFieldValue(data.value, fieldName.value) : undefined,
)
const hasValue = computed(() => typeof value.value === 'string' && value.value.length > 0)
const triggerText = computed(() => themeColorTriggerLabel(value.value, placeholder.value, translator.value))
const swatchStyle = computed(() => swatchPreviewStyle(value.value))

const visibleTabs = computed(() =>
  TAB_KEYS.filter((key) => key !== 'gradient' || props.schema.needGradient !== false)
    .filter((key) => key !== 'image' || props.schema.needImage !== false)
    .map((key) => ({ key, label: t(TAB_LABEL_KEYS[key]) })),
)

const portalTarget = computed<HTMLElement | null>(() => {
  const ownerDoc = triggerRef.value?.ownerDocument || (typeof document !== 'undefined' ? document : null)
  if (!ownerDoc) return null
  const target = modalPortal.value
  if (target && typeof target === 'object' && (target as Node).nodeType === 1) {
    const el = target as HTMLElement
    if (el.ownerDocument === ownerDoc) return el
  }
  if (typeof target === 'string' && target) {
    const found = ownerDoc.querySelector<HTMLElement>(target)
    if (found) return found
  }
  return ownerDoc.body
})

const filteredGroups = computed<ThemeColorGroup[]>(() =>
  filterThemeTokens(localizeThemeColorGroups(THEME_COLOR_GROUPS, translator.value), searchKeyword.value),
)

const DEFAULT_RGB: RgbColor = { r: 36, g: 104, b: 242, a: 1 }
const customColor = ref<RgbColor>({ ...DEFAULT_RGB })
const hexInput = ref('2468F2')
const hueInput = ref(221)

function toHexBody(color: RgbColor): string {
  return [color.r, color.g, color.b]
    .map((n) => Math.round(n).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

function syncCustomInputs() {
  const parsed = parseCssColor(value.value) || { ...DEFAULT_RGB }
  customColor.value = { ...parsed }
  hexInput.value = toHexBody(parsed)
  hueInput.value = rgbToHsv(parsed).h
}

const pureHueColor = computed(() => {
  const rgb = hsvToRgb(hueInput.value, 1, 1)
  return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`
})

function commitCustomColor(next: RgbColor) {
  customColor.value = { ...next }
  hexInput.value = toHexBody(next)
  applyColor(formatColorWrite(next), true)
}

function onHexInput(raw: string) {
  hexInput.value = raw
  const body = raw.trim().replace(/^#/, '')
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(body)) return
  const parsed = parseCssColor(`#${body}`)
  if (parsed) commitCustomColor(parsed)
}

function onChannelInput(channel: 'r' | 'g' | 'b' | 'a', raw: string | number) {
  const num = Number(raw)
  if (!Number.isFinite(num)) return
  const next = { ...customColor.value }
  if (channel === 'a') {
    next.a = Math.max(0, Math.min(100, num)) / 100
  } else {
    next[channel] = Math.max(0, Math.min(255, Math.round(num)))
  }
  commitCustomColor(next)
}

function pickSaturation(event: MouseEvent) {
  const el = event.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const s = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
  const v = Math.max(0, Math.min(1, 1 - (event.clientY - rect.top) / rect.height))
  const next = hsvToRgb(hueInput.value, s, v, customColor.value.a)
  commitCustomColor(next)
}

function onHueChange(raw: string | number) {
  hueInput.value = Number(raw) || 0
  const hsv = rgbToHsv(customColor.value)
  commitCustomColor(hsvToRgb(hueInput.value, hsv.s || 1, hsv.v || 1, customColor.value.a))
}

function onAlphaSlider(raw: string | number) {
  onChannelInput('a', Number(raw))
}

const gradientModel = ref<GradientModel>(parseGradientValue(undefined))

function syncGradientDraft() {
  gradientModel.value = parseGradientValue(value.value)
}

function emitGradient() {
  const next = formatGradientValue(gradientModel.value)
  applyColor(next, true)
}

function onGradientAngle(raw: string | number) {
  const angle = Number(raw)
  if (!Number.isFinite(angle)) return
  gradientModel.value = { ...gradientModel.value, angle }
  emitGradient()
}

function onStopColor(index: number, color: string) {
  if (!color.trim()) return
  const stops = gradientModel.value.stops.map((stop, i) =>
    i === index ? { ...stop, color: color.trim() } : { ...stop },
  )
  gradientModel.value = { ...gradientModel.value, stops }
  emitGradient()
}

function onStopPosition(index: number, raw: string | number) {
  const position = Math.max(0, Math.min(100, Number(raw)))
  if (!Number.isFinite(position)) return
  const stops = gradientModel.value.stops.map((stop, i) =>
    i === index ? { ...stop, position } : { ...stop },
  )
  gradientModel.value = { ...gradientModel.value, stops }
  emitGradient()
}

function addGradientStop() {
  const stops = gradientModel.value.stops.map((s) => ({ ...s }))
  const last = stops[stops.length - 1]
  stops.push({
    color: last?.color || '#2468f2',
    position: last ? Math.max(0, Math.min(100, last.position === 100 ? 50 : last.position + 10)) : 50,
  })
  gradientModel.value = { ...gradientModel.value, stops }
  emitGradient()
}

function removeGradientStop(index: number) {
  if (gradientModel.value.stops.length <= 2) return
  const stops = gradientModel.value.stops.filter((_, i) => i !== index)
  gradientModel.value = { ...gradientModel.value, stops }
  emitGradient()
}

const imageUrl = ref('')
const imagePosition = ref('center center')
const imageMode = ref('100% 100% no-repeat')

function syncImageDraft() {
  const parsed = parseImageBackground(value.value)
  imageUrl.value = parsed.url
  imagePosition.value = parsed.position
  imageMode.value = parsed.mode
}

function emitImage() {
  const url = imageUrl.value.trim()
  if (!url) {
    applyColor(undefined, false)
    return
  }
  applyColor(formatImageBackground(url, imagePosition.value, imageMode.value), false)
}

function switchTab(tab: TabKey) {
  activeTab.value = tab
  if (tab === 'gradient') syncGradientDraft()
  if (tab === 'image') syncImageDraft()
  if (tab === 'custom') syncCustomInputs()
  if (open.value) void nextTick(positionPopup)
}

function applyColor(next: string | undefined, record = true) {
  if (locked.value || !fieldName.value) return
  writeThemeFieldValue(host, data.value, fieldName.value, next)
  if (record && next) {
    presetStore.value = recordPresetColor(presetStore.value, next).store
  }
}

function onThemeTokenClick(token: { value: string; clear?: boolean }) {
  if (token.clear) {
    applyColor(undefined, false)
  } else {
    applyColor(token.value, true)
  }
  void nextTick(positionPopup)
}

function clearColor(event: MouseEvent) {
  event.stopPropagation()
  open.value = false
  applyColor(undefined, false)
}

function onPresetClick(color: string) {
  if (presetEditing.value) {
    presetStore.value = removePresetColor(presetStore.value, color)
    if (presetColorTotal(presetStore.value) === 0) presetEditing.value = false
    return
  }
  applyColor(color, true)
}

function positionPopup() {
  if (!open.value || !triggerRef.value) return
  const rect = triggerRef.value.getBoundingClientRect()
  const win = triggerRef.value.ownerDocument?.defaultView || window
  const popWidth = 242
  const popHeight = popupRef.value?.offsetHeight || 441
  let left = rect.left - popWidth - 8
  if (left < 8) left = Math.min(rect.right + 8, Math.max(8, win.innerWidth - popWidth - 8))
  let top = rect.top - 40
  const maxTop = Math.max(8, win.innerHeight - popHeight - 8)
  if (top > maxTop) top = maxTop
  if (top < 8) top = 8
  popupPos.value = { left, top }
}

async function openPopup() {
  if (locked.value) return
  if (open.value) {
    open.value = false
    return
  }
  presetStore.value = readPresetColors()
  presetEditing.value = false
  searchKeyword.value = ''
  activeTab.value = 'theme'
  syncCustomInputs()
  syncGradientDraft()
  syncImageDraft()
  open.value = true
  await nextTick()
  positionPopup()
  const doc = triggerRef.value?.ownerDocument || document
  doc.addEventListener('mousedown', onDocumentMouseDown, true)
  doc.addEventListener('keydown', onDocumentKeyDown, true)
  window.addEventListener('resize', positionPopup)
}

function closePopup() {
  if (!open.value) return
  open.value = false
  const doc = triggerRef.value?.ownerDocument || document
  doc.removeEventListener('mousedown', onDocumentMouseDown, true)
  doc.removeEventListener('keydown', onDocumentKeyDown, true)
  window.removeEventListener('resize', positionPopup)
}

function onDocumentMouseDown(event: MouseEvent) {
  const target = event.target as Node | null
  if (!target) return
  if (triggerRef.value?.contains(target) || popupRef.value?.contains(target)) return
  if (target instanceof Element && target.closest('[data-vamis-overlay-layer]')) return
  closePopup()
}

function onDocumentKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    closePopup()
  }
}

watch(fieldName, () => {
  closePopup()
})

onBeforeUnmount(() => {
  closePopup()
})

const popupBoxStyle = computed(() => ({
  position: 'fixed' as const,
  left: `${popupPos.value.left}px`,
  top: `${popupPos.value.top}px`,
  width: '242px',
}))

const gradientPreviewString = computed(() => formatGradientValue(gradientModel.value))


const IMAGE_MODE_LOCAL_NAME = '__themeImageMode'
const IMAGE_POSITION_LOCAL_NAME = '__themeImagePosition'
const localValues = computed(() => ({
  [IMAGE_MODE_LOCAL_NAME]: imageMode.value,
  [IMAGE_POSITION_LOCAL_NAME]: imagePosition.value,
}))
provideData(computed(() => ({ ...data.value, ...localValues.value })))
provideValueHost({
  setValue(name, value) {
    if (name === IMAGE_MODE_LOCAL_NAME) {
      onImageModeChange(value)
      return
    }
    if (name === IMAGE_POSITION_LOCAL_NAME) {
      onImagePositionChange(value)
      return
    }
    outerHost?.setValue(name, value)
  },
})

const imageModeSelectSchema = computed(() =>
  themeInlineSelectSchema(IMAGE_MODE_LOCAL_NAME, localizeImageModeOptions(translator.value), t('Editor.themeColor.imageMode')),
)
const imagePositionSelectSchema = computed(() =>
  themeInlineSelectSchema(IMAGE_POSITION_LOCAL_NAME, localizeImagePositionOptions(translator.value), t('Editor.themeColor.imagePosition')),
)

function onImageModeChange(value: unknown) {
  imageMode.value = String(value || '')
  emitImage()
}

function onImagePositionChange(value: unknown) {
  imagePosition.value = String(value || 'center center')
  emitImage()
}

function onImageUrlInput(value: unknown) {
  imageUrl.value = String(value ?? '')
  emitImage()
}

function onSearchInput(value: unknown) {
  searchKeyword.value = String(value ?? '')
}

function onTabsModelUpdate(value: unknown) {
  const key = String(value) as TabKey
  if (TAB_KEYS.includes(key)) switchTab(key)
}
</script>

<template>
  <div
    :class="isInline ? 'vamis-theme-color-inline' : 'vamis-form-item vamis-form-item--normal vamis-theme-color-field'"
    :data-name="fieldName"
    data-panel-control="theme-color-control"
  >
    <div v-if="!isInline" class="vamis-form-item__label">
      <span class="vamis-form-item__label-inner">{{ rowLabel }}</span>
    </div>
    <div :class="isInline ? 'vamis-theme-color-inline-value' : 'vamis-form-item__value'">
      <div
        ref="triggerRef"
        class="Theme-ColorPicker Theme-ColorPicker--input vamis-theme-color-trigger"
        :class="{ 'is-open': open, 'is-empty': !hasValue, 'is-disabled': locked }"
        role="button"
        :tabindex="locked ? -1 : 0"
        :aria-label="isInline ? String(schema.colorAriaLabel || t('Editor.themeColor.colorAria')) : rowLabel"
        :data-value="value ?? ''"
        @click="openPopup"
        @keydown.enter.prevent="openPopup"
        @keydown.space.prevent="openPopup"
      >
        <div
          class="Theme-ColorPicker-label vamis-theme-color-swatch"
          :class="{ 'is-transparent': value === 'transparent' || !hasValue }"
          :style="swatchStyle"
        ></div>
        <div class="Theme-ColorPicker-input vamis-theme-color-label">{{ triggerText }}</div>
        <Button
          v-if="hasValue && !locked"
          type="button"
          variant="ghost"
          size="icon-xs"
          class="Theme-ColorPicker-clear vamis-theme-color-clear"
          :aria-label="t('Editor.themeColor.clearAria')"
          :title="t('Editor.themeColor.clearAria')"
          @click="clearColor"
        >×</Button>
        <span class="Theme-ColorPicker-arrow vamis-theme-color-arrow" aria-hidden="true">
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M4.2 2.4 8.2 6l-4 3.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
      </div>
    </div>

    <Teleport :to="portalTarget" v-if="portalTarget">
      <div
        v-if="open"
        ref="popupRef"
        class="Theme-ColorSelect vamis-theme-color-popover cxd-PopOver cxd-PopOver--left"
        role="dialog"
        :aria-label="t('Editor.themeColor.popoverAria')"
        :style="popupBoxStyle"
        @mousedown.stop
        @click.stop
      >
        <Tabs :model-value="activeTab" class="vamis-theme-color-tabs-root" @update:model-value="onTabsModelUpdate">
          <TabsList class="vamis-theme-color-tabs" role="tablist">
            <TabsTrigger
              v-for="tab in visibleTabs"
              :key="tab.key"
              :value="tab.key"
              :class="['vamis-theme-color-tab', { 'is-active': activeTab === tab.key }]"
              :data-tab="tab.key"
            >{{ tab.label }}</TabsTrigger>
          </TabsList>
        </Tabs>

        <div v-if="activeTab === 'theme'" class="vamis-theme-tab-body" data-tab-panel="theme">
          <div class="vamis-theme-color-search-wrap">
            <Input
              :model-value="searchKeyword"
              type="text"
              class="vamis-theme-color-search"
              data-field="theme-color-search"
              :placeholder="t('Editor.themeColor.searchPlaceholder')"
              :aria-label="t('Editor.themeColor.searchAria')"
              @input="onSearchInput(($event.target as HTMLInputElement).value)"
            />
          </div>
          <div class="vamis-theme-color-groups">
            <div
              v-for="group in filteredGroups"
              :key="group.value"
              class="vamis-theme-color-group"
              :data-group="group.label"
            >
              <div class="vamis-theme-color-group-title">{{ group.label }}</div>
              <div class="vamis-theme-color-grid">
                <Button
                  v-for="token in group.tokens"
                  :key="`${group.value}-${token.label}-${token.value}`"
                  type="button"
                  variant="ghost"
                  size="xs"
                  class="ThemeColorList-content-label vamis-theme-color-item"
                  :class="{ 'is-none': token.clear, 'is-selected': value !== undefined && value !== '' && token.value === value }"
                  :title="token.label"
                  :aria-label="`${group.label}-${token.label}`"
                  :data-color="token.value"
                  @click="onThemeTokenClick(token)"
                >
                  <span
                    class="ThemeColorList-content-label-inner vamis-theme-color-item-inner"
                    :style="{ background: themeTokenSwatchBackground(token) }"
                  >
                    <span v-if="token.clear" class="vamis-theme-color-none-slash" aria-hidden="true"></span>
                  </span>
                </Button>
              </div>
            </div>
            <div v-if="filteredGroups.length === 0" class="vamis-theme-color-empty">{{ t('Editor.themeColor.noMatch') }}</div>
          </div>
        </div>

        <div v-else-if="activeTab === 'custom'" class="Theme-CustomColor vamis-theme-custom-color" data-tab-panel="custom">
          <div
            class="vamis-color-saturation"
            data-field="saturation"
            :style="{ backgroundColor: pureHueColor }"
            @click="pickSaturation"
          >
            <span
              class="vamis-color-saturation-dot"
              :style="{
                left: `${rgbToHsv(customColor).s * 100}%`,
                top: `${(1 - rgbToHsv(customColor).v) * 100}%`,
              }"
            ></span>
          </div>
          <div class="vamis-color-slider-row">
            <span class="vamis-color-slider-label">H</span>
            <input
              type="range"
              min="0"
              max="360"
              class="vamis-color-hue-slider"
              :value="hueInput"
              :aria-label="t('Editor.themeColor.hueAria')"
              @input="onHueChange(($event.target as HTMLInputElement).value)"
            />
          </div>
          <div class="vamis-color-slider-row">
            <span class="vamis-color-slider-label">A</span>
            <input
              type="range"
              min="0"
              max="100"
              class="vamis-color-alpha-slider"
              :value="Math.round(customColor.a * 100)"
              :aria-label="t('Editor.themeColor.alphaAria')"
              @input="onAlphaSlider(($event.target as HTMLInputElement).value)"
            />
          </div>
          <div class="vamis-custom-color-inputs">
            <Input
              type="text"
              class="vamis-custom-color-hex"
              data-field="hex"
              :aria-label="t('Editor.themeColor.hexAria')"
              :model-value="hexInput"
              placeholder="2468F2"
              @input="onHexInput(($event.target as HTMLInputElement).value)"
            />
            <Input
              type="number"
              min="0"
              max="255"
              class="vamis-custom-rgb"
              data-channel="r"
              aria-label="R"
              :model-value="customColor.r"
              @input="onChannelInput('r', ($event.target as HTMLInputElement).value)"
            />
            <Input
              type="number"
              min="0"
              max="255"
              class="vamis-custom-rgb"
              data-channel="g"
              aria-label="G"
              :model-value="customColor.g"
              @input="onChannelInput('g', ($event.target as HTMLInputElement).value)"
            />
            <Input
              type="number"
              min="0"
              max="255"
              class="vamis-custom-rgb"
              data-channel="b"
              aria-label="B"
              :model-value="customColor.b"
              @input="onChannelInput('b', ($event.target as HTMLInputElement).value)"
            />
            <Input
              type="number"
              min="0"
              max="100"
              class="vamis-custom-alpha"
              data-channel="a"
              aria-label="A"
              :model-value="Math.round(customColor.a * 100)"
              @input="onChannelInput('a', ($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>

        <div v-else-if="activeTab === 'gradient'" class="vamis-theme-gradient" data-tab-panel="gradient">
          <div
            class="vamis-gradient-preview-bar"
            :style="{ background: gradientPreviewString }"
            data-field="gradient-preview"
          ></div>
          <label class="vamis-gradient-angle-row">
            <span>{{ t('Editor.themeColor.gradientAngle') }}</span>
            <Input
              type="number"
              data-field="gradient-angle"
              :aria-label="t('Editor.themeColor.gradientAngleAria')"
              :model-value="gradientModel.angle"
              @input="onGradientAngle(($event.target as HTMLInputElement).value)"
            />
            <span>deg</span>
          </label>
          <div class="vamis-gradient-stops">
            <div
              v-for="(stop, index) in gradientModel.stops"
              :key="index"
              class="vamis-gradient-stop-row"
              :data-stop-row="index"
            >
              <Input
                type="text"
                class="vamis-gradient-stop-color"
                :data-stop-index="index"
                :aria-label="t('Editor.themeColor.stopColorAria', { index: index + 1 })"
                :model-value="stop.color"
                @input="onStopColor(index, ($event.target as HTMLInputElement).value)"
              />
              <Input
                type="number"
                min="0"
                max="100"
                class="vamis-gradient-stop-pos"
                :data-stop-pos="index"
                :aria-label="t('Editor.themeColor.stopPosAria', { index: index + 1 })"
                :model-value="stop.position"
                @input="onStopPosition(index, ($event.target as HTMLInputElement).value)"
              />
              <Button
                v-if="gradientModel.stops.length > 2"
                type="button"
                variant="ghost"
                size="icon-xs"
                class="vamis-gradient-stop-remove"
                :aria-label="t('Editor.themeColor.removeStopAria', { index: index + 1 })"
                @click="removeGradientStop(index)"
              >×</Button>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            class="vamis-gradient-add"
            data-action="add-gradient-stop"
            @click="addGradientStop"
          >{{ t('Editor.themeColor.addStop') }}</Button>
        </div>

        <div v-else class="vamis-theme-image" data-tab-panel="image">
          <label class="vamis-image-label">
            <span>{{ t('Editor.themeColor.imageUrl') }}</span>
            <Input
              type="text"
              data-field="image-url"
              :placeholder="t('Editor.themeColor.imageUrlPlaceholder')"
              :model-value="imageUrl"
              @input="onImageUrlInput(($event.target as HTMLInputElement).value)"
            />
          </label>
          <label class="vamis-image-label">
            <span>{{ t('Editor.themeColor.imageMode') }}</span>
            <span class="vamis-theme-child-control vamis-theme-child-block" data-field="image-mode">
              <SchemaRenderer :schema="imageModeSelectSchema" />
            </span>
          </label>
          <label class="vamis-image-label">
            <span>{{ t('Editor.themeColor.imagePosition') }}</span>
            <span class="vamis-theme-child-control vamis-theme-child-block" data-field="image-position">
              <SchemaRenderer :schema="imagePositionSelectSchema" />
            </span>
          </label>
        </div>

        <div class="Theme-ColorSelect-PresetColors vamis-theme-preset-colors" data-role="preset-colors">
          <div class="vamis-theme-preset-header">
            <span>{{ t('Editor.themeColor.presetTitle') }}</span>
            <Button
              v-if="presetColorTotal(presetStore) > 0"
              type="button"
              variant="link"
              size="xs"
              class="vamis-theme-preset-edit"
              data-action="toggle-preset-edit"
              @click="presetEditing = !presetEditing"
            >{{ presetEditing ? t('Editor.themeColor.presetDone') : t('Editor.themeColor.presetEdit') }}</Button>
          </div>
          <div v-if="presetColorTotal(presetStore) === 0" class="vamis-theme-preset-empty">{{ t('Editor.themeColor.presetEmpty') }}</div>
          <div v-else class="vamis-theme-preset-list">
            <Button
              v-for="item in [...presetStore.colors, ...presetStore.linearGradient]"
              :key="item.color"
              type="button"
              variant="ghost"
              size="icon-xs"
              class="vamis-theme-preset-swatch"
              :class="{ 'is-editing': presetEditing }"
              :title="item.title || item.color"
              :data-preset-color="item.color"
              :style="{ background: item.color }"
              @click="onPresetClick(item.color)"
            ></Button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
