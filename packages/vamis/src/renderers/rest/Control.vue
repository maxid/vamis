<script setup lang="ts">
import { computed } from 'vue'
import { SchemaRenderer, asArray, getByPath, useData, type SchemaObject } from '@vamis/core'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const children = computed(() => asArray(props.schema.body ?? props.schema.control))
const value = computed(() =>
  typeof props.schema.name === 'string' ? getByPath(data.value, props.schema.name) : undefined,
)
const extraData = computed(() => ({ value: value.value }))
const formItemSchema = computed(() => {
  const { name: _name, ...rest } = props.schema
  return rest as SchemaObject
})
</script>

<template>
  <FormItem :schema="formItemSchema">
    <SchemaRenderer
      v-for="(child, i) in children"
      :key="i"
      :schema="child"
      :extra-data="extraData"
      :disabled="disabled"
    />
  </FormItem>
</template>
