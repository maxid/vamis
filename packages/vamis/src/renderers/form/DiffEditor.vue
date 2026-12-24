<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  filterTpl,
  getByPath,
  resolveValue,
  useRendererApi,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import { useFormItemComponentApi } from './formItemActions'
import {
  applyEditorTheme,
  editorHeight,
  mountDiffEditor,
  normalizeEditorValue,
  syncOverflowHostTheme,
} from '../display/code-highlight'

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, any>
  disabled?: boolean
}>()

const form = useForm()

const fieldApi = useFieldValue(() => props.schema)
const rendererApi = useRendererApi()

const host = ref<HTMLElement | null>(null)
const pristine = ref<unknown>(undefined)
const localValue = ref<unknown>(undefined)
const darkDoc = ref(false)
const focused = ref(false)
let mo: MutationObserver | undefined
let session: Awaited<ReturnType<typeof mountDiffEditor>> | null = null
let disposed = false
let applying = false

function seedFormValue() {
  const name = props.schema.name
  if (!name) return
  if (fieldApi.getValue(name) !== undefined) return
  if (props.schema.value == null || props.schema.value === '') return
  fieldApi.setValue(name, normalizeEditorValue(props.schema.value, language.value))
}

onMounted(() => {
  const root = document.documentElement
  const sync = () => {
    darkDoc.value = root.classList.contains('dark')
  }
  sync()
  mo = new MutationObserver(sync)
  mo.observe(root, { attributes: true, attributeFilter: ['class'] })
  pristine.value = boundModified()
  seedFormValue()
  void mount()
})
onBeforeUnmount(() => {
  disposed = true
  mo?.disconnect()
  session?.dispose()
  session = null
})

const viewData = computed(() => props.data || form?.store.data || {})
const itemSchema = computed(() => {
  const next = { ...props.schema }
  delete next.size
  return next
})
const language = computed(() => {
  const raw = props.schema.language
  const resolved = typeof raw === 'string' ? resolveValue(raw, viewData.value) : raw
  return String(resolved || 'javascript')
})
const original = computed(() => {
  const raw = props.schema.diffValue
  const text = typeof raw === 'string' ? filterTpl(raw, viewData.value) : raw
  return normalizeEditorValue(text, language.value)
})
function boundModified(): unknown {
  if (props.schema.name) {
    const current = fieldApi.getValue(props.schema.name)
    if (current !== undefined) return current
  } else if (localValue.value !== undefined) {
    return localValue.value
  }
  return props.schema.value
}

const modified = computed(() => normalizeEditorValue(boundModified(), language.value))
const extra = computed(() => {
  const raw = props.schema.options
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  return raw as Record<string, unknown>
})
const editorTheme = computed(() => {
  const named = String(props.schema.editorTheme || '')
  if (named) return named
  return darkDoc.value ? 'vs-dark' : 'vs'
})
const height = computed(() => editorHeight(props.schema.size))

/** D7：统一走注入的 RendererApi.dispatch（SchemaRenderer 负责合并数据域并跑 onEvent）。 */
async function emitEvent(name: string, next: string): Promise<boolean> {
  const payload: Record<string, unknown> = { value: next }
  if (props.schema.name) payload[String(props.schema.name)] = next
  const event = await rendererApi?.dispatch(name, payload)
  return !event?.prevented
}

function applyModifiedValue(next: string) {
  if (session && session.modified.getValue() !== next) {
    applying = true
    session.modified.setValue(next)
    applying = false
  }
}

function writeValue(next: unknown) {
  const text = normalizeEditorValue(next, language.value)
  if (props.schema.name) fieldApi.setValue(String(props.schema.name), text)
  else localValue.value = text
  applyModifiedValue(text)
}

/** Amis DiffEditor.doAction reset：formStore.pristine[name] ?? resetValue ?? ''。 */
function resetValue(): unknown {
  const name = props.schema.name ? String(props.schema.name) : ''
  if (name) {
    const fromForm = form?.store?.pristine ? getByPath(form.store.pristine, name) : undefined
    if (fromForm !== undefined) return fromForm
  }
  if (pristine.value !== undefined) return pristine.value
  return props.schema.resetValue ?? props.schema.value ?? ''
}

function focusEditor() {
  const editor = session?.editor.getModifiedEditor()
  if (!editor) return
  editor.focus()
  focused.value = true
  const position = editor.getPosition?.()
  if (position) editor.setPosition(position)
}

useFormItemComponentApi({
  schema: () => props.schema,
  getValue: () => modified.value,
  setValue: writeValue,
  getResetValue: resetValue,
  focus: focusEditor,
})

async function mount() {
  const el = host.value
  if (!el || disposed) return
  session?.dispose()
  session = await mountDiffEditor(el, {
    original: original.value,
    modified: modified.value,
    language: language.value,
    theme: editorTheme.value,
    readOnly: !!props.disabled,
    extra: extra.value,
  })
  if (disposed) {
    session.dispose()
    session = null
    return
  }
  const modifiedEditor = session.editor.getModifiedEditor()
  modifiedEditor.onDidChangeModelContent(async () => {
    if (applying || !session) return
    const next = session.modified.getValue()
    if (!(await emitEvent('change', next))) return
    if (props.schema.name) fieldApi.setValue(props.schema.name, next, 'input')
    else localValue.value = next
  })
  modifiedEditor.onDidFocusEditorWidget(() => {
    focused.value = true
    void emitEvent('focus', session?.modified.getValue() || modified.value)
  })
  modifiedEditor.onDidBlurEditorWidget(() => {
    focused.value = false
    void emitEvent('blur', session?.modified.getValue() || modified.value)
  })
}

watch(modified, (next) => {
  if (!session) return
  applyModifiedValue(next)
})

watch(original, (next) => {
  if (!session) return
  if (session.original.getValue() !== next) session.original.setValue(next)
})

watch([language, extra, () => props.disabled], () => {
  if (!session) return
  session.monaco.editor.setModelLanguage(session.original, language.value)
  session.monaco.editor.setModelLanguage(session.modified, language.value)
  session.editor.updateOptions({
    ...(extra.value || {}),
    readOnly: !!props.disabled,
    originalEditable: false,
    fixedOverflowWidgets: true,
  })
})

watch(editorTheme, (theme) => {
  if (!session) return
  applyEditorTheme(session.monaco, theme)
  syncOverflowHostTheme(session.editor, theme)
})
</script>

<template>
  <FormItem :schema="itemSchema">
    <div
      class="vamis-monaco relative w-full min-w-0 overflow-visible rounded-md border"
      :class="{ 'ring-1 ring-ring': focused }"
      :style="{ height: `${height}px` }"
    >
      <div ref="host" class="h-full w-full min-w-0" />
    </div>
  </FormItem>
</template>
