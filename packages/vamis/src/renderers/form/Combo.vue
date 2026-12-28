<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  LazyComponent,
  SchemaRenderer,
  applyFormItemDefaults,
  asArray,
  comboApplyRadio,
  comboChildSchema,
  comboDragIndexes,
  comboEnsureRowKeys,
  comboItemMode,
  comboDuplicateIndexes,
  comboMoveItem,
  comboRowKey,
  comboRowRequestData,
  comboRowScaffold,
  comboUniqueGroupFull,
  comboUniqueUsedValues,
  comboValidateRows,
  createVamisEvent,
  evalExpression,
  eventEvalData,
  filterTpl,
  getByPath,
  isEffectiveApi,
  isDisabled,
  mergeRowFieldErrors,
  relativeFormErrors,
  requestApi,
  resolveClassName,
  resolveValue,
  runOnEvent,
  setPathValue,
  spreadRowPathErrors,
  tableConditionMatch,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type FormHorizontal,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  VamisIcon,
} from '@maxid-open/vamis-ui'
import { provideComboUniqueHost, useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import NestedFormScope from '../../NestedFormScope.vue'
import FormRow from './FormRow.vue'
import Pagination from '../Pagination.vue'
import { consumeSortableDrag, useSortableDrag } from '../useSortable'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const formApi = useFormApi()
const scope = useScope()
const fieldApi = useFieldValue(() => props.schema)
const multiple = computed(() => props.schema.multiple === true)
const multiLine = computed(() => props.schema.multiLine === true)
/** input-kv / input-kvs 的 combo 转换：动作值属于表单值域（对象），不是行数组。 */
const formValueTransform = computed(
  () => (props.schema as Record<string, any>).__comboFormValueTransform === true,
)
const noBorder = computed(() => props.schema.noBorder === true)
const addable = computed(() => props.schema.addable !== false)
const addLabel = computed(() => {
  const raw = props.schema.addButtonText ?? props.schema.addBtnText
  if (raw == null || raw === '' || raw === 'add') return env.translate('Combo.add')
  const text = String(raw)
  if (!text.includes('.')) return text
  const translated = env.translate(text)
  return translated && translated !== text ? translated : text
})
const removable = computed(() => props.schema.removable !== false)
const canAccessSuperData = computed(() => props.schema.canAccessSuperData === true)
const syncFields = computed(() =>
  Array.isArray(props.schema.syncFields)
    ? props.schema.syncFields.map(String).filter(Boolean)
    : [],
)
const parentData = computed<Record<string, any>>(() => form?.store.data || {})
const mobileUI = computed(() => props.schema.mobileUI ?? env.mobileUI === true)
const deleteTip = computed(() => (mobileUI.value ? undefined : env.translate('delete')))
const nullable = computed(() => props.schema.nullable === true)
const itemClassName = computed(() => props.schema.itemClassName)
const itemsWrapperClassName = computed(() => (
  resolveClassName(props.schema.itemsWrapperClassName, parentData.value)
))
const formClassName = computed(() => resolveClassName(props.schema.formClassName, parentData.value))
const addButtonClassName = computed(() => (
  resolveClassName(props.schema.addButtonClassName, parentData.value)
))
const subFormHorizontal = computed<FormHorizontal | null>(() => (
  props.schema.subFormHorizontal && typeof props.schema.subFormHorizontal === 'object'
    ? props.schema.subFormHorizontal as FormHorizontal
    : null
))
const itemMode = computed(() => comboItemMode(props.schema))
const tabsMode = computed(() => props.schema.tabsMode === true && multiple.value)
const lazyLoad = computed(
  () => props.schema.lazyLoad === true && multiple.value && !tabsMode.value,
)
const draggable = computed(() => props.schema.draggable === true && multiple.value && !tabsMode.value)
const customDeleteButton = computed(() => (
  typeof props.schema.deleteBtn === 'string'
  || (
    !!props.schema.deleteBtn
    && typeof props.schema.deleteBtn === 'object'
    && !Array.isArray(props.schema.deleteBtn)
  )
))
const fields = computed(() => asArray(props.schema.items || props.schema.columns))
const conditions = computed(() =>
  asArray(props.schema.conditions).filter(
    (item): item is SchemaObject => !!item && typeof item === 'object' && !Array.isArray(item),
  ),
)
const customAddButton = computed<SchemaObject | null>(() => {
  if (tabsMode.value || conditions.value.length) return null
  const raw = props.schema.addBtn
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as SchemaObject
    : null
})
const customAddBlock = computed(() => customAddButton.value?.block === true)
const flat = computed(
  () => props.schema.flat === true && multiple.value && fields.value.length === 1,
)
const joinValues = computed(() => props.schema.joinValues === true)
const delimiter = computed(() =>
  props.schema.delimiter != null && props.schema.delimiter !== ''
    ? String(props.schema.delimiter)
    : ',',
)
const editFields = computed(() =>
  flat.value
    ? fields.value.map((node) => (
        node && typeof node === 'object' && !Array.isArray(node)
          ? { ...(node as SchemaObject), name: 'flat' }
          : node
      ))
    : fields.value,
)
const itemsEl = ref<HTMLElement | null>(null)
const page = ref(1)
const rowKeys = ref<string[]>([])
const activeTab = ref(0)
const selectedCondition = ref('')
const uniqueValidatorKey = Symbol('combo-unique')
const localMemberErrors = reactive<Record<number, Record<string, string>>>({})

const rows = computed<Record<string, any>[]>(() => {
  // pipeIn / pipeOut 统一在 useFieldValue(schema) 里处理（Amis wrapControl）。
  const value = props.schema.name ? fieldApi.getValue(props.schema.name) : undefined
  if (flat.value) {
    const list = flatValues(value)
    return list.map((item) => withRowDefaults({ flat: item }))
  }
  if (multiple.value) {
    const list = Array.isArray(value) ? (value as Record<string, any>[]) : []
    return list.map(withRowDefaults)
  }
  return [withRowDefaults(value && typeof value === 'object' ? (value as Record<string, any>) : {})]
})
function withRowDefaults(row: Record<string, any>) {
  return applyFormItemDefaults(
    schemaNodesForRow(row).filter(
      (node): node is SchemaObject => !!node && typeof node === 'object' && !Array.isArray(node),
    ),
    row,
  )
}
/** 对齐 Amis `getItemsByPath`：combo 路径级错误按行分发到子 NestedFormScope。 */
const serverMemberErrors = computed<Record<number, Record<string, string>>>(() => {
  const name = String(props.schema.name || '')
  if (!name || !form) return {}
  const relative = relativeFormErrors(form.store.errors, name)
  if (!Object.keys(relative.fields).length) return {}
  if (!multiple.value) return { 0: relative.fields }
  const byRow = spreadRowPathErrors(
    relative.fields,
    rows.value.map((_, index) => String(index)),
  )
  const out: Record<number, Record<string, string>> = {}
  for (const [path, bucket] of Object.entries(byRow)) out[Number(path)] = bucket
  return out
})

const memberErrors = computed<Record<number, Record<string, string>>>(() => {
  const out: Record<number, Record<string, string>> = {}
  const keys = new Set([
    ...Object.keys(localMemberErrors),
    ...Object.keys(serverMemberErrors.value),
  ])
  for (const raw of keys) {
    const index = Number(raw)
    const merged = mergeRowFieldErrors(localMemberErrors[index], serverMemberErrors.value[index])
    if (merged && Object.keys(merged).length) out[index] = merged
  }
  return out
})

const storedValue = computed(() => (
  props.schema.name ? fieldApi.getValue(String(props.schema.name)) : undefined
))
const perPage = computed(() => {
  const resolved = resolveValue(props.schema.perPage, form?.store.data || {})
  const parsed = Number.parseInt(String(resolved), 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
})
const pageCount = computed(() => (
  perPage.value ? Math.max(1, Math.ceil(rows.value.length / perPage.value)) : 1
))
const rowEntries = computed(() => {
  const start = perPage.value ? (page.value - 1) * perPage.value : 0
  const end = perPage.value ? start + perPage.value : rows.value.length
  return rows.value.slice(start, end).map((row, offset) => ({
    row,
    index: start + offset,
  }))
})
const minLength = computed(() => resolveLimit('minLength', 0))
const maxLength = computed(() => resolveLimit('maxLength', Infinity))
const uniqueOptionState = reactive(
  new Map<string, Map<number, { options: unknown[]; selected: number }>>(),
)
const uniqueOptionTick = ref(0)
const uniqueOptionsFull = computed(() => {
  uniqueOptionTick.value
  for (const group of uniqueOptionState.values()) {
    if (comboUniqueGroupFull([...group.values()])) return true
  }
  return false
})
const canAdd = computed(() => (
  multiple.value
  && addable.value
  && rows.value.length < maxLength.value
  && !uniqueOptionsFull.value
))
const canRemove = computed(() => removable.value && rows.value.length > minLength.value)
const pagerSchema = computed<SchemaObject>(() => ({
  type: 'pagination',
  activePage: page.value,
  perPage: perPage.value,
  total: rows.value.length,
  layout: ['pager'],
}))

watch(pageCount, (count) => {
  if (page.value > count) page.value = count
})
watch(
  () => rows.value.length,
  (length) => {
    rowKeys.value = comboEnsureRowKeys(rowKeys.value, length)
  },
  { immediate: true },
)
watch(rows, (list) => {
  if (activeTab.value >= list.length) activeTab.value = Math.max(0, list.length - 1)
})
watch(
  conditions,
  (list) => {
    if (!selectedCondition.value && list[0]?.label != null) {
      selectedCondition.value = String(list[0].label)
    }
  },
  { immediate: true },
)
watch(
  () => syncFields.value.map((field) => [field, getByPath(parentData.value, field)] as const),
  (fields) => {
    if (
      !canAccessSuperData.value
      || props.schema.strictMode !== false
      || !fields.length
    ) {
      return
    }
    let changed = false
    const next = rows.value.map((row) => {
      let copy: Record<string, any> | null = null
      for (const [field, value] of fields) {
        if (Object.is(getByPath(row, field), value)) continue
        copy ||= { ...row }
        setPathValue(copy, field, value)
        changed = true
      }
      return copy || row
    })
    if (changed) persist(next)
  },
  { immediate: true, deep: true },
)

function resolveLimit(key: 'minLength' | 'maxLength', fallback: number) {
  const raw = props.schema[key]
  if (raw == null || raw === '') return fallback
  const resolved = typeof raw === 'string'
    ? resolveValue(raw, form?.store.data || {})
    : raw
  const parsed = typeof resolved === 'number'
    ? resolved
    : Number.parseInt(String(resolved), 10)
  if (!Number.isFinite(parsed) || parsed < 0) return fallback
  if (key === 'maxLength' && parsed === 0) return Infinity
  return parsed
}

function pickCondition(row: Record<string, any>) {
  return conditions.value.find((condition) => (
    typeof condition.test === 'string'
    && condition.test
    && evalExpression(condition.test, row)
  )) ?? null
}

function schemaNodesForRow(row: Record<string, any>) {
  const condition = pickCondition(row)
  return condition ? asArray(condition.items) : editFields.value
}

function rowItems(row: Record<string, any>): SchemaObject[] {
  return schemaNodesForRow(row).filter(
    (node): node is SchemaObject => !!node && typeof node === 'object' && !Array.isArray(node),
  )
}

function nodesForRow(row: Record<string, any>, _index: number) {
  return schemaNodesForRow(row).flatMap((node) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return []
    return [comboChildSchema(node, itemMode.value) as SchemaObject]
  })
}

function rowDataAt(row: Record<string, any>, index: number) {
  return { index, __index: index, ...row }
}

async function runDeleteBtnOnClick(
  raw: unknown,
  event: Event,
  index: number,
  row: Record<string, any>,
) {
  if (typeof raw !== 'function' && (typeof raw !== 'string' || !raw || !env.trusted)) return
  const data = rowDataAt(row, index)
  const actionProps = {
    ...props.schema,
    data,
    index,
  }
  if (typeof raw === 'function') {
    await (raw as (event: Event, index: number, props: Record<string, any>) => unknown)(
      event,
      index,
      actionProps,
    )
    return
  }
  const fn = new Function('e', 'index', 'props', raw)
  await fn(event, index, actionProps)
}

function customDeleteSchema(row: Record<string, any>, index: number): SchemaObject | null {
  const raw = props.schema.deleteBtn
  const source = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as SchemaObject
    : null
  if (!source && typeof raw !== 'string') return null
  const sourceClass = source && typeof source.className === 'string' ? source.className : ''
  return {
    ...(source || {}),
    type: 'button',
    label: source ? source.label : raw,
    className: ['vamis-combo-del-controller', sourceClass].filter(Boolean).join(' '),
    disabled: props.disabled === true || isDisabled(source || {}, rowDataAt(row, index)),
    onClick: async (event: Event) => {
      await runDeleteBtnOnClick(source?.onClick, event, index, row)
      await remove(index)
      return true
    },
  }
}

function customAddSchema(): SchemaObject {
  const source = customAddButton.value || {}
  const sourceClass = typeof source.className === 'string' ? source.className : ''
  return {
    ...source,
    type: 'button',
    className: [
      'vamis-combo-add-controller',
      customAddBlock.value ? 'is-block' : '',
      sourceClass,
    ].filter(Boolean).join(' '),
    onClick: async () => {
      await add()
      return false
    },
  }
}

provideComboUniqueHost({
  usedValues(name, exceptIndex) {
    return comboUniqueUsedValues(rows.value, name, exceptIndex)
  },
  bindOptions(name, index, options, selectedCount) {
    if (!name) return
    let group = uniqueOptionState.get(name)
    if (!group) {
      group = reactive(new Map())
      uniqueOptionState.set(name, group)
    }
    group.set(index, { options, selected: selectedCount })
    uniqueOptionTick.value += 1
  },
  unbindOptions(name, index) {
    const group = uniqueOptionState.get(name)
    if (!group) return
    group.delete(index)
    if (!group.size) uniqueOptionState.delete(name)
    uniqueOptionTick.value += 1
  },
})

function conditionLabel(row: Record<string, any>) {
  const condition = pickCondition(row)
  return condition?.label == null ? '' : String(condition.label)
}

function switchCondition(index: number, label: unknown) {
  const condition = conditions.value.find((item) => String(item.label ?? '') === String(label))
  const row = rows.value[index]
  if (!condition || !row) return
  const next = rows.value.slice()
  const seeded = comboRowScaffold(props.schema, { condition })
  next.splice(index, 1, seeded && typeof seeded === 'object' && !Array.isArray(seeded)
    ? seeded as Record<string, any>
    : {})
  persist(next)
}

function scaffoldForAdd() {
  const condition = conditions.value.length
    ? conditions.value.find((item) => String(item.label ?? '') === String(selectedCondition.value))
    : undefined
  return comboRowScaffold(props.schema, {
    condition,
    flat: flat.value,
  })
}

async function emitComboEvent(
  name: string,
  payload: Record<string, any>,
  native?: Event,
) {
  const event = createVamisEvent(name, payload, native)
  await runOnEvent(props.schema, name, {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form: formApi,
    scope: scope.value,
    event,
  })
  return event
}

function flatValues(value: unknown): unknown[] {
  if (joinValues.value && typeof value === 'string') {
    return value.split(delimiter.value)
  }
  return Array.isArray(value) ? value : []
}

function serializeRows(next: Record<string, any>[]) {
  let stored: unknown
  if (flat.value) {
    const values = next.map((row) => row.flat)
    stored = joinValues.value
      ? values.map((item) => String(item ?? '')).join(delimiter.value)
      : values
  } else {
    stored = multiple.value ? next : next[0] || {}
  }
  return stored
}

function unwrapSetValue(raw: unknown) {
  if (
    raw
    && typeof raw === 'object'
    && !Array.isArray(raw)
    && Object.keys(raw).length === 1
    && Object.prototype.hasOwnProperty.call(raw, 'value')
  ) {
    return (raw as Record<string, unknown>).value
  }
  return raw
}

function selectedRowIndexes(index: unknown, condition: unknown) {
  const indexes = new Set<number>()
  if (index != null && index !== '') {
    const resolved = typeof index === 'string'
      ? filterTpl(index, parentData.value)
      : String(index)
    for (const part of resolved.split(',')) {
      const value = Number.parseInt(part.trim(), 10)
      if (Number.isInteger(value) && value >= 0 && value < rows.value.length) {
        indexes.add(value)
      }
    }
  }
  if (!indexes.size && condition != null && condition !== '') {
    rows.value.forEach((row, rowIndex) => {
      if (tableConditionMatch(condition, { ...parentData.value, ...row })) {
        indexes.add(rowIndex)
      }
    })
  }
  return [...indexes].sort((a, b) => a - b)
}

function syncUniqueErrors() {
  const message = env.translate('Form.unique')
  for (const field of uniqueFields()) {
    const name = String(field.name || '')
    const duplicated = new Set(comboDuplicateIndexes(rows.value, name))
    rows.value.forEach((_, index) => {
      const bucket = localMemberErrors[index]
      if (duplicated.has(index)) {
        const next = bucket || (localMemberErrors[index] = {})
        next[name] = message
      } else if (bucket?.[name] === message) {
        delete bucket[name]
        if (!Object.keys(bucket).length) delete localMemberErrors[index]
      }
    })
  }
}

function persist(next: Record<string, any>[]) {
  clearMemberErrors()
  if (props.schema.name) fieldApi.setValue(props.schema.name, serializeRows(next))
  syncUniqueErrors()
}

function persistFormValue(raw: unknown) {
  if (!props.schema.name) return
  const value = unwrapSetValue(raw)
  if (Array.isArray(value)) {
    persist(value.filter(
      (item): item is Record<string, any> => (
        !!item && typeof item === 'object' && !Array.isArray(item)
      ),
    ))
    return
  }
  if (typeof props.schema.pipeIn !== 'function') {
    persist([])
    return
  }
  const rows = (props.schema.pipeIn as (input: unknown) => unknown)(value)
  persist(
    Array.isArray(rows)
      ? rows.filter(
          (item): item is Record<string, any> => (
            !!item && typeof item === 'object' && !Array.isArray(item)
          ),
        )
      : [],
  )
}

onMounted(() => {
  // Amis Combo.handleSingleFormInit：单值模式在 syncDefaultValue !== false 且非 nullable 时
  // 把内嵌表单初始化出的默认值（含 item 默认值）回写为当前值；空值时即 `{}`。
  if (
    multiple.value
    || nullable.value
    || props.schema.syncDefaultValue === false
    || !props.schema.name
  ) return
  const stored = storedValue.value
  const current = stored && typeof stored === 'object' && !Array.isArray(stored)
    ? stored as Record<string, any>
    : {}
  const next = withRowDefaults(current)
  if (
    stored
    && typeof stored === 'object'
    && !Array.isArray(stored)
    && JSON.stringify(next) === JSON.stringify(stored)
  ) return
  fieldApi.setValue(props.schema.name, next, 'init')
})

function setComboValue(
  raw: unknown,
  replace = false,
  index?: unknown,
  condition?: unknown,
) {
  const value = unwrapSetValue(raw)
  if (Array.isArray(value)) {
    persist(value.filter(
      (item): item is Record<string, any> => (
        !!item && typeof item === 'object' && !Array.isArray(item)
      ),
    ))
    return
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return
  const patch = value as Record<string, any>
  if (index != null || condition != null) {
    const targets = selectedRowIndexes(index, condition)
    if (!targets.length) return
    const targetSet = new Set(targets)
    persist(rows.value.map((row, rowIndex) => (
      targetSet.has(rowIndex)
        ? replace ? { ...patch } : { ...row, ...patch }
        : row
    )))
    return
  }
  persist([patch])
}

async function insertRow(rawItem: unknown, options: { emitAdd?: boolean } = {}) {
  if (!canAdd.value) return false
  const item = flat.value
    ? { flat: rawItem ?? '' }
    : rawItem && typeof rawItem === 'object' && !Array.isArray(rawItem)
      ? { ...(rawItem as Record<string, any>) }
      : {}
  const current = rows.value.map((row) => ({ ...row }))
  // Amis addItem：`add` 事件在 push 之前派发，value 是新增前的值，可 preventDefault 拦新增。
  if (options.emitAdd && props.schema.onEvent && (props.schema.onEvent as Record<string, any>).add) {
    const before = serializeRows(current)
    const payload: Record<string, any> = { value: before }
    if (props.schema.name) payload[String(props.schema.name)] = before
    const event = await emitComboEvent('add', payload)
    if (event.prevented) return false
  }
  const addTop = props.schema.addattop === true
  const next = addTop ? [item, ...current] : [...current, item]
  const key = comboRowKey()
  rowKeys.value = addTop ? [key, ...rowKeys.value] : [...rowKeys.value, key]
  persist(next)
  if (addTop) {
    page.value = 1
    activeTab.value = 0
  } else {
    if (perPage.value) page.value = Math.ceil(next.length / perPage.value)
    activeTab.value = next.length - 1
  }
  return true
}

async function addItemValue(rawItem: unknown) {
  await insertRow(rawItem)
}

async function addCondition(condition: SchemaObject) {
  if (!canAdd.value) return
  await insertRow(comboRowScaffold(props.schema, { condition, flat: flat.value }))
}

function conditionAddSchema(): SchemaObject {
  return {
    type: 'dropdown-button',
    label: addLabel.value,
    level: 'info',
    size: 'sm',
    icon: 'plus-fine',
    closeOnClick: true,
    btnClassName: addButtonClassName.value,
    buttons: conditions.value.map((condition) => ({
      type: 'button',
      label: condition.label == null ? '' : String(condition.label),
      onClick: () => {
        void addCondition(condition)
        return false
      },
    })),
  }
}

async function add() {
  await insertRow(scaffoldForAdd(), { emitAdd: !conditions.value.length })
}

function setNull() {
  clearMemberErrors()
  if (props.schema.name) {
    fieldApi.setValue(props.schema.name, null)
    form?.setError(String(props.schema.name), '')
  }
}

function clearCombo() {
  if (!props.schema.name) return
  fieldApi.setValue(props.schema.name, '')
  page.value = 1
  activeTab.value = 0
}

function resetCombo() {
  if (!props.schema.name) return
  const pristine = form?.store.pristine
    ? getByPath(form.store.pristine, String(props.schema.name))
    : undefined
  const next = pristine !== undefined ? pristine : props.schema.resetValue
  if (formValueTransform.value) {
    page.value = 1
    activeTab.value = 0
    if (next == null) {
      clearMemberErrors()
      fieldApi.setValue(props.schema.name, '')
      return
    }
    persistFormValue(next)
    return
  }
  if (next == null || next === '') {
    clearCombo()
    return
  }
  setComboValue(next, true)
}

async function remove(index: number) {
  if (!canRemove.value) return
  const item = rows.value[index]
  if (!item) return
  const current = rows.value.map((row) => ({ ...row }))
  const event = await emitComboEvent('delete', {
    key: index,
    index,
    item,
    value: serializeRows(current),
    [String(props.schema.name || '')]: serializeRows(current),
  })
  if (event.prevented) return
  const ctx = comboRowRequestData(parentData.value, item)
  const deleteApi = props.schema.deleteApi
  if (isEffectiveApi(deleteApi, ctx)) {
    const confirmText = props.schema.deleteConfirmText
      ? String(filterTpl(String(props.schema.deleteConfirmText), ctx) ?? '')
      : env.translate('deleteConfirm')
    if (!(await env.confirm(confirmText))) return
    const result = await requestApi(deleteApi, { env, data: ctx, reason: 'action' })
    if (result.skipped) return
    if (!result.ok) {
      const apiObj = deleteApi && typeof deleteApi === 'object' ? deleteApi : undefined
      if (!apiObj?.silent) {
        env.notify(
          'error',
          (typeof apiObj?.messages?.failed === 'string' && apiObj.messages.failed)
            ? String(filterTpl(apiObj.messages.failed, ctx) ?? '')
            : env.translate('deleteFailed'),
        )
      }
      return
    }
  }
  rowKeys.value = rowKeys.value.filter((_, i) => i !== index)
  persist(rows.value.filter((_, i) => i !== index))
}

function persistCurrent() {
  persist(rows.value.map((row) => ({ ...row })))
}

function handleRadioChange(ctx: {
  index: number
  name: string
  trueValue: unknown
  falseValue: unknown
}) {
  if (!multiple.value || props.disabled || !ctx.name) return
  const next = comboApplyRadio(rows.value, ctx.index, ctx.name, ctx.trueValue, ctx.falseValue)
  if (!next) return
  persist(next)
  return false
}

function uniqueFields() {
  const nodes = [
    ...editFields.value,
    ...conditions.value.flatMap((condition) => asArray(condition.items)),
  ]
  return nodes.filter(
    (node): node is SchemaObject => (
      !!node
      && typeof node === 'object'
      && !Array.isArray(node)
      && (node as SchemaObject).unique === true
      && !!(node as SchemaObject).name
    ),
  )
}

const hasUnique = computed(() => uniqueFields().length > 0)
const unmountOnExit = false
const mountedTabKeys = ref(new Set<string>())

function tabKeyAt(index: number) {
  return rowKeys.value[index] || String(index)
}

function keepComboTab(index: number) {
  if (hasUnique.value) return true
  if (unmountOnExit) return index === activeTab.value
  return mountedTabKeys.value.has(tabKeyAt(index))
}

function tabHasError(index: number) {
  const bucket = memberErrors.value[index]
  return !!bucket && Object.keys(bucket).length > 0
}

watch(
  [hasUnique, activeTab, rowKeys],
  () => {
    const next = new Set<string>()
    if (hasUnique.value) {
      for (let i = 0; i < rows.value.length; i++) next.add(tabKeyAt(i))
    }
    else {
      for (const key of mountedTabKeys.value) {
        if (rowKeys.value.includes(key)) next.add(key)
      }
      if (rows.value.length) next.add(tabKeyAt(activeTab.value))
    }
    mountedTabKeys.value = next
  },
  { immediate: true },
)

function clearMemberErrors() {
  for (const key of Object.keys(localMemberErrors)) delete localMemberErrors[Number(key)]
}

function applyMemberErrors(failures: { index: number; name: string; path: string; message: string }[]) {
  clearMemberErrors()
  for (const fail of failures) {
    if (fail.path.split('.').length !== 2) continue
    const bucket = localMemberErrors[fail.index] || (localMemberErrors[fail.index] = {})
    bucket[fail.name] = fail.message
  }
}

function validateMembers() {
  // Amis Combo.validate：nullable 且当前原始值为假时跳过子项校验（min/max 仍由 FormItem 规则负责）。
  if (nullable.value && !storedValue.value) {
    clearMemberErrors()
    if (props.schema.name) form?.setError(String(props.schema.name), '')
    return true
  }
  const failures = rows.value.flatMap((row, index) => {
    const items = schemaNodesForRow(row).filter(
      (node): node is SchemaObject => !!node && typeof node === 'object' && !Array.isArray(node),
    )
    return comboValidateRows(items, [row], env.translate).map((fail) => ({
      ...fail,
      index,
      path: `${index}${fail.path.slice(fail.path.indexOf('.'))}`,
    }))
  })
  applyMemberErrors(failures)
  const unique = validateUnique()
  if (unique === true && !failures.length) return true
  if (failures.length && perPage.value) {
    page.value = Math.ceil((failures[0].index + 1) / perPage.value)
  }
  const message = env.translate('validateFailed')
  if (props.schema.name) form?.setError(String(props.schema.name), message)
  return message
}

function validateUnique() {
  syncUniqueErrors()
  for (const field of uniqueFields()) {
    if (comboDuplicateIndexes(rows.value, String(field.name || '')).length) {
      return false
    }
  }
  return true
}

if (form?.registerPendingValidator) {
  form.registerPendingValidator(uniqueValidatorKey, validateMembers)
}
onBeforeUnmount(() => {
  form?.unregisterPendingValidator?.(uniqueValidatorKey)
})

function tabLabel(row: Record<string, any>, index: number) {
  const template = props.schema.tabsLabelTpl || String(index + 1)
  return filterTpl(template, { ...row, index, __index: index })
}

async function selectTab(raw: unknown) {
  const index = Number(raw)
  if (!Number.isInteger(index) || index < 0 || index >= rows.value.length) return
  const event = await emitComboEvent('tabsChange', {
    key: index,
    index,
    item: rows.value[index],
    value: serializeRows(rows.value),
    [String(props.schema.name || '')]: serializeRows(rows.value),
  })
  // Amis handleTabSelect：preventDefault 时不切 activeKey。
  if (event.prevented) return
  activeTab.value = index
}

function onPageChange(nextPage: number) {
  page.value = nextPage
}

const comboApi = {
  get name() {
    return String(props.schema.name || props.schema.id || '')
  },
  get id() {
    return props.schema.id == null || props.schema.id === ''
      ? undefined
      : String(props.schema.id)
  },
  schema: props.schema,
  getData: () => ({
    value: serializeRows(rows.value),
    ...(props.schema.name ? { [String(props.schema.name)]: serializeRows(rows.value) } : {}),
  }),
  setData(values: unknown, replace?: boolean, index?: unknown, condition?: unknown) {
    setComboValue(values, replace, index, condition)
  },
  async doAction(action: unknown, data?: Record<string, unknown>) {
    const rec = action && typeof action === 'object'
      ? action as Record<string, any>
      : {}
    const type = String(rec.actionType || '')
    if (type === 'addItem') {
      await addItemValue(data?.item ?? rec.args?.item)
    } else if (type === 'clear') {
      clearCombo()
    } else if (type === 'reset') {
      resetCombo()
    } else if (type === 'setValue') {
      const next = data?.value ?? rec.args?.value ?? rec.value
      if (formValueTransform.value) persistFormValue(next)
      else {
        setComboValue(
          next,
          rec.dataMergeMode === 'override',
          data?.index,
          rec.args?.condition,
        )
      }
    }
  },
}
scoped?.register(comboApi)
onBeforeUnmount(() => scoped?.unregister(comboApi))

useSortableDrag({
  target: () => itemsEl.value,
  enabled: () => draggable.value && rowEntries.value.length > 1,
  deps: () => [rows.value.length, page.value, perPage.value, rowEntries.value.length],
  options: () => ({
    animation: 150,
    handle: '.vamis-combo-drag',
    draggable: '.vamis-combo-item',
    ghostClass: 'is-dragging',
    onEnd(event) {
      const indexes = consumeSortableDrag(event)
      if (!indexes) return
      const mapped = comboDragIndexes(indexes.from, indexes.to, {
        page: page.value,
        perPage: perPage.value,
        length: rows.value.length,
      })
      if (!mapped) return
      const oldValue = serializeRows(rows.value)
      const next = comboMoveItem(rows.value, mapped.from, mapped.to)
      rowKeys.value = comboMoveItem(rowKeys.value, mapped.from, mapped.to)
      persist(next)
      void emitComboEvent('dragEnd', {
        index: mapped.to,
        oldIndex: mapped.from,
        item: next[mapped.to],
        value: serializeRows(next),
        oldValue,
        [String(props.schema.name || '')]: serializeRows(next),
      })
    },
  }),
})
</script>

<template>
  <FormItem :schema="schema">
    <Tabs
      v-if="tabsMode"
      class="vamis-combo vamis-combo-tabs"
      :class="`vamis-combo-tabs--${schema.tabsStyle || 'line'}`"
      :model-value="String(activeTab)"
      @update:model-value="selectTab"
    >
      <TabsList class="vamis-combo-tabs-list">
        <TabsTrigger
          v-for="(row, index) in rows"
          :key="index"
          :value="String(index)"
          class="vamis-combo-tab"
          :class="{ 'has-error': tabHasError(index) }"
        >
          <span>{{ tabLabel(row, index) }}</span>
          <span
            v-if="canRemove"
            class="vamis-combo-tab-del"
            :class="{ 'is-disabled': disabled }"
            role="button"
            tabindex="-1"
            :aria-label="env.translate('delete')"
            :data-tooltip="deleteTip"
            data-position="bottom"
            @click.stop="remove(index)"
            @keydown.enter.stop="remove(index)"
          >
            <VamisIcon name="status-close" />
          </span>
        </TabsTrigger>
        <div v-if="canAdd" class="vamis-combo-tabs-add">
          <SchemaRenderer
            v-if="conditions.length"
            :schema="conditionAddSchema()"
            :extra-data="parentData"
          />
          <Button v-else type="button" size="default" variant="outline" :disabled="disabled" @click="add">
            <VamisIcon name="plus-fine" />
            <span>{{ addLabel }}</span>
          </Button>
        </div>
      </TabsList>
      <TabsContent
        v-for="(row, index) in rows"
        :key="rowKeys[index] || index"
        :value="String(index)"
        class="vamis-combo-tabs-content"
        :class="{ 'has-error': tabHasError(index) }"
        :force-mount="keepComboTab(index)"
      >
        <div v-if="keepComboTab(index)" class="vamis-combo-item-inner" :class="formClassName">
          <div
            v-if="conditions.length && schema.typeSwitchable !== false && conditionLabel(row)"
            class="vamis-combo-item-tag"
          >
            <label>{{ env.translate('Combo.type') }}</label>
            <Select
              :model-value="conditionLabel(row)"
              @update:model-value="switchCondition(index, $event)"
            >
              <SelectTrigger class="vamis-combo-condition-trigger">
                <SelectValue />
              </SelectTrigger>
              <SelectContent :dir="env.direction">
                <SelectItem
                  v-for="condition in conditions"
                  :key="String(condition.label)"
                  :value="String(condition.label)"
                >
                  {{ condition.label }}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          <NestedFormScope
            :row="row"
            :index="index"
            :persist="persistCurrent"
            :mode="itemMode"
            :horizontal="subFormHorizontal"
            :on-radio-change="handleRadioChange"
            :super-data="parentData"
            :can-access-super-data="canAccessSuperData"
            :field-errors="memberErrors[index]"
            :items="rowItems(row)"
          >
            <FormRow
              v-if="itemMode === 'row'"
              :nodes="nodesForRow(row, index)"
              :extra-data="rowDataAt(row, index)"
              :disabled="disabled"
            />
            <template v-else>
              <SchemaRenderer
                v-for="(node, nodeIndex) in nodesForRow(row, index)"
                :key="nodeIndex"
                :schema="node"
                :extra-data="rowDataAt(row, index)"
                :disabled="disabled"
              />
            </template>
          </NestedFormScope>
        </div>
      </TabsContent>
    </Tabs>
    <div
      v-else
      class="vamis-combo"
      :class="[
        multiLine ? 'vamis-combo--ver' : 'vamis-combo--hor',
        multiple && 'vamis-combo--multiple',
        noBorder && 'vamis-combo--no-border',
        draggable && rows.length > 1 && 'is-draggable',
        disabled && 'is-disabled',
      ]"
    >
      <div ref="itemsEl" class="vamis-combo-items" :class="itemsWrapperClassName">
        <div v-if="!rows.length" class="vamis-combo-placeholder">
          {{ env.translate(schema.placeholder || 'placeholder.empty') }}
        </div>
        <div
          v-for="entry in rowEntries"
          :key="rowKeys[entry.index] || entry.index"
          class="vamis-combo-item"
          :class="resolveClassName(itemClassName, rowDataAt(entry.row, entry.index))"
          :data-index="entry.index"
        >
          <button
            v-if="draggable && rowEntries.length > 1"
            type="button"
            class="vamis-combo-drag"
            :aria-label="env.translate('Combo.dragDropSort')"
            :data-tooltip="env.translate('Combo.dragDropSort')"
            data-position="top"
          >
            <VamisIcon name="drag-bar" />
          </button>
          <div class="vamis-combo-item-inner" :class="formClassName">
            <div
              v-if="
                conditions.length
                && schema.typeSwitchable !== false
                && conditionLabel(entry.row)
              "
              class="vamis-combo-item-tag"
            >
              <label>{{ env.translate('Combo.type') }}</label>
              <Select
                :model-value="conditionLabel(entry.row)"
                @update:model-value="switchCondition(entry.index, $event)"
              >
                <SelectTrigger class="vamis-combo-condition-trigger">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem
                    v-for="condition in conditions"
                    :key="String(condition.label)"
                    :value="String(condition.label)"
                  >
                    {{ condition.label }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <LazyComponent :default-visible="!lazyLoad">
              <NestedFormScope
                :row="entry.row"
                :index="entry.index"
                :persist="persistCurrent"
                :mode="itemMode"
                :horizontal="subFormHorizontal"
                :on-radio-change="handleRadioChange"
                :super-data="parentData"
                :can-access-super-data="canAccessSuperData"
                :field-errors="memberErrors[entry.index]"
                :items="rowItems(entry.row)"
              >
                <FormRow
                  v-if="itemMode === 'row'"
                  :nodes="nodesForRow(entry.row, entry.index)"
                  :extra-data="rowDataAt(entry.row, entry.index)"
                  :disabled="disabled"
                />
                <template v-else>
                  <SchemaRenderer
                    v-for="(node, nodeIndex) in nodesForRow(entry.row, entry.index)"
                    :key="nodeIndex"
                    :schema="node"
                    :extra-data="rowDataAt(entry.row, entry.index)"
                    :disabled="disabled"
                  />
                </template>
              </NestedFormScope>
            </LazyComponent>
          </div>
          <SchemaRenderer
            v-if="multiple && canRemove && customDeleteButton"
            :schema="customDeleteSchema(entry.row, entry.index)"
            :extra-data="rowDataAt(entry.row, entry.index)"
          />
          <button
            v-else-if="multiple && canRemove"
            type="button"
            class="vamis-combo-del"
            :disabled="disabled"
            :aria-label="env.translate('delete')"
            :data-tooltip="deleteTip"
            data-position="bottom"
            @click="remove(entry.index)"
          >
            <VamisIcon name="status-close" />
          </button>
        </div>
      </div>
      <div v-if="multiple" class="vamis-combo-toolbar">
        <div
          v-if="canAdd"
          class="vamis-combo-add-group"
          :class="{ 'is-block': customAddBlock }"
        >
          <SchemaRenderer
            v-if="conditions.length"
            :schema="conditionAddSchema()"
            :extra-data="parentData"
          />
          <SchemaRenderer
            v-else-if="customAddButton"
            :schema="customAddSchema()"
            :extra-data="parentData"
          />
          <Button
            v-else
            class="vamis-combo-add"
            :class="addButtonClassName"
            type="button"
            size="default"
            variant="outline"
            :disabled="disabled"
            @click="add"
          >
            <VamisIcon name="plus-fine" />
            <span>{{ addLabel }}</span>
          </Button>
        </div>
        <span v-if="draggable" class="vamis-combo-dragable-tip">{{
          rowEntries.length > 1 && schema.draggableTip
            ? env.translate(String(schema.draggableTip))
            : ''
        }}</span>
        <Pagination
          v-if="perPage > 0 && rows.length > perPage"
          class="vamis-combo-pager"
          :schema="pagerSchema"
          @page-change="onPageChange"
        />
      </div>
      <a
        v-if="!multiple && nullable && storedValue"
        href="#"
        class="vamis-combo-set-null"
        @click.prevent="setNull"
      >{{ env.translate('clear') }}</a>
    </div>
  </FormItem>
</template>
