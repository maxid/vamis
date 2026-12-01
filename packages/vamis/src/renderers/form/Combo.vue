<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  SchemaRenderer,
  applyFormItemDefaults,
  asArray,
  comboApplyRadio,
  comboChildSchema,
  comboItemMode,
  createVamisEvent,
  evalExpression,
  eventEvalData,
  filterTpl,
  getByPath,
  resolveValue,
  runOnEvent,
  setPathValue,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type SchemaObject,
} from '@vamis/core'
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
} from '@vamis/ui'
import { useFieldValue, useForm } from '../../formContext'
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
const fieldApi = useFieldValue()
const multiple = computed(() => props.schema.multiple === true)
const multiLine = computed(() => props.schema.multiLine === true)
const noBorder = computed(() => props.schema.noBorder === true)
const addable = computed(() => props.schema.addable !== false)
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
const itemMode = computed(() => comboItemMode(props.schema))
const tabsMode = computed(() => props.schema.tabsMode === true && multiple.value)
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
const activeTab = ref(0)
const selectedCondition = ref('')
const uniqueValidatorKey = Symbol('combo-unique')

const rows = computed<Record<string, any>[]>(() => {
  const value = props.schema.name ? fieldApi.getValue(props.schema.name) : undefined
  const withDefaults = (row: Record<string, any>) => applyFormItemDefaults(
    schemaNodesForRow(row).filter(
      (node): node is SchemaObject => !!node && typeof node === 'object' && !Array.isArray(node),
    ),
    row,
  )
  if (flat.value) {
    const list = flatValues(value)
    return list.map((item) => withDefaults({ flat: item }))
  }
  if (multiple.value) {
    const list = Array.isArray(value) ? (value as Record<string, any>[]) : []
    return list.map(withDefaults)
  }
  return [withDefaults(value && typeof value === 'object' ? (value as Record<string, any>) : {})]
})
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
const canAdd = computed(() => addable.value && rows.value.length < maxLength.value)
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

function nodesForRow(row: Record<string, any>, index: number) {
  return schemaNodesForRow(row).flatMap((node) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return []
    return [
      patchUniqueOptions(
        comboChildSchema(node, itemMode.value) as SchemaObject,
        row,
        index,
      ),
    ]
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
    disabled: props.disabled === true || source?.disabled === true,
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

function patchUniqueOptions(
  node: SchemaObject,
  _row: Record<string, any>,
  index: number,
) {
  if (
    !node
    || typeof node !== 'object'
    || node.unique !== true
    || String(node.type || '') !== 'select'
    || !Array.isArray(node.options)
  ) {
    return node
  }
  const name = String(node.name || '')
  if (!name) return node
  const valueField = String(node.valueField || 'value')
  const used = rows.value
    .filter((_, rowIndex) => rowIndex !== index)
    .map((candidate) => getByPath(candidate, name))
    .filter((value) => value !== undefined && value !== null && value !== '')
  return {
    ...node,
    options: node.options.map((option) => {
      const value = option && typeof option === 'object' && !Array.isArray(option)
        ? getByPath(option as Record<string, any>, valueField)
        : option
      const disabled = used.some((item) => Object.is(item, value))
      if (!disabled) return option
      return option && typeof option === 'object' && !Array.isArray(option)
        ? { ...(option as Record<string, any>), disabled: true }
        : { label: String(option ?? ''), value: option, disabled: true }
    }),
  }
}

function conditionLabel(row: Record<string, any>) {
  const condition = pickCondition(row)
  return condition?.label == null ? '' : String(condition.label)
}

function switchCondition(index: number, label: unknown) {
  const condition = conditions.value.find((item) => String(item.label ?? '') === String(label))
  const row = rows.value[index]
  if (!condition || !row) return
  const next = rows.value.slice()
  next.splice(index, 1, {
    ...(condition.scaffold && typeof condition.scaffold === 'object'
      ? condition.scaffold as Record<string, any>
      : {}),
  })
  persist(next)
}

function scaffoldForCondition(label: unknown) {
  const condition = conditions.value.find((item) => String(item.label ?? '') === String(label))
  return condition?.scaffold && typeof condition.scaffold === 'object'
    ? { ...(condition.scaffold as Record<string, any>) }
    : {}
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
  if (flat.value) {
    const values = next.map((row) => row.flat)
    return joinValues.value
      ? values.map((item) => String(item ?? '')).join(delimiter.value)
      : values
  }
  return multiple.value ? next : next[0] || {}
}

function persist(next: Record<string, any>[]) {
  if (!props.schema.name) return
  fieldApi.setValue(props.schema.name, serializeRows(next))
}

async function add() {
  if (!canAdd.value) return
  const next = [
    ...rows.value.map((row) => ({ ...row })),
    conditions.value.length
      ? scaffoldForCondition(selectedCondition.value)
      : flat.value ? { flat: '' } : {},
  ]
  persist(next)
  if (perPage.value) page.value = Math.ceil(next.length / perPage.value)
  activeTab.value = next.length - 1
  await emitComboEvent('add', {
    index: next.length - 1,
    item: next[next.length - 1],
    value: serializeRows(next),
    [String(props.schema.name || '')]: serializeRows(next),
  })
}

async function remove(index: number) {
  if (!canRemove.value) return
  const item = rows.value[index]
  const next = rows.value.filter((_, i) => i !== index)
  persist(next)
  await emitComboEvent('delete', {
    key: index,
    index,
    item,
    value: serializeRows(next),
    [String(props.schema.name || '')]: serializeRows(next),
  })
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

function validateUnique() {
  const seen = new Map<string, Set<string>>()
  for (const field of uniqueFields()) {
    const name = String(field.name || '')
    const values = new Set<string>()
    seen.set(name, values)
    for (const row of rows.value) {
      const value = getByPath(row, name)
      if (value === undefined || value === null || value === '') continue
      const key = `${typeof value}:${JSON.stringify(value)}`
      if (values.has(key)) {
        const message = env.translate('Form.unique')
        if (props.schema.name) form?.setError(String(props.schema.name), message)
        return message
      }
      values.add(key)
    }
  }
  return true
}

if (form?.registerPendingValidator) {
  form.registerPendingValidator(uniqueValidatorKey, validateUnique)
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
  activeTab.value = index
  await emitComboEvent('tabsChange', {
    key: index,
    index,
    item: rows.value[index],
    value: serializeRows(rows.value),
    [String(props.schema.name || '')]: serializeRows(rows.value),
  })
}

function onPageChange(nextPage: number) {
  page.value = nextPage
}

useSortableDrag({
  target: () => itemsEl.value,
  enabled: () => draggable.value && rows.value.length > 1,
  deps: () => [rows.value.length, page.value, perPage.value],
  options: () => ({
    animation: 150,
    handle: '.vamis-combo-drag',
    draggable: '.vamis-combo-item',
    ghostClass: 'is-dragging',
    onEnd(event) {
      const indexes = consumeSortableDrag(event)
      if (!indexes) return
      const start = perPage.value ? (page.value - 1) * perPage.value : 0
      const from = start + indexes.from
      const to = start + indexes.to
      if (from === to) return
      const oldValue = serializeRows(rows.value)
      const next = rows.value.slice()
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      persist(next)
      void emitComboEvent('dragEnd', {
        index: to,
        oldIndex: from,
        item,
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
        >
          <span>{{ tabLabel(row, index) }}</span>
          <span
            v-if="canRemove"
            class="vamis-combo-tab-del"
            :class="{ 'is-disabled': disabled }"
            role="button"
            tabindex="-1"
            aria-label="删除"
            :data-tooltip="deleteTip"
            data-position="bottom"
            @click.stop="remove(index)"
            @keydown.enter.stop="remove(index)"
          >
            <VamisIcon name="status-close" />
          </span>
        </TabsTrigger>
        <div v-if="canAdd" class="vamis-combo-tabs-add">
          <Select
            v-if="conditions.length"
            :model-value="selectedCondition"
            @update:model-value="selectedCondition = String($event)"
          >
            <SelectTrigger class="vamis-combo-condition-trigger">
              <SelectValue placeholder="选择类型" />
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
          <Button type="button" size="default" variant="outline" :disabled="disabled" @click="add">
            <VamisIcon name="plus-fine" />
            <span>新增</span>
          </Button>
        </div>
      </TabsList>
      <TabsContent
        v-for="(row, index) in rows"
        :key="index"
        :value="String(index)"
        class="vamis-combo-tabs-content"
      >
        <div class="vamis-combo-item-inner">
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
          <NestedFormScope
            :row="row"
            :index="index"
            :persist="persistCurrent"
            :mode="itemMode"
            :on-radio-change="handleRadioChange"
            :super-data="parentData"
            :can-access-super-data="canAccessSuperData"
          >
            <FormRow
              v-if="itemMode === 'row'"
              :nodes="nodesForRow(row, index)"
              :extra-data="rowDataAt(row, index)"
            />
            <template v-else>
              <SchemaRenderer
                v-for="(node, nodeIndex) in nodesForRow(row, index)"
                :key="nodeIndex"
                :schema="node"
                :extra-data="rowDataAt(row, index)"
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
        draggable && 'is-draggable',
      ]"
    >
      <div ref="itemsEl" class="vamis-combo-items">
        <div v-if="!rows.length" class="vamis-combo-placeholder">
          {{ env.translate(schema.placeholder || 'placeholder.empty') }}
        </div>
        <div
          v-for="entry in rowEntries"
          :key="entry.index"
          class="vamis-combo-item"
          :data-index="entry.index"
        >
          <button
            v-if="draggable && rows.length > 1"
            type="button"
            class="vamis-combo-drag"
            aria-label="拖拽排序"
            :data-tooltip="schema.draggableTip || '拖拽排序'"
            data-position="top"
          >
            <VamisIcon name="drag-bar" />
          </button>
          <div class="vamis-combo-item-inner">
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
            <NestedFormScope
              :row="entry.row"
              :index="entry.index"
              :persist="persistCurrent"
              :mode="itemMode"
              :on-radio-change="handleRadioChange"
              :super-data="parentData"
              :can-access-super-data="canAccessSuperData"
            >
              <FormRow
                v-if="itemMode === 'row'"
                :nodes="nodesForRow(entry.row, entry.index)"
                :extra-data="rowDataAt(entry.row, entry.index)"
              />
              <template v-else>
                <SchemaRenderer
                  v-for="(node, nodeIndex) in nodesForRow(entry.row, entry.index)"
                  :key="nodeIndex"
                  :schema="node"
                  :extra-data="rowDataAt(entry.row, entry.index)"
                />
              </template>
            </NestedFormScope>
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
            aria-label="删除"
            :data-tooltip="deleteTip"
            data-position="bottom"
            @click="remove(entry.index)"
          >
            <VamisIcon name="status-close" />
          </button>
        </div>
      </div>
      <div class="vamis-combo-toolbar">
        <div
          v-if="canAdd"
          class="vamis-combo-add-group"
          :class="{ 'is-block': customAddBlock }"
        >
          <Select
            v-if="conditions.length"
            :model-value="selectedCondition"
            @update:model-value="selectedCondition = String($event)"
          >
            <SelectTrigger class="vamis-combo-condition-trigger">
              <SelectValue placeholder="选择类型" />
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
          <SchemaRenderer
            v-if="customAddButton"
            :schema="customAddSchema()"
            :extra-data="parentData"
          />
          <Button
            v-else
            class="vamis-combo-add"
            type="button"
            size="default"
            variant="outline"
            :disabled="disabled"
            @click="add"
          >
            <VamisIcon name="plus-fine" />
            <span>新增</span>
          </Button>
        </div>
        <Pagination
          v-if="perPage > 0 && rows.length > perPage"
          class="vamis-combo-pager"
          :schema="pagerSchema"
          @page-change="onPageChange"
        />
      </div>
    </div>
  </FormItem>
</template>
