<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  comboApplyRadio,
  comboRowRequestData,
  comboRowScaffold,
  compileInputTableMatchFunc,
  createVamisEvent,
  dataMapping,
  evalExpression,
  eventEvalData,
  filterTpl,
  getByPath,
  inputTableApplyQuery,
  inputTableCanAdd,
  inputTableCanRemove,
  inputTableCellMode,
  inputTableCellSchema,
  inputTableCopyData,
  inputTableDeleteByCondition,
  inputTableDeleteByIndexes,
  inputTableEnsureTreeKeys,
  inputTableFindPathByValue,
  inputTableApplyPageOrder,
  inputTableApplySiblingOrder,
  inputTableCanAddChild,
  inputTableChildPath,
  inputTableDeferApiOf,
  inputTableIncomingItems,
  inputTableInsertKey,
  inputTableInsertPath,
  inputTableIsDeferred,
  inputTableIsPendingPath,
  inputTableKeyAt,
  inputTableMergeRemote,
  inputTablePageCount,
  inputTablePageForIndex,
  inputTablePerPage,
  inputTableRemoveKey,
  inputTableReorder,
  inputTableResolveLimit,
  inputTableRowEventPayload,
  inputTableScaffoldRow,
  inputTableSlice,
  inputTableSplice,
  inputTableUniqueError,
  inputTableValidateRows,
  isEffectiveApi,
  isVisible,
  mergeRowFieldErrors,
  overlayContainerFrom,
  relativeFormErrors,
  requestApi,
  resolveClassName,
  runOnEvent,
  spreadRowPathErrors,
  tableBuildRows,
  tableFilterOptions,
  tableFlattenRows,
  tableMergeRowData,
  tableIndexText,
  useData,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  validateValue,
  type ApiObject,
  type InputTableKeyNode,
  type PlainObject,
  type SchemaApi,
  type SchemaObject,
  type TableRowNode,
} from '@maxid-open/vamis-core'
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
  VamisSpinnerMark,
  VamisTableEmptyIcon,
  VamisTableIcon,
} from '@maxid-open/vamis-ui'
import { useFieldValue, useForm } from '../../formContext'
import FormItem from '../FormItem.vue'
import Pagination from '../Pagination.vue'
import NestedFormScope from '../../NestedFormScope.vue'
import QuickEditHost from '../QuickEditHost.vue'
import VamisTooltipLayer from '../../overlay/VamisTooltipLayer.vue'
import TableHeadFilter from '../table/TableHeadFilter.vue'
import TableHeadSearch from '../table/TableHeadSearch.vue'
import InputTableRowActions from './InputTableRowActions.vue'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { INPUT_TABLE_RUNTIME_LOCALES } from './InputTable.locale'

registerComponentRuntimeLocales(INPUT_TABLE_RUNTIME_LOCALES)

const props = defineProps<{ schema: SchemaObject; disabled?: boolean }>()
const form = useForm()
const env = useEnv()
const scoped = useScoped()
const overlay = useOverlay()
const formApi = useFormApi()
const scope = useScope()
const data = useData()
const fieldApi = useFieldValue(() => props.schema)

function runtimeText(suffix: string, values?: Record<string, unknown>): string {
  return translateComponentRuntime(env, `InputTable.runtime.${suffix}`, values ? { data: values } : {})
}
const parentData = computed<Record<string, any>>(() => form?.store.data || {})
const canAccessSuperData = computed(() => props.schema.canAccessSuperData === true)
const superDataStrict = computed(() => props.schema.strictMode !== false)
const columns = computed(() => asArray(props.schema.columns || props.schema.items) as SchemaObject[])
const childrenField = computed(() => String(props.schema.childrenColumnName || 'children'))
const addable = computed(() => !!props.schema.addable)
const editable = computed(() => !!props.schema.editable)
const removable = computed(() => !!props.schema.removable)
const needConfirm = computed(() => props.schema.needConfirm !== false)
const addLabel = computed(() => String(props.schema.addBtnLabel || ''))
const showAddIcon = computed(() => props.schema.addBtnIcon !== false)
const editLabel = computed(() => String(props.schema.updateBtnLabel || props.schema.editBtnLabel || ''))
const showEditIcon = computed(() => props.schema.editBtnIcon !== false && props.schema.updateBtnIcon !== false)
const deleteLabel = computed(() => String(props.schema.deleteBtnLabel || ''))
const showDeleteIcon = computed(() => props.schema.deleteBtnIcon !== false)
const confirmLabel = computed(() => String(props.schema.confirmBtnLabel || ''))
const showConfirmIcon = computed(() => props.schema.confirmBtnIcon !== false)
const cancelLabel = computed(() => String(props.schema.cancelBtnLabel || ''))
const showCancelIcon = computed(() => props.schema.cancelBtnIcon !== false)
const showTableAdd = computed(() => addable.value && props.schema.showTableAddBtn !== false)
const childrenAddableOn = computed(
  () => !!props.schema.childrenAddable && props.schema.showTableAddBtn !== false,
)
const copyable = computed(() => !!props.schema.copyable && props.schema.showCopyBtn !== false)
const copyLabel = computed(() => String(props.schema.copyBtnLabel || ''))
const showCopyIcon = computed(() => props.schema.copyBtnIcon !== false)
const subAddLabel = computed(() => String(props.schema.subAddBtnLabel || ''))
const showSubAddIcon = computed(() => props.schema.subAddBtnIcon !== false)
const showIndex = computed(() => props.schema.showIndex === true)
const resizable = computed(() => props.schema.resizable !== false)
const footerAddSchema = computed(() => {
  const extra = props.schema.footerAddBtn
  return extra && typeof extra === 'object' && !Array.isArray(extra)
    ? extra as SchemaObject
    : {}
})
const showFooterAdd = computed(() => {
  if (!addable.value || props.schema.showFooterAddBtn === false) return false
  return isVisible(
    { type: 'button', ...footerAddSchema.value } as SchemaObject,
    data.value,
  )
})
const footerAddLabel = computed(() => {
  const label = footerAddSchema.value.label
  return label != null && String(label) !== '' ? String(label) : env.translate('Table.add')
})

const valueRows = computed<Record<string, any>[]>(() => {
  const value = props.schema.name ? fieldApi.getValue(props.schema.name) : undefined
  return Array.isArray(value) ? (value as Record<string, any>[]) : []
})
const wrapped = computed(() => addable.value || editable.value || removable.value)
const baseRows = computed<Record<string, any>[]>(() => {
  if (valueRows.value.length) return valueRows.value
  // addable / editable 空表对齐 Amis：desk-empty + `<空>`，不要假一行 `{}`
  if (wrapped.value) return []
  return [{}]
})
const itemCount = computed(() => valueRows.value.length)
const minLength = computed(() => inputTableResolveLimit(props.schema, form?.store.data || {}, 'minLength'))
const maxLength = computed(() => inputTableResolveLimit(props.schema, form?.store.data || {}, 'maxLength'))
const canAddMore = computed(() => inputTableCanAdd(maxLength.value, itemCount.value))
const canRemoveMore = computed(() => inputTableCanRemove(minLength.value, itemCount.value))

type PendingRow = {
  kind: 'add' | 'edit'
  parentPath: number[]
  index: number
  row: Record<string, any>
  original?: Record<string, any>
}

const pendingRow = shallowRef<PendingRow | null>(null)
const page = ref(1)
const dragging = ref(false)
const dragId = ref('')
const dragOrderIds = ref<string[] | null>(null)
const dragParentPath = ref<number[] | null>(null)
const dragBtnEl = ref<HTMLElement | null>(null)
const dragTipOpen = ref(false)
const expandedPaths = ref<Set<string>>(new Set())
const deferLoaded = ref<Set<string>>(new Set())
const deferLoading = ref<Set<string>>(new Set())
const deferErrors = ref<Record<string, string>>({})
const keyTree = ref<InputTableKeyNode[]>([])
const rowErrors = reactive<Record<string, Record<string, string>>>({})
const tableValidatorKey = Symbol('input-table-validate')
const showOperation = computed(
  () =>
    showTableAdd.value
    || childrenAddableOn.value
    || copyable.value
    || removable.value
    || editable.value
    || !!pendingRow.value,
)
const operationColumnIndex = computed(() =>
  columns.value.findIndex((column) => column.type === 'operation'),
)
const showGeneratedOperation = computed(
  () => showOperation.value && operationColumnIndex.value === -1,
)
const footerAddDisabled = computed(() => !!props.disabled || !!pendingRow.value)

const sourceRows = computed(() => {
  const pending = pendingRow.value
  if (!pending) return baseRows.value
  if (pending.kind === 'add') {
    return insertRowAtPath(
      valueRows.value,
      pending.parentPath,
      pending.index,
      pending.row,
    )
  }
  return replaceRowAtPath(
    valueRows.value,
    [...pending.parentPath, pending.index],
    pending.row,
  )
})

const tree = computed(() =>
  tableBuildRows(sourceRows.value, childrenField.value, (_row, path) =>
    inputTableKeyAt(keyTree.value, parsePath(path)),
  ),
)
const query = ref<PlainObject>({})
const matchFunc = computed(() =>
  compileInputTableMatchFunc(props.schema.matchFunc, env.trusted === true),
)
const filteredTree = computed(() => {
  const nodes = tree.value
  const queried = inputTableApplyQuery(
    nodes.map((node) => node.data),
    query.value,
    columns.value,
    matchFunc.value,
  )
  const remaining = new Map<object, TableRowNode[]>()
  for (const node of nodes) {
    const list = remaining.get(node.data) || []
    list.push(node)
    remaining.set(node.data, list)
  }
  const out: TableRowNode[] = []
  for (const item of queried) {
    const list = remaining.get(item)
    if (!list?.length) continue
    out.push(list.shift()!)
  }
  const pending = pendingRow.value
  if (!pending) return out
  const pendingPathKey = pendingPath(pending).join('.')
  const node = tableFlattenRows(nodes).find((item) => item.path === pendingPathKey)
  if (!node || out.includes(node) || node.parent) return out
  const originPath = [...pending.parentPath, pending.index - 1].join('.')
  const origin = out.findIndex((item) => item.path === originPath)
  const next = out.slice()
  next.splice(origin < 0 ? next.length : origin + 1, 0, node)
  return next
})
const perPage = computed(() =>
  inputTablePerPage(props.schema, form?.store.data || data.value),
)
const pageCount = computed(() => inputTablePageCount(filteredTree.value.length, perPage.value))
const pagedTree = computed(() => inputTableSlice(filteredTree.value, page.value, perPage.value))
const showPager = computed(() => perPage.value > 0)
const pagerSchema = computed<SchemaObject>(() => ({
  type: 'pagination',
  activePage: page.value,
  perPage: perPage.value,
  total: filteredTree.value.length,
  layout: ['pager'],
  // cxd 主题默认 maxButtons: 9（组件自身默认 5）；InputTable 未写该字段，跟 CRUD 一样注入
  maxButtons: 9,
  disabled: !!pendingRow.value,
}))
const allTreeRows = computed(() => tableFlattenRows(tree.value))
/** 对齐 Amis `FormStore.setFormItemErrors`：`table[0].a` → 行 0 / 字段 a。 */
const serverRowErrors = computed<Record<string, Record<string, string>>>(() => {
  const name = String(props.schema.name || '')
  if (!name || !form) return {}
  const relative = relativeFormErrors(form.store.errors, name)
  if (!Object.keys(relative.fields).length) return {}
  return spreadRowPathErrors(
    relative.fields,
    allTreeRows.value.map((row) => row.path),
  )
})

function rowFieldErrors(path: string) {
  return mergeRowFieldErrors(rowErrors[path], serverRowErrors.value[path])
}
const displayTree = computed(() => {
  const ids = dragOrderIds.value
  if (!ids) return pagedTree.value
  const parentPath = dragParentPath.value
  if (!parentPath?.length) {
    const byId = new Map(pagedTree.value.map((row) => [row.id, row]))
    const next = ids.map((id) => byId.get(id)).filter((row): row is TableRowNode => !!row)
    return next.length ? next : pagedTree.value
  }
  return applySiblingIdsToTree(pagedTree.value, parentPath.join('.'), ids)
})
const visibleRows = computed(() =>
  tableFlattenRows(displayTree.value, (row) => expandedPaths.value.has(row.path)),
)

watch(pageCount, (count) => {
  if (page.value > count) page.value = count
})
watch(pendingRow, (pending) => {
  if (!pending) return
  setDragging(false)
  clearDragOrder()
})
watch(page, () => {
  clearDragOrder()
})
watch(
  () => tree.value.map((row) => row.id).join('\0'),
  () => {
    clearDragOrder()
  },
)

function goToTopIndex(index: number) {
  if (!perPage.value) return
  page.value = inputTablePageForIndex(index, perPage.value)
}

function goToRowData(row: Record<string, any>) {
  if (!perPage.value) return
  const index = filteredTree.value.findIndex((item) => item.data === row)
  goToTopIndex(index < 0 ? filteredTree.value.length - 1 : index)
}

function onPageChange(nextPage: number) {
  page.value = nextPage
}
function isDeferred(row: TableRowNode) {
  return inputTableIsDeferred(row.data, deferLoaded.value.has(row.id))
}

const isNested = computed(() =>
  allTreeRows.value.some((row) => row.children.length > 0 || isDeferred(row)),
)
const schemaDraggable = computed(() => !!props.schema.draggable)
const showDragToggler = computed(
  () =>
    schemaDraggable.value
    && !isNested.value
    && filteredTree.value.length > 1
    && !pendingRow.value,
)
const showDragColumn = computed(() => dragging.value && !isNested.value)
const showNestedDrag = computed(
  () => isNested.value && schemaDraggable.value && !pendingRow.value,
)
const showDragChrome = computed(() => showDragToggler.value || dragging.value)
const colSpan = computed(
  () =>
    columns.value.length
    + (showGeneratedOperation.value ? 1 : 0)
    + (showDragColumn.value ? 1 : 0)
    + (showIndex.value ? 1 : 0),
)
const movedCount = computed(() => {
  const ids = dragOrderIds.value
  if (!ids) return 0
  const origin = dragSiblings().map((row) => row.id)
  let count = 0
  ids.forEach((id, index) => {
    if (id !== origin[index]) count += 1
  })
  return count
})
const wrapClass = computed(() => [
  'vamis-input-table-wrap',
  {
    'is-dragging': dragging.value,
    'is-unsaved': movedCount.value > 0,
  },
])
const colWidths = ref<Record<string, number>>({})
const resizingKey = ref('')
const tableFixed = computed(() => props.schema.tableLayout === 'fixed')
const indexResizeCol = { name: '__index' } as SchemaObject
const tableWrapClass = computed(() => [
  'vamis-table-wrap',
  {
    'is-fixed': tableFixed.value,
    'is-col-resizing': !!resizingKey.value,
    'is-unsaved': movedCount.value > 0,
  },
])
let resizeStartX = 0
let resizeStartW = 0

function colKey(col: SchemaObject, index: number) {
  return `${index}-${String(col.name ?? col.label ?? '')}`
}

function colLabel(col: SchemaObject) {
  const label = col.label ?? col.title
  return label == null || label === false ? '' : String(label)
}

function onColResizeMove(event: MouseEvent) {
  if (!resizingKey.value) return
  const next = Math.max(30, resizeStartW + event.clientX - resizeStartX)
  colWidths.value = { ...colWidths.value, [resizingKey.value]: next }
}

function onColResizeUp() {
  resizingKey.value = ''
  if (typeof document === 'undefined') return
  document.removeEventListener('mousemove', onColResizeMove)
  document.removeEventListener('mouseup', onColResizeUp)
}

function measuredColWidth(th: HTMLElement | null) {
  const measured = th?.getBoundingClientRect().width ?? 0
  return measured > 0 ? measured : 80
}

function onColResizeDown(col: SchemaObject, index: number, event: MouseEvent) {
  if (!resizable.value) return
  event.preventDefault()
  event.stopPropagation()
  const key = colKey(col, index)
  const th = (event.currentTarget as HTMLElement).closest('th')
  resizeStartX = event.clientX
  resizeStartW = colWidths.value[key] ?? measuredColWidth(th)
  resizingKey.value = key
  document.addEventListener('mousemove', onColResizeMove)
  document.addEventListener('mouseup', onColResizeUp)
}

function draggedColStyle(key: string) {
  const dragged = colWidths.value[key]
  if (dragged == null) return undefined
  const value = `${dragged}px`
  return { width: value, minWidth: value }
}

function indexColStyle() {
  return draggedColStyle(colKey(indexResizeCol, -1)) ?? {
    width: 'var(--table-index-w)',
    minWidth: 'var(--table-index-w)',
  }
}

function colGroupStyle(col: SchemaObject, index: number) {
  const dragged = draggedColStyle(colKey(col, index))
  if (dragged) return dragged
  const w = col.width
  if (w == null || w === '') {
    if (col.name === '__operation') {
      return {
        width: 'var(--table-operation-w)',
        minWidth: 'var(--table-operation-w)',
      }
    }
    return undefined
  }
  const value = typeof w === 'number' ? `${w}px` : String(w)
  return { width: value, minWidth: value }
}

function headClass(col: SchemaObject) {
  return [
    col.sortable ? 'vamis-table__th--sortable' : '',
    col.searchable ? 'vamis-table__th--searchable' : '',
    col.filterable ? 'vamis-table__th--filterable' : '',
  ]
}

function sortDir(col: SchemaObject): '' | 'asc' | 'desc' {
  const key = String(col.name || '')
  if (!key || query.value.orderBy !== key) return ''
  return String(query.value.orderDir || 'asc') === 'desc' ? 'desc' : 'asc'
}

function sortBy(col: SchemaObject) {
  const key = String(col.name || '')
  if (!col.sortable || !key) return
  const current = sortDir(col)
  const next = { ...query.value }
  if (current === '') {
    next.orderBy = key
    next.orderDir = 'asc'
  } else if (current === 'asc') {
    next.orderBy = key
    next.orderDir = 'desc'
  } else {
    delete next.orderBy
    delete next.orderDir
  }
  query.value = next
}

async function searchBy(_col: SchemaObject, values: Record<string, unknown>) {
  query.value = { ...query.value, ...values }
  page.value = 1
  return true
}

function resetSearch(names: string[]) {
  const next = { ...query.value }
  for (const name of names) delete next[name]
  query.value = next
  page.value = 1
}

function filterBy(col: SchemaObject, value: string | undefined) {
  const name = String(col.name || '')
  const next = { ...query.value }
  if (value == null || value === '') delete next[name]
  else next[name] = value
  query.value = next
  page.value = 1
}

function filterOptionsOf(col: SchemaObject) {
  return tableFilterOptions(col, sourceRows.value, data.value || {})
}

const searchValues = computed(() => query.value)
const lastResizeIndex = computed(
  () => columns.value.length - 1 + (showGeneratedOperation.value ? 1 : 0),
)
const operationResizeCol = { name: '__operation' } as SchemaObject
const popContainer = computed(() => overlayContainerFrom(props.schema, env))
const dragTip = computed(() => ({
  content: env.translate('Table.startSort'),
  placement: 'bottom',
}))

function setDragBtnEl(el: unknown) {
  dragBtnEl.value = (el as HTMLElement | null) || null
}

function setDragging(next: boolean) {
  dragging.value = next
  if (!next) dragId.value = ''
}

function clearDragOrder() {
  dragOrderIds.value = null
  dragParentPath.value = null
}

function parentPathOf(row: TableRowNode): number[] {
  return parsePath(row.path).slice(0, -1)
}

function siblingsAt(parentPath: number[]): TableRowNode[] {
  if (!parentPath.length) return pagedTree.value
  const key = parentPath.join('.')
  const parent = tableFlattenRows(pagedTree.value).find((item) => item.path === key)
  return parent?.children ?? []
}

function dragSiblings(): TableRowNode[] {
  return siblingsAt(dragParentPath.value ?? [])
}

function applySiblingIdsToTree(
  nodes: TableRowNode[],
  parentKey: string,
  ids: string[],
): TableRowNode[] {
  return nodes.map((node) => {
    if (node.path === parentKey) {
      const byId = new Map(node.children.map((child) => [child.id, child]))
      const next = ids.map((id) => byId.get(id)).filter((row): row is TableRowNode => !!row)
      return { ...node, children: next.length ? next : node.children }
    }
    if (!node.children.length) return node
    return { ...node, children: applySiblingIdsToTree(node.children, parentKey, ids) }
  })
}

function rowDraggable(row: TableRowNode) {
  if (pendingRow.value) return false
  if (isNested.value) {
    if (!showNestedDrag.value) return false
  } else if (row.depth !== 1) {
    return false
  }
  const expr = props.schema.itemDraggableOn
  return typeof expr === 'string' && expr ? evalExpression(expr, row.data) : true
}

function rowIsDragging(row: TableRowNode) {
  return (isNested.value ? showNestedDrag.value : dragging.value) && rowDraggable(row)
}

function isMovedRow(row: TableRowNode) {
  const ids = dragOrderIds.value
  if (!ids) return false
  return ids.indexOf(row.id) !== siblingsAt(parentPathOf(row)).findIndex((item) => item.id === row.id)
}

function onDragStartRow(row: TableRowNode, event: DragEvent) {
  if (!rowIsDragging(row)) {
    event.preventDefault()
    return
  }
  const parentPath = parentPathOf(row)
  dragId.value = row.id
  if (
    !dragOrderIds.value
    || (dragParentPath.value ?? []).join('.') !== parentPath.join('.')
  ) {
    dragParentPath.value = parentPath
    dragOrderIds.value = siblingsAt(parentPath).map((item) => item.id)
  } else {
    dragParentPath.value = parentPath
  }
  event.dataTransfer?.setData('text/plain', row.path)
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move'
}

function onDragEnterRow(row: TableRowNode) {
  if (!dragId.value || row.id === dragId.value) return
  const parentPath = parentPathOf(row)
  if (parentPath.join('.') !== (dragParentPath.value ?? []).join('.')) return
  const list = (dragOrderIds.value ?? siblingsAt(parentPath).map((item) => item.id)).slice()
  const from = list.indexOf(dragId.value)
  const to = list.indexOf(row.id)
  if (from < 0 || to < 0) return
  dragOrderIds.value = inputTableReorder(list, from, to)
}

function onDragEndRow() {
  dragId.value = ''
  if (dragOrderIds.value && !movedCount.value) clearDragOrder()
}

async function saveOrder() {
  if (!dragOrderIds.value || !movedCount.value) return
  const parentPath = dragParentPath.value ?? []
  const origin = siblingsAt(parentPath)
  const order = parentPath.length
    ? (
      tableFlattenRows(displayTree.value).find((row) => row.path === parentPath.join('.'))?.children
      ?? origin
    )
    : displayTree.value
  const movedItems = order
    .filter((row, index) => row.id !== origin[index]?.id)
    .map((row) => row.data)
  const next = parentPath.length
    ? inputTableApplySiblingOrder(
        valueRows.value,
        parentPath,
        order.map((row) => ({ ...row.data })),
        childrenField.value,
      )
    : inputTableApplyPageOrder(
        valueRows.value,
        order.map((row) => row.data),
        { page: page.value, perPage: perPage.value },
      )
  const event = await emitTableEvent('orderChange', {
    movedItems,
    value: next,
  })
  if (event.prevented) return
  persist(next.map((item) => (item && typeof item === 'object' ? { ...item } : item)))
  clearDragOrder()
}

function discardOrder() {
  clearDragOrder()
}
const expandablePaths = computed(() =>
  allTreeRows.value
    .filter((row) => row.children.length > 0 || isDeferred(row))
    .map((row) => row.path),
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

function replaceRowAtPath(
  items: Record<string, any>[],
  path: number[],
  row: Record<string, any>,
): Record<string, any>[] {
  if (!path.length) return items
  const [head, ...rest] = path
  if (!rest.length) return items.map((item, i) => (i === head ? row : item))
  return items.map((item, i) => {
    if (i !== head) return item
    const children = asArray(item[childrenField.value]) as Record<string, any>[]
    return {
      ...item,
      [childrenField.value]: replaceRowAtPath(children, rest, row),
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

function canEditRow(row: TableRowNode) {
  return (
    !pendingRow.value
    && editable.value
    && rowEnabled(props.schema.editable, row.data)
  )
}

function canCopyRow(row: TableRowNode) {
  if (pendingRow.value || !canAddMore.value || !copyable.value) return false
  return rowEnabled(props.schema.copyable, row.data)
}

function canAddChild(row: TableRowNode) {
  if (pendingRow.value) return false
  return inputTableCanAddChild(props.schema, { ...row.data, index: row.index })
}

function expandPath(path: string) {
  if (!path || expandedPaths.value.has(path)) return
  const next = new Set(expandedPaths.value)
  next.add(path)
  expandedPaths.value = next
}

function expandRow(row: TableRowNode) {
  expandPath(row.path)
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

function pendingPath(pending: PendingRow) {
  return [...pending.parentPath, pending.index]
}

function eventPayload(path: number[], item: Record<string, any>, extra?: Record<string, unknown>) {
  const extraValue = extra && Array.isArray(extra.value) ? extra.value : undefined
  const list = extraValue ?? valueRows.value
  const name = String(props.schema.name || '')
  const rest = extra ? { ...extra } : {}
  delete rest.value
  return {
    value: list,
    index: path[path.length - 1],
    indexPath: path.join('.'),
    item,
    ...(name ? { [name]: list } : {}),
    ...rest,
  }
}

async function emitTableEvent(
  name: string,
  payload: Record<string, any>,
) {
  const event = createVamisEvent(name, payload)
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

function apiObject(api: SchemaApi | undefined): Exclude<SchemaApi, string> | undefined {
  return api && typeof api === 'object' ? api : undefined
}

function requestCtx(row: Record<string, any>) {
  return comboRowRequestData(data.value || {}, row)
}

async function fetchRowApi(api: SchemaApi | undefined, row: Record<string, any>) {
  const ctx = requestCtx(row)
  if (!isEffectiveApi(api, ctx)) return null
  const result = await requestApi(api, { env, data: ctx, reason: 'action' }, { autoAppend: true })
  if (result.skipped) return null
  return result
}

function notifyApiFailed(api: SchemaApi | undefined, message: string | undefined, fallback: string) {
  const apiObj = apiObject(api)
  if (apiObj?.silent) return
  const custom = typeof apiObj?.messages?.failed === 'string' ? apiObj.messages.failed : ''
  env.notify('error', custom || message || env.translate(fallback))
}

async function commitValue(
  next: Record<string, any>[],
  path: number[],
  item: Record<string, any>,
) {
  const event = await emitTableEvent('change', eventPayload(path, item, { value: next }))
  if (event.prevented) return false
  persist(next)
  return true
}

function add() {
  if (pendingRow.value) return
  if (!itemCount.value) {
    void addAfterPath([-1])
    return
  }
  void addAfterPath([itemCount.value - 1])
}

function addAfter(row: TableRowNode) {
  if (pendingRow.value) return
  void addAfterPath(parsePath(row.path))
}

async function addChild(row: TableRowNode) {
  if (!canAddChild(row)) return
  const parentPath = parsePath(row.path)
  const index = 0
  const item = inputTableScaffoldRow(props.schema, data.value || {}, row.data) as Record<string, any>
  const path = inputTableChildPath(parentPath)
  keyTree.value = inputTableInsertKey(keyTree.value, parentPath, index)
  expandPath(parentPath.join('.'))
  if (!needConfirm.value) {
    const next = insertRowAtPath(valueRows.value.length ? valueRows.value : [], parentPath, index, item)
    const event = await emitTableEvent('add', eventPayload(path, item, { value: next }))
    if (event.prevented) return
    persist(next)
    return
  }
  pendingRow.value = {
    kind: 'add',
    parentPath,
    index,
    row: reactive(item),
  }
  await emitTableEvent('add', eventPayload(path, item))
}

async function addAfterPath(rowPath: number[]) {
  if (!canAddMore.value) return
  const parentPath = rowPath.slice(0, -1)
  const index = rowPath[rowPath.length - 1] + 1
  const row = scaffoldRow()
  const path = [...parentPath, index]
  keyTree.value = inputTableInsertKey(keyTree.value, parentPath, index)
  if (!needConfirm.value) {
    const next = insertRowAtPath(valueRows.value.length ? valueRows.value : [], parentPath, index, row)
    const event = await emitTableEvent('add', eventPayload(path, row, { value: next }))
    if (event.prevented) return
    persist(next)
    if (!parentPath.length) goToRowData(row)
    return
  }
  pendingRow.value = {
    kind: 'add',
    parentPath,
    index,
    row: reactive(row),
  }
  if (!parentPath.length) goToRowData(pendingRow.value.row)
  await emitTableEvent('add', eventPayload(path, row))
}

async function copyRow(row: TableRowNode) {
  if (!canCopyRow(row)) return
  const mapped = inputTableCopyData(props.schema.copyData, data.value || {}, { ...row.data })
  const rowPath = parsePath(row.path)
  const parentPath = rowPath.slice(0, -1)
  const index = rowPath[rowPath.length - 1] + 1
  const path = [...parentPath, index]
  keyTree.value = inputTableInsertKey(keyTree.value, parentPath, index)
  if (!needConfirm.value) {
    const next = insertRowAtPath(valueRows.value.length ? valueRows.value : [], parentPath, index, mapped)
    const event = await emitTableEvent('add', eventPayload(path, mapped, { value: next }))
    if (event.prevented) return
    persist(next)
    if (!parentPath.length) goToRowData(mapped)
    return
  }
  const draft = reactive(mapped)
  pendingRow.value = {
    kind: 'add',
    parentPath,
    index,
    row: draft,
  }
  if (!parentPath.length) goToRowData(draft)
  await emitTableEvent('add', eventPayload(path, mapped))
}

async function startEdit(row: TableRowNode) {
  if (pendingRow.value) return
  const path = parsePath(row.path)
  const item = { ...row.data }
  const event = await emitTableEvent('edit', eventPayload(path, item))
  if (event.prevented) return
  pendingRow.value = {
    kind: 'edit',
    parentPath: path.slice(0, -1),
    index: path[path.length - 1],
    row: reactive({ ...item }),
    original: { ...item },
  }
}

async function confirmPending() {
  const pending = pendingRow.value
  if (!pending) return
  // InputText change 先 await 再写行。同一次同步里点确认时要先刷掉进行中的 input。
  await nextTick()
  await nextTick()
  if (pendingRow.value !== pending) return
  const path = pendingPath(pending)
  const draft = { ...pending.row }
  const displayPath = path.join('.')
  const failures = inputTableValidateRows(
    columns.value,
    [draft],
    env.translate,
    childrenField.value,
  ).map((fail) => ({
    ...fail,
    rowPath: fail.rowPath.replace(/^0(?=\.|$)/, displayPath),
  }))
  applyRowErrors(failures)
  if (failures.length) return
  const isNew = pending.kind === 'add'
  const confirmName = isNew ? 'addConfirm' : 'editConfirm'
  const confirmEvent = await emitTableEvent(confirmName, eventPayload(path, draft))
  if (confirmEvent.prevented) return
  const api = isNew ? props.schema.addApi : props.schema.updateApi
  let item = draft
  try {
    const remote = await fetchRowApi(api as SchemaApi | undefined, item)
    if (remote && !remote.ok) {
      notifyApiFailed(api as SchemaApi | undefined, remote.payload.msg, 'saveFailed')
      await emitTableEvent(isNew ? 'addFail' : 'editFail', eventPayload(path, item, {
        error: remote.payload,
      }))
      return
    }
    if (remote?.ok) {
      item = inputTableMergeRemote(item, {
        ok: true,
        data: remote.data,
        replaceData: remote.replaceData,
      })
    }
  } catch (error) {
    notifyApiFailed(api as SchemaApi | undefined, undefined, 'saveFailed')
    await emitTableEvent(isNew ? 'addFail' : 'editFail', eventPayload(path, item, { error }))
    return
  }
  const next = isNew
    ? insertRowAtPath(valueRows.value.length ? valueRows.value : [], pending.parentPath, pending.index, item)
    : replaceRowAtPath(valueRows.value, path, item)
  pendingRow.value = null
  clearRowErrors()
  const committed = await commitValue(next, path, item)
  if (!committed) return
  await emitTableEvent(isNew ? 'addSuccess' : 'editSuccess', eventPayload(path, item, { value: next }))
}

function cancelPending() {
  const pending = pendingRow.value
  if (!pending) return
  if (pending.kind === 'add') {
    keyTree.value = inputTableRemoveKey(keyTree.value, pendingPath(pending))
  }
  pendingRow.value = null
  clearRowErrors()
}

async function remove(row: TableRowNode) {
  if (!canRemoveMore.value) return
  const path = parsePath(row.path)
  const parentPath = path.slice(0, -1)
  const item = { ...row.data }
  const event = await emitTableEvent('delete', eventPayload(path, item))
  if (event.prevented) return
  const deleteApi = props.schema.deleteApi as SchemaApi | undefined
  const ctx = requestCtx(item)
  if (isEffectiveApi(deleteApi, ctx)) {
    const confirmText = props.schema.deleteConfirmText
      ? String(filterTpl(String(props.schema.deleteConfirmText), ctx) ?? '')
      : env.translate('deleteConfirm')
    if (!(await env.confirm(confirmText))) return
    try {
      const result = await requestApi(deleteApi, { env, data: ctx, reason: 'action' }, { autoAppend: true })
      if (result.skipped) return
      if (!result.ok) {
        notifyApiFailed(deleteApi, result.payload.msg, 'deleteFailed')
        await emitTableEvent('deleteFail', eventPayload(path, item, { error: result.payload }))
        return
      }
    } catch (error) {
      notifyApiFailed(deleteApi, undefined, 'deleteFailed')
      await emitTableEvent('deleteFail', eventPayload(path, item, { error }))
      return
    }
  }
  const siblings = siblingRows(parentPath)
  const nextSiblings = siblings.filter((_, i) => i !== row.index)
  keyTree.value = inputTableRemoveKey(keyTree.value, path)
  const next = parentPath.length
    ? replaceRowsAtPath(valueRows.value, parentPath, nextSiblings)
    : nextSiblings
  const committed = await commitValue(next, path, item)
  if (!committed) return
  await emitTableEvent('deleteSuccess', eventPayload(path, item, { value: next }))
}

function persistCurrent() {
  // 保留行对象身份：`{ ...row }` 会让 extraName 第二次 setValue 写到已卸掉的旧行。
  persist(baseRows.value.slice())
}

function applyQuickEdit(row: TableRowNode, values: PlainObject) {
  Object.assign(row.data, tableMergeRowData(row.data, values))
  persistCurrent()
}

async function resolveIncoming(
  addApi: SchemaApi | undefined,
  payload: unknown,
  ctx: Record<string, any>,
) {
  if (isEffectiveApi(addApi, ctx)) {
    const remote = await requestApi(addApi, { env, data: ctx, reason: 'action' }, { autoAppend: true })
    if (remote.skipped) return null
    if (!remote.ok) {
      notifyApiFailed(addApi, remote.payload.msg, 'saveFailed')
      return null
    }
    return remote.data
  }
  if (payload != null) return dataMapping(payload as Record<string, any>, ctx)
  return undefined
}

function insertIncomingKeys(parentPath: number[], start: number, count: number) {
  let keys = keyTree.value
  for (let i = 0; i < count; i++) {
    keys = inputTableInsertKey(keys, parentPath, start + i)
  }
  keyTree.value = keys
}

async function addIncoming(
  incoming: unknown,
  current: Record<string, any>[],
  index?: unknown,
) {
  if (incoming == null || pendingRow.value) return
  const valueField = props.schema.valueField ? String(props.schema.valueField) : undefined
  const toAdd = inputTableIncomingItems(incoming, current, valueField)
  if (!toAdd.length) return
  const path = inputTableInsertPath(index)
  const parentPath = path.slice(0, -1)
  const at = path.length ? path[path.length - 1] : current.length
  const next = path.length
    ? inputTableSplice(current, path, 0, toAdd, childrenField.value)
    : current.concat(toAdd)
  insertIncomingKeys(parentPath, at, toAdd.length)
  if (toAdd.length === 1 && needConfirm.value) {
    pendingRow.value = {
      kind: 'add',
      parentPath,
      index: at,
      row: reactive({ ...toAdd[0] }),
    }
    if (!parentPath.length) goToRowData(pendingRow.value.row)
    return
  }
  persist(next)
  if (!parentPath.length) goToRowData(toAdd[0])
}

async function doTableAction(action: unknown, ctx?: Record<string, unknown>) {
  const rec = action && typeof action === 'object' ? action as Record<string, any> : {}
  const type = String(rec.actionType || '')
  const data = ctx && typeof ctx === 'object' ? ctx : {}
  const args = rec.args && typeof rec.args === 'object' ? rec.args : {}
  const current = valueRows.value.slice()
  const children = childrenField.value

  if (type === 'add') {
    if (props.schema.addable === false) return
    const addApi = props.schema.addApi as SchemaApi | undefined
    if (isEffectiveApi(addApi, data) || rec.payload) {
      await addIncoming(await resolveIncoming(addApi, rec.payload, data), current)
      return
    }
    add()
    return
  }

  if (type === 'addItem') {
    const addApi = props.schema.addApi as SchemaApi | undefined
    const item = data.item ?? args.item
    if (isEffectiveApi(addApi, data) || item != null) {
      const incoming = isEffectiveApi(addApi, data)
        ? await resolveIncoming(addApi, undefined, data)
        : item
      await addIncoming(incoming, current, data.index ?? args.index)
      return
    }
    add()
    return
  }

  if (type === 'deleteItem') {
    const index = data.index ?? args.index
    // condition 里的 `${a === 'a3'}` 必须按行求值；actionData 会先 dataMapping 成 false。
    const condition = args.condition ?? rec.condition
    const result = index !== undefined && index !== null && index !== ''
      ? inputTableDeleteByIndexes(current, index, children)
      : inputTableDeleteByCondition(current, condition, children)
    const ctxWithDeleted = { ...data, deletedItems: result.deleted }
    const deleteApi = props.schema.deleteApi as SchemaApi | undefined
    if (isEffectiveApi(deleteApi, ctxWithDeleted)) {
      try {
        const remote = await requestApi(
          deleteApi,
          { env, data: ctxWithDeleted, reason: 'action' },
          { autoAppend: true },
        )
        if (remote.skipped) return
        if (!remote.ok) {
          notifyApiFailed(deleteApi, remote.payload.msg, 'deleteFailed')
          return
        }
      } catch {
        notifyApiFailed(deleteApi, undefined, 'deleteFailed')
        return
      }
    }
    pendingRow.value = null
    persist(result.items)
    return
  }

  if (type === 'remove' || type === 'delete') {
    const valueField = props.schema.valueField ? String(props.schema.valueField) : ''
    if (!valueField) {
      env.alert(env.translate('Table.valueField'))
      return
    }
    if (!rec.payload) {
      env.alert(env.translate('Table.playload'))
      return
    }
    const toRemove = inputTableIncomingItems(dataMapping(rec.payload, data), [], undefined)
    let next = current
    for (const item of toRemove) {
      const path = inputTableFindPathByValue(next, item[valueField], valueField, children)
      if (!path) continue
      next = inputTableSplice(next, path, 1, [], children)
    }
    pendingRow.value = null
    persist(next)
    return
  }

  if (type === 'clear') {
    pendingRow.value = null
    page.value = 1
    persist([])
    return
  }

  if (type === 'reset') {
    const name = String(props.schema.name || '')
    const pristine = name && form?.store.pristine
      ? getByPath(form.store.pristine, name)
      : undefined
    const raw = pristine !== undefined ? pristine : props.schema.resetValue
    pendingRow.value = null
    persist(Array.isArray(raw) ? raw as Record<string, any>[] : [])
    return
  }

  if (type === 'initDrag') {
    if (pendingRow.value) return
    setDragging(true)
    return
  }

  if (type === 'cancelDrag') {
    setDragging(false)
    return
  }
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
  doAction(action: unknown, data?: Record<string, unknown>) {
    return doTableAction(action, data)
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
  onColResizeUp()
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
  return inputTableIsPendingPath(row.path, pendingRow.value)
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

function withoutDeferId(set: Set<string>, id: string) {
  const next = new Set(set)
  next.delete(id)
  return next
}

function rowEventData(row: TableRowNode) {
  return { data: row.data, index: row.index, path: row.path }
}

function isControlClick(event: Event) {
  const el = event.target
  if (!(el instanceof Element)) return false
  return !!el.closest(
    'button, a, input, textarea, select, label, [data-vamis-action], [data-slot="checkbox"], [role="radio"], [role="button"], .vamis-field--quick-editable, .vamis-input-table-actions',
  )
}

async function handleRowClick(row: TableRowNode, native: MouseEvent) {
  if (isControlClick(native)) return
  await emitTableEvent('rowClick', inputTableRowEventPayload(rowEventData(row), 'rowClick'))
}

function handleRowDbClick(row: TableRowNode) {
  void emitTableEvent('rowDbClick', inputTableRowEventPayload(rowEventData(row), 'rowDbClick'))
}

function handleRowEnter(row: TableRowNode) {
  void emitTableEvent('rowMouseEnter', inputTableRowEventPayload(rowEventData(row), 'rowMouseEnter'))
}

function handleRowLeave(row: TableRowNode) {
  void emitTableEvent('rowMouseLeave', inputTableRowEventPayload(rowEventData(row), 'rowMouseLeave'))
}

async function loadDeferredRow(row: TableRowNode) {
  const id = row.id
  if (deferLoading.value.has(id) || deferLoaded.value.has(id)) return
  const api = inputTableDeferApiOf(row.data, props.schema) as SchemaApi | undefined
  deferLoading.value = new Set(deferLoading.value).add(id)
  try {
    if (!api) throw new Error('deferApi is required')
    const result = await requestApi(api, {
      env,
      data: { ...(form?.store.data || data.value), index: row.index, ...row.data },
      reason: 'action',
    })
    if (result.skipped) throw new Error('deferApi is required')
    if (!result.ok) throw new Error(String(result.payload?.msg || runtimeText('loadFailed')))
    const detail = result.data && typeof result.data === 'object' && !Array.isArray(result.data)
      ? (result.data as Record<string, any>)
      : {}
    persist(replaceRowAtPath(
      valueRows.value,
      parsePath(row.path),
      tableMergeRowData(row.data, detail) as Record<string, any>,
    ))
    deferLoaded.value = new Set(deferLoaded.value).add(id)
    if (deferErrors.value[id]) {
      const { [id]: _drop, ...rest } = deferErrors.value
      deferErrors.value = rest
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : runtimeText('loadFailed')
    deferErrors.value = { ...deferErrors.value, [id]: message }
    env.notify('error', message)
  } finally {
    deferLoading.value = withoutDeferId(deferLoading.value, id)
  }
}

function retryDeferred(row: TableRowNode) {
  const { [row.id]: _drop, ...rest } = deferErrors.value
  deferErrors.value = rest
}

watch(
  () =>
    allTreeRows.value.filter(
      (row) => isExpanded(row) && isDeferred(row) && !deferLoading.value.has(row.id) && !deferErrors.value[row.id],
    ),
  (rows) => {
    for (const row of rows) void loadDeferredRow(row)
  },
  { immediate: true },
)

function cellSchema(col: SchemaObject, row: TableRowNode): SchemaObject {
  const pending = pendingRow.value
  return inputTableCellSchema(col, inputTableCellMode({
    needConfirm: needConfirm.value,
    editing: isPendingRow(row),
    wrapped: wrapped.value || !!pendingRow.value,
  }), !!pending && pending.kind === 'add' && isPendingRow(row))
}

function isOperationColumn(col: SchemaObject) {
  return col.type === 'operation'
}

function rowClass(row: TableRowNode) {
  const scope = {
    ...(form?.store.data || data.value || {}),
    index: row.index,
    ...row.data,
  }
  return [
    'vamis-table__tr',
    resolveClassName(props.schema.rowClassName, scope),
    resolveClassName(props.schema.rowClassNameExpr, scope),
    {
      'is-expanded': isExpanded(row),
      'is-pending': isPendingRow(row),
      'is-dragging': dragId.value === row.id,
      'is-moved': isMovedRow(row),
    },
  ]
}
</script>

<template>
  <FormItem :schema="schema">
    <div :class="wrapClass">
      <div :class="tableWrapClass">
      <div
        v-if="showDragChrome"
        class="vamis-table__toolbar vamis-table__head-toolbar"
      >
        <div v-if="showDragToggler" class="vamis-table__actions">
          <button
            type="button"
            class="vamis-table__toolbar-btn vamis-table__drag-toggler"
            :ref="setDragBtnEl"
            :class="{ 'is-active': dragging }"
            :aria-label="env.translate('Table.startSort')"
            :aria-pressed="dragging"
            @click.stop="setDragging(!dragging)"
            @mouseenter="dragTipOpen = true"
            @mouseleave="dragTipOpen = false"
            @focus="dragTipOpen = true"
            @blur="dragTipOpen = false"
          >
            <VamisTableIcon name="drag" class="vamis-table__drag-toggler-icon" />
          </button>
        </div>
        <VamisTooltipLayer
          :show="dragTipOpen && !!dragBtnEl"
          :target="dragBtnEl"
          :container="popContainer"
          :tooltip="dragTip"
          @outside="dragTipOpen = false"
        />
        <div v-if="dragging" class="vamis-table__drag-tip">
          {{ env.translate('Table.dragTip') }}
        </div>
      </div>
      <div v-if="movedCount" class="vamis-table__heading">
        {{ env.translate('Table.moved', { moved: movedCount }) }}
        <Button
          type="button"
          size="xs"
          variant="success"
          class="m-l-sm vamis-input-table-save-order"
          @click="saveOrder"
        >
          <VamisTableIcon name="check" />{{ env.translate('Form.submit') }}
        </Button>
        <Button
          type="button"
          size="xs"
          variant="destructive"
          class="m-l-sm vamis-input-table-discard-order"
          @click="discardOrder"
        >
          <VamisTableIcon name="close" />{{ env.translate('Table.discard') }}
        </Button>
      </div>
      <Table class="vamis-input-table">
        <colgroup>
          <col v-if="showDragColumn" data-col="drag">
          <col v-if="showIndex" data-col="index" :style="indexColStyle()">
          <col
            v-for="(col, ci) in columns"
            :key="colKey(col, ci)"
            :style="colGroupStyle(col, ci)"
          >
          <col
            v-if="showGeneratedOperation"
            :style="colGroupStyle(operationResizeCol, columns.length)"
          >
        </colgroup>
        <TableHeader>
          <TableRow>
            <TableHead v-if="showDragColumn" class="vamis-table__drag-cell" />
            <TableHead v-if="showIndex" class="vamis-table__index-cell">
              {{ runtimeText('index') }}
              <div
                v-if="resizable"
                class="vamis-table__col-resizer"
                :class="{ 'is-resizing': resizingKey === colKey(indexResizeCol, -1) }"
                @mousedown="onColResizeDown(indexResizeCol, -1, $event)"
                @click.stop
              />
            </TableHead>
            <TableHead
              v-for="(col, ci) in columns"
              :key="colKey(col, ci)"
              :class="headClass(col)"
            >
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
              <div class="vamis-table__th-title">{{ colLabel(col) }}</div>
              <TableHeadSearch
                v-if="col.searchable && col.name"
                :column="col"
                :values="searchValues"
                :container="popContainer"
                :search="(values) => searchBy(col, values)"
                :reset="resetSearch"
              />
              <span
                v-if="col.sortable && col.name"
                class="vamis-table__sort-btn"
                role="button"
                :aria-label="runtimeText('sort', { label: colLabel(col) })"
                @click.stop="sortBy(col)"
              >
                <i class="vamis-table__sort-icon is-down" :class="{ 'is-active': sortDir(col) === 'desc' }">
                  <VamisTableIcon name="sort-desc" />
                </i>
                <i class="vamis-table__sort-icon is-up" :class="{ 'is-active': sortDir(col) === 'asc' }">
                  <VamisTableIcon name="sort-asc" />
                </i>
                <i class="vamis-table__sort-icon is-default" :class="{ 'is-active': !sortDir(col) }">
                  <VamisTableIcon name="sort-default" />
                </i>
              </span>
              <TableHeadFilter
                v-if="col.filterable && col.name"
                :column="col"
                :options="filterOptionsOf(col)"
                :value="searchValues[String(col.name)]"
                :container="popContainer"
                @change="filterBy(col, $event)"
              />
              <div
                v-if="resizable"
                class="vamis-table__col-resizer"
                :class="{
                  'is-resizing': resizingKey === colKey(col, ci),
                  'is-last': ci === lastResizeIndex,
                }"
                @mousedown="onColResizeDown(col, ci, $event)"
                @click.stop
              />
            </TableHead>
            <TableHead
              v-if="showGeneratedOperation"
              class="vamis-input-table-op is-sticky is-sticky-right is-sticky-first-right"
            >
              {{ env.translate('Table.operation') }}
              <div
                v-if="resizable"
                class="vamis-table__col-resizer is-last"
                :class="{ 'is-resizing': resizingKey === colKey(operationResizeCol, columns.length) }"
                @mousedown="onColResizeDown(operationResizeCol, columns.length, $event)"
                @click.stop
              />
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow v-if="!visibleRows.length" class="vamis-table__placeholder">
            <TableCell :colspan="colSpan" class="vamis-table__empty">
              <VamisTableEmptyIcon />
              {{ env.translate(String(schema.placeholder || 'placeholder.empty')) }}
            </TableCell>
          </TableRow>
          <TableRow
            v-for="row in visibleRows"
            :key="row.id"
            :class="rowClass(row)"
            :draggable="rowIsDragging(row)"
            @click="handleRowClick(row, $event)"
            @dblclick="handleRowDbClick(row)"
            @mouseenter="handleRowEnter(row)"
            @mouseleave="handleRowLeave(row)"
            @dragstart="onDragStartRow(row, $event)"
            @dragenter="onDragEnterRow(row)"
            @dragover.prevent
            @drop.prevent="onDragEndRow"
            @dragend="onDragEndRow"
          >
            <TableCell v-if="showDragColumn" class="vamis-table__drag-cell">
              <VamisTableIcon v-if="rowDraggable(row)" name="drag-bar" />
            </TableCell>
            <TableCell v-if="showIndex" class="vamis-table__index-cell">{{ tableIndexText(row.path) }}</TableCell>
            <TableCell v-for="(col, ci) in columns" :key="colKey(col, ci)">
              <div v-if="ci === 0 && isNested" class="vamis-input-table__tree-cell">
                <span
                  class="vamis-table__indent"
                  :style="{ paddingInlineStart: `calc(${row.depth - 1} * var(--table-tree-indent))` }"
                />
                <span v-if="deferLoading.has(row.id)" class="vamis-table__defer-spinner">
                  <VamisSpinnerMark />
                </span>
                <a
                  v-else-if="deferErrors[row.id]"
                  class="vamis-table__retry-btn"
                  role="button"
                  :data-tooltip="runtimeText('retryTip', { error: deferErrors[row.id] })"
                  :aria-label="runtimeText('retry')"
                  @click.stop="retryDeferred(row)"
                >
                  <VamisTableIcon name="retry" />
                </a>
                <a
                  v-else-if="row.children.length || isDeferred(row)"
                  class="vamis-table__expand-btn vamis-input-table-expand"
                  :class="{ 'is-active': isExpanded(row) }"
                  role="button"
                  :aria-expanded="isExpanded(row)"
                  @click.stop="toggleExpanded(row)"
                >
                  <VamisCaret variant="tree" />
                </a>
                <span v-else class="vamis-table__expand-space" />
                <span
                  v-if="showNestedDrag && rowDraggable(row)"
                  class="vamis-table__drag-btn"
                >
                  <VamisTableIcon name="drag-bar" />
                </span>
                <NestedFormScope
                  :key="`${row.id}-${ci}-tree`"
                  :row="row.data"
                  :index="row.index"
                  :items="[cellSchema(col, row)]"
                  :field-errors="rowFieldErrors(row.path)"
                  :persist="isPendingRow(row) ? () => undefined : persistCurrent"
                  :on-radio-change="(ctx) => handleRadioChange(row, ctx)"
                  :super-data="parentData"
                  :can-access-super-data="canAccessSuperData"
                  :strict-mode="superDataStrict"
                >
                  <div
                    v-if="isOperationColumn(col)"
                    class="flex flex-wrap items-center gap-1"
                  >
                    <InputTableRowActions
                      v-if="showOperation"
                      :pending="isPendingRow(row)"
                      :can-add="canAddRow(row)"
                      :can-add-child="canAddChild(row)"
                      :can-copy="canCopyRow(row)"
                      :can-edit="canEditRow(row)"
                      :can-remove="canRemoveRow(row)"
                      :disabled="disabled"
                      :add-label="addLabel"
                      :show-add-icon="showAddIcon"
                      :edit-label="editLabel"
                      :show-edit-icon="showEditIcon"
                      :copy-label="copyLabel"
                      :show-copy-icon="showCopyIcon"
                      :sub-add-label="subAddLabel"
                      :show-sub-add-icon="showSubAddIcon"
                      :delete-label="deleteLabel"
                      :show-delete-icon="showDeleteIcon"
                      :confirm-label="confirmLabel"
                      :show-confirm-icon="showConfirmIcon"
                      :cancel-label="cancelLabel"
                      :show-cancel-icon="showCancelIcon"
                      @confirm="confirmPending"
                      @cancel="cancelPending"
                      @add="addAfter(row)"
                      @add-child="addChild(row)"
                      @copy="copyRow(row)"
                      @edit="startEdit(row)"
                      @remove="remove(row)"
                    />
                    <SchemaRenderer :schema="cellSchema(col, row)" />
                  </div>
                  <QuickEditHost
                    v-else
                    :schema="cellSchema(col, row)"
                    :data="row.data"
                    @change="(values) => applyQuickEdit(row, values)"
                  >
                    <SchemaRenderer :schema="cellSchema(col, row)" />
                  </QuickEditHost>
                </NestedFormScope>
              </div>
              <NestedFormScope
                v-else
                :key="`${row.id}-${ci}`"
                :row="row.data"
                :index="row.index"
                :items="[cellSchema(col, row)]"
                  :field-errors="rowFieldErrors(row.path)"
                :persist="isPendingRow(row) ? () => undefined : persistCurrent"
                :on-radio-change="(ctx) => handleRadioChange(row, ctx)"
                :super-data="parentData"
                :can-access-super-data="canAccessSuperData"
                :strict-mode="superDataStrict"
              >
                <div
                  v-if="isOperationColumn(col)"
                  class="flex flex-wrap items-center gap-1"
                >
                  <InputTableRowActions
                    v-if="showOperation"
                    :pending="isPendingRow(row)"
                    :can-add="canAddRow(row)"
                    :can-add-child="canAddChild(row)"
                    :can-copy="canCopyRow(row)"
                    :can-edit="canEditRow(row)"
                    :can-remove="canRemoveRow(row)"
                    :disabled="disabled"
                    :add-label="addLabel"
                    :show-add-icon="showAddIcon"
                    :edit-label="editLabel"
                    :show-edit-icon="showEditIcon"
                    :copy-label="copyLabel"
                    :show-copy-icon="showCopyIcon"
                    :sub-add-label="subAddLabel"
                    :show-sub-add-icon="showSubAddIcon"
                    :delete-label="deleteLabel"
                    :show-delete-icon="showDeleteIcon"
                    :confirm-label="confirmLabel"
                    :show-confirm-icon="showConfirmIcon"
                    :cancel-label="cancelLabel"
                    :show-cancel-icon="showCancelIcon"
                    @confirm="confirmPending"
                    @cancel="cancelPending"
                    @add="addAfter(row)"
                    @add-child="addChild(row)"
                    @copy="copyRow(row)"
                    @edit="startEdit(row)"
                    @remove="remove(row)"
                  />
                  <SchemaRenderer :schema="cellSchema(col, row)" />
                </div>
                <QuickEditHost
                  v-else
                  :schema="cellSchema(col, row)"
                  :data="row.data"
                  @change="(values) => applyQuickEdit(row, values)"
                >
                  <SchemaRenderer :schema="cellSchema(col, row)" />
                </QuickEditHost>
              </NestedFormScope>
            </TableCell>
            <TableCell
              v-if="showGeneratedOperation"
              class="vamis-input-table-op is-sticky is-sticky-right is-sticky-first-right"
            >
              <NestedFormScope
                :key="`${row.id}-op`"
                :row="row.data"
                :index="row.index"
                :field-errors="rowFieldErrors(row.path)"
                :persist="isPendingRow(row) ? () => undefined : persistCurrent"
                :on-radio-change="(ctx) => handleRadioChange(row, ctx)"
                :super-data="parentData"
                :can-access-super-data="canAccessSuperData"
                :strict-mode="superDataStrict"
              >
                <InputTableRowActions
                  :pending="isPendingRow(row)"
                  :can-add="canAddRow(row)"
                  :can-add-child="canAddChild(row)"
                  :can-copy="canCopyRow(row)"
                  :can-edit="canEditRow(row)"
                  :can-remove="canRemoveRow(row)"
                  :disabled="disabled"
                  :add-label="addLabel"
                  :show-add-icon="showAddIcon"
                  :edit-label="editLabel"
                  :show-edit-icon="showEditIcon"
                  :copy-label="copyLabel"
                  :show-copy-icon="showCopyIcon"
                  :sub-add-label="subAddLabel"
                  :show-sub-add-icon="showSubAddIcon"
                  :delete-label="deleteLabel"
                  :show-delete-icon="showDeleteIcon"
                  :confirm-label="confirmLabel"
                  :show-confirm-icon="showConfirmIcon"
                  :cancel-label="cancelLabel"
                  :show-cancel-icon="showCancelIcon"
                  @confirm="confirmPending"
                  @cancel="cancelPending"
                  @add="addAfter(row)"
                  @add-child="addChild(row)"
                  @copy="copyRow(row)"
                  @edit="startEdit(row)"
                  @remove="remove(row)"
                />
              </NestedFormScope>
            </TableCell>
          </TableRow>
        </TableBody>
      </Table>
      </div>
      <div
        v-if="(showFooterAdd && canAddMore) || showPager"
        class="vamis-input-table-toolbar"
        :class="resolveClassName(schema.toolbarClassName, data)"
      >
        <Button
          v-if="showFooterAdd && canAddMore"
          class="vamis-input-table-add"
          type="button"
          size="sm"
          variant="default"
          :class="{ 'is-disabled': footerAddDisabled }"
          :aria-disabled="footerAddDisabled ? 'true' : undefined"
          :disabled="footerAddDisabled"
          @click="add"
        >
          <VamisIcon name="plus" />
          <span>{{ footerAddLabel }}</span>
        </Button>
        <Pagination
          v-if="showPager"
          class="vamis-input-table-pager"
          :schema="pagerSchema"
          @page-change="onPageChange"
        />
      </div>
    </div>
  </FormItem>
</template>
