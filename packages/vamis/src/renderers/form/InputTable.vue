<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, shallowRef } from 'vue'
import {
  SchemaRenderer,
  asArray,
  comboApplyRadio,
  evalExpression,
  isFormItemType,
  tableBuildRows,
  tableFlattenRows,
  useEnv,
  useScoped,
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

const baseRows = computed<Record<string, any>[]>(() => {
  const value = props.schema.name ? fieldApi.getValue(props.schema.name) : undefined
  return Array.isArray(value) && value.length ? (value as Record<string, any>[]) : [{}]
})

type PendingRow = {
  parentPath: number[]
  index: number
  row: Record<string, any>
}

const pendingRow = shallowRef<PendingRow | null>(null)
const expandedPaths = ref<Set<string>>(new Set())
const showOperation = computed(() => showTableAdd.value || removable.value || !!pendingRow.value)
const operationColumnIndex = computed(() =>
  columns.value.findIndex((column) => column.type === 'operation'),
)
const showGeneratedOperation = computed(
  () => showOperation.value && operationColumnIndex.value === -1,
)

const sourceRows = computed(() => {
  const pending = pendingRow.value
  return pending
    ? insertRowAtPath(baseRows.value, pending.parentPath, pending.index, pending.row)
    : baseRows.value
})

const tree = computed(() => tableBuildRows(sourceRows.value, childrenField.value))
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
  return !pendingRow.value && showTableAdd.value && rowEnabled(props.schema.addable, row.data)
}

function canRemoveRow(row: TableRowNode) {
  return !pendingRow.value && removable.value && rowEnabled(props.schema.removable, row.data)
}

function persist(next: Record<string, any>[]) {
  if (!props.schema.name) return
  fieldApi.setValue(props.schema.name, next)
}

function add() {
  if (pendingRow.value) return
  addAfterPath([baseRows.value.length - 1])
}

function addAfter(row: TableRowNode) {
  if (pendingRow.value) return
  addAfterPath(parsePath(row.path))
}

function addAfterPath(rowPath: number[]) {
  const parentPath = rowPath.slice(0, -1)
  const index = rowPath[rowPath.length - 1] + 1
  if (!needConfirm.value) {
    persist(insertRowAtPath(baseRows.value, parentPath, index, {}))
    return
  }
  pendingRow.value = {
    parentPath,
    index,
    row: reactive({}),
  }
}

function confirmPending() {
  const pending = pendingRow.value
  if (!pending) return
  const next = insertRowAtPath(
    baseRows.value,
    pending.parentPath,
    pending.index,
    { ...pending.row },
  )
  pendingRow.value = null
  persist(next)
}

function cancelPending() {
  pendingRow.value = null
}

function remove(row: TableRowNode) {
  const parentPath = parsePath(row.path).slice(0, -1)
  const siblings = siblingRows(parentPath)
  const next = siblings.filter((_, i) => i !== row.index)
  if (!parentPath.length) {
    persist(next.length ? next : [{}])
    return
  }
  persist(replaceRowsAtPath(baseRows.value, parentPath, next))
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
onBeforeUnmount(() => scoped?.unregister(inputTableApi))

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
  const type = String(col.type || '')
  if (type === 'operation') return { ...col, label: false }

  const { quickEdit, ...column } = col
  if (quickEdit === false) {
    if (type && !isFormItemType(type) && type !== 'group') {
      return { ...col, label: false }
    }
    return { ...column, type: 'static', label: false }
  }

  const quickEditSchema =
    quickEdit && typeof quickEdit === 'object' && !Array.isArray(quickEdit)
      ? (quickEdit as SchemaObject)
      : {}
  const base =
    type && (isFormItemType(type) || type === 'group')
      ? { ...col }
      : { ...column, type: 'input-text' }

  return {
    ...base,
    ...quickEditSchema,
    label: false,
  }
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
            :key="row.path"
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
        v-if="showFooterAdd"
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
