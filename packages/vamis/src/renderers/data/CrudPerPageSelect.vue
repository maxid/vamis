<script setup lang="ts">
import { computed } from 'vue'
import { provideData, useData, useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import Select from '../form/Select.vue'

const props = defineProps<{
  value: number
  options: number[]
  mobile?: boolean
  disabled?: boolean
  popOverContainerSelector?: string
}>()
const emit = defineEmits<{
  change: [value: number]
}>()
const env = useEnv()
const parentData = useData()
const name = '__vamisCrudPerPage'
provideData(computed(() => ({ ...parentData.value, [name]: props.value })))
const schema = computed<SchemaObject>(() => ({
  type: 'select',
  name,
  label: false,
  inputOnly: true,
  clearable: false,
  disabled: props.disabled,
  popOverContainerSelector: props.popOverContainerSelector,
  options: props.options.map((count) => ({
    label: props.mobile ? `${count} 条/页` : String(count),
    value: count,
  })),
}))
</script>

<template>
  <div class="vamis-crud-page-switch" data-vamis-crud-per-page>
    <span v-if="!mobile">{{ env.translate('CRUD.perPage') }}</span>
    <Select
      :schema="schema"
      :disabled="disabled"
      :value="value"
      @value-change="emit('change', Number($event))"
    />
  </div>
</template>
