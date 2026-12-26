<script setup lang="ts">
import { ref, watch } from 'vue'
import { Textarea } from '@maxid-open/vamis-ui'
import { useEditorTranslate } from './editor-i18n'

const translate = useEditorTranslate()

const props = defineProps<{
  modelValue?: unknown
  placeholder?: string
  rows?: number
  disabled?: boolean
}>()
const emit = defineEmits<{
  'update:modelValue': [value: unknown]
}>()

const draft = ref('')
const invalid = ref(false)

function format(value: unknown): string {
  if (value === undefined) return ''
  if (typeof value === 'string') return value
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

watch(
  () => props.modelValue,
  (value) => {
    draft.value = format(value)
    invalid.value = false
  },
  { immediate: true },
)

function onInput(raw: string | number) {
  const text = String(raw)
  draft.value = text
  if (!text.trim()) {
    invalid.value = false
    emit('update:modelValue', undefined)
    return
  }
  try {
    const parsed = JSON.parse(text)
    invalid.value = false
    emit('update:modelValue', parsed)
  } catch {
    invalid.value = true
  }
}
</script>

<template>
  <div class="space-y-1">
    <Textarea
      :model-value="draft"
      :placeholder="placeholder"
      :disabled="disabled"
      class="min-h-16 font-mono text-xs"
      :class="invalid ? 'border-destructive' : ''"
      :rows="rows"
      @update:model-value="onInput"
    />
    <p v-if="invalid" class="text-[11px] text-destructive">{{ translate('Editor.jsonField.invalidJson') }}</p>
  </div>
</template>
