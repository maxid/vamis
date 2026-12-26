<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  SchemaRenderer,
  provideData,
  provideValueHost,
  useData,
  useValueHost,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'
import { Button } from '@maxid-open/vamis-ui'
import { readThemeFieldValue, writeThemeFieldValue } from './theme-css-keys'
import { localizeThemeDefaultLabel, themeInlineSelectSchema, themeSwatchColorSchema } from './theme-base-builder'
import { provideEditorPanelEnv, useEditorTranslate } from './editor-i18n'
import { pxValue } from './theme-box-model'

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
const rowLabel = computed(() => localizeThemeDefaultLabel(String(props.schema.label || '文字'), translator.value))
const hasSenior = computed(() => props.schema.hasSenior !== false)

interface FontDraft {
  fontSize: string
  fontWeight: string
  lineHeight: string
  color: string
  fontFamily: string
  fontStyle: string
  textDecoration: string
  textAlign: string
  verticalAlign: string
}

const FONT_SIZE_OPTIONS = Array.from({ length: 15 }, (_, i) => {
  const size = `${12 + i * 2}px`
  return { label: size, value: size }
})
const FONT_WEIGHT_OPTIONS = Array.from({ length: 9 }, (_, i) => {
  const w = String(100 * (i + 1))
  return { label: w, value: w }
})
const LINE_HEIGHT_VALUES = ['1.3', '1.5', '1.7']
const LINE_HEIGHT_OPTIONS = computed(() =>
  LINE_HEIGHT_VALUES.map((value) => ({
    label: t('Editor.font.lineHeightOption', { value }),
    value,
  })),
)
const FONT_FAMILY_OPTIONS = [
  '-apple-system',
  'BlinkMacSystemFont',
  'Helvetica Neue',
  'Helvetica',
  'PingFang SC',
  'Segoe UI',
  'Roboto',
  'Arial',
  'Microsoft YaHei',
  'SimSun',
  'Menlo',
  'Monaco',
  'monospace',
  'sans-serif',
  'serif',
].map((family) => ({ label: family, value: family }))

function emptyDraft(): FontDraft {
  return {
    fontSize: '',
    fontWeight: '',
    lineHeight: '',
    color: '',
    fontFamily: '',
    fontStyle: '',
    textDecoration: '',
    textAlign: '',
    verticalAlign: '',
  }
}

function fromValue(raw: unknown): FontDraft {
  const rec = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {}
  const draft = emptyDraft()
  if (rec.fontSize != null && rec.fontSize !== '') draft.fontSize = pxValue(rec.fontSize) || String(rec.fontSize)
  if (rec.fontWeight != null && rec.fontWeight !== '') draft.fontWeight = String(rec.fontWeight)
  if (rec.lineHeight != null && rec.lineHeight !== '') draft.lineHeight = String(rec.lineHeight).replace(/倍$/, '')
  if (typeof rec.color === 'string') draft.color = rec.color
  if (typeof rec['font-family'] === 'string') draft.fontFamily = rec['font-family']
  if (typeof rec['font-style'] === 'string') draft.fontStyle = rec['font-style']
  if (typeof rec['text-decoration'] === 'string') draft.textDecoration = rec['text-decoration']
  if (typeof rec['text-align'] === 'string') draft.textAlign = rec['text-align']
  if (typeof rec['vertical-align'] === 'string') draft.verticalAlign = rec['vertical-align']
  return draft
}

function hasSeniorProps(draft: FontDraft): boolean {
  return Boolean(draft.fontStyle || draft.textDecoration || draft.textAlign || draft.verticalAlign)
}

function toValue(draft: FontDraft): Record<string, string> | undefined {
  const out: Record<string, string> = {}
  const fontSize = pxValue(draft.fontSize)
  if (fontSize) out.fontSize = fontSize
  if (draft.fontWeight) out.fontWeight = draft.fontWeight
  const lh = draft.lineHeight.trim().replace(/倍$/, '')
  if (lh) out.lineHeight = lh
  if (draft.color && draft.color.trim()) out.color = draft.color.trim()
  if (draft.fontFamily) out['font-family'] = draft.fontFamily
  if (draft.fontStyle) out['font-style'] = draft.fontStyle
  if (draft.textDecoration) out['text-decoration'] = draft.textDecoration
  if (draft.textAlign) out['text-align'] = draft.textAlign
  if (draft.verticalAlign) out['vertical-align'] = draft.verticalAlign
  return Object.keys(out).length ? out : undefined
}

function incomingJson(): string {
  return JSON.stringify(readThemeFieldValue(data.value, fieldName.value) ?? null)
}
let lastCommittedJson = incomingJson()
const initialDraft = fromValue(readThemeFieldValue(data.value, fieldName.value))
const draft = ref<FontDraft>(initialDraft)
const open = ref(true)
const senior = ref(hasSeniorProps(initialDraft))

const SIZE_LOCAL_NAME = '__themeFontSize'
const WEIGHT_LOCAL_NAME = '__themeFontWeight'
const LINE_HEIGHT_LOCAL_NAME = '__themeFontLineHeight'
const FAMILY_LOCAL_NAME = '__themeFontFamily'
const COLOR_SWATCH_LOCAL_NAME = '__themeFontColorSwatch'

const localValues = computed(() => ({
  [SIZE_LOCAL_NAME]: draft.value.fontSize,
  [WEIGHT_LOCAL_NAME]: draft.value.fontWeight,
  [LINE_HEIGHT_LOCAL_NAME]: draft.value.lineHeight,
  [FAMILY_LOCAL_NAME]: draft.value.fontFamily,
  [COLOR_SWATCH_LOCAL_NAME]: draft.value.color,
}))
provideData(computed(() => ({ ...data.value, ...localValues.value })))

function withCurrent(
  options: Array<{ label: string; value: string }>,
  current: string,
): Array<{ label: string; value: string }> {
  if (!current || options.some((opt) => opt.value === current)) return options
  return [...options, { label: current, value: current }]
}

const fontSizeSelectSchema = computed(() =>
  themeInlineSelectSchema(SIZE_LOCAL_NAME, withCurrent(FONT_SIZE_OPTIONS, draft.value.fontSize), t('Editor.font.sizePlaceholder'), {
    searchable: true,
    creatable: true,
    disabled: locked.value,
  }),
)
const fontWeightSelectSchema = computed(() =>
  themeInlineSelectSchema(WEIGHT_LOCAL_NAME, FONT_WEIGHT_OPTIONS, t('Editor.font.weightPlaceholder'), {
    disabled: locked.value,
  }),
)
const lineHeightSelectSchema = computed(() =>
  themeInlineSelectSchema(LINE_HEIGHT_LOCAL_NAME, withCurrent(LINE_HEIGHT_OPTIONS.value, draft.value.lineHeight), t('Editor.font.lineHeightPlaceholder'), {
    disabled: locked.value,
  }),
)
const fontFamilySelectSchema = computed(() =>
  themeInlineSelectSchema(FAMILY_LOCAL_NAME, withCurrent(FONT_FAMILY_OPTIONS, draft.value.fontFamily), t('Editor.font.family'), {
    searchable: true,
    creatable: true,
    disabled: locked.value,
  }),
)
const fontColorSwatchSchema = computed(() =>
  themeSwatchColorSchema(COLOR_SWATCH_LOCAL_NAME),
)

function emitFont(next: FontDraft) {
  if (locked.value) return
  draft.value = next
  const value = toValue(next)
  lastCommittedJson = JSON.stringify(value ?? null)
  writeThemeFieldValue(host, data.value, fieldName.value, value)
}

function onParamInput(key: keyof FontDraft, value: unknown) {
  emitFont({ ...draft.value, [key]: String(value ?? '') })
}

function toggleDraftProp(key: 'fontStyle' | 'textDecoration' | 'textAlign' | 'verticalAlign', value: string) {
  if (locked.value) return
  emitFont({ ...draft.value, [key]: draft.value[key] === value ? '' : value })
}

provideValueHost({
  setValue(name, value) {
    if (name === SIZE_LOCAL_NAME) {
      onParamInput('fontSize', value)
      return
    }
    if (name === WEIGHT_LOCAL_NAME) {
      onParamInput('fontWeight', value)
      return
    }
    if (name === LINE_HEIGHT_LOCAL_NAME) {
      onParamInput('lineHeight', value)
      return
    }
    if (name === FAMILY_LOCAL_NAME) {
      onParamInput('fontFamily', value)
      return
    }
    if (name === COLOR_SWATCH_LOCAL_NAME) {
      onParamInput('color', value)
      return
    }
    host?.setValue(name, value)
  },
})

watch(
  () => [fieldName.value, incomingJson()] as const,
  ([, json]) => {
    if (json === lastCommittedJson) return
    lastCommittedJson = json
    const next = fromValue(readThemeFieldValue(data.value, fieldName.value))
    draft.value = next
    if (hasSeniorProps(next)) senior.value = true
  },
)

const styleIcons = computed(() => [
  { key: 'fontStyle' as const, value: 'italic', label: t('Editor.font.italic'), cls: 'italic' },
  { key: 'textDecoration' as const, value: 'underline', label: t('Editor.font.underline'), cls: 'underline' },
  { key: 'textDecoration' as const, value: 'line-through', label: t('Editor.font.lineThrough'), cls: 'line-through' },
])
</script>

<template>
  <div
    class="vamis-form-item vamis-form-item--normal vamis-theme-font-field"
    :data-name="fieldName"
    data-panel-control="theme-font-control"
  >
    <div class="vamis-form-item__label vamis-theme-control-head">
      <span class="vamis-form-item__label-inner">{{ rowLabel }}</span>
      <span class="vamis-theme-head-actions">
        <Button
          v-if="hasSenior"
          type="button"
          variant="ghost"
          size="icon-xs"
          class="vamis-theme-head-btn vamis-theme-senior-btn"
          :class="{ 'is-active': senior }"
          data-action="toggle-font-senior"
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
          data-action="toggle-font-open"
          :aria-label="t('Editor.font.toggleText')"
          :aria-expanded="open"
          @click="open = !open"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M4.2 2.4 8.2 6l-4 3.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </Button>
      </span>
    </div>
    <div v-show="open" class="vamis-form-item__value vamis-theme-font-value">
      <div class="vamis-font-line">
        <div class="vamis-font-color-box vamis-theme-swatch-host" data-field="font-color-swatch">
          <SchemaRenderer :schema="fontColorSwatchSchema" :disabled="locked" />
        </div>
        <div class="vamis-theme-child-control vamis-font-size-select" data-field="font-size">
          <SchemaRenderer :schema="fontSizeSelectSchema" :disabled="locked" />
        </div>
      </div>
      <div class="vamis-font-line vamis-font-line--meta">
        <div class="vamis-font-col">
          <div class="vamis-theme-child-control" data-field="font-weight">
            <SchemaRenderer :schema="fontWeightSelectSchema" :disabled="locked" />
          </div>
          <div class="vamis-font-col-label">{{ t('Editor.font.weightLabel') }}</div>
        </div>
        <div class="vamis-font-col">
          <div class="vamis-theme-child-control" data-field="font-line-height">
            <SchemaRenderer :schema="lineHeightSelectSchema" :disabled="locked" />
          </div>
          <div class="vamis-font-col-label">{{ t('Editor.font.lineHeightLabel') }}</div>
        </div>
        <div class="vamis-font-col">
          <div class="vamis-theme-child-control" data-field="font-family">
            <SchemaRenderer :schema="fontFamilySelectSchema" :disabled="locked" />
          </div>
          <div class="vamis-font-col-label">{{ t('Editor.font.family') }}</div>
        </div>
      </div>

      <template v-if="senior">
        <div class="vamis-font-style-bar">
          <Button
            v-for="item in styleIcons"
            :key="item.value"
            type="button"
            variant="ghost"
            size="xs"
            class="vamis-font-style-btn"
            :class="[`is-${item.cls}`, { 'is-selected': draft[item.key] === item.value }]"
            :data-font-toggle="item.value"
            :aria-label="item.label"
            :title="item.label"
            :aria-pressed="draft[item.key] === item.value"
            :disabled="locked"
            @click="toggleDraftProp(item.key, item.value)"
          >{{ item.value === 'italic' ? 'I' : item.value === 'underline' ? 'U' : 'S' }}</Button>
        </div>
        <div class="vamis-font-style-bar vamis-font-align-bar">
          <Button
            v-for="(align, idx) in ['left', 'center', 'right', 'justify']"
            :key="align"
            type="button"
            variant="ghost"
            size="xs"
            class="vamis-font-style-btn"
            :class="{ 'is-selected': draft.textAlign === align, 'right-line': idx === 3 }"
            :data-text-align="align"
            :aria-label="t('Editor.font.alignAria', { align })"
            :aria-pressed="draft.textAlign === align"
            :disabled="locked"
            @click="toggleDraftProp('textAlign', align)"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <template v-if="align === 'left'"><path d="M1.5 2.5h11M1.5 5.5h7M1.5 8.5h11M1.5 11.5h7"/></template>
              <template v-else-if="align === 'center'"><path d="M1.5 2.5h11M3.5 5.5h7M1.5 8.5h11M3.5 11.5h7"/></template>
              <template v-else-if="align === 'right'"><path d="M1.5 2.5h11M5.5 5.5h7M1.5 8.5h11M5.5 11.5h7"/></template>
              <template v-else><path d="M1.5 2.5h11M1.5 5.5h11M1.5 8.5h11M1.5 11.5h11"/></template>
            </svg>
          </Button>
          <Button
            v-for="valign in ['top', 'middle', 'bottom']"
            :key="valign"
            type="button"
            variant="ghost"
            size="xs"
            class="vamis-font-style-btn"
            :class="{ 'is-selected': draft.verticalAlign === valign }"
            :data-vertical-align="valign"
            :aria-label="t('Editor.font.valignAria', { valign })"
            :aria-pressed="draft.verticalAlign === valign"
            :disabled="locked"
            @click="toggleDraftProp('verticalAlign', valign)"
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <path d="M1.5 7h11"/>
              <template v-if="valign === 'top'"><path d="M4 2h6v3M4 12h6" /></template>
              <template v-else-if="valign === 'middle'"><path d="M4 3.5h6M4 10.5h6" /></template>
              <template v-else><path d="M4 12h6V9M4 2h6" /></template>
            </svg>
          </Button>
        </div>
      </template>
    </div>
  </div>
</template>
