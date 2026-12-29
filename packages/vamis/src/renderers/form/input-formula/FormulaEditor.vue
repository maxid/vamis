<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { VamisSwitch } from '@maxid-open/vamis-ui'
import { filterTpl, tryEvalFormula, useEnv } from '@maxid-open/vamis-core'
import FormulaFunctionList, {
  type FormulaFunctionDoc,
  type FormulaFunctionGroup,
} from './FormulaFunctionList.vue'
import FormulaVariableList, { type FormulaVariableNode } from './FormulaVariableList.vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
    headerText: string
    evalMode: boolean
    mixedMode: boolean
    variables: FormulaVariableNode[]
    functions: FormulaFunctionGroup[]
    variableMode: 'list' | 'tree' | 'tabs'
    variableClassName?: string
    functionClassName?: string
    data?: Record<string, unknown>
  }>(),
  {
    variableClassName: '',
    functionClassName: '',
    data: () => ({}),
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const env = useEnv()
const textarea = ref<HTMLTextAreaElement | null>(null)
const showRunPanel = ref(false)
const runContext = ref('{\n}')
const sourceMode = ref(false)

onMounted(() => {
  void nextTick(() => textarea.value?.focus())
})

watch(
  () => props.modelValue,
  () => {
    // 保持受控，外部值变化仅同步
  },
)

function currentText(): string {
  return props.modelValue ?? ''
}

function updateText(next: string) {
  emit('update:modelValue', next)
}

function onInput(event: Event) {
  updateText((event.target as HTMLTextAreaElement).value)
}

function insertRaw(text: string, cursorOffset?: number) {
  const el = textarea.value
  const current = currentText()
  const start = el?.selectionStart ?? current.length
  const end = el?.selectionEnd ?? current.length
  const next = current.slice(0, start) + text + current.slice(end)
  updateText(next)
  void nextTick(() => {
    const target = textarea.value
    if (!target) return
    target.focus()
    const pos = start + (cursorOffset ?? text.length)
    target.setSelectionRange(pos, pos)
  })
}

function insertVariable(item: FormulaVariableNode) {
  const value = item.value ?? ''
  if (!value) return
  const editorEval = props.mixedMode || props.evalMode
  insertRaw(editorEval ? value : `\${${value}}`)
}

function insertFunction(name: string) {
  const editorEval = props.mixedMode || props.evalMode
  if (editorEval) {
    insertRaw(`${name}()`, name.length + 1)
  } else {
    const text = `\${${name}()}`
    insertRaw(text, 2 + name.length + 1)
  }
}

const runState = computed<{ valid: boolean; result: string }>(() => {
  if (!showRunPanel.value) return { valid: true, result: '' }
  const source = currentText()
  if (!source.trim()) return { valid: true, result: '' }
  let context: Record<string, unknown> = { ...props.data }
  try {
    const parsed = JSON.parse(runContext.value || '{}')
    context = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : { ...props.data }
  } catch {
    // 上下文 JSON 无效时保留表单数据，结果仍按表达式求值
  }
  try {
    if (props.mixedMode) {
      const outcome = tryEvalFormula(`\${${source}}`, context, { env, report: false })
      if (!outcome.ok) throw outcome.error.error || new Error(outcome.error.message)
      return { valid: true, result: JSON.stringify(outcome.value) }
    }
    if (props.evalMode) {
      const outcome = tryEvalFormula(source, context, { env, report: false })
      if (!outcome.ok) throw outcome.error.error || new Error(outcome.error.message)
      return { valid: true, result: JSON.stringify(outcome.value) }
    }
    return { valid: true, result: String(filterTpl(source, context)) }
  } catch (err) {
    return { valid: false, result: err instanceof Error ? err.message : String(err) }
  }
})

function focusEditor() {
  textarea.value?.focus()
}

defineExpose({ focusEditor })
</script>

<template>
  <div class="vamis-input-formula-editor">
    <div class="vamis-input-formula-editor__settings">
      <FormulaFunctionList
        class="vamis-input-formula-editor__functions"
        :groups="functions"
        :function-class-name="functionClassName"
        @select="insertFunction"
      />

      <div class="vamis-input-formula-editor__content">
        <header class="vamis-input-formula-editor__header">
          <span class="vamis-input-formula-editor__header-title">{{ headerText }}</span>
          <div class="vamis-input-formula-editor__toolbar">
            <span>{{ env.translate('FormulaEditor.sourceMode') }}</span>
            <VamisSwitch v-model="sourceMode" :aria-label="env.translate('FormulaEditor.sourceMode')" />
          </div>
          <div class="vamis-input-formula-editor__toolbar">
            <span>{{ env.translate('FormulaEditor.run') }}</span>
            <VamisSwitch v-model="showRunPanel" :aria-label="env.translate('FormulaEditor.run')" />
          </div>
        </header>

        <div class="vamis-input-formula-editor__code" :class="{ 'is-source': sourceMode }">
          <textarea
            ref="textarea"
            class="vamis-input-formula-editor__textarea"
            :value="modelValue"
            spellcheck="false"
            autocomplete="off"
            @input="onInput"
          />
        </div>

        <div v-if="showRunPanel" class="vamis-input-formula-editor__run-panel">
          <div class="vamis-input-formula-editor__run-context">
            <header>{{ env.translate('FormulaEditor.runContext') }}</header>
            <textarea v-model="runContext" class="vamis-input-formula-editor__run-context-input" spellcheck="false" />
          </div>
          <div
            class="vamis-input-formula-editor__run-result"
            :class="{ 'is-error': !runState.valid }"
          >
            <header>{{ env.translate('FormulaEditor.runResult') }}</header>
            <div>{{ runState.result }}</div>
          </div>
        </div>
      </div>

      <div class="vamis-input-formula-editor__variables">
        <FormulaVariableList
          :items="variables"
          :mode="variableMode"
          :variable-class-name="variableClassName"
          @select="insertVariable"
        />
      </div>
    </div>
  </div>
</template>
