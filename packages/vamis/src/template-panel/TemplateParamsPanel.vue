<script setup lang="ts">
import { computed, inject, ref, watch, type PropType } from 'vue'
import {
  EnvKey,
  SchemaRenderer,
  VamisRoot,
  createDefaultEnv,
  makeTranslator,
  normalizeLocale,
  provideData,
  provideEnv,
  provideValueHost,
  setByPathCopy,
  type PlainObject,
  type RendererEnv,
  type SchemaObject,
  type TranslateFn,
} from '@maxid-open/vamis-core'
import {
  computeSchemaHash,
  evaluateTemplateUpdate,
  instantiateSchemaTemplate,
  paramsToFormSchema,
  validateTemplate,
  type UiTemplate,
} from '@maxid-open/vamis-core/template'
import { Button } from '@maxid-open/vamis-ui'
import { registerTemplatePanelLocales } from './locale'

export interface TemplateParamsApplyPayload {
  params: PlainObject
  schema: SchemaObject
  hash: string
  baseSchemaHash: string
  forceReset: boolean
  pendingBindings: string[]
  sourceMap: Record<string, string>
}

const props = defineProps({
  template: { type: Object as PropType<UiTemplate>, required: true },
  modelValue: { type: Object as PropType<PlainObject>, default: undefined },
  slotValues: { type: Object as PropType<Record<string, unknown>>, default: undefined },
  baseSchema: { type: Object as PropType<SchemaObject>, default: undefined },
  currentSchema: { type: Object as PropType<SchemaObject>, default: undefined },
  baseSchemaHash: { type: String, default: undefined },
  previewData: { type: Object as PropType<PlainObject>, default: undefined },
  vamisEnv: { type: Object as PropType<Partial<RendererEnv>>, default: undefined },
  availableTypes: { type: Array as PropType<string[]>, default: undefined },
  title: { type: String, default: undefined },
  showPreview: { type: Boolean, default: true },
})

const emit = defineEmits<{
  'update:modelValue': [value: PlainObject]
  apply: [payload: TemplateParamsApplyPayload]
  diagnostics: [errors: Array<{ code: string; jsonPointer: string; message: string }>]
}>()

registerTemplatePanelLocales()
const ancestorEnv = inject(EnvKey, undefined)
const panelTranslate = computed<TranslateFn>(() => {
  const locale = normalizeLocale(props.vamisEnv?.locale ?? ancestorEnv?.locale)
  const fallback = makeTranslator(locale)
  const hostTranslate = props.vamisEnv?.translate ?? ancestorEnv?.translate
  if (!hostTranslate) return fallback
  return (key, data) => {
    const out = hostTranslate(key, data)
    return out === key ? fallback(key, data) : out
  }
})

const innerEnv = createDefaultEnv({ ...(props.vamisEnv || {}), parseLocation: false })
innerEnv.translate = (str, data) => panelTranslate.value(str, data)
provideEnv(innerEnv)

function clonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value ?? {})) as T
}

const validated = computed(() => validateTemplate(props.template, { locale: props.vamisEnv?.locale }))
const formSchema = computed(() => paramsToFormSchema(props.template))
const paramsFieldNodes = computed<SchemaObject[]>(() =>
  Array.isArray(formSchema.value.body) ? (formSchema.value.body as SchemaObject[]) : [],
)

function initialDraftParams(): PlainObject {
  const defaults = (formSchema.value.data || {}) as PlainObject
  return clonePlain({ ...defaults, ...(props.modelValue || {}) })
}

const draftParams = ref<PlainObject>(initialDraftParams())
const errorDiagnostics = ref<Array<{ code: string; jsonPointer: string; message: string }>>([])
const forceResetConfirmed = ref(false)

watch(
  () => props.template,
  () => {
    draftParams.value = initialDraftParams()
    errorDiagnostics.value = []
    forceResetConfirmed.value = false
  },
)
watch(
  () => props.modelValue,
  (next) => {
    if (!next) return
    if (JSON.stringify(next) !== JSON.stringify(draftParams.value)) {
      draftParams.value = clonePlain({ ...initialDraftParams(), ...next })
    }
  },
  { deep: true },
)

const dataView = computed(() => draftParams.value)
provideData(dataView)
provideValueHost({
  setValue(name, value) {
    if (!name) return
    errorDiagnostics.value = []
    draftParams.value = setByPathCopy(draftParams.value, name, value) as PlainObject
    forceResetConfirmed.value = false
    emit('update:modelValue', clonePlain(draftParams.value))
  },
})

const liveInstantiation = computed(() => {
  if (!validated.value.valid) {
    return {
      ok: false as const,
      code: 'TEMPLATE_INVALID',
      jsonPointer: '',
      message: panelTranslate.value('TemplatePanel.invalidTemplate'),
      diagnostics: validated.value.diagnostics,
    }
  }
  return instantiateSchemaTemplate(props.template, draftParams.value, { slotValues: props.slotValues })
})

const liveSchema = computed<SchemaObject | null>(() => (liveInstantiation.value.ok ? liveInstantiation.value.schema : null))

const overwriteCheck = computed(() => {
  if (!props.currentSchema || !props.baseSchemaHash || !liveSchema.value) return null
  return evaluateTemplateUpdate(props.currentSchema, props.baseSchemaHash, liveSchema.value)
})
const protectedByHuman = computed(() => {
  if (forceResetConfirmed.value) return false
  return overwriteCheck.value?.modifiedByHuman === true
})

const previewSchema = computed<SchemaObject>(() => {
  if (protectedByHuman.value && props.currentSchema) return props.currentSchema
  return liveSchema.value ?? props.currentSchema ?? props.baseSchema ?? { type: 'page' }
})

function applyDraft(forceReset: boolean) {
  const inst = liveInstantiation.value
  if (!validated.value.valid || !inst.ok) {
    const rawDiags: Array<{ code: string; jsonPointer: string; message: string }> = !validated.value.valid
      ? validated.value.diagnostics
      : inst.ok ? [] : inst.diagnostics
    const list = rawDiags.map((d) => ({ code: d.code, jsonPointer: d.jsonPointer, message: d.message }))
    errorDiagnostics.value = list.length ? list : [{ code: 'TEMPLATE_INVALID', jsonPointer: '', message: panelTranslate.value('TemplatePanel.invalidTemplate') }]
    emit('diagnostics', errorDiagnostics.value)
    return
  }
  const nextSchema = inst.schema
  if (!forceReset && props.currentSchema && props.baseSchemaHash) {
    const check = evaluateTemplateUpdate(props.currentSchema, props.baseSchemaHash, nextSchema)
    if (check.modifiedByHuman) {
      forceResetConfirmed.value = false
      return
    }
  }
  errorDiagnostics.value = []
  forceResetConfirmed.value = forceReset
  const hash = computeSchemaHash(nextSchema)
  emit('apply', {
    params: clonePlain(draftParams.value),
    schema: clonePlain(nextSchema),
    hash,
    baseSchemaHash: hash,
    forceReset,
    pendingBindings: [...inst.pendingBindings],
    sourceMap: clonePlain(inst.sourceMap),
  })
}
</script>

<template>
  <div class="vamis-template-params-panel flex flex-col gap-3" data-template-panel>
    <div class="vamis-template-params-form flex flex-col gap-2" data-template-panel-form>
      <div class="px-1 font-medium">{{ props.title || panelTranslate('TemplatePanel.title') }}</div>
      <SchemaRenderer
        v-for="(field, i) in paramsFieldNodes"
        :key="String(field.name || i)"
        :schema="field"
      />
      <div v-if="errorDiagnostics.length" class="flex flex-col gap-1 px-1" :style="{ color: 'var(--destructive)' }" data-template-panel-error>
        <div v-for="(d, idx) in errorDiagnostics" :key="idx">{{ d.jsonPointer }} {{ d.message }}</div>
      </div>
      <div class="flex items-center gap-2 px-1">
        <Button size="sm" data-template-panel-apply :disabled="!validated.valid" @click="applyDraft(false)">
          {{ panelTranslate('TemplatePanel.apply') }}
        </Button>
      </div>
    </div>

    <div v-if="props.showPreview" class="vamis-template-params-preview flex flex-col gap-2" data-template-panel-preview>
      <div class="px-1" :style="{ color: 'var(--muted-foreground)' }">{{ panelTranslate('TemplatePanel.preview') }}</div>
      <div v-if="protectedByHuman" class="flex flex-wrap items-center gap-2 px-1" :style="{ color: 'var(--destructive)' }" data-template-panel-modified>
        <span>{{ panelTranslate('TemplatePanel.modifiedNotice') }}</span>
        <Button size="sm" data-template-panel-reset @click="applyDraft(true)">
          {{ panelTranslate('TemplatePanel.forceReset') }}
        </Button>
      </div>
      <VamisRoot :schema="previewSchema" :data="props.previewData || {}" :env="innerEnv" />
    </div>
  </div>
</template>
