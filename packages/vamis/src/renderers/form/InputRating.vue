<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@vamis/ui'
import { resolveClassName, useData, type SchemaObject } from '@vamis/core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const data = useData()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const count = computed(() => Number(props.schema.count || 5))
const value = computed({
  get: () => Number(props.schema.name ? fieldApi.getValue(props.schema.name) : 0) || 0,
  set: (v: number) => props.schema.name && fieldApi.setValue(props.schema.name, v),
})
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-rating">
      <Button
        v-for="n in count"
        :key="n"
        type="button"
        variant="ghost"
        size="icon-xs"
        class="vamis-rating__btn"
        :disabled="disabled"
        @click="value = n"
      >
        <span
          class="vamis-rating__star"
          :class="[{ 'is-on': n <= value }, resolveClassName(schema.charClassName, data)]"
        >★</span>
      </Button>
      <span class="vamis-rating__value" :class="resolveClassName(schema.textClassName, data)">{{ value }}/{{ count }}</span>
    </div>
  </FormItem>
</template>
