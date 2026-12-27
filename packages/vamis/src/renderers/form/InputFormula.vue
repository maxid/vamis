<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref } from 'vue'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  VamisIcon,
} from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  filterTpl,
  parse,
  resolveValue,
  runOnEvent,
  tryEvalFormula,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import { INPUT_FORMULA_RUNTIME_LOCALES } from './InputFormula.locale'

interface FormulaVariable { label: string; value: string; children?: FormulaVariable[] }
interface FormulaFunction { label: string; value?: string; name?: string; children?: FormulaFunction[] }

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const env = useEnv()
registerComponentRuntimeLocales(INPUT_FORMULA_RUNTIME_LOCALES)
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()

const DEFAULT_FUNCTIONS: FormulaFunction[] = [
  { label: 'COUNT', value: 'COUNT' },
  { label: 'SUM', value: 'SUM' },
  { label: 'AVG', value: 'AVG' },
  { label: 'MAX', value: 'MAX' },
  { label: 'MIN', value: 'MIN' },
  { label: 'IF', value: 'IF' },
  { label: 'AND', value: 'AND' },
  { label: 'OR', value: 'OR' },
  { label: 'NOT', value: 'NOT' },
  { label: 'NOW', value: 'NOW' },
  { label: 'TODAY', value: 'TODAY' },
  { label: 'DATETOSTR', value: 'DATETOSTR' },
  { label: 'DATE', value: 'DATE' },
  { label: 'CONCATENATE', value: 'CONCATENATE' },
  { label: 'LEN', value: 'LEN' },
  { label: 'UPPER', value: 'UPPER' },
  { label: 'LOWER', value: 'LOWER' },
]

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const rawValue = computed(() => {
  const value = name.value ? fieldApi.getValue(name.value) : props.schema.value
  return value == null ? '' : value
})
const evalMode = computed(() => {
  if (props.schema.evalMode === undefined) return true
  return props.schema.evalMode !== false
})
const mixedMode = computed(() => props.schema.mixedMode === true)
const inputMode = computed(() => {
  const mode = String(props.schema.inputMode || 'input-button')
  return ['button', 'input-button', 'input-group'].includes(mode) ? mode : 'input-button'
})
const allowInput = computed(() => props.schema.allowInput !== false)
const open = ref(false)
const draft = ref('')
const error = ref('')
const runResult = ref('')
const runError = ref(false)
const textarea = ref<HTMLTextAreaElement | null>(null)
const variableKeyword = ref('')
const functionKeyword = ref('')

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string' && value.includes('${')) {
    const resolved = resolveValue(value, data.value)
    return Array.isArray(resolved) ? resolved : []
  }
  return []
}

function flattenNodes(raw: unknown[]): FormulaVariable[] {
  const out: FormulaVariable[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const label = String(rec.label ?? rec.name ?? rec.value ?? '')
    const value = String(rec.value ?? rec.name ?? label)
    const children = Array.isArray(rec.children)
      ? flattenNodes(rec.children as unknown[])
      : undefined
    out.push({ label, value, ...(children ? { children } : {}) })
  }
  return out
}

const variables = computed<FormulaVariable[]>(() => flattenNodes(asArray(props.schema.variables)))
const functions = computed<FormulaFunction[]>(() => {
  const configured = asArray(props.schema.functions)
  const list = configured.length
    ? configured.flatMap((item, index) => {
        if (!item || typeof item !== 'object') return [{ label: String(item), value: String(item) }]
        const rec = item as Record<string, unknown>
        if (Array.isArray(rec.children)) return flattenNodes(rec.children as unknown[])
        const fnName = String(rec.name ?? rec.value ?? rec.label ?? `fn${index}`)
        return [{ label: String(rec.label ?? fnName), value: fnName }]
      })
    : DEFAULT_FUNCTIONS
  return list
})

const shownVariables = computed(() => {
  const q = variableKeyword.value.trim().toLowerCase()
  return q
    ? variables.value.filter((item) => item.label.toLowerCase().includes(q) || item.value.toLowerCase().includes(q))
    : variables.value
})
const shownFunctions = computed(() => {
  const q = functionKeyword.value.trim().toLowerCase()
  return q ? functions.value.filter((item) => item.label.toLowerCase().includes(q)) : functions.value
})

function value2EditorValue(value: unknown): string {
  if (
    mixedMode.value &&
    typeof value === 'string' &&
    /^\s*\$\{([\s\S]+)\}\s*$/.test(value)
  ) {
    return value.replace(/^\s*\$\{([\s\S]+)\}\s*$/, '$1')
  }
  if (typeof value !== 'string') {
    try {
      return JSON.stringify(value)
    } catch {
      return ''
    }
  }
  if (!value) return ''
  if (mixedMode.value) {
    return value.includes('${') ? value : JSON.stringify(value)
  }
  return value
}

function validateText(text: string): string {
  if (!text) return ''
  try {
    parse(text, { evalMode: mixedMode.value ? true : evalMode.value, allowFilter: false } as never)
    return ''
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return env.translate('FormulaEditor.invalidData', { err: message })
  }
}

function storedValidateText(value: unknown): string {
  if (value == null || value === '') return ''
  const text = String(value)
  try {
    parse(text, { evalMode: mixedMode.value ? false : evalMode.value, allowFilter: false } as never)
    return ''
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return env.translate('FormulaEditor.invalidData', { err: message })
  }
}

async function emitChange(next: unknown): Promise<boolean> {
  const payload = { ...data.value, value: next, ...(name.value ? { [name.value]: next } : {}) }
  const event = createVamisEvent('change', payload)
  await runOnEvent(props.schema, 'change', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  return !event.prevented
}

async function writeValue(next: unknown) {
  if (!(await emitChange(next))) return
  if (name.value) fieldApi.setValue(name.value, next)
}

function openEditor() {
  if (locked.value) return
  draft.value = value2EditorValue(rawValue.value)
  error.value = ''
  runResult.value = ''
  runError.value = false
  variableKeyword.value = ''
  functionKeyword.value = ''
  open.value = true
  void nextTick(() => textarea.value?.focus())
}

function onInputChange(value: string | number) {
  if (locked.value || !allowInput.value) return
  void writeValue(String(value))
}

function insertText(text: string) {
  const el = textarea.value
  if (!el) {
    draft.value += text
    return
  }
  const start = el.selectionStart ?? draft.value.length
  const end = el.selectionEnd ?? draft.value.length
  draft.value = draft.value.slice(0, start) + text + draft.value.slice(end)
  error.value = ''
  void nextTick(() => {
    el.focus()
    const pos = start + text.length
    el.setSelectionRange(pos, pos)
  })
}

function insertVariable(item: FormulaVariable) {
  insertText(evalMode.value || mixedMode.value ? item.value : item.value)
}

function insertFunction(item: FormulaFunction) {
  insertText(`${item.value || item.label}(`)
}

function confirmEditor() {
  const value = draft.value
  const validation = validateText(value)
  if (validation) {
    error.value = validation
    return
  }
  let result: unknown = value
  if (mixedMode.value && typeof value === 'string') {
    try {
      const ast: any = parse(value, { evalMode: true, allowFilter: false } as never)
      if (ast?.type === 'string') result = ast.value
      else if (
        ast?.type === 'template' &&
        Array.isArray(ast.body) &&
        ast.body.length === 1 &&
        ast.body[0]?.type === 'template_raw'
      ) {
        result = ast.body[0].value
      } else {
        result = `\${${value}}`
      }
    } catch {
      result = `\${${value}}`
    }
  }
  error.value = ''
  void writeValue(result)
  open.value = false
}

function runFormula() {
  runError.value = false
  if (!draft.value.trim()) {
    runResult.value = ''
    return
  }
  try {
    if (mixedMode.value) {
      const outcome = tryEvalFormula(`\${${draft.value}}`, data.value, { env, report: false })
      if (!outcome.ok) throw outcome.error.error || new Error(outcome.error.message)
      runResult.value = JSON.stringify(outcome.value)
    } else if (evalMode.value) {
      const outcome = tryEvalFormula(draft.value, data.value, { env, report: false })
      if (!outcome.ok) throw outcome.error.error || new Error(outcome.error.message)
      runResult.value = JSON.stringify(outcome.value)
    } else {
      runResult.value = filterTpl(draft.value, data.value)
    }
  } catch (err) {
    runError.value = true
    runResult.value = err instanceof Error ? err.message : String(err)
  }
}

function validateControl() {
  return storedValidateText(rawValue.value) || true
}

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  getValue: () => rawValue.value,
  getData: () => ({ value: rawValue.value, ...(name.value ? { [name.value]: rawValue.value } : {}) }),
  validateControl,
}
scoped?.register(api as never)
onBeforeUnmount(() => scoped?.unregister(api as never))

const buttonLabel = computed(() => String(props.schema.btnLabel || env.translate('FormulaEditor.btnLabel')))
const title = computed(() => String(props.schema.title || env.translate('FormulaEditor.title')))
const placeholder = computed(() => String(props.schema.placeholder ?? ''))
const btnVariant = computed(() => {
  const level = String(props.schema.level || '')
  if (level === 'primary') return 'default'
  if (level === 'danger') return 'destructive'
  if (level === 'link') return 'link'
  return 'outline'
})
</script>

<template>
  <FormItem :schema="schema">
    <div class="vamis-formula-picker" :class="{ 'is-input-group': inputMode === 'input-group', 'is-button': inputMode === 'button' }">
      <template v-if="inputMode === 'button'">
        <Button
          type="button"
          class="vamis-formula-picker__button w-full"
          :variant="btnVariant"
          :disabled="locked"
          @click="openEditor"
        >
          <VamisIcon name="function" class="vamis-formula-picker__icon" />
          <span>{{ buttonLabel }}</span>
        </Button>
      </template>
      <template v-else>
        <Input
          class="vamis-formula-picker__input"
          :model-value="String(rawValue)"
          :disabled="locked"
          :readonly="!allowInput"
          :placeholder="placeholder"
          @update:model-value="onInputChange"
        />
        <Button
          v-if="inputMode === 'input-button'"
          type="button"
          variant="outline"
          class="vamis-formula-picker__action"
          :disabled="locked"
          :aria-label="env.translate('FormulaEditor.btnLabel')"
          @click="openEditor"
        >
          <VamisIcon name="function" class="vamis-formula-picker__icon" />
        </Button>
        <a
          v-else
          class="vamis-formula-picker__toggler"
          role="button"
          tabindex="0"
          @click="openEditor"
          @keydown.enter.prevent="openEditor"
        >
          <VamisIcon name="function" class="vamis-formula-picker__icon" />
        </a>
      </template>

      <Dialog :open="open" @update:open="(v) => { if (!v) open = false }">
        <DialogContent class="vamis-formula-dialog">
          <DialogHeader>
            <DialogTitle>{{ title }}</DialogTitle>
          </DialogHeader>
          <div class="vamis-formula-editor">
            <div class="vamis-formula-editor__main">
              <textarea
                ref="textarea"
                v-model="draft"
                class="vamis-formula-editor__textarea"
                spellcheck="false"
                :placeholder="env.translate('Condition.formula_placeholder')"
                @input="error = ''"
              />
              <div class="vamis-formula-editor__runbar">
                <Button type="button" variant="outline" size="sm" @click="runFormula">
                  {{ env.translate('FormulaEditor.run') }}
                </Button>
                <span
                  v-if="runResult || runError"
                  class="vamis-formula-editor__run-result"
                  :class="{ 'is-error': runError }"
                >{{ runResult }}</span>
              </div>
            </div>
            <aside v-if="variables.length" class="vamis-formula-editor__panel">
              <div class="vamis-formula-editor__panel-header">{{ env.translate('FormulaEditor.variable') }}</div>
              <div class="vamis-formula-editor__search">
                <Input v-model="variableKeyword" :placeholder="env.translate('search')" />
              </div>
              <div class="vamis-formula-editor__list">
                <button
                  v-for="item in shownVariables"
                  :key="item.value + item.label"
                  type="button"
                  class="vamis-formula-editor__list-item"
                  @click="insertVariable(item)"
                >{{ item.label }}</button>
              </div>
            </aside>
            <aside class="vamis-formula-editor__panel">
              <div class="vamis-formula-editor__panel-header">{{ env.translate('FormulaEditor.function') }}</div>
              <div class="vamis-formula-editor__search">
                <Input v-model="functionKeyword" :placeholder="env.translate('search')" />
              </div>
              <div class="vamis-formula-editor__list">
                <button
                  v-for="item in shownFunctions"
                  :key="item.value + item.label"
                  type="button"
                  class="vamis-formula-editor__list-item"
                  @click="insertFunction(item)"
                >{{ item.label }}</button>
              </div>
            </aside>
          </div>
          <DialogFooter class="vamis-formula-dialog__footer">
            <span v-if="error" class="vamis-formula-dialog__error">{{ error }}</span>
            <Button type="button" variant="outline" @click="open = false">{{ env.translate('cancel') }}</Button>
            <Button type="button" @click="confirmEditor">{{ env.translate('confirm') }}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  </FormItem>
</template>
