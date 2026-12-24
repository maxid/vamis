<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import {
  SchemaRenderer,
  asArray,
  collectValidateMessages,
  useEnv,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useForm } from '../../formContext'
import FormItem from '../FormItem.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const env = useEnv()
const ACTION_TYPES = new Set(['action', 'button', 'submit', 'reset'])
const validatorKey = Symbol('input-group')

const sourceBody = computed(() =>
  asArray(props.schema.body || props.schema.controls).filter(
    (node): node is SchemaObject => !!node && typeof node === 'object' && !Array.isArray(node),
  ),
)
const body = computed(() =>
  sourceBody.value.map((item) => {
    if (ACTION_TYPES.has(String(item.type))) return item
    return { ...item, label: false as const, inputOnly: true }
  }),
)
const errorMode = computed(() => {
  const config = props.schema.validationConfig
  if (config && typeof config === 'object' && !Array.isArray(config) && config.errorMode === 'partial') {
    return 'partial'
  }
  return 'full'
})
const delimiter = computed(() => {
  const config = props.schema.validationConfig
  if (config && typeof config === 'object' && !Array.isArray(config) && typeof config.delimiter === 'string' && config.delimiter) {
    return config.delimiter
  }
  return '; '
})

function syncGroupError(): boolean {
  const name = props.schema.name ? String(props.schema.name) : ''
  if (!name || !form) return true
  const lines: string[] = []
  sourceBody.value.forEach((child, index) => {
    if (!child.name) return
    const messages = collectValidateMessages(
      child,
      form.getValue(String(child.name)),
      form.store.data,
      env.translate,
    )
    if (!messages.length) return
    const label = child.label != null && child.label !== false && String(child.label) ? String(child.label) : ''
    const identifier = label ? `(${index + 1})${label}` : `(${index + 1})`
    lines.push(`${identifier}: ${messages.join(delimiter.value)}`)
  })
  if (lines.length) {
    form.store.errors[name] = lines.join('\n')
    return false
  }
  delete form.store.errors[name]
  return true
}

onMounted(() => {
  form?.registerPendingValidator?.(validatorKey, syncGroupError)
})
onBeforeUnmount(() => {
  form?.unregisterPendingValidator?.(validatorKey)
})
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-input-group" :class="errorMode === 'partial' ? 'is-partial' : 'is-full'">
      <SchemaRenderer v-for="(node, i) in body" :key="i" :schema="node" :disabled="disabled" />
    </div>
  </FormItem>
</template>
