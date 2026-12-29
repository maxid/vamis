<script setup lang="ts">
import { computed, getCurrentInstance, ref, watch } from 'vue'
import { useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import { provideQuickEditDraft } from '../../../formContext'
import { registerComponentRuntimeLocales } from '../../../component-runtime-locale'
import InputFormula from '../InputFormula.vue'
import { JSON_SCHEMA_RUNTIME_LOCALES } from '../JsonSchema.locale'

registerComponentRuntimeLocales(JSON_SCHEMA_RUNTIME_LOCALES)

const props = defineProps<{
  schema: Record<string, any>
  formula: Record<string, any>
  modelValue: unknown
  disabled?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>()
const env = useEnv()

const instance = getCurrentInstance()
const fieldName = `__json_schema_formula_${instance?.uid ?? 1}__`
const syncing = ref(false)
function coerceValue(next: unknown): unknown {
  const type = String(props.schema?.type || '')
  if ((type === 'number' || type === 'integer') && typeof next === 'string') {
    const trimmed = next.trim()
    if (/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed)
      if (Number.isFinite(num)) return type === 'integer' ? Math.trunc(num) : num
    }
  }
  return next
}

const draft = provideQuickEditDraft(
  { [fieldName]: props.modelValue ?? props.schema?.default ?? '' },
  (_name, next) => {
    if (!syncing.value) emit('update:modelValue', coerceValue(next))
  },
)

watch(
  () => [props.modelValue, props.schema?.default] as const,
  ([model, fallback]) => {
    const next = model ?? fallback ?? ''
    if (draft.getValue(fieldName) === next) return
    syncing.value = true
    draft.setValue(fieldName, next)
    syncing.value = false
  },
  { immediate: true },
)

const inputSettings = computed<Record<string, unknown>>(() => {
  const raw = props.formula?.inputSettings
  const base = raw && typeof raw === 'object' && !Array.isArray(raw) ? { ...(raw as Record<string, unknown>) } : {}
  const type = String(props.schema?.type || '')
  if (type === 'number' || type === 'integer') base.type = 'number'
  else if (type === 'boolean') base.type = 'boolean'
  return base
})

const numeric = computed(() => {
  const type = String(props.schema?.type || '')
  return type === 'number' || type === 'integer'
})

const formulaSchema = computed<SchemaObject>(() => {
  const config = props.formula || {}
  const input = inputSettings.value
  const placeholder =
    config.placeholder ??
    input.placeholder ??
    props.schema?.description ??
    (numeric.value ? env.translate('JsonSchema.runtime.numberPlaceholder') : undefined)
  return {
    ...config,
    type: 'input-formula',
    name: fieldName,
    value: props.modelValue ?? props.schema?.default ?? '',
    label: false,
    hideLabel: true,
    inputMode: config.mode ?? config.inputMode ?? 'input-group',
    mixedMode: config.mixedMode !== false,
    inputSettings: input,
    ...(placeholder !== undefined ? { placeholder } : {}),
  }
})
</script>

<template>
  <div class="vamis-json-schema-formula-field">
    <InputFormula :schema="formulaSchema" :disabled="disabled" />
  </div>
</template>
