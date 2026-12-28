<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { PlainObject, RendererEnv, SchemaObject, TranslateFn } from '@maxid-open/vamis-core'
import { type EnvelopeCodec, applyEnvelopeCodecPatch, applyEnvelopeBinding } from '@maxid-open/vamis-core'
import { cloneSchema } from '@maxid-open/vamis-core'
import { paramsToFormSchema } from '@maxid-open/vamis-core/template'
import { Button } from '@maxid-open/vamis-ui'
import SchemaControls from '../SchemaControls.vue'
import { useEditorTranslate } from '../editor-i18n'
import { buildInspectorPanelModel, nodesForInspectorTab } from './panel-body'
import type { ProjectedApplyPayload } from './types'

const props = defineProps<{
  envelope: unknown
  codec: EnvelopeCodec
  readonly?: boolean
  vamisEnv?: Partial<RendererEnv>
}>()

const emit = defineEmits<{
  'update:envelope': [envelope: unknown]
  change: [schema: SchemaObject]
  'projected-apply': [payload: ProjectedApplyPayload]
}>()

const baseTranslate = useEditorTranslate()
const t = (key: string) => (props.vamisEnv?.translate ?? baseTranslate.value)(key)
const translateFn: TranslateFn = (key, data) => (props.vamisEnv?.translate ?? baseTranslate.value)(key, data)

function escapePointer(token: string): string {
  return token.replace(/~/g, '~0').replace(/\//g, '~1')
}

function readPointer(doc: unknown, pointer: string): unknown {
  if (!pointer) return doc
  const parts = pointer.slice(1).split('/').map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'))
  let cur: unknown = doc
  for (const part of parts) {
    if (Array.isArray(cur)) cur = cur[Number(part)]
    else if (cur && typeof cur === 'object') cur = (cur as Record<string, unknown>)[part]
    else return undefined
  }
  return cur
}

function safeToSchema(env: unknown): SchemaObject {
  try {
    return props.codec.toSchema(env) as SchemaObject
  } catch {
    return { type: 'page' }
  }
}

const draftOps = ref<import('@maxid-open/vamis-core').SchemaPatchOperation[]>([])
const showProposal = ref(false)
const bindingError = ref('')

const baseSchema = computed<SchemaObject>(() => safeToSchema(props.envelope))
const preview = computed(() => {
  if (!draftOps.value.length || !props.envelope || typeof props.envelope !== 'object') return null
  return applyEnvelopeCodecPatch(props.codec, draftOps.value, props.envelope)
})
const displaySchema = computed<SchemaObject>(() => {
  const p = preview.value
  return p && p.ok ? safeToSchema(p.envelope) : baseSchema.value
})
const unsupportedPaths = computed<string[]>(() => preview.value?.unsupported || [])
const canConfirm = computed(() => !!preview.value && preview.value.ok && draftOps.value.length > 0)

const rootModel = computed(() => {
  const type = String(displaySchema.value.type || '')
  return buildInspectorPanelModel({ type, schema: displaySchema.value, translate: translateFn })
})
const rootFieldNodes = computed(() => nodesForInspectorTab(rootModel.value, rootModel.value.tabs[0]?.id || 'properties'))

const bindings = computed(() => props.codec.editableBindings || [])
const bindingDraft = reactive<Record<string, unknown>>({})

function syncBindingDraft() {
  for (const key of Object.keys(bindingDraft)) delete bindingDraft[key]
  bindings.value.forEach((b, i) => {
    const val = readPointer(props.envelope, b.pointer)
    bindingDraft[`binding_${i}`] = val === undefined ? undefined : JSON.parse(JSON.stringify(val))
  })
}
syncBindingDraft()
watch(() => [props.envelope, props.codec], () => syncBindingDraft(), { deep: true })

const bindingFormValues = computed<PlainObject>(() => {
  const out: PlainObject = {}
  for (const [k, v] of Object.entries(bindingDraft)) if (v !== undefined) out[k] = v
  return out
})

const bindingNodes = computed<SchemaObject[]>(() =>
  bindings.value.map((b, i) => {
    const key = `binding_${i}`
    const fieldDef: Record<string, unknown> = { ...(b.field as Record<string, unknown>) }
    if (typeof fieldDef.title !== 'string' || !fieldDef.title) fieldDef.title = b.pointer
    const form = paramsToFormSchema({ type: 'object', properties: { [key]: fieldDef } })
    const first = Array.isArray(form.body) ? (form.body[0] as SchemaObject | undefined) : undefined
    return first ? { ...first, name: key } : { type: 'input-text', name: key, label: b.pointer }
  }),
)

function onRootFieldPatch(field: string, value: unknown) {
  if (props.readonly || !field) return
  const hasField = Object.prototype.hasOwnProperty.call(displaySchema.value, field)
  const op: import('@maxid-open/vamis-core').SchemaPatchOperation =
    value === undefined
      ? { op: 'remove', path: `/${escapePointer(field)}` }
      : { op: hasField ? 'replace' : 'add', path: `/${escapePointer(field)}`, value: cloneSchema({ v: value }).v }
  draftOps.value = [...draftOps.value, op]
  showProposal.value = false
}

function onConfirmApply() {
  if (props.readonly || !canConfirm.value || !preview.value || !preview.value.ok) return
  const envelopeOut = preview.value.envelope
  const unsupported = [...preview.value.unsupported]
  const ops = draftOps.value.map((o) => ({ ...o }))
  draftOps.value = []
  showProposal.value = false
  const nextSchema = safeToSchema(envelopeOut)
  emit('update:envelope', envelopeOut)
  emit('change', nextSchema)
  emit('projected-apply', { envelope: envelopeOut, unsupported, schemaOps: ops, schema: nextSchema })
}

function onCancelPatch() {
  draftOps.value = []
  showProposal.value = false
}

function onBindingFieldPatch(name: string, value: unknown) {
  if (props.readonly) return
  bindingError.value = ''
  bindingDraft[name] = value
}

function onApplyBindings() {
  if (props.readonly || !bindingNodes.value.length) return
  let currentEnv: unknown = cloneSchema(props.envelope)
  for (let i = 0; i < bindings.value.length; i++) {
    const b = bindings.value[i]
    const val = bindingDraft[`binding_${i}`]
    if (val === undefined) continue
    const res = applyEnvelopeBinding(props.codec, b.pointer, val, currentEnv)
    if (!res.ok) {
      bindingError.value = res.message
      return
    }
    currentEnv = res.envelope
  }
  bindingError.value = ''
  const nextSchema = safeToSchema(currentEnv)
  emit('update:envelope', currentEnv)
  emit('change', nextSchema)
  emit('projected-apply', { envelope: currentEnv, unsupported: [], schemaOps: [], schema: nextSchema })
}

const proposalText = computed(() =>
  JSON.stringify({ schemaOps: draftOps.value, unsupported: unsupportedPaths.value }, null, 2),
)
</script>

<template>
  <div class="vamis-projected-inspector flex flex-col gap-3" data-projected-panel>
    <p class="px-3 text-xs text-muted-foreground">{{ t('Editor.projected.readonlyHint') }}</p>

    <div class="vamis-projected-root-controls">
      <SchemaControls
        :nodes="rootFieldNodes"
        :value="displaySchema"
        :readonly="readonly"
        @patch="onRootFieldPatch"
      />
    </div>

    <div v-if="draftOps.length" class="flex flex-col gap-2 px-3" data-projected-pending>
      <div v-if="unsupportedPaths.length" class="flex flex-col gap-1">
        <p class="text-xs font-medium text-destructive">{{ t('Editor.projected.unsupportedTitle') }}</p>
        <ul class="m-0 list-disc pl-4 text-xs text-muted-foreground">
          <li v-for="p in unsupportedPaths" :key="p" data-unsupported-path>{{ p }}</li>
        </ul>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <Button size="sm" data-projected-confirm-apply :disabled="readonly || !canConfirm" @click="onConfirmApply">
          {{ t('Editor.projected.applyMapped') }}
        </Button>
        <Button size="sm" variant="ghost" data-projected-cancel @click="onCancelPatch">
          {{ t('Editor.projected.cancelPatch') }}
        </Button>
        <Button size="sm" variant="outline" data-projected-export @click="showProposal = !showProposal">
          {{ t('Editor.projected.exportProposal') }}
        </Button>
      </div>
      <textarea
        v-if="showProposal"
        data-projected-proposal
        readonly
        class="min-h-24 w-full rounded border bg-background p-2 font-mono text-xs"
        :value="proposalText"
      />
    </div>

    <div class="vamis-projected-bindings flex flex-col gap-2 border-t pt-2" data-projected-bindings>
      <div class="px-3 text-sm font-medium">{{ t('Editor.projected.bindingsTitle') }}</div>
      <SchemaControls
        v-if="bindingNodes.length"
        :nodes="bindingNodes"
        :value="bindingFormValues"
        :readonly="readonly"
        @patch="onBindingFieldPatch"
      />
      <p v-else class="px-3 text-xs text-muted-foreground">{{ t('Editor.projected.noBindings') }}</p>
      <p v-if="bindingError" class="px-3 text-xs text-destructive" data-projected-bindings-error>{{ bindingError }}</p>
      <div class="px-3">
        <Button
          size="sm"
          data-projected-bindings-apply
          :disabled="readonly || !bindingNodes.length"
          @click="onApplyBindings"
        >
          {{ t('Editor.projected.bindingsApply') }}
        </Button>
      </div>
    </div>
  </div>
</template>
