<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { getByPath, useData, useValueHost, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { Input, Textarea } from '@maxid-open/vamis-ui'
import {
  buildWrapperCustomStylePatch,
  cssEditorText,
  wrapSelectorCss,
  wrapperSelectorText,
} from './css-code'
import { writeThemeFieldValue } from './theme-css-keys'
import { localizeThemeDefaultLabel } from './theme-base-builder'
import { useEditorTranslate } from './editor-i18n'

interface MonacoEditorLike {
  getValue(): string
  setValue(value: string): void
  focus?(): void
  getModel?(): { getFullModelRange(): unknown } | null
  executeEdits?(
    source: string,
    edits: Array<{ range: unknown; text: string; forceMoveMarkers?: boolean }>,
  ): unknown
  onDidChangeModelContent(cb: () => void): { dispose(): void }
}

const props = defineProps<{
  schema: SchemaObject
  disabled?: boolean
}>()

const data = useData()
const host = useValueHost()

const fieldName = computed(() => String(props.schema.name || 'css'))
const valueMode = computed<'string' | 'wrapperCustomStyle'>(() =>
  props.schema.valueMode === 'wrapperCustomStyle' || fieldName.value.startsWith('wrapperCustomStyle')
    ? 'wrapperCustomStyle'
    : 'string',
)
const locked = computed(() => props.disabled === true || props.schema.disabled === true)
const translator = useEditorTranslate()
const t: TranslateFn = (key, params) => translator.value(key, params)
const rowLabel = computed(() => {
  if (typeof props.schema.__editorLabelKey === 'string' && props.schema.__editorLabelKey) {
    return t(props.schema.__editorLabelKey)
  }
  return localizeThemeDefaultLabel(props.schema.label === false ? '自定义样式' : String(props.schema.label || '自定义样式'), translator.value)
})
const selectorPlaceholder = computed(() =>
  valueMode.value === 'wrapperCustomStyle' ? t('Editor.cssCode.wrapperPlaceholder') : t('Editor.cssCode.rulePlaceholder'),
)

const hostEl = ref<HTMLElement | null>(null)
const fallbackMode = ref(false)
const fallbackText = ref('')
const selectorText = ref(String(props.schema.selector || (valueMode.value === 'wrapperCustomStyle' ? 'root' : '')))

let editorApi: MonacoEditorLike | null = null
let disposeSession: (() => void) | null = null
let subscription: { dispose(): void } | null = null
let blurSubscription: { dispose(): void } | null = null
let destroyed = false
let applyingExternal = false
let lastEmittedModelText: string | null = null
let emitTimer: ReturnType<typeof setTimeout> | undefined
let pendingText: string | null = null

function externalEditorText(): string {
  if (valueMode.value === 'wrapperCustomStyle') {
    const wrapper = getByPath(data.value as Record<string, unknown>, 'wrapperCustomStyle')
    return wrapperSelectorText(wrapper, selectorText.value)
  }
  return cssEditorText(getByPath(data.value as Record<string, unknown>, fieldName.value))
}

function emitCssText(text: string) {
  if (locked.value) return
  if (valueMode.value === 'wrapperCustomStyle') {
    const current = getByPath(data.value as Record<string, unknown>, 'wrapperCustomStyle')
    const patch = buildWrapperCustomStylePatch(current, selectorText.value, text)
    if (patch === undefined) return
    const hasKeys = Object.keys(patch).length > 0
    writeThemeFieldValue(host, data.value, 'wrapperCustomStyle', hasKeys ? patch : undefined)
    return
  }
  writeThemeFieldValue(host, data.value, fieldName.value, text === '' ? undefined : text)
}

const editorContainerStyle = computed(() => ({
  height: `${Number(props.schema.height) > 0 ? Number(props.schema.height) : 140}px`,
  width: '100%',
}))

async function mountEditor() {
  const el = hostEl.value
  if (!el) return
  const initialText = externalEditorText()
  fallbackText.value = initialText
  try {
    const { mountFormEditor } = await import('@maxid-open/vamis')
    if (destroyed || !hostEl.value) return
    const session = await mountFormEditor(el, {
      value: initialText,
      language: 'css',
      theme: 'vs',
      readOnly: locked.value,
      intellisense: false,
      extra: {
        minimap: { enabled: false },
        lineNumbers: 'off',
        glyphMargin: false,
        lineDecorationsWidth: 8,
        folding: false,
        wordWrap: 'on',
        formatOnType: false,
        formatOnPaste: false,
        fontSize: 12,
      },
    })
    if (destroyed) {
      session.dispose()
      return
    }
    disposeSession = session.dispose
    editorApi = session.editor as unknown as MonacoEditorLike
    subscription = editorApi.onDidChangeModelContent(() => {
      if (applyingExternal || !editorApi) return
      const text = editorApi.getValue()
      lastEmittedModelText = text
      pendingText = text
      if (emitTimer !== undefined) clearTimeout(emitTimer)
      emitTimer = setTimeout(() => flushPendingEmit(), 300)
    })
    const withBlur = editorApi as unknown as { onDidBlurEditorText?: (cb: () => void) => { dispose(): void } }
    blurSubscription = withBlur.onDidBlurEditorText ? withBlur.onDidBlurEditorText(() => flushPendingEmit()) : null
    await nextTick()
    syncExternalText()
  } catch {
    fallbackMode.value = true
  }
}

function flushPendingEmit() {
  if (emitTimer !== undefined) {
    clearTimeout(emitTimer)
    emitTimer = undefined
  }
  if (pendingText !== null) {
    const text = pendingText
    pendingText = null
    emitCssText(text)
  }
}

function syncExternalText() {
  const nextText = externalEditorText()
  fallbackText.value = nextText
  if (!editorApi) return
  const modelText = editorApi.getValue()
  if (modelText === nextText) {
    if (lastEmittedModelText === nextText) lastEmittedModelText = null
    return
  }
  if (lastEmittedModelText !== null && nextText !== lastEmittedModelText) {
    // 父级 props 仍是滞后旧值，等它追上最后发出的本地文本，禁止回灌打断输入
    return
  }
  lastEmittedModelText = null
  applyingExternal = true
  try {
    const model = editorApi.getModel?.()
    if (model && editorApi.executeEdits) {
      editorApi.executeEdits('vamis-external-sync', [
        { range: model.getFullModelRange(), text: nextText, forceMoveMarkers: false },
      ])
    } else {
      editorApi.setValue(nextText)
    }
  } finally {
    applyingExternal = false
  }
}

function onFallbackInput(text: string) {
  fallbackText.value = text
  emitCssText(text)
}

function onSelectorChange() {
  const selector = selectorText.value.trim()
  if (valueMode.value === 'wrapperCustomStyle') {
    syncExternalText()
    return
  }
  if (!selector || !editorApi) return
  const currentText = editorApi.getValue()
  if (currentText.trim() && !currentText.includes('{')) {
    const wrapped = wrapSelectorCss(selector, currentText)
    applyingExternal = true
    try {
      editorApi.setValue(wrapped)
    } finally {
      applyingExternal = false
    }
    emitCssText(wrapped)
  }
}

watch(
  () => [fieldName.value, externalEditorText()] as const,
  () => {
    syncExternalText()
  },
)

watch(
  () => fieldName.value,
  async () => {
    selectorText.value = String(props.schema.selector || (valueMode.value === 'wrapperCustomStyle' ? 'root' : ''))
    await nextTick()
    syncExternalText()
  },
)

onMounted(() => {
  void mountEditor()
})

onBeforeUnmount(() => {
  destroyed = true
  // 卸载时不写回（选中节点可能已切到新节点）；正常离开编辑器由 blur 先冲刷未决输入。
  pendingText = null
  if (emitTimer !== undefined) clearTimeout(emitTimer)
  emitTimer = undefined
  subscription?.dispose()
  subscription = null
  blurSubscription?.dispose()
  blurSubscription = null
  disposeSession?.()
  disposeSession = null
  editorApi = null
})
</script>

<template>
  <div
    class="vamis-form-item vamis-form-item--horizontal vamis-css-code-field"
    :data-name="fieldName"
    data-panel-control="css-code-editor"
  >
    <div class="vamis-form-item__label">
      <span class="vamis-form-item__label-inner">{{ rowLabel }}</span>
    </div>
    <div class="vamis-form-item__value">
      <div class="vamis-css-code-block ae-SingleThemeCssCode">
        <label class="vamis-css-selector-bar">
          <span>{{ t('Editor.cssCode.selectorLabel') }}</span>
          <Input
            :model-value="selectorText"
            type="text"
            data-field="css-selector"
            :placeholder="selectorPlaceholder"
            :disabled="locked"
            @update:model-value="selectorText = String($event)"
            @change="onSelectorChange"
          />
        </label>
        <div
          v-show="!fallbackMode"
          ref="hostEl"
          class="vamis-css-monaco-host"
          :style="editorContainerStyle"
          data-field="css-monaco"
        ></div>
        <Textarea
          v-if="fallbackMode"
          class="vamis-css-fallback-input"
          data-field="css-fallback"
          :model-value="fallbackText"
          :disabled="locked"
          rows="5"
          @input="onFallbackInput(($event.target as HTMLTextAreaElement).value)"
        />
      </div>
    </div>
  </div>
</template>
