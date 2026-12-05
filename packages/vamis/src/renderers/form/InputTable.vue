<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  comboApplyRadio,
  comboRowScaffold,
  evalExpression,
  inputTableCanAdd,
  inputTableCanRemove,
  inputTableCellSchema,
  inputTableEnsureTreeKeys,
  inputTableInsertKey,
  inputTableKeyAt,
  inputTableRemoveKey,
  inputTableResolveLimit,
  inputTableUniqueError,
  inputTableValidateRows,
  tableBuildRows,
  tableFlattenRows,
  useEnv,
  useScoped,
  validateValue,
  type InputTableKeyNode,
  type SchemaObject,
  type TableRowNode,
} from '@vamis/core'
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  VamisCaret,
  VamisIcon,
} from '@vamis/ui'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import NestedFormScope from '../../NestedFormScope.vue'
import InputTableRowActions from './InputTableRowActions.vue'

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const env = useEnv()
const scoped = useScoped()
const fieldApi = useFieldValue()
const columns = computed(() => asArray(props.schema.columns || props.schema.items) as SchemaObject[])
const childrenField = computed(() => String(props.schema.childrenColumnName || 'children'))
const addable = computed(() => !!props.schema.addable)
const removable = computed(() => !!props.schema.removable)
const needConfirm = computed(() => props.schema.needConfirm !== false)
const showTableAdd = computed(() => addable.value && props.schema.showTableAddBtn !== false)
const showFooterAdd = computed(() => addable.value && props.schema.showFooterAddBtn !== false)

const valueRows = computed<Record<string, any>[]>(() => {
  const value = props.schema.name ? fieldApi.getValue(props.schema.name) : undefined
  return Array.isArray(value) ? (value as Record<string, any>[]) : []
})
const baseRows = computed<Record<string, any>[]>(() => (
  valueRows.value.length ? valueRows.value : [{}]
))
const itemCount = computed(() => valueRows.value.length)
const minLength = computed(() => inputTableResolveLimit(props.schema, form?.store.data || {}, 'minLength'))
const maxLength = computed(() => inputTableResolveLimit(props.schema, form?.store.data || {}, 'maxLength'))
const canAddMore = computed(() => inputTableCanAdd(maxLength.value, itemCount.value))
const canRemoveMore = computed(() => inputTableCanRemove(minLength.value, itemCount.value))

type PendingRow = {
  parentPath: number[]
  index: number
  row: Record<string, any>
}

const pendingRow = shallowRef<PendingRow | null>(null)
const expandedPaths = ref<Set<string>>(new Set())
const keyTree = ref<InputTableKeyNode[]>([])
const rowErrors = reactive<Record<string, Record<string, string>>>({})
const tableValidatorKey = Symbol('input-table-validate')
const showOperation = computed(() => showTableAdd.value || removable.value || !!pendingRow.value)
const operationColumnIndex = computed(() =>
  columns.value.findIndex((column) => column.type === 'operation'),
)
const showGeneratedOperation = computed(
  () => showOperation.value && operationColumnIndex.value === -1,
)

const sourceRows = computed(() => {
  const pending = pendingRow.value
  if (!pending) return baseRows.value
  return insertRowAtPath(
    valueRows.value,
    pending.parentPath,
    pending.index,
    pending.row,
  )
})

const tree = computed(() =>
  tableBuildRows(sourceRows.value, childrenField.value, (_row, path) =>
    inputTableKeyAt(keyTree.value, parsePath(path)),
  ),
)
const allTreeRows = computed(() => tableFlattenRows(tree.value))
const visibleRows = computed(() =>
  tableFlattenRows(tree.value, (row) => expandedPaths.value.has(row.path)),
)
const isNested = computed(() => tree.value.some((row) => row.children.length > 0))
const expandablePaths = computed(() =>
  allTreeRows.value.filter((row) => row.children.length > 0).map((row) => row.path),
)
const allExpanded = computed(
  () =>
    expandablePaths.value.length > 0 &&
    expandablePaths.value.every((path) => expandedPaths.value.has(path)),
)

function parsePath(path: string) {
  return path.split('.').map((part) => Number(part))
}

function insertRowAtPath(
  items: Record<string, any>[],
  parentPath: number[],
  index: number,
  row: Record<string, any>,
): Record<string, any>[] {
  if (!parentPath.length) {
    return [...items.slice(0, index), row, ...items.slice(index)]
  }
  const [head, ...rest] = parentPath
  return items.map((item, i) => {
    if (i !== head) return item
    const children = asArray(item[childrenField.value]) as Record<string, any>[]
    return {
      ...item,
      [childrenField.value]: insertRowAtPath(children, rest, index, row),
    }
  })
}

function replaceRowsAtPath(
  items: Record<string, any>[],
  parentPath: number[],
  nextRows: Record<string, any>[],
): Record<string, any>[] {
  if (!parentPath.length) return nextRows
  const [head, ...rest] = parentPath
  return items.map((item, i) => {
    if (i !== head) return item
    const children = asArray(item[childrenField.value]) as Record<string, any>[]
    return {
      ...item,
      [childrenField.value]: replaceRowsAtPath(children, rest, nextRows),
    }
  })
}

function siblingRows(parentPath: number[]) {
  let list = baseRows.value
  for (const index of parentPath) {
    const row = list[index]
    list = row ? (asArray(row[childrenField.value]) as Record<string, any>[]) : []
  }
  return list
}

function rowEnabled(rule: unknown, row: Record<string, any>) {
  if (!rule) return false
  return typeof rule === 'string' ? evalExpression(rule, row) : true
}

function canAddRow(row: TableRowNode) {
  return (
    !pendingRow.value
    && canAddMore.value
    && showTableAdd.value
    && rowEnabled(props.schema.addable, row.data)
  )
}

function canRemoveRow(row: TableRowNode) {
  return (
    !pendingRow.value
    && canRemoveMore.value
    && removable.value
    && rowEnabled(props.schema.removable, row.data)
  )
}

function scaffoldRow(): Record<string, any> {
  const seeded = comboRowScaffold(props.schema)
  return seeded && typeof seeded === 'object' && !Array.isArray(seeded)
    ? { ...(seeded as Record<string, any>) }
    : {}
}

function clearRowErrors() {
  for (const key of Object.keys(rowErrors)) delete rowErrors[key]
}

function applyRowErrors(failures: { rowPath: string; name: string; message: string }[]) {
  clearRowErrors()
  for (const fail of failures) {
    const bucket = rowErrors[fail.rowPath] || (rowErrors[fail.rowPath] = {})
    bucket[fail.name] = fail.message
  }
}

function validateTable() {
  if (pendingRow.value) {
    const message = env.translate('Table.editing')
    if (props.schema.name) form?.setError(String(props.schema.name), message)
    return message
  }
  const list = valueRows.value
  const min = minLength.value
  const max = maxLength.value
  if (min && list.length < min) {
    const message = validateValue(
      { type: 'combo', name: String(props.schema.name || ''), minLength: min },
      list,
      form?.store.data || {},
      env.translate,
    ) || env.translate('Combo.minLength').replace('$1', String(min))
    if (props.schema.name) form?.setError(String(props.schema.name), message)
    return message
  }
  if (max && Number.isFinite(max) && list.length > max) {
    const message = validateValue(
      { type: 'combo', name: String(props.schema.name || ''), maxLength: max },
      list,
      form?.store.data || {},
      env.translate,
    ) || env.translate('Combo.maxLength').replace('$1', String(max))
    if (props.schema.name) form?.setError(String(props.schema.name), message)
    return message
  }
  const failures = inputTableValidateRows(
    columns.value,
    list,
    env.translate,
    childrenField.value,
  )
  applyRowErrors(failures)
  if (failures.length) {
    const message = env.translate('Form.validateFailed')
    if (props.schema.name) form?.setError(String(props.schema.name), message)
    return message
  }
  const unique = inputTableUniqueError(columns.value, list, env.translate)
  if (unique) {
    if (props.schema.name) form?.setError(String(props.schema.name), unique)
    return unique
  }
  return true
}

function persist(next: Record<string, any>[]) {
  if (!props.schema.name) return
  fieldApi.setValue(props.schema.name, next)
}

function add() {
  if (pendingRow.value) return
  if (!itemCount.value) {
    addAfterPath([-1])
    return
  }
  addAfterPath([itemCount.value - 1])
}

function addAfter(row: TableRowNode) {
  if (pendingRow.value) return
  addAfterPath(parsePath(row.path))
}

function addAfterPath(rowPath: number[]) {
  if (!canAddMore.value) return
  const parentPath = rowPath.slice(0, -1)
  const index = rowPath[rowPath.length - 1] + 1
  const row = scaffoldRow()
  keyTree.value = inputTableInsertKey(keyTree.value, parentPath, index)
  if (!needConfirm.value) {
    persist(insertRowAtPath(valueRows.value.length ? valueRows.value : [], parentPath, index, row))
    return
  }
  pendingRow.value = {
    parentPath,
    index,
    row: reactive(row),
  }
}

function confirmPending() {
  const pending = pendingRow.value
  if (!pending) return
  const next = insertRowAtPath(
    valueRows.value.length ? valueRows.value : [],
    pending.parentPath,
    pending.index,
    { ...pending.row },
  )
  pendingRow.value = null
  persist(next)
}

function cancelPending() {
  const pending = pendingRow.value
  if (!pending) return
  keyTree.value = inputTableRemoveKey(keyTree.value, [...pending.parentPath, pending.index])
  pendingRow.value = null
}

function remove(row: TableRowNode) {
  if (!canRemoveMore.value) return
  const path = parsePath(row.path)
  const parentPath = path.slice(0, -1)
  const siblings = siblingRows(parentPath)
  const next = siblings.filter((_, i) => i !== row.index)
  keyTree.value = inputTableRemoveKey(keyTree.value, path)
  if (!parentPath.length) {
    persist(next)
    return
  }
  persist(replaceRowsAtPath(valueRows.value, parentPath, next))
}

function persistCurrent() {
  persist(baseRows.value.map((row) => ({ ...row })))
}

const inputTableApi = {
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
    value: baseRows.value,
    ...(props.schema.name ? { [String(props.schema.name)]: baseRows.value } : {}),
  }),
  setData(values: unknown, replace?: boolean, index?: unknown) {
    if (!values || typeof values !== 'object' || Array.isArray(values)) return
    const rows = baseRows.value.map((row) => ({ ...row }))
    const rowIndex = Number(index)
    if (Number.isInteger(rowIndex) && rowIndex >= 0 && rowIndex < rows.length) {
      rows[rowIndex] = replace
        ? { ...(values as Record<string, any>) }
        : { ...rows[rowIndex], ...(values as Record<string, any>) }
      persist(rows)
      return
    }
    const nextValue = (values as Record<string, any>).value
    if (Array.isArray(nextValue)) {
      persist(nextValue as Record<string, any>[])
      return
    }
    if (!rows.length) rows.push({})
    rows[0] = replace
      ? { ...(values as Record<string, any>) }
      : { ...rows[0], ...(values as Record<string, any>) }
    persist(rows)
  },
}
scoped?.register(inputTableApi)
if (form?.registerPendingValidator) {
  form.registerPendingValidator(tableValidatorKey, validateTable)
}
watch(
  () => sourceRows.value,
  (rows) => {
    keyTree.value = inputTableEnsureTreeKeys(keyTree.value, rows, childrenField.value)
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  scoped?.unregister(inputTableApi)
  form?.unregisterPendingValidator?.(tableValidatorKey)
})

function handleRadioChange(
  row: TableRowNode,
  ctx: {
    index: number
    name: string
    trueValue: unknown
    falseValue: unknown
  },
) {
  if (props.disabled || !ctx.name || isPendingRow(row)) return
  const parentPath = parsePath(row.path).slice(0, -1)
  const siblings = siblingRows(parentPath)
  const next = comboApplyRadio(
    siblings,
    ctx.index,
    ctx.name,
    ctx.trueValue,
    ctx.falseValue,
  )
  if (!next) return
  persist(replaceRowsAtPath(baseRows.value, parentPath, next))
  return false
}

function isPendingRow(row: TableRowNode) {
  return row.data === pendingRow.value?.row
}

function isExpanded(row: TableRowNode) {
  return expandedPaths.value.has(row.path)
}

function toggleExpanded(row: TableRowNode) {
  const next = new Set(expandedPaths.value)
  if (next.has(row.path)) next.delete(row.path)
  else next.add(row.path)
  expandedPaths.value = next
}

function toggleExpandAll() {
  expandedPaths.value = allExpanded.value ? new Set() : new Set(expandablePaths.value)
}

function cellSchema(col: SchemaObject): SchemaObject {
  return inputTableCellSchema(col)
}

function isOperationColumn(col: SchemaObject) {
  return col.type === 'operation'
}
</script>

<template>
  <FormItem :schema="schema">
    <div class="space-y-2">
      <Table class="vamis-input-table">
        <TableHeader>
          <TableRow>
            <TableHead v-for="(col, ci) in columns" :key="`${col.name || col.label || ''}`">
              <a
                v-if="ci === 0 && isNested"
                class="vamis-table__expand-btn vamis-input-table-expand-all"
                :class="{ 'is-active': allExpanded }"
                role="button"
                :aria-expanded="allExpanded"
                @click.stop="toggleExpandAll"
              >
                <VamisCaret variant="tree" />
              </a>
              {{ col.label ?? col.name }}
            </TableHead>
            <TableHead v-if="showGeneratedOperation" class="w-[150px]">
              {{ env.translate('Table.operation') }}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow
            v-for="row in visibleRows"
            :key="row.id"
            :class="{
              'is-expanded': isExpanded(row),
              'is-pending': isPendingRow(row),
            }"
          >
            <TableCell v-for="(col, ci) in columns" :key="`${col.name || col.label || ''}`">
              <div v-if="ci === 0 && isNested" class="vamis-input-table__tree-cell">
                <span
                  class="vamis-table__indent"
                  :style="{ paddingLeft: `calc(${row.depth - 1} * var(--table-tree-indent))` }"
                />
                <a
                  v-if="row.children.length"
                  class="vamis-table__expand-btn vamis-input-table-expand"
                  :class="{ 'is-active': isExpanded(row) }"
                  role="button"
                  :aria-expanded="isExpanded(row)"
                  @click.stop="toggleExpanded(row)"
                >
                  <VamisCaret variant="tree" />
                </a>
                <span v-else class="vamis-table__expand-space" />
                <NestedFormScope
                  :row="row.data"
                  :index="row.index"
                  :items="[cellSchema(col)]"
                  :field-errors="rowErrors[row.path]"
                  :persist="isPendingRow(row) ? () => undefined : persistCurrent"
                  :on-radio-change="(ctx) => handleRadioChange(row, ctx)"
                >
                  <div
                    v-if="isOperationColumn(col)"
                    class="flex flex-wrap items-center gap-1"
                  >
                    <InputTableRowActions
                      v-if="showOperation"
                      :pending="isPendingRow(row)"
                      :can-add="canAddRow(row)"
                      :can-remove="canRemoveRow(row)"
                      :disabled="disabled"
                      @confirm="confirmPending"
                      @cancel="cancelPending"
                      @add="addAfter(row)"
                      @remove="remove(row)"
                    />
                    <SchemaRenderer :schema="cellSchema(col)" />
                  </div>
                  <SchemaRenderer v-else :schema="cellSchema(col)" />
                </NestedFormScope>
              </div>
              <NestedFormScope
                v-else
                :row="row.data"
                :index="row.index"
                :items="[cellSchema(col)]"
                :field-errors="rowErrors[row.path]"
                :persist="isPendingRow(row) ? () => undefined : persistCurrent"
                :on-radio-change="(ctx) => handleRadioChange(row, ctx)"
              >
                <div
                  v-if="isOperationColumn(col)"
                  class="flex flex-wrap items-center gap-1"
                >
                  <InputTableRowActions
                    v-if="showOperation"
                    :pending="isPendingRow(row)"
                    :can-add="canAddRow(row)"
                    :can-remove="canRemoveRow(row)"
                    :disabled="disabled"
                    @confirm="confirmPending"
                    @cancel="cancelPending"
                    @add="addAfter(row)"
                    @remove="remove(row)"
                  />
                  <SchemaRenderer :schema="cellSchema(col)" />
                </div>
                <SchemaRenderer v-else :schema="cellSchema(col)" />
              </NestedFormScope>
            </TableCell>
            <TableCell v-if="showGeneratedOperation" class="w-[150px]">
              <NestedFormScope
                :row="row.data"
                :index="row.index"
                :field-errors="rowErrors[row.path]"
                :persist="isPendingRow(row) ? () => undefined : persistCurrent"
                :on-radio-change="(ctx) => handleRadioChange(row, ctx)"
              >
                <InputTableRowActions
                  :pending="isPendingRow(row)"
                  :can-add="canAddRow(row)"
                  :can-remove="canRemoveRow(row)"
                  :disabled="disabled"
                  @confirm="confirmPending"
                  @cancel="cancelPending"
                  @add="addAfter(row)"
                  @remove="remove(row)"
                />
              </NestedFormScope>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      <Button
        v-if="showFooterAdd && canAddMore"
        class="vamis-input-table-add"
        type="button"
        size="sm"
        variant="default"
        :disabled="disabled || !!pendingRow"
        @click="add"
      >
        <VamisIcon name="plus" />
        <span>{{ env.translate('Table.add') }}</span>
      </Button>
    </div>
  </FormItem>
</template>
