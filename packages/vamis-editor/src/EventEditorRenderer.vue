<script setup lang="ts">
import { computed } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject } from '@maxid-open/vamis-core'
import EventEditor from './EventEditor.vue'

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()
const data = useData()
const host = useValueHost()
const value = computed(
  () => (props.schema.name ? (getByPath(data.value, props.schema.name) as Record<string, any> | undefined) : undefined),
)
const componentType = computed(() => String((data.value as Record<string, any>)?.type || ''))
const isDisabled = computed(() => props.disabled === true || props.schema.disabled === true)

function change(next: Record<string, any>) {
  if (props.schema.name && !isDisabled.value) host?.setValue(props.schema.name, next)
}
</script>

<template>
  <EventEditor
    :value="value"
    :component-type="componentType"
    :disabled="isDisabled"
    @change="change"
  />
</template>
