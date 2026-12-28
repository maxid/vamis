<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  compileEditorDidMount,
  getByPath,
  reportDiagnostic,
  resolveValue,
  useEnv,
  useOverlayOwner,
  useRendererApi,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import { useFormItemComponentApi } from './formItemActions'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { EDITOR_RUNTIME_LOCALES } from './Editor.locale'
import {
  applyEditorTheme,
  editorHeight,
  mountFormEditor,
  normalizeEditorValue,
  syncEditorPlaceholder,
  syncOverflowHostTheme,
  type MountFormEditorOpts,
} from '../display/code-highlight'

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, any>
  disabled?: boolean
}>()
const overlayOwner = useOverlayOwner()

const emit = defineEmits<{
  change: [string]
  focus: [string]
  blur: [string]
}>()

const form = useForm()
const env = useEnv()
registerComponentRuntimeLocales(EDITOR_RUNTIME_LOCALES)

const fieldApi = useFieldValue(() => props.schema)
const rendererApi = useRendererApi()

const host = ref<HTMLElement | null>(null)
const pristine = ref<unknown>(undefined)
const localValue = ref<unknown>(undefined)
const placeholderEl = ref<HTMLElement | null>(null)
const darkDoc = ref(false)
const focused = ref(false)
const fullscreen = ref(false)
let mo: MutationObserver | undefined
let session: Awaited<ReturnType<typeof mountFormEditor>> | null = null
let layoutSub: { dispose: () => void } | undefined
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
  pristine.value = boundValue()
  seedFormValue()
  void mount()
})
onBeforeUnmount(() => {
  disposed = true
  mo?.disconnect()
  layoutSub?.dispose()
  layoutSub = undefined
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
  const type = String(props.schema.type || '')
  if (type === 'js-editor') return 'javascript'
  if (type === 'ts-editor') return 'typescript'
  if (type.endsWith('-editor') && type !== 'editor') return type.slice(0, -'-editor'.length)
  const raw = props.schema.language
  const resolved = typeof raw === 'string' ? resolveValue(raw, viewData.value) : raw
  return String(resolved || 'javascript')
})
function boundValue(): unknown {
  if (props.schema.name) {
    const current = fieldApi.getValue(props.schema.name)
    if (current !== undefined) return current
  } else if (localValue.value !== undefined) {
    return localValue.value
  }
  return props.schema.value
}

const value = computed(() => normalizeEditorValue(boundValue(), language.value))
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
const fillParent = computed(() => props.schema.size === 'full')
const hideButtons = computed(() => props.schema.hideButtons === true)
const intellisense = computed(() => {
  const raw = props.schema.intellisense
  if (raw === false || raw === true || raw === 'schema') return raw
  return true
})
const allowFullscreen = computed(() => props.schema.allowFullscreen === true && !hideButtons.value)
const placeholder = computed(() => String(props.schema.placeholder || ''))
const empty = computed(() => !value.value)
const heightStyle = computed(() => {
  if (fullscreen.value || fillParent.value) return undefined
  const next = height.value
  return { height: typeof next === 'number' ? `${next}px` : next }
})
const fullscreenLabel = computed(() =>
  fullscreen.value
    ? translateComponentRuntime(env, 'Editor.runtime.exitFullscreen', { fallback: '退出全屏' })
    : translateComponentRuntime(env, 'Editor.runtime.fullscreen', { fallback: '全屏' }),
)

/** D7：统一走注入的 RendererApi.dispatch（SchemaRenderer 负责合并数据域并跑 onEvent）。 */
async function emitEvent(name: string, next: string): Promise<boolean> {
  const payload: Record<string, unknown> = { value: next }
  if (props.schema.name) payload[String(props.schema.name)] = next
  const event = await rendererApi?.dispatch(name, payload)
  return !event?.prevented
}

function applyEditorValue(next: string) {
  const model = session?.editor.getModel()
  if (model && model.getValue() !== next) {
    applying = true
    session?.editor.setValue(next)
    applying = false
  }
}

function writeValue(next: unknown) {
  const text = normalizeEditorValue(next, language.value)
  if (props.schema.name) fieldApi.setValue(String(props.schema.name), text)
  else localValue.value = text
  applyEditorValue(text)
}

/** Amis Editor.doAction reset：formStore.pristine[name] ?? resetValue ?? ''。 */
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
  const editor = session?.editor
  if (!editor) return
  editor.focus()
  focused.value = true
  const position = editor.getPosition?.()
  if (position) editor.setPosition(position)
}

useFormItemComponentApi({
  schema: () => props.schema,
  getValue: () => value.value,
  setValue: writeValue,
  getResetValue: resetValue,
  focus: focusEditor,
})

function syncPlaceholder() {
  if (!session) return
  syncEditorPlaceholder(session.monaco, session.editor, placeholderEl.value)
}

/** Amis `Editor.tsx` handleEditorMounted：函数值直接用；字符串函数体仅在 env.trusted 编译。 */
function resolveEditorDidMount(): MountFormEditorOpts['editorDidMount'] {
  const raw = props.schema.editorDidMount
  const hook = compileEditorDidMount(raw, env.trusted === true)
  if (!hook) {
    if (typeof raw === 'string' && raw.trim()) {
      reportDiagnostic(env, {
        type: 'renderer',
        message:
          env.trusted === true
            ? 'editorDidMount 函数体无法编译'
            : 'editorDidMount 字符串函数体需要 env.trusted，已跳过',
        detail: { component: 'editor', id: props.schema.id, name: props.schema.name },
      })
    }
    return undefined
  }
  return (editor, monaco) => {
    try {
      return hook(editor, monaco)
    } catch (error) {
      reportDiagnostic(env, {
        type: 'renderer',
        message: 'editorDidMount 执行失败',
        detail: { component: 'editor', id: props.schema.id, name: props.schema.name },
        error,
      })
      return undefined
    }
  }
}

async function mount() {
  const el = host.value
  if (!el || disposed) return
  layoutSub?.dispose()
  layoutSub = undefined
  session?.dispose()
  session = await mountFormEditor(el, {
    value: value.value,
    language: language.value,
    theme: editorTheme.value,
    readOnly: !!props.disabled,
    extra: extra.value,
    intellisense: intellisense.value,
    editorDidMount: resolveEditorDidMount(),
  })
  if (disposed) {
    session.dispose()
    session = null
    return
  }
  layoutSub = session.editor.onDidLayoutChange(syncPlaceholder)
  await nextTick()
  syncPlaceholder()
  session.editor.onDidChangeModelContent(async () => {
    if (applying || !session) return
    const next = session.editor.getValue()
    if (!(await emitEvent('change', next))) return
    if (props.schema.name) fieldApi.setValue(props.schema.name, next, 'input')
    else localValue.value = next
    emit('change', next)
  })
  session.editor.onDidFocusEditorWidget(() => {
    focused.value = true
    const next = session?.editor.getValue() || value.value
    emit('focus', next)
    void emitEvent('focus', next)
  })
  session.editor.onDidBlurEditorWidget(() => {
    focused.value = false
    const next = session?.editor.getValue() || value.value
    emit('blur', next)
    void emitEvent('blur', next)
  })
}

watch(value, (next) => {
  if (!session) return
  applyEditorValue(next)
})

watch([language, intellisense], () => {
  if (!session) return
  if (intellisense.value === 'schema') {
    void mount()
    return
  }
  const model = session.editor.getModel()
  if (model) session.monaco.editor.setModelLanguage(model, language.value)
})

watch([extra, () => props.disabled], () => {
  if (!session) return
  session.editor.updateOptions({
    ...(extra.value || {}),
    readOnly: !!props.disabled,
    fixedOverflowWidgets: true,
  })
  syncPlaceholder()
})

watch([placeholder, empty], async () => {
  await nextTick()
  syncPlaceholder()
})

watch(editorTheme, (theme) => {
  if (!session) return
  applyEditorTheme(session.monaco, theme)
  syncOverflowHostTheme(session.editor, theme)
})

watch(fullscreen, async () => {
  await nextTick()
  session?.editor.layout()
})
</script>

<template>
  <component
    :is="hideButtons ? 'div' : FormItem"
    v-bind="hideButtons ? { class: fillParent ? 'h-full w-full min-w-0' : 'w-full min-w-0' } : { schema: itemSchema }"
  >
    <Teleport to="body" :disabled="!fullscreen">
      <div
        :dir="env.direction"
        class="vamis-monaco relative w-full min-w-0 overflow-visible rounded-md border"
        :data-vamis-overlay-owner="overlayOwner || undefined"
        :class="{
          'ring-1 ring-ring': focused,
          'vamis-monaco--fullscreen': fullscreen,
          'h-full min-h-0': fullscreen || fillParent,
        }"
        :style="heightStyle"
      >
        <button
          v-if="allowFullscreen"
          type="button"
          class="vamis-monaco__full"
          @click="fullscreen = !fullscreen"
        >
          {{ fullscreenLabel }}
        </button>
        <span
          v-if="placeholder && empty"
          ref="placeholderEl"
          class="vamis-monaco-placeholder"
        >{{ placeholder }}</span>
        <div ref="host" class="h-full w-full min-w-0" />
      </div>
    </Teleport>
  </component>
</template>
