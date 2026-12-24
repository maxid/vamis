<script setup lang="ts">
import { computed } from 'vue'
import { useData, type SchemaObject } from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import Field from './schemaeditor/Field.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()

const DEFAULT_TYPES = [
  { label: '字符串', value: 'string' },
  { label: '数字', value: 'number' },
  { label: '整数', value: 'integer' },
  { label: '布尔', value: 'boolean' },
  { label: 'Null', value: 'null' },
  { label: '对象', value: 'object' },
  { label: '数组', value: 'array' },
]

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const rawValue = computed(() => (name.value ? fieldApi.getValue(name.value) : props.schema.value))
const definitions = computed<Record<string, any>>(() =>
  props.schema.definitions && typeof props.schema.definitions === 'object'
    ? (props.schema.definitions as Record<string, any>)
    : {},
)
const types = computed(() => {
  const disabledTypes = Array.isArray(props.schema.disabledTypes)
    ? props.schema.disabledTypes.map(String)
    : ['null']
  const list = [...DEFAULT_TYPES]
  for (const key of Object.keys(definitions.value)) {
    const def = definitions.value[key]
    if (def && typeof def === 'object' && def.title && def.type) {
      list.push({ label: String(def.title), value: key })
    }
  }
  return list.filter((item) => !disabledTypes.includes(item.value))
})
const value = computed<Record<string, any>>(() => {
  const raw = rawValue.value
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, any>
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed
    } catch {
      // fall through
    }
  }
  return { type: 'object', properties: {}, required: [] }
})
const rootTypeMutable = computed(() => props.schema.rootTypeMutable === true)
const showRootInfo = computed(() => props.schema.showRootInfo === true)
const rootShowHeader = computed(() =>
  value.value.type === 'object' || value.value.type === 'array'
    ? !!showRootInfo.value
    : true,
)

function update(next: Record<string, any>) {
  if (name.value) fieldApi.setValue(name.value, next)
}
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-schema-editor">
      <Field
        :value="value"
        :types="types"
        :definitions="definitions"
        :disabled="locked"
        :type-mutable="rootTypeMutable"
        :show-header="rootShowHeader"
        @update:value="update"
      />
    </div>
  </FormItem>
</template>
