<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import {
  SchemaRenderer,
  autoFillConfig,
  provideFormApi,
  resolveValue,
  useEnv,
  type PlainObject,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { provideQuickEditDraft } from '../../formContext'

const props = defineProps<{
  schema: SchemaObject
  data: PlainObject
}>()

const emit = defineEmits<{
  confirm: [selection: unknown]
  cancel: []
}>()

const env = useEnv()
const config = computed(() => autoFillConfig(props.schema))

function resolveDefaultSelection(raw: unknown, data: PlainObject): unknown {
  if (typeof raw === 'string' && raw.includes('$')) return resolveValue(raw, data)
  return raw
}

const initialSelection = resolveDefaultSelection(
  config.value?.defaultSelection,
  props.data,
)
const draft = reactive<Record<string, any>>({
  selectedItems: initialSelection ?? [],
})
const form = provideQuickEditDraft(draft)
provideFormApi({
  getValue: form.getValue,
  setValue: form.setValue,
  getData: () => ({ ...draft }),
  setData: (values: PlainObject) => {
    Object.assign(draft, values)
  },
  clearErrors: form.clearErrors,
  validateItem: form.validateItem,
})

const pickerSchema = computed<SchemaObject>(() => {
  const cfg = config.value
  if (!cfg) return { type: 'tpl', tpl: '' }
  const pickerSchema: SchemaObject = {
    type: 'crud',
    mode: 'table',
    bodyClassName: 'mb-0',
    affixHeader: false,
    alwaysShowPagination: true,
    keepItemSelectionOnPageChange: true,
    headerToolbar: [],
    footerToolbar: [
      { type: 'pagination', align: 'left' },
      { type: 'bulkActions', align: 'right', className: 'ml-2' },
    ],
    multiple: cfg.multiple,
    columns: cfg.columns,
  }
  if (cfg.filter) pickerSchema.filter = cfg.filter
  const schema: SchemaObject = {
    type: 'picker',
    embed: true,
    joinValues: false,
    strictMode: false,
    label: false,
    multiple: cfg.multiple,
    name: 'selectedItems',
    options: [],
    required: true,
    valueField: cfg.valueField || 'value',
    pickerSchema,
  }
  if (cfg.labelField) schema.labelField = cfg.labelField
  if (cfg.api) schema.source = cfg.api
  return schema
})

const selectedItems = computed(() => {
  const value = draft.selectedItems
  if (value == null || value === '') return []
  return Array.isArray(value) ? value : [value]
})

watch(
  selectedItems,
  (items) => {
    if (items.length && form.store.errors.selectedItems) {
      delete form.store.errors.selectedItems
    }
  },
)

function confirm() {
  if (!selectedItems.value.length) {
    const message = env.translate('validate.isRequired')
    form.setError('selectedItems', message === 'validate.isRequired' ? '这是必填项' : message)
    return
  }
  emit('confirm', draft.selectedItems)
}

defineExpose({ confirm })
</script>

<template>
  <div class="vamis-auto-fill-suggestion suggestion-form">
    <SchemaRenderer
      :schema="pickerSchema"
      :extra-data="{ ...data, items: [] }"
    />
  </div>
</template>
