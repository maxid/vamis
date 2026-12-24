<script setup lang="ts">
import { computed } from 'vue'
import { Textarea } from '@maxid-open/vamis-ui'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { controlInputValue, useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const value = computed({
  get: () => controlInputValue(props.schema.name ? fieldApi.getValue(props.schema.name) : undefined),
  set: (v) => props.schema.name && fieldApi.setValue(props.schema.name, v, 'input'),
})
</script>

<template>
  <FormItem :schema="schema">
    <Textarea
      v-model="value"
      :placeholder="schema.placeholder || '输入 HTML / 纯文本（精简富文本，未引入 TinyMCE）'"
      :disabled="disabled"
      class="vamis-rich-text min-h-32 w-full"
    />
    <p class="vamis-rich-text__hint">精简实现：多行文本，不加载 TinyMCE / Froala。</p>
  </FormItem>
</template>
