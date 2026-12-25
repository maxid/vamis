<script setup lang="ts">
import { computed } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject } from '@maxid-open/vamis-core'
import JsonValueInput from './JsonValueInput.vue'

const props = defineProps<{
  schema: SchemaObject
}>()

const data = useData()
const host = useValueHost()
const name = computed(() => String(props.schema.name || ''))
const modelValue = computed(() => (name.value ? getByPath(data.value, name.value) : undefined))

function onUpdate(value: unknown) {
  if (name.value) host?.setValue(name.value, value)
}
</script>

<template>
  <JsonValueInput
    :model-value="modelValue"
    :placeholder="schema.placeholder ? String(schema.placeholder) : undefined"
    :disabled="schema.disabled === true"
    :data-field="name"
    @update:model-value="onUpdate"
  />
</template>
