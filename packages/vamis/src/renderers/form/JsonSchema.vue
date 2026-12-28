<script setup lang="ts">
import { computed } from 'vue'
import { useData, resolveValue, type SchemaObject } from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import FormItem from '../FormItem.vue'
import Field from './jsonschema/Field.vue'
import { JSON_SCHEMA_RUNTIME_LOCALES } from './JsonSchema.locale'

registerComponentRuntimeLocales(JSON_SCHEMA_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()

const fieldName = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const rawJson = computed(() => props.schema.schema ?? props.schema.jsonSchema ?? { type: 'object', properties: {} })
const jsonSchema = computed<Record<string, any>>(() => {
  const raw = rawJson.value
  if (typeof raw === 'string') {
    const resolved = raw.includes('${') ? resolveValue(raw, data.value) : raw
    if (resolved && typeof resolved === 'object') return resolved as Record<string, any>
    try {
      const parsed = JSON.parse(String(resolved ?? raw))
      return parsed && typeof parsed === 'object' ? parsed : { type: 'object', properties: {} }
    } catch {
      return { type: 'object', properties: {} }
    }
  }
  return raw && typeof raw === 'object' ? (raw as Record<string, any>) : { type: 'object', properties: {} }
})
const value = computed(() => {
  const raw = fieldName.value ? fieldApi.getValue(fieldName.value) : props.schema.value
  return raw
})
function update(next: unknown) {
  if (fieldName.value) fieldApi.setValue(fieldName.value, next)
}
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-json-schema">
      <Field
        :key="JSON.stringify(jsonSchema)"
        :schema="jsonSchema"
        :model-value="value"
        :disabled="locked"
        @update:model-value="update"
      />
    </div>
  </FormItem>
</template>
