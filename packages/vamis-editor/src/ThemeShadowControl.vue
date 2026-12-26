<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  SchemaRenderer,
  provideData,
  provideValueHost,
  useData,
  useValueHost,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'
import { Button, Input } from '@maxid-open/vamis-ui'
import { readThemeFieldValue, writeThemeFieldValue } from './theme-css-keys'
import { localizeThemeDefaultLabel, themeInlineSelectSchema, themeSwatchColorSchema } from './theme-base-builder'
import { provideEditorPanelEnv, useEditorTranslate } from './editor-i18n'
import {
  defaultShadowLayer,
  formatShadowValue,
  localizeShadowPresetLabel,
  parseShadowValue,
  type ShadowLayer,
} from './theme-shadow'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const data = useData()
const host = useValueHost()

const rawName = computed(() => String(props.schema.name || ''))
const fieldName = computed(() => {
  const name = rawName.value
  if (name.startsWith('themeCss.') && !/:(default|hover|active|focused|disabled)$/.test(name)) {
    return `${name}:default`
  }
  return name
})
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
provideEditorPanelEnv()
const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)
const rowLabel = computed(() => localizeThemeDefaultLabel(String(props.schema.label || '阴影'), translator.value))
const hasSenior = computed(() => props.schema.hasSenior !== false)

interface LayerDraft {
  inset: boolean
  x: string
  y: string
  blur: string
  spread: string
  color: string
}

const SHADOW_PRESET_ITEMS: Array<{ label: string; value: string; shadow?: string }> = [
  { label: '无阴影', value: 'none' },
  { label: '阴影sm', value: 'preset-sm', shadow: '0px 1px 2px 0px rgba(0, 0, 0, 0.05)' },
  {
    label: '阴影',
    value: 'preset-normal',
    shadow: '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px 0px rgba(0, 0, 0, 0.06)',
  },
  {
    label: '阴影md',
    value: 'preset-md',
    shadow: '0px 4px 6px -1px rgba(0, 0, 0, 0.1), 0px 2px 4px -2px rgba(0, 0, 0, 0.06)',
  },
  {
    label: '阴影lg',
    value: 'preset-lg',
    shadow: '0px 10px 15px -3px rgba(0, 0, 0, 0.1), 0px 4px 6px -2px rgba(0, 0, 0, 0.05)',
  },
  {
    label: '阴影xl',
    value: 'preset-xl',
    shadow: '0px 20px 25px -5px rgba(0, 0, 0, 0.1), 0px 8px 10px -6px rgba(0, 0, 0, 0.1)',
  },
  {
    label: '阴影2xl',
    value: 'preset-2xl',
    shadow: '0px 25px 50px -12px rgba(0, 0, 0, 0.25)',
  },
]

function unitless(text: string): string {
  return /px$/.test(text) ? text.slice(0, -2) : text
}

function toDrafts(layers: ShadowLayer[]): LayerDraft[] {
  return layers.map((layer) => ({
    inset: layer.inset,
    x: unitless(layer.x),
    y: unitless(layer.y),
    blur: unitless(layer.blur),
    spread: unitless(layer.spread),
    color: layer.color,
  }))
}

function fromDrafts(drafts: LayerDraft[]): ShadowLayer[] {
  return drafts.map((draft) => ({
    inset: draft.inset,
    x: draft.x || '0',
    y: draft.y || '0',
    blur: draft.blur || '0',
    spread: draft.spread || '0',
    color: draft.color || 'rgba(0, 0, 0, 0.15)',
  }))
}

function isCustomShadowString(raw: unknown): boolean {
  return (
    typeof raw === 'string' &&
    raw.trim().length > 0 &&
    !SHADOW_PRESET_ITEMS.some((item) => item.shadow && item.shadow === raw)
  )
}

function incomingJson(): string {
  return JSON.stringify(readThemeFieldValue(data.value, fieldName.value) ?? null)
}

let lastCommittedJson = incomingJson()
const initialRaw = readThemeFieldValue(data.value, fieldName.value)
const initialLayers = parseShadowValue(initialRaw)
const drafts = ref<LayerDraft[]>(toDrafts(initialLayers.length ? initialLayers : [defaultShadowLayer()]))
const showDraftRows = ref(initialLayers.length > 0 || isCustomShadowString(initialRaw))
const open = ref(true)
const senior = ref(isCustomShadowString(initialRaw))
const plusMenuOpen = ref(false)
const previewHover = ref(false)
const localDraftActive = ref(false)
const previewPos = ref<{ left: number; top: number }>({ left: 0, top: 0 })


const currentDraftShadow = computed(() => formatShadowValue(fromDrafts(drafts.value)) || '')

function findPresetKey(shadow: string): string {
  const hit = SHADOW_PRESET_ITEMS.find((item) => item.shadow && item.shadow === shadow)
  return hit ? hit.value : ''
}

const displayShadow = computed(() => {
  const raw = readThemeFieldValue(data.value, fieldName.value)
  if (typeof raw === 'string' && raw.trim()) return raw
  return localDraftActive.value ? currentDraftShadow.value : ''
})
const presetLocalValue = computed(() => {
  const raw = displayShadow.value
  if (!raw) return ''
  if (raw === 'none') return 'none'
  return findPresetKey(raw)
})
const presetPlaceholder = computed(() => (displayShadow.value && !presetLocalValue.value ? t('Editor.shadow.custom') : t('Editor.shadow.presetNone')))

const PRESET_LOCAL_NAME = '__themeShadowPreset'
const COLOR_LOCAL_PREFIX = '__themeShadowLayerColor_'
const localValues = computed(() => {
  const out: Record<string, unknown> = { [PRESET_LOCAL_NAME]: presetLocalValue.value }
  drafts.value.forEach((layer, index) => {
    out[`${COLOR_LOCAL_PREFIX}${index}`] = layer.color
  })
  return out
})
provideData(computed(() => ({ ...data.value, ...localValues.value })))

const presetSelectSchema = computed(() =>
  themeInlineSelectSchema(
    PRESET_LOCAL_NAME,
    SHADOW_PRESET_ITEMS.map((item) => ({ label: localizeShadowPresetLabel(item.label, translator.value), value: item.value })),
    presetPlaceholder.value,
    { clearable: true, disabled: locked.value },
  ),
)
const layerColorSchemas = computed(() =>
  drafts.value.map((_, index) => themeSwatchColorSchema(`${COLOR_LOCAL_PREFIX}${index}`)),
)

const previewLayersStyle = computed(() => ({ boxShadow: displayShadow.value || 'none' }))

function commitLayers(nextDrafts: LayerDraft[]) {
  if (locked.value) return
  localDraftActive.value = true
  showDraftRows.value = true
  const formatted = formatShadowValue(fromDrafts(nextDrafts))
  lastCommittedJson = JSON.stringify(formatted ?? null)
  writeThemeFieldValue(host, data.value, fieldName.value, formatted)
}

function clearShadow() {
  if (locked.value) return
  localDraftActive.value = false
  showDraftRows.value = false
  plusMenuOpen.value = false
  drafts.value = toDrafts([defaultShadowLayer()])
  lastCommittedJson = 'null'
  writeThemeFieldValue(host, data.value, fieldName.value, undefined)
}

function onPresetChange(value: unknown) {
  if (locked.value) return
  const key = String(value || 'none')
  if (key === 'none' || !key) {
    clearShadow()
    return
  }
  if (key === 'custom') {
    senior.value = true
    return
  }
  const preset = SHADOW_PRESET_ITEMS.find((item) => item.value === key)
  if (preset?.shadow) {
    const formatted = preset.shadow
    lastCommittedJson = JSON.stringify(formatted)
    writeThemeFieldValue(host, data.value, fieldName.value, formatted)
    drafts.value = toDrafts(parseShadowValue(formatted))
  }
}

function updateLayerParam(index: number, key: 'x' | 'y' | 'blur' | 'spread' | 'color', value: string) {
  if (!drafts.value[index]) return
  drafts.value = drafts.value.map((item, i) => (i === index ? { ...item, [key]: value } : item))
  commitLayers(drafts.value)
}

function addLayer(inset: boolean) {
  if (locked.value) return
  plusMenuOpen.value = false
  senior.value = true
  const base = toDrafts([defaultShadowLayer()])[0]
  const next = showDraftRows.value ? [...drafts.value, { ...base, inset }] : [{ ...base, inset, x: '0', y: '0', blur: '0', spread: '0', color: 'rgba(0, 0, 0, 0.15)' }]
  showDraftRows.value = true
  drafts.value = next
  commitLayers(next)
}

function removeLayer(index: number) {
  if (locked.value || drafts.value.length <= 1 || !drafts.value[index]) return
  drafts.value = drafts.value.filter((_, i) => i !== index)
  commitLayers(drafts.value)
}

function onDocumentPointerDown(event: Event) {
  const target = event.target as HTMLElement | null
  if (!target) return
  if (target.closest('.vamis-shadow-plus-wrap')) return
  plusMenuOpen.value = false
}

watch(plusMenuOpen, (openMenu) => {
  if (typeof document === 'undefined') return
  if (openMenu) document.addEventListener('mousedown', onDocumentPointerDown)
  else document.removeEventListener('mousedown', onDocumentPointerDown)
})

onBeforeUnmount(() => {
  if (typeof document === 'undefined') return
  document.removeEventListener('mousedown', onDocumentPointerDown)
})

function onPreviewEnter(event: MouseEvent) {
  const el = event.currentTarget as HTMLElement
  const rect = el.getBoundingClientRect()
  previewPos.value = {
    left: Math.max(8, Math.min(rect.left - 130, window.innerWidth - 308)),
    top: Math.max(8, rect.top - 196),
  }
  previewHover.value = true
}

watch(
  () => [fieldName.value, incomingJson()] as const,
  ([, json]) => {
    if (json === lastCommittedJson) return
    lastCommittedJson = json
    const raw = readThemeFieldValue(data.value, fieldName.value)
    const parsed = parseShadowValue(raw)
    drafts.value = toDrafts(parsed.length ? parsed : [defaultShadowLayer()])
    localDraftActive.value = false
    showDraftRows.value = parsed.length > 0
    if (isCustomShadowString(raw)) senior.value = true
  },
)

provideValueHost({
  setValue(name, value) {
    if (name === PRESET_LOCAL_NAME) {
      onPresetChange(value)
      return
    }
    if (name.startsWith(COLOR_LOCAL_PREFIX)) {
      const index = Number(name.slice(COLOR_LOCAL_PREFIX.length))
      if (Number.isInteger(index) && index >= 0 && index < drafts.value.length) {
        updateLayerParam(index, 'color', String(value ?? ''))
      }
      return
    }
    host?.setValue(name, value)
  },
})
</script>

<template>
  <div
    class="vamis-form-item vamis-form-item--normal vamis-theme-shadow-field"
    :data-name="fieldName"
    data-panel-control="theme-shadow-control"
  >
    <div class="vamis-form-item__label vamis-theme-control-head vamis-theme-shadow-head">
      <span class="vamis-form-item__label-inner">{{ rowLabel }}</span>
      <span class="vamis-theme-head-actions">
        <Button
          v-if="hasSenior"
          type="button"
          variant="ghost"
          size="icon-xs"
          class="vamis-theme-head-btn vamis-theme-senior-btn"
          :class="{ 'is-active': senior }"
          data-action="toggle-shadow-senior"
          :aria-label="t('Editor.theme.seniorConfig')"
          :title="t('Editor.theme.seniorConfig')"
          :aria-pressed="senior"
          :disabled="locked"
          @click="senior = !senior"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          class="vamis-theme-head-btn vamis-theme-open-btn"
          :class="{ 'is-open': open }"
          data-action="toggle-shadow-open"
          :aria-label="t('Editor.shadow.toggleShadow')"
          :aria-expanded="open"
          @click="open = !open"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M4.2 2.4 8.2 6l-4 3.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </Button>
      </span>
    </div>

    <div v-show="open" class="vamis-form-item__value vamis-theme-shadow-value">
      <div class="vamis-theme-shadow-line">
        <div
          class="vamis-theme-shadow-view"
          data-field="shadow-preview"
          @mouseenter="onPreviewEnter"
          @mouseleave="previewHover = false"
        >
          <div class="vamis-theme-shadow-view-inner" :style="previewLayersStyle"></div>
        </div>
        <div class="vamis-theme-child-control vamis-shadow-preset-wrap" data-field="shadow-preset">
          <SchemaRenderer :schema="presetSelectSchema" :disabled="locked" />
        </div>
      </div>

      <div v-if="senior" class="vamis-theme-shadow-custom">
        <div class="vamis-shadow-custom-header">
          <div class="vamis-shadow-custom-title">{{ t('Editor.shadow.layersTitle') }}</div>
          <div class="vamis-shadow-plus-wrap">
            <Button
              type="button"
              variant="link"
              size="icon-xs"
              class="vamis-shadow-plus-btn"
              data-action="toggle-shadow-plus"
              :aria-label="t('Editor.shadow.addLayerAria')"
              :title="t('Editor.shadow.addLayerTitle')"
              :aria-expanded="plusMenuOpen"
              :disabled="locked"
              @click.stop="plusMenuOpen = !plusMenuOpen"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 2v8M2 6h8"/></svg>
            </Button>
            <div v-if="plusMenuOpen" class="vamis-shadow-plus-menu" role="menu">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="vamis-shadow-plus-menu-item"
                data-action="add-outer-shadow"
                role="menuitem"
                @click="addLayer(false)"
              >{{ t('Editor.shadow.outerShadow') }}</Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="vamis-shadow-plus-menu-item"
                data-action="add-inner-shadow"
                role="menuitem"
                @click="addLayer(true)"
              >{{ t('Editor.shadow.innerShadow') }}</Button>
            </div>
          </div>
        </div>

        <div v-for="(layer, index) in showDraftRows ? drafts : []" :key="index" class="vamis-shadow-layer-line" :data-layer="index">
          <div class="vamis-shadow-col vamis-shadow-col--color">
            <div class="vamis-shadow-color-box vamis-theme-swatch-host" data-field="shadow-color-swatch">
              <SchemaRenderer
                v-if="layerColorSchemas[index]"
                :schema="layerColorSchemas[index]"
                :disabled="locked"
              />
            </div>
            <div class="vamis-shadow-item-label">{{ layer.inset ? t('Editor.shadow.innerShadow') : t('Editor.shadow.outerShadow') }}</div>
          </div>
          <div class="vamis-shadow-col">
            <Input
              :model-value="layer.x"
              type="text"
              inputmode="decimal"
              data-field="shadow-x"
              :aria-label="t('Editor.shadow.xAria')"
              :disabled="locked"
              @input="updateLayerParam(index, 'x', ($event.target as HTMLInputElement).value)"
            />
            <div class="vamis-shadow-item-label">X</div>
          </div>
          <div class="vamis-shadow-col">
            <Input
              :model-value="layer.y"
              type="text"
              inputmode="decimal"
              data-field="shadow-y"
              :aria-label="t('Editor.shadow.yAria')"
              :disabled="locked"
              @input="updateLayerParam(index, 'y', ($event.target as HTMLInputElement).value)"
            />
            <div class="vamis-shadow-item-label">Y</div>
          </div>
          <div class="vamis-shadow-col">
            <Input
              :model-value="layer.blur"
              type="text"
              inputmode="decimal"
              data-field="shadow-blur"
              :aria-label="t('Editor.shadow.blurAria')"
              :disabled="locked"
              @input="updateLayerParam(index, 'blur', ($event.target as HTMLInputElement).value)"
            />
            <div class="vamis-shadow-item-label">{{ t('Editor.shadow.blurLabel') }}</div>
          </div>
          <div class="vamis-shadow-col">
            <Input
              :model-value="layer.spread"
              type="text"
              inputmode="decimal"
              data-field="shadow-spread"
              :aria-label="t('Editor.shadow.spreadAria')"
              :disabled="locked"
              @input="updateLayerParam(index, 'spread', ($event.target as HTMLInputElement).value)"
            />
            <div class="vamis-shadow-item-label">{{ t('Editor.shadow.spreadLabel') }}</div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            class="vamis-shadow-trash-btn"
            :aria-label="t('Editor.shadow.removeLayerAria', { index: index + 1 })"
            :title="drafts.length <= 1 ? t('Editor.shadow.keepOneLayer') : t('Editor.shadow.removeLayerTitle')"
            data-action="remove-shadow-layer"
            :disabled="locked || drafts.length <= 1"
            @click="removeLayer(index)"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v5M14 11v5"/></svg>
          </Button>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="previewHover"
        class="vamis-theme-shadow-preview-pop"
        :style="{ left: `${previewPos.left}px`, top: `${previewPos.top}px` }"
      >
        <div class="vamis-theme-shadow-preview-pop-title">{{ t('Editor.shadow.previewTitle') }}</div>
        <div class="vamis-theme-shadow-preview-pop-board">
          <div class="vamis-theme-shadow-preview-pop-square" :style="previewLayersStyle"></div>
        </div>
        <div class="vamis-theme-shadow-preview-pop-value">{{ displayShadow || t('Editor.shadow.presetNone') }}</div>
      </div>
    </Teleport>
  </div>
</template>
