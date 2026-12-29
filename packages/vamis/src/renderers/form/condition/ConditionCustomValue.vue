<script setup lang="ts">
import { computed, reactive, watch } from 'vue'
import { SchemaRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { provideQuickEditDraft } from '../../../formContext'

const CUSTOM_VALUE_KEY = '__cb_custom_value'

const props = defineProps<{
  schema: SchemaObject
  modelValue: unknown
  disabled?: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>()

const draft = reactive<Record<string, unknown>>({ [CUSTOM_VALUE_KEY]: props.modelValue })
provideQuickEditDraft(draft, (_name, value) => {
  emit('update:modelValue', value)
})
watch(
  () => props.modelValue,
  (next) => {
    draft[CUSTOM_VALUE_KEY] = next
  },
)
const innerSchema = computed<SchemaObject>(() => ({
  ...props.schema,
  name: CUSTOM_VALUE_KEY,
  label: false,
  inputOnly: true,
  changeImmediately: true,
  disabled: props.disabled === true || props.schema.disabled === true,
}))
</script>

<template>
  <div class="vamis-condition-custom-value">
    <SchemaRenderer :schema="innerSchema" :disabled="disabled" />
  </div>
</template>
