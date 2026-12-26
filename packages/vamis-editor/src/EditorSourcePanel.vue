<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue'
import { EnvKey, VamisRoot, getDefaultLocale, normalizeLocale, type SchemaObject, type TranslateFn } from '@maxid-open/vamis-core'
import { Editor } from '@maxid-open/vamis'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@maxid-open/vamis-ui'
import { useEditorTranslate } from './editor-i18n'
import {
  cleanNodeSourceValue,
  nodeSourceText,
  nodeSourceTexts,
  parseNodeSourcePatch,
  type NodeSourceFormat,
} from './node-source'

const props = withDefaults(
  defineProps<{
    schema: SchemaObject
    identity?: string
    format?: NodeSourceFormat
    readonly?: boolean
  }>(),
  { identity: '', format: 'yaml' },
)

const emit = defineEmits<{
  'update:format': [NodeSourceFormat]
  patch: [value: SchemaObject, identity: string]
  error: [string]
}>()

const translator = useEditorTranslate()
const ancestorEnv = inject(EnvKey, undefined)
const rootLocale = computed(() => normalizeLocale(ancestorEnv?.locale || getDefaultLocale()))
const rootTranslate: TranslateFn = (key, data) => translator.value(key, data)

const initial = nodeSourceTexts(props.schema || { type: 'page' })
const yamlText = ref(initial.yaml)
const jsonText = ref(initial.json)
const syncVersion = ref(0)
let commitTimer: ReturnType<typeof setTimeout> | null = null
let pendingDraft: { format: NodeSourceFormat; text: string; identity: string } | null = null
let applyingOwnPatch = false

const activeFormat = computed<NodeSourceFormat>(() => (props.format === 'json' ? 'json' : 'yaml'))

function editorSchemaFor(format: NodeSourceFormat, text: string) {
  return {
    type: format === 'yaml' ? 'yaml-editor' : 'json-editor',
    language: format,
    value: text,
    size: 'full',
    hideButtons: true,
    intellisense: 'schema' as const,
    options: {
      wordWrap: 'on',
      formatOnType: false,
      formatOnPaste: false,
      minimap: { enabled: false },
      readOnly: props.readonly === true,
    },
  }
}

const yamlSchema = computed(() => editorSchemaFor('yaml', yamlText.value))
const jsonSchema = computed(() => editorSchemaFor('json', jsonText.value))
const hostSchema = { type: 'tpl', tpl: '', hidden: true }
const externalSignature = computed(() =>
  props.schema ? JSON.stringify(cleanNodeSourceValue(props.schema)) : '',
)

function clearTimer() {
  if (commitTimer) {
    clearTimeout(commitTimer)
    commitTimer = null
  }
}

function applyDraft(format: NodeSourceFormat, text: string, identity: string): boolean {
  const currentSchema = props.schema || { type: 'page' }
  const result = parseNodeSourcePatch(text, currentSchema, format, rootTranslate)
  if (!result.ok || !result.value) {
    emit('error', result.error || rootTranslate('Editor.source.invalidFormat', { format: format === 'yaml' ? 'YAML' : 'JSON' }))
    return false
  }

  const clean = cleanNodeSourceValue(result.value) as SchemaObject
  const activeText =
    text.includes('$$') || text.includes('__editor') ? nodeSourceText(clean, format) : text
  if (format === 'yaml') {
    yamlText.value = activeText
    jsonText.value = nodeSourceText(clean, 'json')
  } else {
    jsonText.value = activeText
    yamlText.value = nodeSourceText(clean, 'yaml')
  }

  emit('error', '')
  applyingOwnPatch = true
  try {
    emit('patch', result.value, identity)
  } finally {
    applyingOwnPatch = false
  }
  return true
}

function flushPending() {
  if (!commitTimer && !pendingDraft) return
  clearTimer()
  const draft = pendingDraft
  pendingDraft = null
  if (!draft || draft.identity !== (props.identity || '')) return
  applyDraft(draft.format, draft.text, draft.identity)
}

function onEditorChange(format: NodeSourceFormat, text: string) {
  if (props.readonly) return
  if (format === 'yaml') yamlText.value = text
  else jsonText.value = text
  clearTimer()
  const identity = props.identity || ''
  pendingDraft = { format, text, identity }
  commitTimer = setTimeout(() => {
    commitTimer = null
    const draft = pendingDraft
    pendingDraft = null
    if (!draft || draft.identity !== (props.identity || '')) return
    applyDraft(draft.format, draft.text, draft.identity)
  }, 300)
}

function onTabUpdate(value: string | number | undefined) {
  const next: NodeSourceFormat = value === 'json' ? 'json' : 'yaml'
  if (next === activeFormat.value) return
  flushPending()
  emit('update:format', next)
}

watch(
  [() => props.identity, externalSignature],
  () => {
    if (applyingOwnPatch) return
    clearTimer()
    pendingDraft = null
    const texts = nodeSourceTexts(props.schema || { type: 'page' })
    yamlText.value = texts.yaml
    jsonText.value = texts.json
    syncVersion.value += 1
    emit('error', '')
  },
  { flush: 'sync' },
)

onBeforeUnmount(clearTimer)
</script>

<template>
  <VamisRoot :schema="hostSchema" :locale="rootLocale" :translate="rootTranslate" class="vamis-editor-node-source flex min-h-0 flex-1 flex-col">
    <Tabs
      :model-value="activeFormat"
      class="flex min-h-0 flex-1 flex-col gap-2"
      @update:model-value="onTabUpdate"
    >
      <TabsList class="vamis-editor-source-tabs grid w-full shrink-0 grid-cols-2">
        <TabsTrigger value="yaml" data-source-tab="yaml">YAML</TabsTrigger>
        <TabsTrigger value="json" data-source-tab="json">JSON</TabsTrigger>
      </TabsList>
      <TabsContent value="yaml" class="mt-0 flex min-h-72 flex-1 flex-col data-[state=inactive]:hidden">
        <Editor
          v-if="activeFormat === 'yaml'"
          :key="`yaml-${syncVersion}`"
          class="h-full min-h-72 flex-1"
          :schema="yamlSchema"
          :disabled="readonly"
          @change="onEditorChange('yaml', $event)"
        />
      </TabsContent>
      <TabsContent value="json" class="mt-0 flex min-h-72 flex-1 flex-col data-[state=inactive]:hidden">
        <Editor
          v-if="activeFormat === 'json'"
          :key="`json-${syncVersion}`"
          class="h-full min-h-72 flex-1"
          :schema="jsonSchema"
          :disabled="readonly"
          @change="onEditorChange('json', $event)"
        />
      </TabsContent>
    </Tabs>
  </VamisRoot>
</template>
