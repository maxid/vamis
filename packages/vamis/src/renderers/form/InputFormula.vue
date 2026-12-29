<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  VamisIcon,
  levelToVariant,
  sizeToButtonSize,
} from '@maxid-open/vamis-ui'
import {
  createVamisEvent,
  eventEvalData,
  getFunctionsDoc,
  overlayContainerFrom,
  overlayIsMobile,
  parse,
  resolveValue,
  runOnEvent,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue } from '../../formContext'
import FormItem from '../FormItem.vue'
import VamisPopUp from '../../overlay/VamisPopUp.vue'
import FormulaEditor from './input-formula/FormulaEditor.vue'
import type { FormulaFunctionDoc, FormulaFunctionGroup } from './input-formula/FormulaFunctionList.vue'
import type { FormulaVariableNode } from './input-formula/FormulaVariableList.vue'
import { registerComponentRuntimeLocales } from '../../component-runtime-locale'
import { INPUT_FORMULA_RUNTIME_LOCALES } from './InputFormula.locale'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const fieldApi = useFieldValue(() => props.schema)
const data = useData()
const env = useEnv()
registerComponentRuntimeLocales(INPUT_FORMULA_RUNTIME_LOCALES)
const scoped = useScoped()
const scope = useScope()
const overlay = useOverlay()
const formApi = useFormApi()

let builtInFunctionDocs: FormulaFunctionGroup[] | null = null
const builtInFunctions = ref<FormulaFunctionGroup[]>([])
async function loadBuiltInFunctions() {
  if (builtInFunctionDocs) {
    builtInFunctions.value = builtInFunctionDocs
    return
  }
  try {
    const docs = (await getFunctionsDoc()) as FormulaFunctionGroup[]
    builtInFunctionDocs = docs
    builtInFunctions.value = docs
  } catch {
    builtInFunctions.value = []
  }
}
void loadBuiltInFunctions()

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
const variableMode = computed<'list' | 'tree' | 'tabs'>(() => {
  const mode = String(props.schema.variableMode || '')
  if (mode === 'tree' || mode === 'tabs') return mode
  return 'list'
})
const borderMode = computed<'full' | 'half' | 'none'>(() => {
  const mode = String(props.schema.borderMode || 'full')
  if (mode === 'half' || mode === 'none') return mode
  return 'full'
})
const isMobile = computed(() => overlayIsMobile(props.schema, env))
const overlayContainer = computed(() =>
  overlayContainerFrom({ popOverContainerSelector: props.schema.popOverContainerSelector }, env),
)

const open = ref(false)
const draft = ref('')
const error = ref('')

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  if (typeof value === 'string' && value.includes('${')) {
    const resolved = resolveValue(value, data.value)
    return Array.isArray(resolved) ? resolved : []
  }
  return []
}

function normalizeVariables(raw: unknown[]): FormulaVariableNode[] {
  const out: FormulaVariableNode[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const label = String(rec.label ?? rec.name ?? rec.value ?? '')
    const children = Array.isArray(rec.children) ? normalizeVariables(rec.children) : undefined
    const rawValueField = rec.value ?? rec.name
    const value =
      rawValueField !== undefined && rawValueField !== null && rawValueField !== ''
        ? String(rawValueField)
        : children?.length
          ? undefined
          : label
    out.push({
      label,
      ...(value !== undefined ? { value } : {}),
      ...(rec.tag !== undefined && rec.tag !== null && rec.tag !== '' ? { tag: String(rec.tag) } : {}),
      ...(rec.description != null ? { description: String(rec.description) } : {}),
      ...(rec.selectMode === 'tree' || rec.selectMode === 'tabs' ? { selectMode: rec.selectMode } : {}),
      ...(children ? { children } : {}),
    })
  }
  return out
}

const variables = computed<FormulaVariableNode[]>(() => normalizeVariables(asArray(props.schema.variables)))

function normalizeFunctionItems(raw: unknown[]): FormulaFunctionDoc[] {
  const out: FormulaFunctionDoc[] = []
  for (const item of raw) {
    if (typeof item === 'string') {
      out.push({ name: item })
      continue
    }
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    if (Array.isArray(rec.items)) {
      out.push(...normalizeFunctionItems(rec.items))
      continue
    }
    if (Array.isArray(rec.children)) {
      out.push(...normalizeFunctionItems(rec.children))
      continue
    }
    const fnName = String(rec.name ?? rec.value ?? rec.label ?? '')
    if (!fnName) continue
    out.push({
      ...rec,
      name: fnName,
      ...(rec.label !== undefined && rec.description === undefined ? { description: String(rec.label) } : {}),
    })
  }
  return out
}

function normalizeFunctionGroups(raw: unknown[]): FormulaFunctionGroup[] {
  const out: FormulaFunctionGroup[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    if (Array.isArray(rec.items)) {
      const items = normalizeFunctionItems(rec.items)
      if (items.length) out.push({ groupName: String(rec.groupName ?? rec.label ?? '自定义函数'), items })
      continue
    }
    if (Array.isArray(rec.children)) {
      const items = normalizeFunctionItems(rec.children)
      if (items.length) out.push({ groupName: String(rec.label ?? rec.groupName ?? '自定义函数'), items })
      continue
    }
    const fn = normalizeFunctionItems([rec])
    if (fn.length) {
      const group = out.find((item) => item.groupName === '自定义函数')
      if (group) group.items.push(...fn)
      else out.push({ groupName: '自定义函数', items: fn })
    }
  }
  return out
}

const functionGroups = computed<FormulaFunctionGroup[]>(() => {
  const builtIn = builtInFunctions.value
  const custom = normalizeFunctionGroups(asArray(props.schema.functions))
  if (!custom.length) return builtIn
  const merged = builtIn.map((group) => {
    const hit = custom.find((item) => item.groupName === group.groupName)
    if (!hit) return group
    const customNames = new Set(hit.items.map((item) => item.name))
    return {
      ...group,
      items: [...hit.items, ...group.items.filter((item) => !customNames.has(item.name))],
    }
  })
  for (const group of custom) {
    if (!merged.some((item) => item.groupName === group.groupName)) merged.push(group)
  }
  return merged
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
  open.value = true
}

function closeEditor() {
  open.value = false
  error.value = ''
}

function onDialogToggle(value: boolean) {
  if (value) open.value = true
  else closeEditor()
}

function onInputChange(value: string | number) {
  if (locked.value || !allowInput.value) return
  void writeValue(String(value))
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
const headerText = computed(() =>
  props.schema.header
    ? String(props.schema.header)
    : props.schema.label
      ? String(props.schema.label)
      : env.translate('FormulaEditor.title'),
)
const inputSettings = computed<Record<string, unknown>>(() => {
  const raw = props.schema.inputSettings
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
})
const inputType = computed(() => {
  const type = inputSettings.value.type
  return type === 'number' || type === 'integer' ? 'number' : undefined
})
const placeholder = computed(() => {
  if (props.schema.placeholder !== undefined && props.schema.placeholder !== null && props.schema.placeholder !== '') {
    return String(props.schema.placeholder)
  }
  const fallback = inputSettings.value.placeholder
  if (fallback !== undefined && fallback !== null && fallback !== '') return String(fallback)
  return env.translate('placeholder.enter')
})
const btnVariant = computed(() => levelToVariant(props.schema.level))
const btnSize = computed(() => (props.schema.btnSize ? sizeToButtonSize(props.schema.btnSize) : 'default'))
const iconClass = computed(() => {
  const icon = props.schema.icon
  if (typeof icon === 'string' && icon.trim()) return icon.trim()
  if (icon && typeof icon === 'object' && !Array.isArray(icon)) {
    const rec = icon as Record<string, unknown>
    const value = rec.icon ?? rec.value ?? rec.name
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
})
const variableClassName = computed(() => (props.schema.variableClassName ? String(props.schema.variableClassName) : ''))
const functionClassName = computed(() => (props.schema.functionClassName ? String(props.schema.functionClassName) : ''))

watch(
  () => props.schema.disabled,
  (disabled) => {
    if (disabled && open.value) closeEditor()
  },
)
</script>

<template>
  <FormItem :schema="schema">
    <div
      class="vamis-formula-picker"
      :class="{
        'is-input-group': inputMode === 'input-group',
        'is-button': inputMode === 'button',
        [`is-border-${borderMode}`]: true,
      }"
    >
      <template v-if="inputMode === 'button'">
        <Button
          type="button"
          class="vamis-formula-picker__button w-full"
          :class="{ 'is-active': !!rawValue }"
          :variant="btnVariant"
          :size="btnSize"
          :disabled="locked"
          @click="openEditor"
        >
          <i v-if="iconClass" :class="iconClass" class="vamis-formula-picker__icon" />
          <span>{{ buttonLabel }}</span>
        </Button>
      </template>
      <template v-else>
        <Input
          class="vamis-formula-picker__input"
          :class="`vamis-formula-picker__input--border-${borderMode}`"
          :type="inputType"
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
          <i v-if="iconClass" :class="iconClass" class="vamis-formula-picker__icon" />
          <VamisIcon v-else name="function" class="vamis-formula-picker__icon" />
        </Button>
        <a
          v-else
          class="vamis-formula-picker__toggler"
          role="button"
          tabindex="0"
          @click="openEditor"
          @keydown.enter.prevent="openEditor"
        >
          <i v-if="iconClass" :class="iconClass" class="vamis-formula-picker__icon" />
          <VamisIcon v-else name="function" class="vamis-formula-picker__icon" />
        </a>
      </template>

      <Dialog v-if="!isMobile" :open="open" @update:open="onDialogToggle">
        <DialogContent class="vamis-formula-dialog vamis-input-formula-dialog">
          <DialogHeader class="vamis-input-formula-dialog__header">
            <DialogTitle>{{ title }}</DialogTitle>
          </DialogHeader>
          <div class="vamis-input-formula-dialog__body">
            <FormulaEditor
              v-model="draft"
              :header-text="headerText"
              :eval-mode="evalMode"
              :mixed-mode="mixedMode"
              :variables="variables"
              :functions="functionGroups"
              :variable-mode="variableMode"
              :variable-class-name="variableClassName"
              :function-class-name="functionClassName"
              :data="data"
            />
          </div>
          <DialogFooter class="vamis-input-formula-dialog__footer">
            <span v-if="error" class="vamis-formula-dialog__error">{{ error }}</span>
            <Button type="button" variant="outline" @click="closeEditor">{{ env.translate('cancel') }}</Button>
            <Button type="button" @click="confirmEditor">{{ env.translate('confirm') }}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <VamisPopUp
        v-if="isMobile"
        :show="open"
        :height="580"
        :container="overlayContainer"
        panel-class-name="vamis-input-formula-popup"
        @cancel="closeEditor"
        @confirm="confirmEditor"
      >
        <div class="vamis-input-formula-popup__inner">
          <FormulaEditor
            v-model="draft"
            :header-text="headerText"
            :eval-mode="evalMode"
            :mixed-mode="mixedMode"
            :variables="variables"
            :functions="functionGroups"
            :variable-mode="variableMode"
            :variable-class-name="variableClassName"
            :function-class-name="functionClassName"
            :data="data"
          />
          <div v-if="error" class="vamis-input-formula-popup__error">
            <span class="vamis-formula-dialog__error">{{ error }}</span>
          </div>
        </div>
      </VamisPopUp>
    </div>
  </FormItem>
</template>
