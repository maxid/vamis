<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import {
  getPathValue,
  provideData,
  provideFormApi,
  provideScoped,
  setPathValue,
  useScoped,
  type NodeState,
} from '@vamis/core'
import { provideComboRadio, provideForm, type ComboRadioApi } from './formContext'

const props = defineProps<{
  row: Record<string, any>
  persist: () => void
  mode?: string
  index?: number
  onRadioChange?: ComboRadioApi['onChange']
  superData?: Record<string, any>
  canAccessSuperData?: boolean
  fieldErrors?: Record<string, string>
}>()

// Each Combo row is its own name scope; componentId still uses the shared registry.
provideScoped(useScoped())

const errors = reactive<Record<string, string>>({})
const inheritedData = {
  ...(props.canAccessSuperData ? props.superData || {} : {}),
}
const rowData = reactive<Record<string, any>>({})
function syncRowData() {
  const next = {
    ...(props.index == null ? {} : { index: props.index, __index: props.index }),
    ...props.row,
  }
  for (const key of Object.keys(rowData)) {
    if (!(key in next)) delete rowData[key]
  }
  Object.assign(rowData, next)
}
watch(
  () => [props.row, props.index] as const,
  syncRowData,
  { immediate: true, deep: true },
)
watch(
  () => props.fieldErrors,
  (next) => {
    for (const key of Object.keys(errors)) {
      if (!next?.[key]) delete errors[key]
    }
    if (!next) return
    for (const [key, message] of Object.entries(next)) errors[key] = message
  },
  { immediate: true, deep: true },
)
provideData(computed(() => ({ ...inheritedData, ...rowData })))
const store = {
  id: 'combo-row',
  type: 'combo-row',
  data: rowData,
  pristine: props.row,
  fetching: false,
  saving: false,
  errors,
  items: [],
  page: 1,
  perPage: 10,
  total: 0,
  query: {},
  selectedItems: [],
  inited: true,
} as NodeState

function getValue(name: string) {
  const own = getPathValue(props.row, name)
  if (own !== undefined) return own
  if (name === 'index' || name === '__index') return props.index
  if (!props.canAccessSuperData) return own
  return getPathValue(inheritedData, name)
}

function setValue(name: string, value: unknown) {
  setPathValue(props.row, name, value)
  if (errors[name]) delete errors[name]
  props.persist()
}

function setData(values: Record<string, any>) {
  Object.assign(props.row, values)
  props.persist()
}

function setError(name: string, message: string) {
  errors[name] = message
}

function clearErrors() {
  for (const key of Object.keys(errors)) delete errors[key]
}

function validateItem(name: string) {
  if (name && errors[name]) delete errors[name]
  return { error: '', value: getValue(name) }
}

provideForm({
  store,
  mode: props.mode,
  getValue,
  setValue,
  submit: async () => true,
  reset: () => undefined,
  clear: () => undefined,
  setError,
  clearErrors,
  validateItem,
})
provideFormApi({
  getValue,
  setValue,
  setData,
  getData: () => ({ ...inheritedData, ...props.row }),
})
provideComboRadio({
  index: props.index ?? 0,
  onChange: props.onRadioChange,
})
</script>

<template>
  <slot />
</template>
