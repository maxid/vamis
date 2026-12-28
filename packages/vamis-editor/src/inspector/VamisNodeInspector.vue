<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue'
import type { RendererEnv, SchemaObject, SchemaPatchOperation, TranslateFn } from '@maxid-open/vamis-core'
import {
  applyEnvelopeSchema,
  applySchemaPatch,
  cloneSchema,
  formatSchemaAs,
  parseSchemaText,
  type EnvelopeCodec,
  type EnvelopeRegistry,
} from '@maxid-open/vamis-core'
import type { ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import { Button } from '@maxid-open/vamis-ui'
import SchemaControls from '../SchemaControls.vue'
import {
  EditorTranslateKey,
  localizeEditorCommonGroups,
  provideEditorPanelEnv,
  useEditorTranslate,
} from '../editor-i18n'
import { localizePropertyContractPanel } from '../property-contract'
import { localizeStyleContractPanel } from '../style-contract'
import ProjectedEnvelopePanel from './ProjectedEnvelopePanel.vue'
import { buildInspectorPanelModel, nodesForInspectorTab } from './panel-body'
import { getNodeAtTargetPath, parseTargetPath, replaceNodeFieldAtPath } from './inspector-path'
import type { NodeInspectorPatch, ProjectedApplyPayload } from './types'

export type { NodeInspectorPatch, ProjectedApplyPayload } from './types'

const props = withDefaults(
  defineProps<{
    schema?: SchemaObject
    value?: SchemaObject | string
    modelValue?: SchemaObject | string
    envelope?: unknown
    targetPath?: string
    propsNamespace?: string
    properties?: readonly ComponentPropertyContract[]
    exclude?: string[]
    vamisEnv?: Partial<RendererEnv>
    amisEnv?: Partial<RendererEnv>
    envelopeRegistry?: EnvelopeRegistry
    envelopeCodec?: EnvelopeCodec
    readonly?: boolean
  }>(),
  { targetPath: '' },
)

const emit = defineEmits<{
  patch: [detail: NodeInspectorPatch]
  change: [schema: SchemaObject]
  'update:modelValue': [value: SchemaObject | string]
  'update:envelope': [envelope: unknown]
  'projected-apply': [payload: ProjectedApplyPayload]
}>()

const baseTranslate = useEditorTranslate()
const translate = computed<TranslateFn>(() => {
  const hostTranslate = props.vamisEnv?.translate ?? props.amisEnv?.translate
  return hostTranslate ? (str, data) => hostTranslate(str, data) : baseTranslate.value
})
provide(EditorTranslateKey, translate)
provideEditorPanelEnv()

function formatOf(raw: unknown): 'yaml' | 'json' {
  return typeof raw === 'string' && raw.trim().startsWith('{') ? 'json' : 'yaml'
}

const envelopeContext = computed(() => {
  const explicit = props.envelope
  const rawInput = explicit !== undefined ? explicit : (props.value ?? props.modelValue)
  if (!props.envelopeRegistry && !props.envelopeCodec && explicit === undefined) return null
  let parsed: unknown = rawInput
  if (typeof parsed === 'string') {
    try {
      parsed = parseSchemaText(parsed)
    } catch {
      return null
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const plainEnvelope = cloneSchema(parsed as SchemaObject) as Record<string, unknown>
  const codec = props.envelopeCodec ?? props.envelopeRegistry?.resolve(plainEnvelope)
  if (!codec || codec.id === 'vamis.native') return null
  return { codec, doc: plainEnvelope, rawInput }
})

const plainDoc = computed<SchemaObject>(() => {
  const src = props.value ?? props.modelValue ?? props.schema
  if (typeof src === 'string') {
    try {
      const p = parseSchemaText(src)
      return p && typeof p === 'object' && !Array.isArray(p) ? (p as SchemaObject) : { type: 'page' }
    } catch {
      return { type: 'page' }
    }
  }
  return src && typeof src === 'object' && !Array.isArray(src) ? src : { type: 'page' }
})

const rootSchema = computed<SchemaObject>(() => {
  const ctx = envelopeContext.value
  if (!ctx) return plainDoc.value
  try {
    const root = ctx.codec.toSchema(ctx.doc)
    return root && typeof root === 'object' && !Array.isArray(root) ? root : { type: 'page' }
  } catch {
    return { type: 'page' }
  }
})

const targetNode = computed(() => getNodeAtTargetPath(rootSchema.value, props.targetPath))

const panelValue = computed<SchemaObject>(() => {
  const node = targetNode.value
  if (!node) return {}
  if (props.propsNamespace) {
    const sub = node[props.propsNamespace]
    return sub && typeof sub === 'object' && !Array.isArray(sub) ? (sub as SchemaObject) : {}
  }
  return node
})

const panelModel = computed(() => {
  const node = targetNode.value
  if (!node) return { body: [], tabs: [] }
  const type = String(node.type || '')
  return buildInspectorPanelModel({
    type,
    schema: props.propsNamespace ? panelValue.value : node,
    translate: translate.value,
    properties: props.properties,
    exclude: props.exclude,
  })
})

const activeTab = ref('properties')
watch(
  () => panelModel.value.tabs,
  (list) => {
    if (!list.some((t) => t.id === activeTab.value)) activeTab.value = list[0]?.id || 'properties'
  },
  { immediate: true },
)

const currentNodes = computed<SchemaObject[]>(() => {
  if (!targetNode.value) return []
  const list = nodesForInspectorTab(panelModel.value, activeTab.value)
  const t = translate.value
  return localizeEditorCommonGroups(localizeStyleContractPanel(localizePropertyContractPanel(list, t), t), t)
})

function escapeToken(token: string): string {
  return token.replace(/~/g, '~0').replace(/\//g, '~1')
}

function computePatch(
  doc: SchemaObject,
  field: string,
  value: unknown,
): { schema: SchemaObject; operations: SchemaPatchOperation[] } | null {
  if (!props.propsNamespace) return replaceNodeFieldAtPath(doc, props.targetPath, field, value)
  const tokens = parseTargetPath(props.targetPath)
  const forbidden = (t: string) => t === '__proto__' || t === 'constructor' || t === 'prototype'
  if (tokens === null || !field || forbidden(field) || forbidden(props.propsNamespace)) return null
  const fullPointer = `${tokens.length ? `/${tokens.map(escapeToken).join('/')}` : ''}/${escapeToken(props.propsNamespace)}/${escapeToken(field)}`
  const parts = fullPointer
    .slice(1)
    .split('/')
    .map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'))
  let parent: unknown = doc
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i]
    if (Array.isArray(parent)) parent = parent[Number(k)]
    else if (parent && typeof parent === 'object') parent = (parent as Record<string, unknown>)[k]
    else return null
  }
  if (!parent || typeof parent !== 'object' || Array.isArray(parent)) return null
  const existed = Object.prototype.hasOwnProperty.call(parent, parts[parts.length - 1])
  if (value === undefined && !existed) return { schema: doc, operations: [] }
  const cleanValue = value === undefined ? undefined : JSON.parse(JSON.stringify(value))
  const operation: SchemaPatchOperation =
    value === undefined
      ? { op: 'remove', path: fullPointer }
      : existed
        ? { op: 'replace', path: fullPointer, value: cleanValue }
        : { op: 'add', path: fullPointer, value: cleanValue }
  const applied = applySchemaPatch(cloneSchema(doc), { operations: [operation] })
  if (!applied.ok) return null
  return { schema: applied.schema, operations: applied.operations }
}

function onPatch(field: string, value: unknown) {
  if (props.readonly || !field) return
  const ctx = envelopeContext.value
  if (ctx) {
    if (ctx.codec.roundTrip === 'projected') return
    const replaced = computePatch(rootSchema.value, field, value)
    if (!replaced) return
    const applied = applyEnvelopeSchema(ctx.codec, replaced.schema, ctx.doc)
    if (!applied.ok) return
    emit('patch', {
      field,
      value,
      targetPath: props.targetPath,
      operations: replaced.operations,
      schema: replaced.schema,
      envelope: applied.envelope,
    })
    emit('change', replaced.schema)
    emit('update:envelope', applied.envelope)
    emit(
      'update:modelValue',
      typeof ctx.rawInput === 'string' ? formatSchemaAs(applied.envelope, formatOf(ctx.rawInput)) : (applied.envelope as SchemaObject),
    )
    return
  }

  const replaced = computePatch(plainDoc.value, field, value)
  if (!replaced) return
  emit('patch', {
    field,
    value,
    targetPath: props.targetPath,
    operations: replaced.operations,
    schema: replaced.schema,
  })
  emit('change', replaced.schema)
  emit('update:modelValue', typeof props.modelValue === 'string' ? formatSchemaAs(replaced.schema, formatOf(props.modelValue)) : replaced.schema)
}

function onProjectedEnvelope(nextEnvelope: unknown) {
  const ctx = envelopeContext.value
  const rawInput = ctx?.rawInput ?? props.modelValue ?? props.value
  emit('update:envelope', nextEnvelope)
  emit('update:modelValue', typeof rawInput === 'string' ? formatSchemaAs(nextEnvelope, formatOf(rawInput)) : (nextEnvelope as SchemaObject))
}
</script>

<template>
  <div class="vamis-node-inspector flex flex-col" data-node-inspector>
    <ProjectedEnvelopePanel
      v-if="envelopeContext && envelopeContext.codec.roundTrip === 'projected'"
      :envelope="envelopeContext.doc"
      :codec="envelopeContext.codec"
      :readonly="readonly"
      :vamisEnv="vamisEnv"
      @update:envelope="onProjectedEnvelope"
      @change="(s: SchemaObject) => emit('change', s)"
      @projected-apply="(p: ProjectedApplyPayload) => emit('projected-apply', p)"
    />
    <div v-else-if="!targetNode" class="px-4 py-6 text-center text-xs text-muted-foreground" data-inspector-empty>
      {{ translate('Editor.inspector.notFound') }}
    </div>
    <template v-else>
      <div v-if="panelModel.tabs.length > 1" class="flex shrink-0 gap-1 border-b px-3 py-2" data-inspector-tabs>
        <Button
          v-for="tab in panelModel.tabs"
          :key="tab.id"
          size="sm"
          :variant="activeTab === tab.id ? 'default' : 'ghost'"
          :data-inspector-tab="tab.id"
          @click="activeTab = tab.id"
        >
          {{ tab.title }}
        </Button>
      </div>
      <div v-if="currentNodes.length" class="vamis-inspector-panel-content">
        <SchemaControls
          :nodes="currentNodes"
          :value="panelValue"
          :readonly="readonly"
          :identity="targetPath"
          @patch="onPatch"
        />
      </div>
      <p v-else class="px-4 py-6 text-center text-xs text-muted-foreground" data-inspector-empty>{{ translate('Editor.inspector.empty') }}</p>
    </template>
  </div>
</template>
