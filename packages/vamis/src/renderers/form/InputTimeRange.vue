<script setup lang="ts">
import { computed } from 'vue'
import { Input } from '@vamis/ui'
import { readRangeValue, writeRangeValue, type SchemaObject } from '@vamis/core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const extraName = computed(() => (props.schema.extraName ? String(props.schema.extraName) : ''))
const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const range = computed({
  get() {
    if (extraName.value && name.value) {
      return {
        start: String(fieldApi.getValue(name.value) ?? ''),
        end: String(fieldApi.getValue(extraName.value) ?? ''),
      }
    }
    return readRangeValue(
      name.value ? fieldApi.getValue(name.value) : undefined,
      props.schema.delimiter,
    )
  },
  set(next) {
    if (!name.value) return
    if (extraName.value) {
      fieldApi.setValue(name.value, next.start)
      fieldApi.setValue(extraName.value, next.end)
      return
    }
    fieldApi.setValue(name.value, writeRangeValue(next, props.schema.delimiter))
  },
})
</script>

<template>
  <FormItem :schema="schema">
    <div class="flex items-center gap-2">
      <Input type="time" :model-value="String(range.start || '')" :disabled="disabled" @update:model-value="range = { ...range, start: String($event ?? '') }" />
      <span class="vamis-date-part-range__sep">至</span>
      <Input type="time" :model-value="String(range.end || '')" :disabled="disabled" @update:model-value="range = { ...range, end: String($event ?? '') }" />
    </div>
  </FormItem>
</template>
