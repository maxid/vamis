<script setup lang="ts">
import { computed } from 'vue'
import { Textarea } from '@maxid-open/vamis-ui'
import { useEnv, type SchemaObject } from '@maxid-open/vamis-core'
import { controlInputValue, useFieldValue, useForm } from '../../formContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { INPUT_RICH_TEXT_RUNTIME_LOCALES } from './InputRichText.locale'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const env = useEnv()
registerComponentRuntimeLocales(INPUT_RICH_TEXT_RUNTIME_LOCALES)
const fieldApi = useFieldValue(() => props.schema)
const value = computed({
  get: () => controlInputValue(props.schema.name ? fieldApi.getValue(props.schema.name) : undefined),
  set: (v) => props.schema.name && fieldApi.setValue(props.schema.name, v, 'input'),
})
const placeholder = computed(() => {
  const raw = props.schema.placeholder
  if (raw != null && String(raw) !== '') return String(raw)
  return translateComponentRuntime(env, 'InputRichText.runtime.placeholder', {
    fallback: '输入 HTML / 纯文本（精简富文本，未引入 TinyMCE）',
  })
})
const hint = computed(() =>
  translateComponentRuntime(env, 'InputRichText.runtime.hint', {
    fallback: '精简实现：多行文本，不加载 TinyMCE / Froala。',
  }),
)
</script>

<template>
  <FormItem :schema="schema">
    <Textarea
      v-model="value"
      :placeholder="placeholder"
      :disabled="disabled"
      class="vamis-rich-text min-h-32 w-full"
    />
    <p class="vamis-rich-text__hint">{{ hint }}</p>
  </FormItem>
</template>
