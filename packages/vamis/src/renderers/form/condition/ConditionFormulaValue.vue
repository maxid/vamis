<script setup lang="ts">
import { computed, ref } from 'vue'
import { Button, Input, VamisIcon } from '@maxid-open/vamis-ui'
import { useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import ConditionFormulaDialog from './ConditionFormulaDialog.vue'
import ConditionPicker from './ConditionPicker.vue'

const props = defineProps<{
  modelValue: unknown
  formula: SchemaObject
  inputSettings?: Record<string, unknown> | null
  disabled?: boolean
  placeholder?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>()
const env = useEnv()
const open = ref(false)

type InputSettings = {
  type?: string
  step?: number
  min?: number
  max?: number
  minimum?: number
  maximum?: number
  precision?: number
  format?: string
  inputFormat?: string
  timeFormat?: string
  options?: Array<Record<string, any> | string | number>
  multiple?: boolean
  joinValues?: boolean
  extractValue?: boolean
  delimiter?: string
  valueField?: string
  labelField?: string
  trueLabel?: string
  falseLabel?: string
  defaultValue?: unknown
}

const settings = computed<InputSettings | null>(() => {
  const inside = props.formula?.inputSettings
  const raw = inside && typeof inside === 'object' ? inside : props.inputSettings
  return raw && typeof raw === 'object' ? (raw as InputSettings) : null
})
const settingsType = computed(() => String(settings.value?.type || 'text'))
const effectiveValue = computed(() =>
  props.modelValue !== undefined && props.modelValue !== null
    ? props.modelValue
    : settings.value?.defaultValue,
)
const EXPRESSION_RE = /(^|[^\\])\$\{[\s\S]+\}/
const hasExpression = computed(
  () => typeof effectiveValue.value === 'string' && EXPRESSION_RE.test(effectiveValue.value),
)
const useTypedControl = computed(
  () =>
    !!settings.value &&
    settingsType.value !== 'text' &&
    settingsType.value !== 'custom' &&
    !hasExpression.value,
)

const text = () => (props.modelValue == null ? '' : String(props.modelValue))

function directInput(value: string | number) {
  if (props.disabled) return
  emit('update:modelValue', String(value))
}

function openEditor() {
  if (props.disabled) return
  open.value = true
}

const numberDisplay = computed(() =>
  effectiveValue.value == null ? '' : String(effectiveValue.value),
)
function onNumberTyped(value: string | number) {
  if (props.disabled) return
  const raw = String(value ?? '').trim()
  if (!raw) {
    emit('update:modelValue', '')
    return
  }
  const num = Number(raw)
  if (!Number.isFinite(num)) {
    emit('update:modelValue', raw)
    return
  }
  const precision = Number(settings.value?.precision)
  emit('update:modelValue', Number.isInteger(precision) && precision >= 0 ? Number(num.toFixed(precision)) : num)
}

const booleanOptions = computed(() => [
  {
    label: String(settings.value?.trueLabel || env.translate('FormulaInput.True')),
    value: 'true',
  },
  {
    label: String(settings.value?.falseLabel || env.translate('FormulaInput.False')),
    value: 'false',
  },
])
const booleanModel = computed(() => {
  if (effectiveValue.value === true || effectiveValue.value === 'true') return 'true'
  if (effectiveValue.value === false || effectiveValue.value === 'false') return 'false'
  return ''
})
function onBooleanSelect(value: string) {
  if (props.disabled) return
  emit('update:modelValue', value === 'true')
}

const selectOptions = computed(() => {
  const raw = Array.isArray(settings.value?.options) ? settings.value!.options! : []
  const labelField = String(settings.value?.labelField || 'label')
  const valueField = String(settings.value?.valueField || 'value')
  return raw.map((item, index) => {
    if (item && typeof item === 'object') {
      const rec = item as Record<string, any>
      return {
        label: String(rec[labelField] ?? rec.label ?? rec.value ?? ''),
        value: rec[valueField] !== undefined ? rec[valueField] : rec.value !== undefined ? rec.value : rec.label,
      }
    }
    return { label: String(item), value: item }
  })
})
const delimiter = computed(() => String(settings.value?.delimiter ?? ','))
const joinValues = computed(() => settings.value?.joinValues !== false)
const multipleSelect = computed(() => settings.value?.multiple === true)
const multiSelectedIndexes = computed(() => {
  const values = Array.isArray(effectiveValue.value)
    ? effectiveValue.value.map((item) => String(item))
    : typeof effectiveValue.value === 'string' && effectiveValue.value
      ? effectiveValue.value.split(delimiter.value)
      : []
  return selectOptions.value
    .map((item, index) => (values.includes(String(item.value)) ? String(index) : null))
    .filter((item): item is string => item !== null)
})
const singleSelectIndex = computed(() => {
  if (effectiveValue.value === undefined || effectiveValue.value === null || effectiveValue.value === '') return ''
  const index = selectOptions.value.findIndex(
    (item) => String(item.value) === String(effectiveValue.value),
  )
  return index >= 0 ? String(index) : ''
})
const singleSelectOptions = computed(() =>
  selectOptions.value.map((item, index) => ({ label: item.label, value: String(index) })),
)
function onSingleSelect(value: string) {
  if (props.disabled) return
  const item = selectOptions.value[Number(value)]
  if (item) emit('update:modelValue', item.value)
}
function onMultiSelect(event: Event) {
  if (props.disabled) return
  const selected = Array.from((event.target as HTMLSelectElement).selectedOptions)
  const values = selected.map((option) => selectOptions.value[Number(option.value)]?.value).filter((item) => item !== undefined)
  emit('update:modelValue', joinValues.value ? values.join(delimiter.value) : values)
}

function typedDateType() {
  if (settingsType.value === 'time') return 'time'
  if (settingsType.value === 'datetime') return 'datetime-local'
  return 'date'
}
const typedDateValue = computed(() => {
  const raw = effectiveValue.value == null ? '' : String(effectiveValue.value)
  return settingsType.value === 'datetime' ? raw.replace(' ', 'T') : raw
})
function onTypedDate(event: Event) {
  if (props.disabled) return
  const raw = (event.target as HTMLInputElement).value
  emit('update:modelValue', settingsType.value === 'datetime' ? raw.replace('T', ' ') : raw)
}
</script>

<template>
  <div class="vamis-condition-formula-input">
    <template v-if="useTypedControl && settingsType === 'number'">
      <Input
        type="number"
        :model-value="numberDisplay"
        :step="settings?.step"
        :min="settings?.min ?? settings?.minimum"
        :max="settings?.max ?? settings?.maximum"
        :placeholder="placeholder || env.translate('Condition.formula_placeholder')"
        :disabled="disabled"
        class="vamis-condition-formula-input__typed"
        @update:model-value="onNumberTyped"
      />
    </template>
    <template v-else-if="useTypedControl && settingsType === 'boolean'">
      <ConditionPicker
        picker-class="vamis-condition-formula-input__typed"
        :model-value="booleanModel"
        :options="booleanOptions"
        :placeholder="env.translate('Select.placeholder')"
        :disabled="disabled"
        @update:model-value="onBooleanSelect"
      />
    </template>
    <template v-else-if="useTypedControl && settingsType === 'select' && multipleSelect">
      <select
        class="vamis-condition-value__multi vamis-condition-formula-input__typed"
        multiple
        :disabled="disabled"
        :value="multiSelectedIndexes"
        @change="onMultiSelect"
      >
        <option v-for="(item, index) in selectOptions" :key="index" :value="String(index)">{{ item.label }}</option>
      </select>
    </template>
    <template v-else-if="useTypedControl && settingsType === 'select'">
      <ConditionPicker
        picker-class="vamis-condition-formula-input__typed"
        :model-value="singleSelectIndex"
        :options="singleSelectOptions"
        :placeholder="env.translate('Select.placeholder')"
        :disabled="disabled"
        @update:model-value="onSingleSelect"
      />
    </template>
    <template v-else-if="useTypedControl && ['date', 'time', 'datetime'].includes(settingsType)">
      <input
        class="vamis-condition-value__native-date vamis-condition-formula-input__typed"
        :type="typedDateType()"
        :value="typedDateValue"
        :disabled="disabled"
        @input="onTypedDate"
      >
    </template>
    <template v-else>
      <Input
        :model-value="text()"
        :placeholder="placeholder || env.translate('Condition.formula_placeholder')"
        :disabled="disabled"
        @update:model-value="directInput"
      />
    </template>
    <Button
      type="button"
      variant="outline"
      size="sm"
      class="vamis-condition-formula-input__btn"
      :disabled="disabled"
      :aria-label="env.translate('FormulaEditor.btnLabel')"
      @click="openEditor"
    >
      <VamisIcon name="function" />
    </Button>
    <ConditionFormulaDialog
      v-model:open="open"
      :model-value="modelValue"
      :formula="formula"
      @update:model-value="(value) => emit('update:modelValue', value)"
    />
  </div>
</template>
