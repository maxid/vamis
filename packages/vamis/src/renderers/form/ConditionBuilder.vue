<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import {
  Button,
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  VamisIcon,
} from '@maxid-open/vamis-ui'
import {
  SchemaRenderer,
  conditionIdsMissing,
  conditionUsedFields,
  ensureConditionIds,
  filterTpl,
  isEffectiveApi,
  normalizeConditionValue,
  reportDiagnostic,
  requestApi,
  resolveValue,
  useData,
  useEnv,
  useScoped,
  type ConditionGroup as ConditionGroupValue,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import ConditionGroup from './condition/ConditionGroup.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const env = useEnv()
const scoped = useScoped()
const data = useData()
const fieldApi = useFieldValue(() => props.schema)

const name = computed(() => (props.schema.name ? String(props.schema.name) : ''))
const pristine = name.value ? fieldApi.getValue(name.value) : props.schema.value
const remoteFields = ref<any[] | null>(null)
const sourceLoading = ref(false)
const locked = computed(() => props.disabled === true || props.schema.disabled === true || sourceLoading.value)
const embed = computed(() => props.schema.embed !== false)
const open = ref(false)
const draftValue = ref<ConditionGroupValue>({ conjunction: 'and', children: [] })
const value = computed<ConditionGroupValue>(() =>
  ensureConditionIds(normalizeConditionValue(name.value ? fieldApi.getValue(name.value) : props.schema.value)),
)
const hasConfigured = computed(() => {
  const raw = name.value ? fieldApi.getValue(name.value) : props.schema.value
  if (!raw || typeof raw !== 'object') return false
  const children = (raw as Record<string, unknown>).children
  return Array.isArray(children) && children.length > 0
})
const displayPlaceholder = computed(() => String(props.schema.placeholder || env.translate('placeholder.noData')))

const staticFields = computed(() => (Array.isArray(props.schema.fields) ? props.schema.fields : []))
const fields = computed(() => remoteFields.value ?? staticFields.value)
const usedFields = computed(() =>
  props.schema.uniqueFields === true ? conditionUsedFields(value.value) : undefined,
)

const PURE_VARIABLE = /^\s*\$\{[^{}]+\}\s*$/
type SourcePlan = { kind: 'none' | 'fields' | 'api'; api?: unknown; fields?: any[]; key: string }

const sourcePlan = computed<SourcePlan>(() => {
  const raw = props.schema.source
  if (raw === undefined || raw === null || raw === '') return { kind: 'none', key: 'none' }
  let resolved: unknown = raw
  if (typeof raw === 'string' && PURE_VARIABLE.test(raw)) {
    resolved = resolveValue(raw, data.value)
  }
  if (resolved === undefined || resolved === null) return { kind: 'none', key: `pending:${String(raw)}` }
  if (Array.isArray(resolved)) {
    return { kind: 'fields', fields: resolved, key: `fields:${JSON.stringify(resolved)}` }
  }
  if (
    typeof resolved === 'object' &&
    Array.isArray((resolved as Record<string, unknown>).fields) &&
    !(resolved as Record<string, unknown>).url &&
    !(resolved as Record<string, unknown>).operation
  ) {
    const list = (resolved as Record<string, unknown>).fields as any[]
    return { kind: 'fields', fields: list, key: `fields:${JSON.stringify(list)}` }
  }
  if (isEffectiveApi(resolved as never, data.value)) {
    const obj = resolved && typeof resolved === 'object' ? (resolved as Record<string, any>) : null
    const autoRefresh = !obj || obj.autoRefresh !== false
    let apiKey: string
    if (typeof resolved === 'string') apiKey = filterTpl(resolved, data.value)
    else if (autoRefresh) apiKey = `${String(obj?.method ?? 'get')}:${filterTpl(String(obj?.url ?? ''), data.value)}`
    else apiKey = `static:${JSON.stringify(resolved)}`
    return { kind: 'api', api: resolved, key: `api:${apiKey}` }
  }
  return { kind: 'none', key: `none:${String(raw)}` }
})

let sourceSeq = 0
async function loadSource() {
  const seq = ++sourceSeq
  const plan = sourcePlan.value
  if (plan.kind === 'fields') {
    remoteFields.value = plan.fields || []
    sourceLoading.value = false
    return
  }
  if (plan.kind !== 'api') {
    remoteFields.value = null
    sourceLoading.value = false
    return
  }
  sourceLoading.value = true
  try {
    const result = await requestApi(plan.api as never, { env, data: data.value, reason: 'init' })
    if (seq !== sourceSeq) return
    if (!result.ok || result.skipped) return
    const payload = result.data
    const adapted =
      payload && typeof payload === 'object' && !Array.isArray(payload) && Array.isArray((payload as any).fields)
        ? (payload as any).fields
        : payload
    if (Array.isArray(adapted)) remoteFields.value = adapted
  } catch (error) {
    if (seq === sourceSeq) {
      reportDiagnostic(env, {
        type: 'api',
        message: 'condition-builder source 加载失败',
        detail: { source: props.schema.source },
        error,
      })
    }
  } finally {
    if (seq === sourceSeq) sourceLoading.value = false
  }
}

watch(
  () => sourcePlan.value.key,
  () => {
    void loadSource()
  },
  { immediate: true },
)

watch(
  value,
  (next) => {
    if (!name.value || locked.value) return
    const current = normalizeConditionValue(fieldApi.getValue(name.value))
    if (!conditionIdsMissing(current)) return
    if (!next.children.length && !current.children.length) return
    fieldApi.setValue(name.value, next)
  },
  { immediate: true },
)

function update(next: ConditionGroupValue) {
  if (!embed.value) {
    draftValue.value = next
    return
  }
  if (name.value) fieldApi.setValue(name.value, next)
}

function openPicker() {
  if (locked.value) return
  const current = value.value
  let cloned: ConditionGroupValue
  try {
    cloned = JSON.parse(JSON.stringify(current)) as ConditionGroupValue
  } catch {
    cloned = current
  }
  draftValue.value = ensureConditionIds(cloned)
  open.value = true
}

function cancelPicker() {
  open.value = false
}

function confirmPicker() {
  if (name.value) fieldApi.setValue(name.value, draftValue.value)
  open.value = false
}

function clearValue() {
  if (locked.value) return
  if (name.value) fieldApi.setValue(name.value, '')
}

function onDialogOutside(event: { preventDefault: () => void; detail?: { originalEvent?: Event } }) {
  const target = event?.detail?.originalEvent?.target
  if (target instanceof Element && target.closest('[data-vamis-overlay-layer]')) {
    event.preventDefault()
  }
}

function validateControl(): string | true {
  if (!props.schema.required) return true
  const empty = value.value.children.every((child: any) => {
    if (child && Array.isArray(child.children)) return child.children.length === 0
    const allowEmpty = ['is_empty', 'is_not_empty'].includes(String(child.op || ''))
    return !(child.op && (child.right || allowEmpty))
  })
  return empty ? env.translate('Condition.isRequired') : true
}

function doAction(action: { actionType?: string; value?: unknown; args?: { value?: unknown } }) {
  if (locked.value) return
  const type = action?.actionType
  if (type === 'clear') {
    if (name.value) fieldApi.setValue(name.value, '')
    return
  }
  if (type === 'reset') {
    const resetValue = props.schema.resetValue !== undefined ? props.schema.resetValue : pristine
    if (name.value) fieldApi.setValue(name.value, resetValue ?? '')
    return
  }
  if (type === 'setValue' && name.value) {
    fieldApi.setValue(name.value, action.args?.value ?? action.value)
  }
}

const api = {
  name: String(props.schema.id || props.schema.name || ''),
  doAction,
  getValue: () => value.value,
  getData: () => ({ value: value.value, ...(name.value ? { [name.value]: value.value } : {}) }),
  validateControl,
}
scoped?.register(api as never)
onBeforeUnmount(() => scoped?.unregister(api as never))
</script>

<template>
  <FormItem :schema="schema">
    <template v-if="!embed">
      <div class="vamis-condition-builder vamis-cb-result-wrap">
        <div class="vamis-cb-result" :class="{ 'is-disabled': locked, 'is-active': open }" @click="openPicker">
          <div class="vamis-cb-result__value">
            <span v-if="hasConfigured" class="vamis-cb-result__configured">
              {{ env.translate('Condition.configured') }}
            </span>
            <span v-else class="vamis-cb-result__placeholder">{{ displayPlaceholder }}</span>
          </div>
          <button
            v-if="hasConfigured && !locked"
            type="button"
            class="vamis-cb-result__clear"
            :aria-label="env.translate('clear')"
            @click.stop="clearValue"
          >
            <VamisIcon name="close" />
          </button>
          <button
            type="button"
            class="vamis-cb-result__trigger"
            :disabled="locked"
            :aria-label="String(schema.title || env.translate('Condition.configured'))"
            @click.stop="openPicker"
          >
            <SchemaRenderer v-if="schema.pickerIcon" :schema="schema.pickerIcon as SchemaObject" />
            <VamisIcon v-else name="edit" />
          </button>
        </div>
        <Dialog :open="open" @update:open="(next) => { if (!next) cancelPicker() }">
          <DialogContent
            class="vamis-picker__dialog vamis-cb-dialog"
            :show-close-button="false"
            @pointer-down-outside="onDialogOutside"
            @interact-outside="onDialogOutside"
          >
            <DialogHeader class="vamis-picker__dialog-header">
              <DialogTitle>{{ String(schema.title || '') }}</DialogTitle>
              <DialogCloseButton class="vamis-picker__dialog-close" :label="env.translate('Dialog.close')" />
            </DialogHeader>
            <div class="vamis-picker__dialog-body">
              <ConditionGroup
                :group="draftValue"
                :fields="fields"
                :schema="schema"
                :depth="0"
                :disabled="locked"
                :used-fields="usedFields"
                :input-settings="(schema.inputSettings as Record<string, unknown> | undefined) || null"
                @update:group="update"
              />
            </div>
            <DialogFooter class="vamis-picker__dialog-footer">
              <Button type="button" variant="outline" @click="cancelPicker">{{ env.translate('cancel') }}</Button>
              <Button type="button" @click="confirmPicker">{{ env.translate('confirm') }}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </template>
    <div v-else class="vamis-condition-builder" :class="{ 'is-loading': sourceLoading }">
      <ConditionGroup
        :group="value"
        :fields="fields"
        :schema="schema"
        :depth="0"
        :disabled="locked"
        :used-fields="usedFields"
        :input-settings="(schema.inputSettings as Record<string, unknown> | undefined) || null"
        @update:group="update"
      />
    </div>
  </FormItem>
</template>
