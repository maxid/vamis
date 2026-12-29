<script setup lang="ts">
import { computed } from 'vue'
import { Input, VamisSwitch } from '@maxid-open/vamis-ui'
import { useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import ConditionFormulaValue from './ConditionFormulaValue.vue'
import ConditionPicker from './ConditionPicker.vue'

const props = defineProps<{
  field: Record<string, any>
  op: string
  value: unknown
  disabled?: boolean
  formula?: SchemaObject | null
}>()
const emit = defineEmits<{ 'update:value': [value: unknown] }>()
const env = useEnv()

const needsValue = computed(() => !['is_empty', 'is_not_empty'].includes(props.op))
const isRange = computed(() => ['between', 'not_between'].includes(props.op))
const isMulti = computed(() => ['select_any_in', 'select_not_any_in'].includes(props.op))
const fieldType = computed(() => String(props.field?.type || 'text'))
const options = computed(() => {
  const raw = props.field?.options
  if (!Array.isArray(raw)) return []
  return raw.map((item: any, index: number) => {
    if (item && typeof item === 'object') {
      return {
        label: String(item.label ?? item.value ?? ''),
        value: item.value !== undefined ? item.value : item.label,
      }
    }
    return { label: String(item), value: item }
  })
})
const singleOptions = computed(() => {
  const list = options.value
  const text = props.value == null ? '' : String(props.value)
  if (list.some((item: any) => String(item.value) === text)) return list
  if (text === '') return [{ label: env.translate('Select.placeholder'), value: '' }, ...list]
  return [{ label: text, value: props.value }, ...list]
})
const singleIndex = computed(() => {
  const idx = singleOptions.value.findIndex((item: any) => String(item.value) === String(props.value))
  return idx > -1 ? idx : 0
})
const multiValues = computed(() => {
  const list = Array.isArray(props.value) ? props.value.map(String) : []
  return options.value.map((item: any, idx: number) => ({ ...item, idx, selected: list.includes(String(item.value)) }))
})
const range = computed<[unknown, unknown]>(() => {
  const raw = Array.isArray(props.value) ? props.value : []
  return [raw[0] ?? '', raw[1] ?? '']
})
const placeholder = computed(() => {
  const raw = props.field?.placeholder
  if (raw) return env.translate(String(raw))
  if (fieldType.value === 'date') return env.translate('Date.placeholder')
  if (fieldType.value === 'time') return env.translate('Time.placeholder')
  if (fieldType.value === 'datetime') return env.translate('DateTime.placeholder')
  return env.translate('Condition.placeholder')
})

function update(next: unknown) {
  emit('update:value', next)
}

function textInput(value: string | number) {
  update(String(value))
}

function numberInput(value: string | number) {
  const raw = String(value ?? '').trim()
  if (!raw) {
    update('')
    return
  }
  const num = Number(raw)
  update(Number.isFinite(num) ? num : raw)
}

function dateInput(value: string | number) {
  const raw = String(value ?? '')
  update(fieldType.value === 'datetime' ? raw.replace('T', ' ') : raw)
}

function nativeDateValue(value: unknown): string {
  const raw = value == null ? '' : String(value)
  if (fieldType.value === 'datetime') return raw.replace(' ', 'T')
  return raw
}

function dateType(): string {
  if (fieldType.value === 'time') return 'time'
  if (fieldType.value === 'datetime') return 'datetime-local'
  return 'date'
}

function onSingleSelect(event: Event) {
  const idx = Number((event.target as HTMLSelectElement).value)
  update(singleOptions.value[idx]?.value ?? '')
}

function onMultiSelect(event: Event) {
  const selected = Array.from((event.target as HTMLSelectElement).selectedOptions).map((item) => Number(item.value))
  update(selected.map((idx) => options.value[idx]?.value).filter((item: unknown) => item !== undefined))
}

function updateRange(index: 0 | 1, value: unknown) {
  const next: [unknown, unknown] = [range.value[0], range.value[1]]
  next[index] = value
  update(next)
}
function rangeDateInput(index: 0 | 1, value: string | number) {
  updateRange(index, fieldType.value === 'datetime' ? String(value).replace('T', ' ') : String(value))
}
function rangeNumberInput(index: 0 | 1, value: string | number) {
  const raw = String(value ?? '').trim()
  const num = Number(raw)
  updateRange(index, raw && Number.isFinite(num) ? num : raw)
}
</script>

<template>
  <div v-if="needsValue" class="vamis-condition-value">
    <template v-if="formula">
      <template v-if="isRange">
        <ConditionFormulaValue
          :model-value="range[0]"
          :formula="formula"
          :disabled="disabled"
          :placeholder="placeholder"
          @update:model-value="(value: unknown) => updateRange(0, value)"
        />
        <span class="vamis-condition-value__sep">~</span>
        <ConditionFormulaValue
          :model-value="range[1]"
          :formula="formula"
          :disabled="disabled"
          :placeholder="placeholder"
          @update:model-value="(value: unknown) => updateRange(1, value)"
        />
      </template>
      <ConditionFormulaValue
        v-else
        :model-value="value"
        :formula="formula"
        :disabled="disabled"
        :placeholder="placeholder"
        @update:model-value="update"
      />
    </template>
    <template v-else-if="fieldType === 'boolean'">
      <VamisSwitch
        :model-value="value === true || value === 'true'"
        :disabled="disabled"
        :aria-label="String(field?.label || '')"
        @update:model-value="update"
      />
    </template>
    <template v-else-if="fieldType === 'select'">
      <select
        v-if="isMulti"
        class="vamis-native-select vamis-condition-value__multi"
        multiple
        :disabled="disabled"
        :value="multiValues.filter((item: any) => item.selected).map((item: any) => String(item.idx))"
        @change="onMultiSelect"
      >
        <option v-for="item in multiValues" :key="item.idx" :value="String(item.idx)">{{ item.label }}</option>
      </select>
      <ConditionPicker
        v-else
        picker-class="vamis-condition-value__select"
        :model-value="String(singleIndex)"
        :options="singleOptions.map((item: any, idx: number) => ({ label: item.label, value: String(idx) }))"
        :placeholder="env.translate('Select.placeholder')"
        :disabled="disabled"
        @update:model-value="(value) => onSingleSelect({ target: { value } } as unknown as Event)"
      />
    </template>
    <template v-else-if="isRange">
      <template v-if="fieldType === 'number'">
        <Input type="number" :model-value="String(range[0] ?? '')" :disabled="disabled" :placeholder="placeholder" @update:model-value="(v: string | number) => rangeNumberInput(0, v)" />
        <span class="vamis-condition-value__sep">~</span>
        <Input type="number" :model-value="String(range[1] ?? '')" :disabled="disabled" :placeholder="placeholder" @update:model-value="(v: string | number) => rangeNumberInput(1, v)" />
      </template>
      <template v-else>
        <input
          class="vamis-condition-value__native-date"
          :type="dateType()"
          :value="nativeDateValue(range[0])"
          :disabled="disabled"
          @input="(event: Event) => rangeDateInput(0, (event.target as HTMLInputElement).value)"
        >
        <span class="vamis-condition-value__sep">~</span>
        <input
          class="vamis-condition-value__native-date"
          :type="dateType()"
          :value="nativeDateValue(range[1])"
          :disabled="disabled"
          @input="(event: Event) => rangeDateInput(1, (event.target as HTMLInputElement).value)"
        >
      </template>
    </template>
    <template v-else-if="fieldType === 'number'">
      <Input
        type="number"
        :model-value="value == null ? '' : String(value)"
        :disabled="disabled"
        :placeholder="placeholder"
        @update:model-value="numberInput"
      />
    </template>
    <template v-else-if="fieldType === 'date' || fieldType === 'time' || fieldType === 'datetime'">
      <input
        class="vamis-condition-value__native-date"
        :type="dateType()"
        :value="nativeDateValue(value)"
        :disabled="disabled"
        @input="(event: Event) => dateInput((event.target as HTMLInputElement).value)"
      >
    </template>
    <template v-else>
      <Input
        :model-value="value == null ? '' : String(value)"
        :disabled="disabled"
        :placeholder="placeholder"
        @update:model-value="textInput"
      />
    </template>
  </div>
</template>
