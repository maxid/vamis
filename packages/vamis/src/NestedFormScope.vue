<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, watch } from 'vue'
import {
  FORM_ITEM_LAZY_CHANGE_MS,
  autoFillApi,
  autoFillMapping,
  autoFillRow,
  comboChildByName,
  comboRowRequestData,
  dataMapping,
  formItemValidateOnChange,
  getPathValue,
  isEffectiveApi,
  isVisible,
  provideData,
  provideFormApi,
  provideScoped,
  requestApi,
  setPathValue,
  useEnv,
  useScoped,
  validateApiMessage,
  validateValue,
  type FormHorizontal,
  type NodeState,
  type SchemaObject,
} from '@vamis/core'
import {
  provideComboRadio,
  provideComboUnique,
  provideForm,
  provideFormLayout,
  useComboUniqueHost,
  useForm,
  type ComboRadioApi,
} from './formContext'

const props = defineProps<{
  row: Record<string, any>
  persist: () => void
  mode?: string
  horizontal?: FormHorizontal | null
  index?: number
  onRadioChange?: ComboRadioApi['onChange']
  superData?: Record<string, any>
  canAccessSuperData?: boolean
  /** Combo 默认 true：父域快照，避免 strictMode 下偷偷同步。InputTable `strictMode: false` 才 live-read。 */
  strictMode?: boolean
  fieldErrors?: Record<string, string>
  items?: SchemaObject[]
}>()

const parentForm = useForm()
const env = useEnv()
// Each Combo row is its own name scope; componentId still uses the shared registry.
provideScoped(useScoped())

const errors = reactive<Record<string, string>>({})
const inheritedSnapshot = {
  ...(props.canAccessSuperData ? props.superData || {} : {}),
}
const inheritedData = computed(() => {
  if (!props.canAccessSuperData) return {}
  if (props.strictMode === false) return { ...(props.superData || {}) }
  return inheritedSnapshot
})
const rowData = reactive<Record<string, any>>({})
const store = reactive({
  id: 'combo-row',
  type: 'combo-row',
  data: rowData,
  pristine: props.row,
  fetching: false,
  saving: false,
  errors,
  items: [],
  page: 1,
  perPage: 10,
  total: 0,
  query: {},
  selectedItems: [],
  inited: true,
}) as NodeState

let alive = true
let inFlight = 0
const pendingKey = Symbol('combo-row-api')
const autoFillTimers = new Map<string, ReturnType<typeof setTimeout>>()
const items = computed(() => (
  Array.isArray(props.items)
    ? props.items.filter(
        (node): node is SchemaObject => !!node && typeof node === 'object' && !Array.isArray(node),
      )
    : []
))

function syncRowData() {
  const next = {
    ...(props.index == null ? {} : { index: props.index, __index: props.index }),
    ...props.row,
  }
  for (const key of Object.keys(rowData)) {
    if (!(key in next)) delete rowData[key]
  }
  Object.assign(rowData, next)
}
watch(
  () => [props.row, props.index] as const,
  syncRowData,
  { immediate: true, deep: true },
)
watch(
  () => props.fieldErrors,
  (next) => {
    for (const key of Object.keys(errors)) {
      if (!next?.[key]) delete errors[key]
    }
    if (!next) return
    for (const [key, message] of Object.entries(next)) errors[key] = message
  },
  { immediate: true, deep: true },
)
provideData(computed(() => ({ ...inheritedData.value, ...rowData })))

function rowCtx(extra?: Record<string, unknown>) {
  return comboRowRequestData(inheritedData.value, { ...props.row, ...extra })
}

function beginFetch() {
  inFlight += 1
  store.fetching = true
}

function endFetch() {
  inFlight = Math.max(0, inFlight - 1)
  if (!inFlight) store.fetching = false
}

function persistRow() {
  if (!alive) return
  props.persist()
}

function itemByName(name: string) {
  return comboChildByName(items.value, name)
}

function scheduleAutoFill(item: SchemaObject, value: unknown) {
  const name = String(item.name || '')
  if (!name || !autoFillMapping(item)) return
  const prev = autoFillTimers.get(name)
  if (prev) clearTimeout(prev)
  autoFillTimers.set(
    name,
    setTimeout(() => {
      autoFillTimers.delete(name)
      void runAutoFill(item, value)
    }, FORM_ITEM_LAZY_CHANGE_MS),
  )
}

async function runAutoFill(item: SchemaObject, value: unknown) {
  const mapping = autoFillMapping(item)
  const name = String(item.name || '')
  if (!mapping || !name || !alive) return
  const api = autoFillApi(item)
  if ((item.options || item.source || item.autoComplete) && !api) return
  let ctx: Record<string, unknown> = rowCtx({ [name]: value, __term: value })
  if (api && isEffectiveApi(api, ctx)) {
    beginFetch()
    try {
      const result = await requestApi(api, { env, data: ctx, reason: 'reload' })
      if (!alive || result.skipped || !result.ok) return
      const row = autoFillRow(result.data)
      if (!row) return
      ctx = comboRowRequestData(ctx, { ...row, items: [row] })
    } finally {
      endFetch()
    }
  }
  if (!alive) return
  const filled = dataMapping(mapping, ctx)
  if (!filled || typeof filled !== 'object' || Array.isArray(filled)) return
  for (const [key, next] of Object.entries(filled as Record<string, unknown>)) {
    if (!key || key.startsWith('__')) continue
    setPathValue(props.row, key, next)
  }
  persistRow()
}

async function runValidateApi(item: SchemaObject): Promise<boolean> {
  const name = String(item.name || '')
  if (!name || !alive) return true
  const ctx = rowCtx({ [name]: getValue(name) })
  if (!isEffectiveApi(item.validateApi, ctx)) return true
  beginFetch()
  try {
    const result = await requestApi(item.validateApi, { env, data: ctx, reason: 'action' })
    if (!alive || result.skipped) return true
    if (!result.ok) {
      errors[name] = validateApiMessage(result.payload, `表单项「${name}」校验失败`)
      return false
    }
    if (errors[name]) delete errors[name]
    return true
  } finally {
    endFetch()
  }
}

function getValue(name: string) {
  const own = getPathValue(props.row, name)
  if (own !== undefined) return own
  if (name === 'index' || name === '__index') return props.index
  if (!props.canAccessSuperData) return own
  // 表单项只吃初始映射。FormItem `value` 可能比 NestedFormScope 更晚写入父域，
  // 首次读到的父值冻进 snapshot，之后父域变化不再改表单项。
  const fromSnap = getPathValue(inheritedSnapshot, name)
  if (fromSnap !== undefined) return fromSnap
  const live = getPathValue(inheritedData.value, name)
  if (live !== undefined) inheritedSnapshot[name] = live
  return live
}

function setValue(name: string, value: unknown) {
  setPathValue(props.row, name, value)
  if (errors[name]) delete errors[name]
  persistRow()
  const item = itemByName(name)
  if (!item) return
  scheduleAutoFill(item, value)
  if (!formItemValidateOnChange(item, {})) return
  const message = validateValue(item, getPathValue(props.row, name), props.row, env.translate)
  if (message) errors[name] = message
  else void runValidateApi(item)
}

function setData(values: Record<string, any>) {
  Object.assign(props.row, values)
  persistRow()
}

function setError(name: string, message: string) {
  errors[name] = message
}

function clearErrors() {
  for (const key of Object.keys(errors)) delete errors[key]
}

function validateItem(name: string) {
  if (name && errors[name]) delete errors[name]
  return { error: '', value: getValue(name) }
}

parentForm?.registerPendingValidator?.(pendingKey, async () => {
  for (const item of items.value) {
    if (!item.name || !isVisible(item, props.row)) continue
    if (!(await runValidateApi(item))) {
      return errors[String(item.name)] || env.translate('validateFailed')
    }
  }
  return true
})

onBeforeUnmount(() => {
  alive = false
  inFlight = 0
  store.fetching = false
  for (const timer of autoFillTimers.values()) clearTimeout(timer)
  autoFillTimers.clear()
  parentForm?.unregisterPendingValidator?.(pendingKey)
})

provideForm({
  store,
  mode: props.mode,
  horizontal: props.horizontal,
  getValue,
  setValue,
  submit: async () => true,
  reset: () => undefined,
  clear: () => undefined,
  setError,
  clearErrors,
  validateItem,
})
// Amis Combo 的内嵌 Form 以 `subFormMode` / `subFormHorizontal` 覆盖祖先 Panel / FieldSet 排版；
// InputTable 等不传 mode 的调用保持原行为，不抢祖先 FormLayout。
if (props.mode || props.horizontal) {
  provideFormLayout({
    mode: props.mode,
    horizontal: props.horizontal,
  })
}
provideFormApi({
  getValue,
  setValue,
  setData,
  getData: () => ({ ...inheritedData.value, ...props.row }),
})
provideComboRadio({
  index: props.index ?? 0,
  onChange: props.onRadioChange,
})
const comboUniqueHost = useComboUniqueHost()
if (comboUniqueHost) {
  const rowIndex = () => props.index ?? 0
  provideComboUnique({
    index: rowIndex(),
    usedValues(name) {
      return comboUniqueHost.usedValues(name, rowIndex())
    },
    bindOptions(name, options, selectedCount) {
      comboUniqueHost.bindOptions(name, rowIndex(), options, selectedCount)
    },
    unbindOptions(name) {
      comboUniqueHost.unbindOptions(name, rowIndex())
    },
  })
}
</script>

<template>
  <slot />
</template>
