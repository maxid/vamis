<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Button, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, Input, VamisIcon } from '@maxid-open/vamis-ui'
import { parse, resolveValue, useData, useEnv, type SchemaObject } from '@maxid-open/vamis-core'

const props = defineProps<{
  modelValue: unknown
  formula: SchemaObject
  disabled?: boolean
  placeholder?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: unknown] }>()
const env = useEnv()
const data = useData()
const open = ref(false)
const draft = ref('')
const error = ref('')
const textarea = ref<HTMLTextAreaElement | null>(null)

const evalMode = computed(() => props.formula.evalMode !== false)
const mixedMode = computed(() => props.formula.mixedMode === true)
const text = computed(() => (props.modelValue == null ? '' : String(props.modelValue)))
const variables = computed(() => {
  const raw = props.formula.variables
  let list = raw
  if (typeof raw === 'string' && raw.includes('${')) list = resolveValue(raw, data.value)
  if (!Array.isArray(list)) return []
  const out: Array<{ label: string; value: string }> = []
  const walk = (items: unknown[]) => {
    for (const item of items) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, unknown>
      if (Array.isArray(rec.children)) walk(rec.children as unknown[])
      else out.push({ label: String(rec.label ?? rec.value ?? ''), value: String(rec.value ?? rec.name ?? '') })
    }
  }
  walk(list)
  return out
})

function directInput(value: string | number) {
  if (props.disabled) return
  emit('update:modelValue', String(value))
}

function openEditor() {
  if (props.disabled) return
  let initial = text.value
  if (mixedMode.value) {
    const matched = initial.match(/^\s*\$\{([\s\S]+)\}\s*$/)
    if (matched) initial = matched[1]
  }
  draft.value = initial
  error.value = ''
  open.value = true
  void nextTick(() => textarea.value?.focus())
}

function insert(textValue: string) {
  const textareaValue = textarea.value
  if (!textareaValue) {
    draft.value += textValue
    return
  }
  const start = textareaValue.selectionStart ?? draft.value.length
  const end = textareaValue.selectionEnd ?? draft.value.length
  draft.value = draft.value.slice(0, start) + textValue + draft.value.slice(end)
  void nextTick(() => {
    const pos = start + textValue.length
    textareaValue.focus()
    textareaValue.setSelectionRange(pos, pos)
  })
}

function confirm() {
  const value = draft.value
  try {
    if (value) parse(value, { evalMode: mixedMode.value ? true : evalMode.value, allowFilter: false } as never)
  } catch (err) {
    error.value = env.translate('FormulaEditor.invalidData', {
      err: err instanceof Error ? err.message : String(err),
    })
    return
  }
  let next: unknown = value
  if (mixedMode.value && value) {
    try {
      const ast: any = parse(value, { evalMode: true, allowFilter: false } as never)
      if (ast?.type === 'string') next = ast.value
      else if (ast?.type === 'template' && ast.body?.length === 1 && ast.body[0]?.type === 'template_raw') next = ast.body[0].value
      else next = `\${${value}}`
    } catch {
      next = `\${${value}}`
    }
  }
  emit('update:modelValue', next)
  open.value = false
}
</script>

<template>
  <div class="vamis-condition-formula-input">
    <Input
      :model-value="text"
      :placeholder="placeholder || env.translate('Condition.formula_placeholder')"
      :disabled="disabled"
      @update:model-value="directInput"
    />
    <Button
      type="button"
      variant="outline"
      size="sm"
      class="vamis-condition-formula-input__btn"
      :disabled="disabled"
      :aria-label="env.translate('FormulaEditor.btnLabel')"
      @click="openEditor"
    >
      <VamisIcon name="function" />
    </Button>
    <Dialog :open="open" @update:open="(value) => { if (!value) open = false }">
      <DialogContent class="vamis-formula-dialog">
        <DialogHeader>
          <DialogTitle>{{ env.translate('FormulaEditor.title') }}</DialogTitle>
        </DialogHeader>
        <div class="vamis-condition-formula-input__editor">
          <textarea
            ref="textarea"
            v-model="draft"
            class="vamis-formula-editor__textarea"
            spellcheck="false"
            :placeholder="env.translate('Condition.formula_placeholder')"
            @input="error = ''"
          />
          <div v-if="variables.length" class="vamis-condition-formula-input__vars">
            <button
              v-for="item in variables"
              :key="item.value + item.label"
              type="button"
              class="vamis-formula-editor__list-item"
              @click="insert(item.value)"
            >{{ item.label }}</button>
          </div>
        </div>
        <DialogFooter class="vamis-formula-dialog__footer">
          <span v-if="error" class="vamis-formula-dialog__error">{{ error }}</span>
          <Button type="button" variant="outline" @click="open = false">{{ env.translate('cancel') }}</Button>
          <Button type="button" @click="confirm">{{ env.translate('confirm') }}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>
