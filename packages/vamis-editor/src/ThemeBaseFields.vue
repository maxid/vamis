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
import { DEFAULT_THEME_STATE_OPTIONS, isThemeStatus, themeStateOptions, type ThemeStatus, type ThemeStateOption } from './theme-css-keys'
import { localizeThemeDefaultLabel, themeInlineSelectSchema, type ThemeBaseFieldConfig } from './theme-base-builder'
import { useEditorTranslate } from './editor-i18n'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const data = useData()
const outerHost = useValueHost()

const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)

function stateLabelForStatus(value: ThemeStatus, rawLabel?: unknown, labelKey?: unknown): string {
  if (typeof labelKey === 'string' && labelKey) return t(labelKey)
  const defaultLabel = DEFAULT_THEME_STATE_OPTIONS.find((opt) => opt.value === value)?.label
  if (typeof rawLabel === 'string' && rawLabel && rawLabel !== defaultLabel) return rawLabel
  return t(`Editor.styleContract.state.${value}`)
}

const stateOptions = computed<ThemeStateOption[]>(() => {
  const raw = props.schema.stateOptions
  if (Array.isArray(raw) && raw.length) {
    const items = raw
      .map((item) => {
        const rec: { label?: unknown; value?: unknown; __editorLabelKey?: unknown } =
          item && typeof item === 'object'
            ? (item as { label?: unknown; value?: unknown; __editorLabelKey?: unknown })
            : { value: item }
        if (!isThemeStatus(rec.value)) return undefined
        return {
          label: stateLabelForStatus(rec.value, rec.label, rec.__editorLabelKey),
          value: rec.value,
        }
      })
      .filter((item): item is ThemeStateOption => !!item)
    if (items.length) return items
  }
  return themeStateOptions().map((opt) => ({ ...opt, label: stateLabelForStatus(opt.value) }))
})

const stateRowLabel = computed(() => {
  if (typeof props.schema.__editorStateLabelKey === 'string' && props.schema.__editorStateLabelKey) {
    return t(props.schema.__editorStateLabelKey)
  }
  const raw = props.schema.stateLabel
  if (typeof raw === 'string' && raw && raw !== '状态') return raw
  return t('Editor.styleContract.state')
})

const activeState = ref<ThemeStatus>(
  stateOptions.value[0]?.value || 'default',
)

watch(stateOptions, (opts) => {
  if (!opts.some((opt) => opt.value === activeState.value)) {
    activeState.value = opts[0]?.value || 'default'
  }
})

const STATE_LOCAL_NAME = '__themeBaseActiveState'
const LABEL_HIDE_LOCAL_NAME = '__themeLabelHide'
const lastLabelText = ref(typeof data.value?.label === 'string' && data.value.label ? data.value.label : '文本')
watch(
  () => data.value?.label,
  (label) => {
    if (typeof label === 'string' && label) lastLabelText.value = label
  },
)
const localValues = computed(() => ({
  [STATE_LOCAL_NAME]: activeState.value,
  [LABEL_HIDE_LOCAL_NAME]: data.value?.label === false,
}))
provideData(computed(() => ({ ...data.value, ...localValues.value })))
provideValueHost({
  setValue(name, value) {
    if (name === STATE_LOCAL_NAME) {
      if (isThemeStatus(value)) activeState.value = value
      return
    }
    if (name === LABEL_HIDE_LOCAL_NAME) {
      outerHost?.setValue('label', value ? false : lastLabelText.value || '文本')
      return
    }
    outerHost?.setValue(name, value)
  },
})

const stateSelectSchema = computed(() =>
  themeInlineSelectSchema(STATE_LOCAL_NAME, stateOptions.value, t('Editor.styleContract.state.default'), {
    disabled: props.disabled === true || props.schema.disabled === true,
  }),
)

const fieldConfigs = computed<ThemeBaseFieldConfig[]>(() => {
  const raw = props.schema.fieldConfigs
  return Array.isArray(raw) ? (raw as ThemeBaseFieldConfig[]) : []
})

const needState = computed(() => props.schema.needState !== false)
const locked = computed(() => props.disabled === true || props.schema.disabled === true)

function fieldSchema(cfg: ThemeBaseFieldConfig): SchemaObject {
  const name = needState.value ? `${cfg.baseName}:${activeState.value}` : cfg.baseName
  const label = cfg.__editorLabelKey
    ? t(cfg.__editorLabelKey)
    : typeof cfg.label === 'string' && cfg.label
      ? localizeThemeDefaultLabel(cfg.label, translator.value)
      : cfg.label
  if (cfg.kind === 'custom' && cfg.customSchema) {
    const customSchema = cfg.customSchema
    const placeholder =
      typeof customSchema.__editorPlaceholderKey === 'string' && customSchema.__editorPlaceholderKey
        ? t(customSchema.__editorPlaceholderKey)
        : customSchema.placeholder
    const options = Array.isArray(customSchema.options)
      ? (customSchema.options as SchemaObject[]).map((opt) =>
          opt && typeof opt.__editorLabelKey === 'string'
            ? { ...opt, label: t(opt.__editorLabelKey) }
            : opt,
        )
      : undefined
    return {
      ...customSchema,
      name,
      label: label || customSchema.label || false,
      mode: customSchema.mode || 'horizontal',
      ...(placeholder !== undefined ? { placeholder } : {}),
      ...(options ? { options } : {}),
    }
  }
  switch (cfg.kind) {
    case 'font':
      return {
        type: 'theme-font-control',
        name,
        label,
        ...(cfg.hasSenior !== undefined ? { hasSenior: cfg.hasSenior } : {}),
        panelCustomControl: true,
      }
    case 'background':
      return {
        type: 'theme-color-control',
        name,
        label,
        labelMode: 'input',
        placeholder: '',
        needGradient: true,
        needImage: true,
        panelCustomControl: true,
      }
    case 'border':
      return { type: 'theme-border-control', name, label, boxKind: 'border', panelCustomControl: true }
    case 'radius':
      return { type: 'theme-radius-control', name, label, boxKind: 'radius', panelCustomControl: true }
    case 'padding-and-margin':
      return {
        type: 'theme-padding-control',
        name,
        label,
        boxKind: 'padding-and-margin',
        panelCustomControl: true,
        hideMargin: cfg.hideMargin,
        hidePadding: cfg.hidePadding,
      }
    case 'boxShadow':
      return { type: 'theme-shadow-control', name, label, panelCustomControl: true }
    default:
      return { type: 'theme-color-control', name, label, labelMode: 'input', panelCustomControl: true }
  }
}
</script>

<template>
  <div class="vamis-theme-base-fields" data-panel-control="theme-base-fields" :data-classname="schema.classname">
    <div
      v-if="needState"
      class="vamis-form-item vamis-form-item--horizontal vamis-theme-state-field"
      :data-name="`__editorState${schema.classname || ''}`"
      data-panel-control="theme-state-select"
    >
      <div class="vamis-form-item__label">
        <span class="vamis-form-item__label-inner">{{ stateRowLabel }}</span>
      </div>
      <div class="vamis-form-item__value">
        <div class="vamis-theme-child-control" data-field="theme-state">
          <SchemaRenderer :schema="stateSelectSchema" />
        </div>
      </div>
    </div>

    <SchemaRenderer
      v-for="(cfg, index) in fieldConfigs"
      :key="`${activeState}:${cfg.kind}:${cfg.baseName}:${index}`"
      :schema="fieldSchema(cfg)"
      :disabled="locked"
    />
  </div>
</template>
