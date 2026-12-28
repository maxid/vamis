<script setup lang="ts">
/**
 * Table2。对齐 Amis 6.13.0 `renderers/Table2` + `amis-ui Table`：
 * 行选择（树级联 / 菜单 / maxKeep / disableOn）、展开行（left / right / none + expand 动作）、
 * 树形行（childrenColumnName / indentSize）、固定列 / 固定表头（scroll.x / scroll.y / sticky）、
 * 多级表头（children）、行列合并、排序 / 筛选 / 搜索、同层拖拽排序、
 * 总结栏（headSummary / footSummary，多行 / colSpan / fixed）、列宽调整、列显示、
 * 可复制 / 弹出框 / 行角标 / 表头提示 / 行操作按钮、quickEdit 批量与即时保存。
 * 纯模型在 `@maxid-open/vamis-core` 的 `utils/table2` + `utils/table`；单元格复用 `TableCellBody`。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, type CSSProperties } from 'vue'
import Sortable, { type SortableEvent } from 'sortablejs'
import {
  SchemaRenderer,
  asArray,
  createVamisEvent,
  crudQuickSaveData,
  crudQuickSaveItemData,
  crudRowDiff,
  dataMapping,
  evalExpression,
  eventEvalData,
  filterTarget,
  filterTpl,
  getByPath,
  getQuickEditApi,
  isEffectiveApi,
  notifyActionMessage,
  overlayContainerFrom,
  requestApi,
  resolveActionMessage,
  resolveClassName,
  scrollEdges,
  textAlignForDirection,
  runOnEvent,
  setByPathCopy,
  table2ApplySelection,
  table2Bordered,
  table2CheckboxDisabled,
  table2ColumnResizable,
  table2ColumnSortable,
  table2ColumnsModel,
  table2ColumnsTogglable,
  table2ColumnsTogglableConfig,
  table2ExpandableBody,
  table2ExpandableKeyField,
  table2ExpandPosition,
  table2ExpandedRowClassName,
  table2FlattenRowTree,
  table2Footer,
  table2InitialExpandedKeys,
  table2InitialSelectedKeys,
  table2LeafColumns,
  table2MaxKeep,
  table2RowClassName,
  table2RowExpandable,
  table2RowExpandableKey,
  table2RowSelectionKeyField,
  table2RowTree,
  table2RowsByKeys,
  table2SelectableKeys,
  table2SelectionType,
  table2Selections,
  table2ShowHeader,
  table2Size,
  table2Source,
  table2Title,
  table2ToggleRowKeys,
  table2RowDisabled,
  tableRowPasses,
  tableSortRows,
  tableSummaryRow,
  tableSummaryRows,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type PlainObject,
  type SchemaApi,
  type SchemaObject,
  type Table2HeadCell,
  type Table2RowTreeNode,
  type TableSummaryCell,
} from '@maxid-open/vamis-core'
import {
  Button,
  Checkbox,
  VamisCaret,
  VamisSpinnerMark,
  VamisTableEmptyIcon,
  VamisTableIcon,
} from '@maxid-open/vamis-ui'
import VamisOverlay from '../../overlay/VamisOverlay.vue'
import BadgeHost from '../BadgeHost.vue'
import TableCellBody from '../table/TableCellBody.vue'
import TableHeadFilter from '../table/TableHeadFilter.vue'
import TableHeadSearch from '../table/TableHeadSearch.vue'
import ColumnToggler from './ColumnToggler.vue'
import {
  colKey,
  provideColumnToggle,
  useColumnToggle,
  useCrudHost,
  useInjectedColumnToggle,
  type ColumnToggleApi,
} from './crudHost'
import { useActionLoading } from '../../actionLoadingContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../../component-runtime-locale'
import { TABLE2_RUNTIME_LOCALES } from './Table2.locale'

registerComponentRuntimeLocales(TABLE2_RUNTIME_LOCALES)

type Row = Record<string, any>
type FixedSide = '' | 'left' | 'right'

const props = defineProps<{
  schema: SchemaObject
  data?: Record<string, any>
  items?: Record<string, any>[]
  disabled?: boolean
}>()

const env = useEnv()
const t = (key: string, options: Parameters<typeof translateComponentRuntime>[2] = {}) =>
  translateComponentRuntime(env, key, options)
const scoped = useScoped()
const overlay = useOverlay()
const form = useFormApi()
const scope = useScope()
const actionLoading = useActionLoading()
const host = useCrudHost()
const ctx = computed<Row>(() => props.data || {})
const popContainer = computed(() => overlayContainerFrom({ popOverContainerSelector: props.schema.popOverContainerSelector }, env))

async function dispatch(name: string, payload: Row, native?: Event) {
  const full = { ...ctx.value, ...payload }
  const event = createVamisEvent(name, full, native)
  await runOnEvent(props.schema, name, {
    env,
    data: eventEvalData(full, event),
    scoped,
    overlay,
    form,
    scope: scope.value,
    loading: actionLoading,
    event,
  })
  return event
}

/* ------------------------------------------------------------------ 列模型 / 列显隐 */

const rawTopColumns = computed<SchemaObject[]>(() => {
  const raw = props.schema.columns
  return Array.isArray(raw)
    ? raw.filter((col): col is SchemaObject => !!col && typeof col === 'object' && !Array.isArray(col))
    : []
})
const injectedToggle = useInjectedColumnToggle()
const localToggle = useColumnToggle(rawTopColumns, (visible) => {
  void dispatch('columnToggled', { columns: visible })
})
if (!injectedToggle) provideColumnToggle(localToggle)
const toggle: ColumnToggleApi = injectedToggle || localToggle
const allLeafColumns = computed(() => table2LeafColumns(props.schema) as SchemaObject[])
const columnsModel = computed(() =>
  table2ColumnsModel(rawTopColumns.value, (col, index) => toggle.isVisible(col as SchemaObject, index)),
)
const leaves = computed(() => columnsModel.value.leaves as unknown as SchemaObject[])
const headRows = computed(() => columnsModel.value.headRows)
const columnsToggleConfig = computed(() => table2ColumnsTogglableConfig(props.schema, rawTopColumns.value.length))
const showToggler = computed(() => columnsToggleConfig.value !== null)
const togglerSchema = computed<SchemaObject>(() => {
  const conf = columnsToggleConfig.value || {}
  return {
    ...conf,
    type: 'column-toggler',
    label: conf.label ?? false,
    size: conf.size ?? 'sm',
  } as SchemaObject
})
const actionList = computed<SchemaObject[]>(() =>
  asArray(props.schema.actions).filter(
    (item): item is SchemaObject => !!item && typeof item === 'object' && !Array.isArray(item),
  ),
)
const toolbarVisible = computed(() => showToggler.value || actionList.value.length > 0)

/* ------------------------------------------------------------------ 基础配置 */

const treeKeyField = computed(() => {
  const primary = props.schema.primaryField
  if (primary != null && primary !== '') return String(primary)
  if (props.schema.keyField != null && props.schema.keyField !== '') return String(props.schema.keyField)
  return 'id'
})
const selectionKeyField = computed(() => table2RowSelectionKeyField(props.schema))
const selectionType = computed(() => table2SelectionType(props.schema))
const selectable = computed(() => !!selectionType.value)
const isRadio = computed(() => selectionType.value === 'radio')
const rowSelectionConf = computed<Row>(() => {
  const raw = props.schema.rowSelection
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Row) : {}
})
const selections = computed(() => table2Selections(props.schema))
const rowClickSelect = computed(() => rowSelectionConf.value.rowClick === true)
const maxKeep = computed(() => table2MaxKeep(props.schema))
const expandableActive = computed(() => !!props.schema.expandable)
const expandPosition = computed(() => (expandableActive.value ? table2ExpandPosition(props.schema) : 'none'))
const expandableConf = computed<Row>(() => {
  const raw = props.schema.expandable
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Row) : {}
})
const expandableBodySchema = computed<SchemaObject | null>(() => table2ExpandableBody(props.schema) as SchemaObject | null)
const childrenField = computed(() => String(props.schema.childrenColumnName || 'children'))
const indentSize = computed(() => {
  const n = Number(props.schema.indentSize)
  return Number.isFinite(n) && n > 0 ? n : 15
})
const dragMode = computed(() => props.schema.draggable === true)
const bordered = computed(() => table2Bordered(props.schema))
const size = computed(() => table2Size(props.schema))
const showHeader = computed(() => table2ShowHeader(props.schema))
const placeholderText = computed(() => {
  const raw = props.schema.placeholder
  if (raw == null || raw === '') return t('placeholder.noData', { fallback: '暂无数据' })
  if (typeof raw === 'object') return ''
  return filterTpl(String(raw), ctx.value)
})
const placeholderNode = computed<SchemaObject | null>(() => {
  const raw = props.schema.placeholder
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as SchemaObject) : null
})
const loadingNode = computed<SchemaObject | null>(() => {
  const raw = props.schema.loading
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as SchemaObject) : null
})
const loadingVisible = computed(() => props.schema.loading === true || !!loadingNode.value)
const titleText = computed(() => (typeof props.schema.title === 'string' ? table2Title(props.schema, ctx.value) : ''))
const titleNode = computed<SchemaObject | null>(() =>
  props.schema.title && typeof props.schema.title === 'object' && !Array.isArray(props.schema.title)
    ? (props.schema.title as SchemaObject)
    : null,
)
const titlePresent = computed(() => !!titleNode.value || !!titleText.value)
const footerNodeList = computed<SchemaObject[]>(() =>
  asArray(props.schema.footer).filter(
    (item): item is SchemaObject => !!item && typeof item === 'object' && !Array.isArray(item),
  ),
)
const footerText = computed(() => (typeof props.schema.footer === 'string' ? table2Footer(props.schema, ctx.value) : ''))
const footerPresent = computed(() => footerNodeList.value.length > 0 || !!footerText.value)
const itemBadge = computed<SchemaObject | null>(() => {
  const raw = props.schema.itemBadge
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const badge = raw as Row
  return { badge: { ...badge, className: ['vamis-table__badge', badge.className].filter(Boolean).join(' ') } } as SchemaObject
})
const itemActions = computed<SchemaObject[]>(() => {
  const raw = props.schema.itemActions
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is SchemaObject =>
      !!item && typeof item === 'object' && !Array.isArray(item) && !(item as SchemaObject).hiddenOnHover,
  )
})
const itemActionsList = computed(() =>
  itemActions.value.map((action) => ({ ...action, type: action.type || 'button', isMenuItem: true })),
)
const lineHeight = computed(() => {
  const v = String(props.schema.lineHeight || '')
  return v === 'large' || v === 'middle' ? v : ''
})

/* ------------------------------------------------------------------ 行数据 / 分页 / 查询 */

const localRows = shallowRef<Row[] | null>(null)
const propRows = computed<Row[]>(() => table2Source(props.schema, ctx.value, props.items) as Row[])
const sourceRows = computed<Row[]>(() => localRows.value ?? propRows.value)

const searchValues = ref<Record<string, unknown>>({})
const filterValues = ref<Record<string, unknown>>({})
const sortState = ref<{ key: string; dir: 'asc' | 'desc' } | null>(null)
const page = ref(1)
const perPage = computed(() => {
  const n = Number(props.schema.perPage)
  return Number.isFinite(n) && n > 0 ? n : 0
})

function nonEmpty(values: Record<string, unknown>): boolean {
  return Object.values(values).some((v) => v != null && v !== '')
}

function childRowsOf(row: Row): Row[] {
  const raw = row[childrenField.value]
  return Array.isArray(raw) ? (raw as Row[]) : []
}

function filterTreeRows(list: Row[], search: Record<string, unknown>, filters: Record<string, unknown>): Row[] {
  const out: Row[] = []
  for (const row of list) {
    const kids = childRowsOf(row)
    const selfPass = tableRowPasses(row, search, filters)
    const keptKids = kids.length ? filterTreeRows(kids, search, filters) : []
    if (selfPass || keptKids.length) {
      out.push(kids.length ? (selfPass ? row : { ...row, [childrenField.value]: keptKids }) : row)
    }
  }
  return out
}

function sortTreeRows(list: Row[], key: string, dir: 'asc' | 'desc'): Row[] {
  return tableSortRows(list, dir, (row) => getByPath(row, key)).map((row) => {
    const kids = childRowsOf(row)
    if (!kids.length) return row
    return { ...row, [childrenField.value]: sortTreeRows(kids, key, dir) }
  })
}

const viewRows = computed<Row[]>(() => {
  const searching = nonEmpty(searchValues.value)
  const filtering = nonEmpty(filterValues.value)
  const sorting = !!sortState.value?.key
  if (!searching && !filtering && !sorting) return sourceRows.value
  let rows = sourceRows.value
  if (searching || filtering) rows = filterTreeRows(rows, searchValues.value, filterValues.value)
  if (sortState.value?.key) rows = sortTreeRows(rows, sortState.value.key, sortState.value.dir)
  return rows
})

const totalCount = computed(() => sourceRows.value.length)
const pageCount = computed(() => (perPage.value > 0 ? Math.max(1, Math.ceil(viewRows.value.length / perPage.value)) : 1))
const showPager = computed(() => !host && perPage.value > 0 && viewRows.value.length > perPage.value)
const pagedRows = computed<Row[]>(() => {
  if (!perPage.value || host) return viewRows.value
  const start = (page.value - 1) * perPage.value
  const slice = viewRows.value.slice(start, start + perPage.value)
  return slice.length ? slice : viewRows.value.slice(0, perPage.value)
})
const tree = computed<Table2RowTreeNode[]>(() => table2RowTree(pagedRows.value, treeKeyField.value, childrenField.value))
const allSourceTree = computed<Table2RowTreeNode[]>(() => table2RowTree(sourceRows.value, treeKeyField.value, childrenField.value))
const allSourceNodes = computed<Table2RowTreeNode[]>(() => table2FlattenRowTree(allSourceTree.value))
function flattenAll(rows: Row[]): Row[] {
  const out: Row[] = []
  for (const row of rows) {
    out.push(row)
    const kids = childRowsOf(row)
    if (kids.length) out.push(...flattenAll(kids))
  }
  return out
}

/* ------------------------------------------------------------------ 选择 */

const localSelected = ref<Array<string | number>>([])
let lastInitialSelectionSig = ''
const initialSelectionSig = computed(() =>
  JSON.stringify([table2InitialSelectedKeys(props.schema, propRows.value), selectionKeyField.value]),
)

watch(
  initialSelectionSig,
  (sig) => {
    if (sig === lastInitialSelectionSig) return
    lastInitialSelectionSig = sig
    localSelected.value = table2InitialSelectedKeys(props.schema, propRows.value)
  },
  { immediate: true },
)

function selectedKeysNow(): Array<string | number> {
  if (host) {
    return (host.selectedItems || [])
      .map((item) => item?.[selectionKeyField.value])
      .filter((k): k is string | number => k != null && k !== '')
  }
  return localSelected.value
}

const selectedKeys = computed(() => selectedKeysNow())

function rowsForKeys(keys: Array<string | number>): Row[] {
  const matched = table2RowsByKeys(sourceRows.value, keys, selectionKeyField.value, childrenField.value)
  const seen = new Set(matched.map((row) => row[selectionKeyField.value]))
  if (host && host.selectedItems) {
    for (const item of host.selectedItems) {
      const k = item?.[selectionKeyField.value]
      if (k != null && keys.includes(k as string | number) && !seen.has(k)) {
        seen.add(k)
        matched.push(item)
      }
    }
  }
  return matched
}

function setSelectedKeys(keys: Array<string | number>) {
  const dedup: Array<string | number> = []
  for (const key of keys) if (key != null && key !== '' && !dedup.includes(key)) dedup.push(key)
  if (host) host.setSelectedItems(rowsForKeys(dedup))
  localSelected.value = dedup
}

function rowSelected(row: Row): boolean {
  const key = row[selectionKeyField.value]
  return key != null && key !== '' && selectedKeys.value.includes(key as string | number)
}

function descendantKeys(node: Table2RowTreeNode): Array<string | number> {
  if (expandableActive.value) return []
  return table2FlattenRowTree(node.children).map((child) => child.data[selectionKeyField.value] as string | number)
}

function rowPartial(node: Table2RowTreeNode): boolean {
  if (isRadio.value || expandableActive.value) return false
  if (rowSelected(node.data)) return false
  return descendantKeys(node).some((key) => key != null && selectedKeys.value.includes(key))
}

function rowDisabled(row: Row, rowIndex: number): boolean {
  return !!selectionType.value && table2CheckboxDisabled(props.schema, row, rowIndex, selectedKeys.value)
}

async function emitSelectedChange() {
  const picked = rowsForKeys(selectedKeys.value)
  const pickedKeys = new Set(selectedKeys.value)
  const rest = flattenAll(sourceRows.value).filter(
    (row) => !pickedKeys.has(row[selectionKeyField.value] as string | number),
  )
  await dispatch('selectedChange', { selectedItems: picked, unSelectedItems: rest })
}

function applySelection(nextKeys: Array<string | number>) {
  const before = selectedKeysNow().join('\u0001')
  setSelectedKeys(nextKeys)
  const after = selectedKeysNow().join('\u0001')
  if (before !== after) void emitSelectedChange()
}

function toggleRowByNode(node: Table2RowTreeNode, checked: boolean) {
  if (rowDisabled(node.data, node.index)) return
  applySelection(
    table2ToggleRowKeys(selectedKeys.value, node.data, checked, {
      keyField: selectionKeyField.value,
      childrenField: childrenField.value,
      radio: isRadio.value,
      cascade: !expandableActive.value,
      fallbackKey: node.key,
    }),
  )
}

function onRowCheckChange(node: Table2RowTreeNode, value: boolean | 'indeterminate') {
  if (value === 'indeterminate') return
  toggleRowByNode(node, value)
}

function currentPageSelectableKeys(): Array<string | number> {
  return table2SelectableKeys(viewRows.value, {
    keyField: selectionKeyField.value,
    childrenField: childrenField.value,
    expandable: expandableActive.value,
  })
}

const headerSelectableKeys = computed<Array<string | number>>(() => {
  const all = table2SelectableKeys(viewRows.value, {
    keyField: selectionKeyField.value,
    childrenField: childrenField.value,
    expandable: expandableActive.value,
    disabled: (row, index) => !!selectionType.value && table2RowDisabled(props.schema, row, index),
  })
  const selected = selectedKeys.value
  const rest = selected.filter((key) => !all.includes(key))
  if (maxKeep.value > 0) {
    const room = Math.max(0, maxKeep.value - rest.length)
    return all.slice(0, room)
  }
  return all
})

const headerAllChecked = computed(() => {
  const keys = headerSelectableKeys.value
  return keys.length > 0 && keys.every((key) => selectedKeys.value.includes(key))
})
const headerSomeChecked = computed(() => {
  const keys = headerSelectableKeys.value
  return keys.some((key) => selectedKeys.value.includes(key))
})
const headerCheckboxState = computed<boolean | 'indeterminate'>(() => {
  if (!headerSomeChecked.value) return false
  return headerAllChecked.value ? true : 'indeterminate'
})

function toggleAll(checked: boolean) {
  if (isRadio.value) return
  const keys = headerSelectableKeys.value
  if (checked) {
    const rest = selectedKeys.value.filter((key) => !keys.includes(key))
    applySelection([...rest, ...keys])
  } else {
    const drop = new Set(currentPageSelectableKeys())
    applySelection(selectedKeys.value.filter((key) => !drop.has(key)))
  }
}

const selectionMenuOpen = ref(false)
const selectionMenuTrigger = ref<HTMLElement | null>(null)
function toggleSelectionMenu(event: MouseEvent) {
  selectionMenuTrigger.value = event.currentTarget as HTMLElement
  selectionMenuOpen.value = !selectionMenuOpen.value
}
function closeSelectionMenu() {
  selectionMenuOpen.value = false
}

function applyMenu(action: string) {
  const keys = headerSelectableKeys.value
  selectionMenuOpen.value = false
  applySelection(table2ApplySelection(action, keys, selectedKeys.value))
}

/* ------------------------------------------------------------------ 展开行 / 树形行 */

const expandedKeys = ref<Set<string>>(new Set())
const initialExpandSig = computed(() => JSON.stringify([table2InitialExpandedKeys(props.schema, propRows.value), !!props.schema.expandable]))
let lastExpandSig = ''

watch(
  initialExpandSig,
  (sig) => {
    if (sig === lastExpandSig) return
    lastExpandSig = sig
    if (!expandableActive.value) {
      expandedKeys.value = new Set()
      return
    }
    expandedKeys.value = new Set(table2InitialExpandedKeys(props.schema, propRows.value).map((key) => String(key)))
  },
  { immediate: true },
)

function rowExpandable(node: Table2RowTreeNode): boolean {
  if (expandableActive.value) return table2RowExpandable(props.schema, node.data, node.index)
  return node.children.length > 0
}

function expandKeyOf(node: Table2RowTreeNode): string {
  if (expandableActive.value) return String(table2RowExpandableKey(props.schema, node.data, node.index))
  return String(node.key)
}

function rowExpanded(node: Table2RowTreeNode): boolean {
  return expandedKeys.value.has(expandKeyOf(node))
}

function setRowExpanded(node: Table2RowTreeNode, value: boolean) {
  if (!rowExpandable(node)) return
  const key = expandKeyOf(node)
  const next = new Set(expandedKeys.value)
  if (value) next.add(key)
  else next.delete(key)
  expandedKeys.value = next
}

function toggleRowExpanded(node: Table2RowTreeNode) {
  setRowExpanded(node, !rowExpanded(node))
}

function expandedRowClass(node: Table2RowTreeNode): string {
  return table2ExpandedRowClassName(props.schema, node.data, node.index)
}

const visibleNodes = computed<Table2RowTreeNode[]>(() => {
  if (expandableActive.value) return tree.value
  return table2FlattenRowTree(tree.value, (node) => expandedKeys.value.has(String(node.key)))
})

function expandedContentData(node: Table2RowTreeNode): Row {
  return { ...ctx.value, ...node.data, rowIndex: node.index }
}

/* ------------------------------------------------------------------ 固定列 / 滚动 / 测量 */

interface BuiltinColumn {
  kind: 'drag' | 'check' | 'expand-left' | 'expand-right'
  width: number
  fixed: FixedSide
}

const builtinsLeft = computed<BuiltinColumn[]>(() => {
  if (dragMode.value) return [{ kind: 'drag', width: 40, fixed: '' }]
  const list: BuiltinColumn[] = []
  if (selectable.value) {
    const width = Number(rowSelectionConf.value.columnWidth)
    list.push({
      kind: 'check',
      width: Number.isFinite(width) && width > 0 ? width : 40,
      fixed: rowSelectionConf.value.fixed === true ? 'left' : '',
    })
  }
  if (expandableActive.value && expandPosition.value === 'left') {
    const width = Number(expandableConf.value.columnWidth)
    list.push({
      kind: 'expand-left',
      width: Number.isFinite(width) && width > 0 ? width : 40,
      fixed: expandableConf.value.fixed ? 'left' : '',
    })
  }
  return list
})

const builtinsRight = computed<BuiltinColumn[]>(() => {
  if (!expandableActive.value || dragMode.value || expandPosition.value !== 'right') return []
  const width = Number(expandableConf.value.columnWidth)
  return [
    {
      kind: 'expand-right',
      width: Number.isFinite(width) && width > 0 ? width : 40,
      fixed: expandableConf.value.fixed ? 'right' : '',
    },
  ]
})

const builtinColumns = computed(() => [...builtinsLeft.value, ...builtinsRight.value])
const totalCols = computed(() => builtinsLeft.value.length + leaves.value.length + builtinsRight.value.length)
const dataStart = computed(() => builtinsLeft.value.length)

const allFixed = computed<FixedSide[]>(() => [
  ...builtinsLeft.value.map((b) => b.fixed),
  ...leaves.value.map((col) => {
    if (col.fixed === 'left' || col.fixed === true) return 'left'
    if (col.fixed === 'right') return 'right'
    return ''
  }),
  ...builtinsRight.value.map((b) => b.fixed),
])
const hasFixed = computed(() => allFixed.value.some(Boolean))

const contentEl = ref<HTMLElement | null>(null)
const tableEl = ref<HTMLTableElement | null>(null)
const theadEl = ref<HTMLElement | null>(null)
const tbodyEl = ref<HTMLElement | null>(null)
const colPx = ref<number[]>([])
const headRowTops = ref<number[]>([])
const theadHeight = ref(0)
const summaryHeight = ref(0)
const headSummaryTops = ref<number[]>([])
const scrollState = ref({ left: false, right: false })
const colWidths = ref<Record<string, number>>({})
const resizingKey = ref('')
let resizeStartX = 0
let resizeStartW = 0

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function measure() {
  const table = tableEl.value
  if (!table) return
  if (!widthLocked.value && hasScrollY.value) {
    // Amis scroll.y 的表头/表体是两张表，列宽先按表体（不含表头）自动布局量出来再锁成 fixed；
    // 单表实现里临时隐藏 thead 得到同一组列宽。
    const thead = table.querySelector(':scope > thead') as HTMLElement | null
    const tfoot = table.querySelector(':scope > tfoot') as HTMLElement | null
    const summaryRows = Array.from(table.querySelectorAll<HTMLElement>(':scope > tbody > tr.vamis-table2-head-summary-row'))
    const prevs = [thead, tfoot, ...summaryRows].map((el) => el?.style.display)
    if (thead) thead.style.display = 'none'
    if (tfoot) tfoot.style.display = 'none'
    for (const row of summaryRows) row.style.display = 'none'
    const natural = Array.from(
      table.querySelectorAll(':scope > colgroup > col'),
      (col) => round2(col.getBoundingClientRect().width),
    )
    const els = [thead, tfoot, ...summaryRows]
    els.forEach((el, i) => { if (el) el.style.display = prevs[i] || '' })
    if (natural.length > 0 && natural.every((w) => w > 0)) {
      measuredWidths.value = natural
      widthLocked.value = true
      void nextTick(() => measure())
      return
    }
  }
  const cols = Array.from(table.querySelectorAll(':scope > colgroup > col'), (col) => {
    const logical = (col as HTMLElement).dataset.logical ? Number((col as HTMLElement).dataset.logical) : -1
    const measured = widthLocked.value && logical >= 0 ? measuredWidths.value?.[logical] : undefined
    return measured != null ? round2(measured) : round2(col.getBoundingClientRect().width)
  })
  if (cols.length !== colPx.value.length || cols.some((w, i) => w !== colPx.value[i])) colPx.value = cols
  const thead = table.querySelector(':scope > thead')
  if (thead) {
    const heights = Array.from(thead.querySelectorAll(':scope > tr'), (tr) => round2(tr.getBoundingClientRect().height))
    const tops: number[] = []
    let acc = 0
    for (const h of heights) {
      tops.push(acc)
      acc += h
    }
    acc = round2(acc)
    if (tops.length !== headRowTops.value.length || tops.some((t, i) => t !== headRowTops.value[i])) headRowTops.value = tops
    if (acc !== theadHeight.value) theadHeight.value = acc
  } else {
    headRowTops.value = []
    theadHeight.value = 0
  }
  const summaryEls: HTMLElement[] = tbodyEl.value
    ? Array.from(tbodyEl.value.querySelectorAll<HTMLElement>(':scope > tr.vamis-table2-head-summary-row'))
    : []
  const sumH = summaryEls.reduce((sum, tr) => sum + round2(tr.getBoundingClientRect().height), 0)
  if (round2(sumH) !== summaryHeight.value) summaryHeight.value = round2(sumH)
  const tops: number[] = []
  let topAcc = theadHeight.value
  for (const tr of summaryEls) {
    tops.push(round2(topAcc))
    topAcc += round2(tr.getBoundingClientRect().height)
  }
  if (tops.length !== headSummaryTops.value.length || tops.some((t, i) => t !== headSummaryTops.value[i])) {
    headSummaryTops.value = tops
  }
  const el = contentEl.value
  if (el) {
    let left: boolean
    let right: boolean
    if (getComputedStyle(el).direction === 'rtl') {
      const edges = scrollEdges(el, 'rtl')
      left = edges.fromStart > 1
      right = edges.fromEnd > 1
    } else {
      left = el.scrollLeft > 0
      right = Math.ceil(el.scrollLeft + el.clientWidth) < el.scrollWidth
    }
    if (left !== scrollState.value.left || right !== scrollState.value.right) scrollState.value = { left, right }
  }
}

function stickyAt(index: number): { className: string; style?: CSSProperties } {
  if (!hasFixed.value || index < 0 || index >= allFixed.value.length) return { className: '' }
  const side = allFixed.value[index]
  if (!side) return { className: '' }
  const px = colPx.value
  if (side === 'left') {
    let left = 0
    for (let k = 0; k < index; k++) if (allFixed.value[k] === 'left') left += px[k] || 0
    const last = !allFixed.value.slice(index + 1).includes('left')
    return {
      className: `is-sticky is-sticky-left${last ? ' is-sticky-last-left' : ''}`,
      style: { insetInlineStart: `${round2(left)}px` },
    }
  }
  let right = 0
  for (let k = index + 1; k < allFixed.value.length; k++) if (allFixed.value[k] === 'right') right += px[k] || 0
  const first = !allFixed.value.slice(0, index).includes('right')
  return {
    className: `is-sticky is-sticky-right${first ? ' is-sticky-first-right' : ''}`,
    style: { insetInlineEnd: `${round2(right)}px` },
  }
}

const scroll = computed<Row>(() => {
  const raw = props.schema.scroll
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Row) : {}
})
const scrollX = computed(() => scroll.value.x)
const scrollY = computed(() => scroll.value.y)
const hasScrollX = computed(() => scrollX.value != null && scrollX.value !== '' && scrollX.value !== false && scrollX.value !== 0)
const hasScrollY = computed(() => scrollY.value != null && scrollY.value !== '' && scrollY.value !== false && scrollY.value !== 0)
const stickyHeader = computed(() => props.schema.sticky === true || hasScrollY.value)

const contentStyle = computed<CSSProperties>(() => {
  const style: CSSProperties = {}
  if (hasScrollY.value) {
    const max = typeof scrollY.value === 'number' ? `${scrollY.value}px` : String(scrollY.value)
    style.maxHeight = `calc(${max} + ${round2(theadHeight.value + summaryHeight.value)}px)`
    style.overflowY = 'auto'
  }
  if (hasScrollY.value || hasScrollX.value) style.overflowX = 'auto'
  return style
})

const measuredWidths = ref<number[] | null>(null)
const widthLocked = ref(false)

const tableStyle = computed<CSSProperties>(() => {
  const style: CSSProperties = {}
  if (hasScrollX.value) {
    style.width = typeof scrollX.value === 'number' ? `${scrollX.value}px` : String(scrollX.value)
  }
  if (widthLocked.value || props.schema.tableLayout === 'fixed') {
    style.tableLayout = 'fixed'
  }
  return style
})

function colStyleForLeaf(col: SchemaObject, leafIndex: number, logicalIndex = -1): CSSProperties | undefined {
  const measured = widthLocked.value ? measuredWidths.value?.[logicalIndex] : undefined
  if (measured != null) return { width: `${measured}px` }
  const dragged = colWidths.value[colKey(col, leafIndex)]
  if (dragged != null) return { width: `${dragged}px`, minWidth: `${dragged}px` }
  const w = col.width
  if (w == null || w === '') return undefined
  const value = typeof w === 'number' ? `${w}px` : String(w)
  // 对齐 Amis ColGroup：非固定列带 width 才同时给 min-width；固定列只给 width，自动布局仍可分配余量。
  const fixed = col.fixed === true || col.fixed === 'left' || col.fixed === 'right'
  return fixed ? { width: value } : { width: value, minWidth: value }
}

function colStyleForBuiltin(b: BuiltinColumn, logicalIndex = -1): CSSProperties {
  const measured = widthLocked.value ? measuredWidths.value?.[logicalIndex] : undefined
  const width = measured != null ? measured : b.width
  return { width: `${width}px` }
}

function colStyleAt(logicalIndex: number): CSSProperties | undefined {
  if (logicalIndex < builtinsLeft.value.length) return colStyleForBuiltin(builtinsLeft.value[logicalIndex])
  const leafIndex = logicalIndex - builtinsLeft.value.length
  if (leafIndex < leaves.value.length) return colStyleForLeaf(leaves.value[leafIndex], leafIndex)
  return colStyleForBuiltin(builtinsRight.value[leafIndex - leaves.value.length])
}

function onColResizeMove(event: MouseEvent) {
  if (!resizingKey.value) return
  const next = Math.max(30, resizeStartW + event.clientX - resizeStartX)
  colWidths.value = { ...colWidths.value, [resizingKey.value]: Math.round(next) }
}

function onColResizeUp() {
  resizingKey.value = ''
  if (typeof document === 'undefined') return
  document.removeEventListener('mousemove', onColResizeMove)
  document.removeEventListener('mouseup', onColResizeUp)
}

function onColResizeDown(col: Row, leafIndex: number, event: MouseEvent) {
  if (!table2ColumnResizable(col, props.schema)) return
  event.preventDefault()
  event.stopPropagation()
  const key = colKey(col, leafIndex)
  const th = (event.currentTarget as HTMLElement).closest('th')
  resizeStartX = event.clientX
  resizeStartW = colWidths.value[key] ?? round2(th?.getBoundingClientRect().width ?? 80)
  resizingKey.value = key
  document.addEventListener('mousemove', onColResizeMove)
  document.addEventListener('mouseup', onColResizeUp)
}

function onContentScroll() {
  measure()
}
function onWindowResize() {
  measure()
}
function onAnyScroll() {
  measure()
}

/* ------------------------------------------------------------------ 表头结构 */

interface RenderHeadCell {
  key: string
  builtin?: BuiltinColumn
  logicalIndex: number
  sticky: { className: string; style?: CSSProperties }
  data?: Table2HeadCell
}

const renderHeadRows = computed<RenderHeadCell[][]>(() => {
  const rows = headRows.value
  const rowCount = Math.max(rows.length, 1)
  const makeBuiltin = (b: BuiltinColumn, logicalIndex: number): RenderHeadCell => ({
    key: `builtin-${b.kind}`,
    builtin: b,
    logicalIndex,
    sticky: stickyAt(logicalIndex),
  })
  const left = builtinsLeft.value.map((b, i) => makeBuiltin(b, i))
  const right = builtinsRight.value.map((b, i) => makeBuiltin(b, dataStart.value + leaves.value.length + i))
  if (!rows.length) return [...left, ...right].length ? [[...left, ...right]] : []
  return rows.map((cells, ri) => {
    const out: RenderHeadCell[] = []
    if (ri === 0) out.push(...left.map((c) => ({ ...c })))
    for (const cell of cells) {
      const start = dataStart.value + Math.max(0, cell.firstLeafIndex)
      const end = dataStart.value + Math.max(0, cell.lastLeafIndex)
      let sticky: { className: string; style?: CSSProperties } = { className: '' }
      if (cell.fixed === 'left') sticky = stickyAt(start)
      else if (cell.fixed === 'right') sticky = stickyAt(end)
      out.push({
        key: `${ri}:${cell.key}`,
        logicalIndex: start,
        sticky,
        data: cell,
      })
    }
    if (ri === 0) out.push(...right.map((c) => ({ ...c })))
    return out
  })
})

function isDataHeadCell(item: RenderHeadCell): item is RenderHeadCell & { data: Table2HeadCell } {
  return !item.builtin
}

function headCellStickyClasses(item: RenderHeadCell, ri: number): string[] {
  const classes: string[] = []
  if (item.sticky.className) classes.push(...item.sticky.className.split(' ').filter(Boolean))
  if (stickyHeader.value) classes.push('vamis-table2-sticky-th')
  void ri
  return classes
}

function headCellStickyStyle(item: RenderHeadCell, ri: number): CSSProperties | undefined {
  const style: CSSProperties = { ...(item.sticky.style || {}) }
  if (stickyHeader.value) style.top = `${round2(headRowTops.value[ri] ?? 0)}px`
  return Object.keys(style).length ? style : undefined
}

function headCellIsLast(item: RenderHeadCell): boolean {
  return isDataHeadCell(item) && item.data.leaf && item.data.leafIndex === leaves.value.length - 1
}

/* ------------------------------------------------------------------ 表头文字 / 工具 */

function colTitle(col: Row): string {
  const raw = col.title ?? col.label
  if (raw == null || typeof raw === 'object') return ''
  return filterTpl(String(raw), ctx.value)
}

function colTitleSchema(col: Row): SchemaObject | null {
  const raw = col.title
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as SchemaObject) : null
}

function headerJustify(col: Row): string {
  const align = col.headerAlign || col.align
  if (align === 'right') return 'flex-end'
  if (align === 'center') return 'center'
  return 'flex-start'
}

function headerAlignClass(col: Row): string {
  const align = col.headerAlign || col.align
  if (align === 'center') return 'text-center'
  const actual = textAlignForDirection(align, env.direction)
  if (actual === 'right') return 'text-right'
  if (actual === 'left') return 'text-left'
  return ''
}

function remarkSchemaOf(col: Row): SchemaObject | null {
  const raw = col.remark
  if (!raw) return null
  if (typeof raw === 'string') return { type: 'remark', content: raw }
  if (typeof raw === 'object') {
    const rec = raw as SchemaObject
    return rec.type ? rec : ({ type: 'remark', ...rec } as SchemaObject)
  }
  return null
}

function colName(col: SchemaObject): string {
  return col.name == null ? '' : String(col.name)
}

function sortDir(col: Row): '' | 'asc' | 'desc' {
  const name = colName(col)
  if (!name || !sortState.value || sortState.value.key !== name) return ''
  return sortState.value.dir
}

function canSort(col: Row): boolean {
  return table2ColumnSortable(col)
}

async function sortBy(col: Row) {
  if (!canSort(col)) return
  const name = colName(col)
  if (!name) return
  const current = sortDir(col)
  const next =
    current === ''
      ? { orderBy: name, orderDir: 'asc' as const }
      : current === 'asc'
        ? { orderBy: name, orderDir: 'desc' as const }
        : { orderBy: '', orderDir: '' as const }
  const event = await dispatch('columnSort', { orderBy: next.orderBy, orderDir: next.orderDir })
  if (event.prevented) return
  sortState.value = next.orderBy ? { key: next.orderBy, dir: next.orderDir as 'asc' | 'desc' } : null
  page.value = 1
  if (host) await host.reload({ orderBy: next.orderBy || undefined, orderDir: next.orderDir || undefined })
}

function searchColumn(col: Row): SchemaObject {
  return { ...col, label: colTitle(col) || (col.label != null ? String(col.label) : '') } as SchemaObject
}

async function searchBy(col: Row, values: Record<string, unknown>): Promise<boolean> {
  const event = await dispatch('columnSearch', { searchName: colName(col), searchValue: values })
  if (event.prevented) return false
  searchValues.value = { ...searchValues.value, ...values }
  page.value = 1
  if (host) await host.reload(values)
  return true
}

function resetSearch(names: string[]) {
  const next = { ...searchValues.value }
  for (const name of names) delete next[name]
  searchValues.value = next
}

function filterOptionsOf(col: Row): Array<{ label: string; value: string }> {
  const raw = Array.isArray(col.filters)
    ? col.filters
    : col.filterable && typeof col.filterable === 'object' && Array.isArray((col.filterable as Row).options)
      ? (col.filterable as Row).options
      : null
  if (!raw) return []
  const out: Array<{ label: string; value: string }> = []
  for (const item of raw) {
    if (item == null) continue
    if (typeof item === 'string' || typeof item === 'number') {
      out.push({ label: String(item), value: String(item) })
    } else if (typeof item === 'object') {
      const rec = item as Row
      out.push({
        label: String(rec.label ?? rec.text ?? rec.value ?? ''),
        value: String(rec.value ?? rec.label ?? rec.text ?? ''),
      })
    }
  }
  return out
}

function filterColumn(col: Row): SchemaObject {
  const raw = col.filterable
  const multiple = col.filterMultiple === true || (!!raw && typeof raw === 'object' && (raw as Row).multiple === true)
  return {
    ...col,
    label: colTitle(col) || String(col.label ?? ''),
    filterable: { ...(raw && typeof raw === 'object' ? (raw as Row) : {}), multiple },
  } as SchemaObject
}

async function filterBy(col: Row, value: string | undefined) {
  const name = colName(col)
  if (!name) return
  const nextValue = value == null ? '' : String(value)
  const event = await dispatch('columnFilter', { filterName: name, filterValue: nextValue })
  if (event.prevented) return
  const next = { ...filterValues.value }
  if (nextValue === '') delete next[name]
  else next[name] = nextValue
  filterValues.value = next
  page.value = 1
  if (host) await host.reload({ [name]: nextValue })
}

/* ------------------------------------------------------------------ 拖拽排序 */

const startSortable = () => {
  destroySortable()
  if (!dragMode.value || expandableActive.value) return
  const target = tbodyEl.value
  if (!target) return
  const opts: Record<string, unknown> = {
    animation: 150,
    handle: '.vamis-table2-drag-cell',
    ghostClass: 'is-dragging',
    onMove: (evt: { dragged?: HTMLElement; related?: HTMLElement }) => {
      const dragged = evt.dragged as HTMLElement
      const related = evt.related as HTMLElement
      if (!dragged || !related) return false
      if (dragged.dataset.rowDraggable === 'false') return false
      if (!related.dataset.rowKey || related.className.includes('vamis-table2-expanded-row')) return false
      return (dragged.dataset.rowParent || '') === (related.dataset.rowParent || '')
    },
    onEnd: (evt: SortableEvent) => {
      const dragged = evt.item as HTMLElement
      if (!dragged?.dataset?.rowKey) return
      const parentKey = dragged.dataset.rowParent || ''
      const container = evt.to as HTMLElement
      const siblings = Array.from(container.children).filter(
        (el): el is HTMLElement =>
          el instanceof HTMLElement && el.dataset.rowKey != null && (el.dataset.rowParent || '') === parentKey,
      )
      const newIndex = siblings.indexOf(dragged)
      const fromEl = (evt as unknown as { from?: HTMLElement }).from || null
      const oldDomIndex = evt.oldIndex ?? -1
      if (!fromEl || oldDomIndex < 0 || newIndex < 0) return
      // SortableJS 直接改 DOM；Vue 接管前按元素子节点顺序还原（tbody 里有 v-if 注释节点，不能按 childNodes 下标还原）。
      const others = Array.from(fromEl.children).filter((el) => el !== dragged)
      const anchor = others[oldDomIndex] ?? null
      if (anchor) fromEl.insertBefore(dragged, anchor)
      else fromEl.appendChild(dragged)
      const oldIndex = oldDomIndex
      // consumed.from 是 DOM 兄弟下标（tbody 下可能有顶部总结行）；这里按数据兄弟重新计算。
      const dataOldIndex = (() => {
        // restore 后 DOM 已回到原位置，用节点数据即可
        const nodes = table2FlattenRowTree(allSourceTree.value)
        const hit = nodes.find((n) => String(n.key) === dragged.dataset.rowKey && (n.parent ? String(n.parent.key) : '') === parentKey)
        return hit ? hit.index : -1
      })()
      if (dataOldIndex < 0 || newIndex < 0 || newIndex === dataOldIndex) return
      // consumed.from 对顶部总结行的偏移忽略；直接按数据下标重排。
      void oldIndex
      snapshotOrder()
      const moved = moveInTree(sourceRows.value, parentKey || null, dataOldIndex, newIndex)
      localRows.value = moved
      orderVersion.value += 1
    },
  }
  sortable = new Sortable(target, opts as never)
}

let sortable: Sortable | null = null
function destroySortable() {
  sortable?.destroy()
  sortable = null
}

const orderVersion = ref(0)
let orderBaseline = new Map<string, number>()
let orderSnapshot: Row[] | null = null

function cloneRowsTree(rows: Row[]): Row[] {
  return rows.map((row) => {
    const kids = childRowsOf(row)
    return kids.length ? { ...row, [childrenField.value]: cloneRowsTree(kids) } : { ...row }
  })
}

function nodeBaseId(node: Table2RowTreeNode): string {
  return `${node.parent ? String(node.parent.key) : ''}\u0001${String(node.key)}`
}

function orderSignature(rows: Row[]): Map<string, number> {
  const map = new Map<string, number>()
  for (const node of table2FlattenRowTree(table2RowTree(rows, treeKeyField.value, childrenField.value))) {
    map.set(nodeBaseId(node), node.index)
  }
  return map
}

function resetOrderBaseline() {
  orderBaseline = orderSignature(sourceRows.value)
  orderSnapshot = null
  orderVersion.value += 1
}

function snapshotOrder() {
  if (!orderSnapshot) orderSnapshot = cloneRowsTree(sourceRows.value)
}

const movedRows = computed<Array<{ data: Row; key: string }>>(() => {
  void orderVersion.value
  if (!orderBaseline.size) return []
  const nodes = table2FlattenRowTree(table2RowTree(sourceRows.value, treeKeyField.value, childrenField.value))
  return nodes
    .filter((node) => {
      const base = orderBaseline.get(nodeBaseId(node))
      return base != null && base !== node.index
    })
    .map((node) => ({ data: node.data, key: String(node.key) }))
})

function rowDraggableExpr(row: Row, rowIndex: number): boolean {
  const expr = props.schema.itemDraggableOn
  if (typeof expr !== 'string' || !expr) return true
  return evalExpression(expr, { record: row, rowIndex, ...row })
}

function reorderList(list: Row[], from: number, to: number): Row[] {
  if (from < 0 || to < 0 || from >= list.length || to >= list.length || from === to) return list
  const next = list.slice()
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

function moveInTree(rows: Row[], parentKey: string | null, from: number, to: number): Row[] {
  if (parentKey == null || parentKey === '') return reorderList(rows, from, to)
  return rows.map((row) => {
    const key = String(row[treeKeyField.value] ?? '')
    const kids = childRowsOf(row)
    if (key === parentKey) {
      return kids.length ? { ...row, [childrenField.value]: reorderList(kids, from, to) } : row
    }
    if (!kids.length) return row
    const nextKids = moveInTree(kids, parentKey, from, to)
    return nextKids === kids ? row : { ...row, [childrenField.value]: nextKids }
  })
}

function restoreOrder() {
  if (orderSnapshot) {
    localRows.value = orderSnapshot
    orderSnapshot = null
  }
  resetOrderBaseline()
}

async function saveOrder() {
  if (!movedRows.value.length) return
  const movedItems = movedRows.value.map((item) => item.data)
  const event = await dispatch('orderChange', { movedItems })
  if (event.prevented) return
  // 提交后当前顺序成为新基准；数据刷新由事件里的 reload 负责。
  localRows.value = cloneRowsTree(sourceRows.value)
  resetOrderBaseline()
}

/* ------------------------------------------------------------------ 快速编辑 */

const pristine = ref<Map<string, Row>>(new Map())
const quickEditResetVersion = ref(0)

function rowIdentity(node: Table2RowTreeNode): string {
  const key = node.data[treeKeyField.value]
  return key != null && key !== '' ? String(key) : node.path
}

const modifiedRows = computed<Table2RowTreeNode[]>(() => {
  if (!pristine.value.size) return []
  return allSourceNodes.value.filter((node) => pristine.value.has(rowIdentity(node)))
})

const saveImmediateColumns = computed(() =>
  leaves.value
    .filter((col) => {
      const qe = col.quickEdit
      if (!qe || typeof qe !== 'object') return false
      const immediate = (qe as Row).saveImmediately
      return immediate != null && immediate !== false
    })
    .map((col) => String(col.name || ''))
    .filter(Boolean),
)

const isModifiedColumnSaveImmediately = computed(() => {
  if (modifiedRows.value.length !== 1) return false
  const node = modifiedRows.value[0]
  const origin = pristine.value.get(rowIdentity(node))
  if (!origin) return false
  const diff = crudRowDiff(node.data, origin)
  return saveImmediateColumns.value.some((name) => Object.prototype.hasOwnProperty.call(diff, name))
})

/** 对齐 Amis Table2 renderHeading：只有配置 quickSaveApi（非整表 saveImmediately）才出修改栏；排序栏独立。 */
const headingMode = computed<'' | 'modified' | 'moved'>(() => {
  if (
    modifiedRows.value.length > 0 &&
    isEffectiveApi(props.schema.quickSaveApi as SchemaApi | undefined, {}) &&
    props.schema.saveImmediately !== true &&
    props.schema.hideQuickSaveBtn !== true &&
    !isModifiedColumnSaveImmediately.value
  ) {
    return 'modified'
  }
  if (movedRows.value.length > 0) return 'moved'
  return ''
})
const showHeading = computed(() => headingMode.value !== '')
const modifiedTip = computed(() =>
  t('Table.modified', {
    data: { modified: modifiedRows.value.length },
    fallback: '当前有 {{modified}} 条记录修改但没有提交，你可以：',
  }),
)
const movedTip = computed(() =>
  t('Table.moved', {
    data: { moved: movedRows.value.length },
    fallback: '当前有 {{moved}} 条记录修改了顺序但没有提交，你可以：',
  }),
)
const headingClass = computed(() => resolveClassName(props.schema.headingClassName, ctx.value))

function messageText(key: string, fallback = ''): string {
  const messages = props.schema.messages
  const raw =
    messages && typeof messages === 'object' && !Array.isArray(messages) ? (messages as Row)[key] : ''
  return (typeof raw === 'string' && raw ? filterTpl(raw, quickSaveBaseData()) : '') || fallback
}

function quickSaveBaseData(): PlainObject {
  return { ...ctx.value, items: sourceRows.value, rows: sourceRows.value }
}

async function reloadAfterQuickSave(target?: unknown, data: PlainObject = quickSaveBaseData()) {
  const raw = target == null || target === '' ? props.schema.reload : target
  if (raw == null || raw === '' || raw === false) return
  const resolved = filterTarget(String(raw), data)
  if (!resolved || resolved === 'none') return
  await scoped?.reload(resolved, data)
}

function replaceRowInTree(rows: Row[], identity: string, nextData: Row): Row[] {
  let changed = false
  const next = rows.map((row) => {
    const raw = row[treeKeyField.value]
    const id = raw != null && raw !== '' ? String(raw) : ''
    if (id === identity) {
      changed = true
      return nextData
    }
    const kids = childRowsOf(row)
    if (kids.length) {
      const nextKids = replaceRowInTree(kids, identity, nextData)
      if (nextKids !== kids) {
        changed = true
        return { ...row, [childrenField.value]: nextKids }
      }
    }
    return row
  })
  return changed ? next : rows
}

function patchRow(node: Table2RowTreeNode, nextData: Row) {
  const base = localRows.value ?? sourceRows.value
  const next = replaceRowInTree(base, rowIdentity(node), nextData)
  if (next !== base) localRows.value = next
}

async function changeRow(
  node: Table2RowTreeNode,
  field: string,
  value: unknown,
  opts: { asPristine?: boolean; silent?: boolean } = {},
) {
  if (!field) return
  const before = node.data
  const current = getByPath(before, field)
  if (current === value || (current == null && value == null)) return
  const after = setByPathCopy(before, field, value) as Row
  const identity = rowIdentity(node)
  const map = new Map(pristine.value)
  const kept = map.get(identity)
  if (opts.asPristine) {
    if (kept) map.set(identity, setByPathCopy(kept, field, value) as Row)
  } else if (!kept) {
    map.set(identity, before)
  }
  const origin = map.get(identity)
  if (origin && Object.keys(after).every((key) => after[key] === origin[key])) map.delete(identity)
  pristine.value = map
  patchRow(node, after)
  if (!opts.silent) {
    await dispatch('quickEdit', {
      ...after,
      item: after,
      index: node.index,
      indexPath: node.path,
      name: field,
      value,
    })
  }
}

async function saveImmediate(
  node: Table2RowTreeNode,
  origin: Row,
  saveImmediately: boolean | { api?: unknown },
): Promise<boolean> {
  const api = getQuickEditApi(saveImmediately, props.schema.quickSaveItemApi as SchemaApi | undefined)
  if (!isEffectiveApi(api, {})) {
    env.alert(
      t('Table2.runtime.quickSaveItemApiRequired', { fallback: 'Table2 quickSaveItemApi is required!' }),
    )
    return false
  }
  const item = node.data
  const modified = crudRowDiff(item, origin, [treeKeyField.value])
  const payload = crudQuickSaveItemData(quickSaveBaseData(), item, modified, origin)
  const silent = typeof api === 'object' && (api as Row).silent === true
  try {
    const result = await requestApi(
      api,
      { env, data: payload.request, reason: 'action' },
      { defaultMethod: 'post', autoAppend: true },
    )
    if (result.skipped) return false
    if (!result.ok) {
      throw new Error(
        resolveActionMessage('failed', result.payload as never, {
          api: api as never,
          data: quickSaveBaseData(),
          fallback: messageText('quickSaveFailed') || messageText('saveFailed'),
        }),
      )
    }
    notifyActionMessage(env, 'success', result.payload, {
      api: api as never,
      data: quickSaveBaseData(),
      silent,
      fallback: messageText('quickSaveSuccess') || messageText('saveSuccess'),
    })
    const identity = rowIdentity(node)
    const map = new Map(pristine.value)
    map.delete(identity)
    pristine.value = map
    await dispatch('quickSaveSubmitted', payload.request as Row)
    await reloadAfterQuickSave(undefined, payload.data)
    return true
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error || '')
    notifyActionMessage(env, 'failed', undefined, {
      silent,
      fallback:
        message ||
        messageText('quickSaveFailed') ||
        messageText('saveFailed') ||
        env.translate?.('saveFailed') ||
        t('Table2.runtime.saveFailed', { fallback: '保存失败' }),
    })
    if (typeof saveImmediately === 'object' && saveImmediately && (saveImmediately as Row).resetOnFailed === true) {
      discardQuickEdit()
    }
    return false
  }
}

async function onQuickEdit(
  node: Table2RowTreeNode,
  col: SchemaObject,
  values: Record<string, unknown>,
  saveImmediately?: boolean | { api?: unknown },
) {
  const entries = Object.entries(values || {})
  for (const [name, value] of entries) {
    if (!name) continue
    await changeRow(node, name, value, { asPristine: saveImmediately === true })
  }
  if (!entries.length) return
  const immediate = saveImmediately || (props.schema.saveImmediately === true ? true : undefined)
  if (!immediate) return
  if (typeof immediate === 'object' && immediate && (immediate as Row).api == null) return
  const fresh = allSourceNodes.value.find((item) => rowIdentity(item) === rowIdentity(node)) || node
  const origin = pristine.value.get(rowIdentity(fresh)) || node.data
  await saveImmediate(fresh, origin, immediate)
  void col
}

function onCellChange(node: Table2RowTreeNode, payload: { name: string; value: unknown; init?: boolean }) {
  return changeRow(node, payload.name, payload.value, { asPristine: !!payload.init, silent: !!payload.init })
}

function restoreModifiedRows() {
  const map = pristine.value
  if (!map.size) return
  let rows = localRows.value ?? sourceRows.value
  for (const [identity, origin] of map) {
    rows = replaceRowInTree(rows, identity, origin)
  }
  localRows.value = rows
}

function discardQuickEdit() {
  if (pristine.value.size) {
    restoreModifiedRows()
    pristine.value = new Map()
    quickEditResetVersion.value += 1
  }
  if (orderSnapshot || movedRows.value.length) restoreOrder()
}

async function submitQuickEdit(): Promise<boolean> {
  const nodes = modifiedRows.value
  if (!nodes.length) return false
  const api = props.schema.quickSaveApi as SchemaApi | undefined
  if (!isEffectiveApi(api, {})) {
    env.alert('Table2 quickSaveApi is required')
    return false
  }
  const rows = nodes.map((node) => node.data)
  const origins = nodes.map((node) => pristine.value.get(rowIdentity(node)) || node.data)
  const rowsDiff = rows.map((row, i) => crudRowDiff(row, origins[i], [treeKeyField.value]))
  const indexes = nodes.map((node) => node.path)
  const modifiedKeys = new Set(nodes.map((node) => String(node.data[treeKeyField.value] ?? '')))
  const unModifiedItems = sourceRows.value.filter((row) => !modifiedKeys.has(String(row[treeKeyField.value] ?? '')))
  const data = crudQuickSaveData(
    quickSaveBaseData(),
    rows,
    rowsDiff,
    indexes,
    origins,
    treeKeyField.value,
    unModifiedItems,
  )
  const silent = typeof api === 'object' && (api as Row).silent === true
  try {
    const result = await requestApi(api, { env, data, reason: 'action' }, { defaultMethod: 'post', autoAppend: true })
    if (result.skipped) return false
    if (!result.ok) {
      throw new Error(
        resolveActionMessage('failed', result.payload as never, {
          api: api as never,
          data: quickSaveBaseData(),
          fallback: messageText('quickSaveFailed') || messageText('saveFailed'),
        }),
      )
    }
    notifyActionMessage(env, 'success', result.payload, {
      api: api as never,
      data: quickSaveBaseData(),
      silent,
      fallback: messageText('quickSaveSuccess') || messageText('saveSuccess'),
    })
    pristine.value = new Map()
    localRows.value = cloneRowsTree(sourceRows.value)
    quickEditResetVersion.value += 1
    await dispatch('quickSaveSubmitted', data)
    await reloadAfterQuickSave(undefined, data)
    return true
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error || '')
    notifyActionMessage(env, 'failed', undefined, {
      silent,
      fallback:
        message ||
        messageText('quickSaveFailed') ||
        messageText('saveFailed') ||
        t('Table2.runtime.saveFailed', { fallback: '保存失败' }),
    })
    return false
  }
}

/* ------------------------------------------------------------------ 合并单元格 */

interface SpanInfo {
  rowSpan: number
  colSpan: number
}

function evalRowExpression(expr: string, row: Row, rowIndex: number): boolean {
  const context = rowExprContext(row, rowIndex)
  if (evalExpression(expr, context)) return true
  // Vamis 公式暂不支持可选链 `?.`；Amis 6.13 文档的 expand/select 示例用到，降级成 `.` 再试一次。
  if (expr.includes('?.')) return evalExpression(expr.replace(/\?\./g, '.'), context)
  return false
}

function rowExprContext(row: Row, rowIndex: number, extra: Row = {}): Row {
  const context: Row = { record: row, rowIndex, ...row, ...extra }
  context.data = context
  return context
}

function exprNumber(expr: unknown, data: Row): number {
  if (typeof expr !== 'string' || !expr) return 0
  const n = Number(filterTpl(expr, data))
  return Number.isFinite(n) ? n : 0
}

const mergeSpans = computed<Map<string, SpanInfo[]>>(() => {
  const map = new Map<string, SpanInfo[]>()
  if (expandableActive.value) return map
  if (tree.value.some((node) => node.children.length > 0)) return map
  const cols = leaves.value
  const hasExpr = cols.some(
    (col) =>
      (typeof col.rowSpanExpr === 'string' && col.rowSpanExpr) ||
      (typeof col.colSpanExpr === 'string' && col.colSpanExpr),
  )
  if (!hasExpr) return map
  const nodes = visibleNodes.value
  const rowCovered = new Map<string, number>()
  const colCovered = new Map<string, number>()
  nodes.forEach((node, r) => {
    const spans: SpanInfo[] = cols.map(() => ({ rowSpan: 1, colSpan: 1 }))
    for (let c = 0; c < cols.length; c++) {
      const col = cols[c]
      const key = `${r}:${c}`
      const remainingRow = rowCovered.get(key)
      if (remainingRow != null) {
        spans[c] = { rowSpan: 0, colSpan: 1 }
        if (remainingRow <= 1) rowCovered.delete(key)
        else rowCovered.set(key, remainingRow - 1)
        continue
      }
      const remainingCol = colCovered.get(key)
      if (remainingCol != null) {
        spans[c] = { rowSpan: 1, colSpan: 0 }
        if (remainingCol <= 1) colCovered.delete(key)
        else colCovered.set(key, remainingCol - 1)
        continue
      }
      const grouped = Array.isArray(col.children) && col.children.length > 0
      let rowSpan = 1
      let colSpan = 1
      if (!grouped) {
        const base = rowExprContext(node.data, node.index, { colIndex: c })
        const rs = exprNumber(col.rowSpanExpr, base)
        if (rs > 0) {
          rowSpan = rs
          for (let k = 1; k < rs; k++) rowCovered.set(`${r + k}:${c}`, k)
        }
        const cs = exprNumber(col.colSpanExpr, base)
        if (cs > 0) {
          colSpan = cs
          for (let k = 1; k < cs; k++) colCovered.set(`${r}:${c + k}`, k)
        }
      }
      spans[c] = { rowSpan, colSpan }
    }
    map.set(node.path, spans)
  })
  return map
})

function spanOf(node: Table2RowTreeNode, ci: number): SpanInfo {
  const spans = mergeSpans.value.get(node.path)
  return spans?.[ci] || { rowSpan: 1, colSpan: 1 }
}

/* ------------------------------------------------------------------ 单元格 class / 行事件 / 悬浮操作 */

function colAlignClass(col: Row): string {
  if (col.align === 'center') return 'text-center'
  const actual = textAlignForDirection(col.align, env.direction)
  if (actual === 'right') return 'text-right'
  if (actual === 'left') return 'text-left'
  return ''
}

function colVAlignClass(col: Row): string {
  if (col.vAlign === 'top') return 'align-top'
  if (col.vAlign === 'bottom') return 'align-bottom'
  return 'align-middle'
}

function dataCellClass(node: Table2RowTreeNode, col: Row, ci: number): Array<string | Record<string, boolean>> {
  const sticky = stickyAt(dataStart.value + ci)
  const classes: Array<string | Record<string, boolean>> = [
    'vamis-table2-cell',
    colAlignClass(col),
    colVAlignClass(col),
    sticky.className,
  ]
  return classes
}

function cellInnerClass(node: Table2RowTreeNode, col: Row): Array<string | Record<string, boolean>> {
  const scopeData = { ...node.data, index: node.index, rowIndex: node.index }
  const classes: Array<string | Record<string, boolean>> = ['vamis-table2-cell-inner']
  if (typeof col.className === 'string' && col.className) classes.push(col.className)
  if (typeof col.classNameExpr === 'string' && col.classNameExpr) {
    const extra = resolveClassName(col.classNameExpr, scopeData)
    if (extra) classes.push(extra)
  }
  if (col.textOverflow === 'ellipsis') classes.push('vamis-table__ellipsis')
  return classes
}

function dataCellStyle(ci: number): CSSProperties | undefined {
  return stickyAt(dataStart.value + ci).style
}

function isTreePrimaryCell(ci: number, node: Table2RowTreeNode): boolean {
  if (expandableActive.value || ci !== 0) return false
  return node.depth > 1 || node.children.length > 0
}

function treeIndentStyle(node: Table2RowTreeNode): CSSProperties | undefined {
  if (expandableActive.value || node.depth <= 1) return undefined
  return { width: `${indentSize.value * (node.depth - 1)}px` }
}

const hoverRow = ref<{ node: Table2RowTreeNode; top: number; height: number } | null>(null)

function rowScope(node: Table2RowTreeNode): Row {
  return { ...ctx.value, index: node.index, ...node.data }
}

function rowPayload(node: Table2RowTreeNode): Row {
  return { item: node.data, index: node.index }
}

function isControlClick(event: Event): boolean {
  const target = event.target as HTMLElement | null
  if (!target) return false
  return !!target.closest(
    'input, textarea, select, button, a, [data-role="form-item"], label[data-role="checkbox"], label[data-role="switch"], [data-vamis-action], [data-slot="checkbox"], [role="checkbox"], [role="radio"], .vamis-field--quick-editable, .vamis-table__item-actions-wrap',
  )
}

async function onRowClick(node: Table2RowTreeNode, event: MouseEvent) {
  const rowEvent = await dispatch('rowClick', rowPayload(node), event)
  if (rowEvent.prevented) return
  if (isControlClick(event)) return
  if (rowClickSelect.value && selectable.value) {
    const key = node.data[selectionKeyField.value]
    const checked = !(key != null && selectedKeys.value.includes(key as string | number))
    toggleRowByNode(node, checked)
  }
}

async function onRowDbClick(node: Table2RowTreeNode, event: MouseEvent) {
  await dispatch('rowDbClick', rowPayload(node), event)
}

function updateHover(node: Table2RowTreeNode, event: MouseEvent) {
  if (!itemActions.value.length) return
  const tr = (event.currentTarget as HTMLElement | null)?.closest('tr')
  const box = contentEl.value
  if (!tr || !box) return
  const rect = tr.getBoundingClientRect()
  const frame = box.getBoundingClientRect()
  hoverRow.value = {
    node,
    top: round2(rect.top - frame.top + box.scrollTop),
    height: round2(rect.height),
  }
}

async function onRowEnter(node: Table2RowTreeNode, event: MouseEvent) {
  updateHover(node, event)
  await dispatch('rowMouseEnter', rowPayload(node), event)
}

async function onRowLeave(node: Table2RowTreeNode, event: MouseEvent) {
  await dispatch('rowMouseLeave', rowPayload(node), event)
}

function clearHover() {
  hoverRow.value = null
}

function rowClasses(node: Table2RowTreeNode): Array<string | Record<string, boolean>> {
  const extra = table2RowClassName(props.schema, node.data, node.index)
  const disabled = rowDisabled(node.data, node.index)
  return [
    'vamis-table2-row',
    'vamis-table__tr',
    `vamis-table2-row-level-${Math.max(0, node.depth - 1)}`,
    extra,
    {
      'is-disabled': disabled,
      'is-row-disabled': disabled,
    },
  ]
}

function rowAttributes(node: Table2RowTreeNode): Record<string, string> {
  return {
    'data-row-key': String(node.key),
    'data-row-parent': node.parent ? String(node.parent.key) : '',
    'data-row-draggable': String(rowDraggableExpr(node.data, node.index)),
    'data-index': node.path,
  }
}

/* ------------------------------------------------------------------ 总结栏 */

type SummaryCell = TableSummaryCell & { rawSchema?: SchemaObject }

const visibleFlags = computed<boolean[]>(() => leaves.value.map(() => true))

function buildSummaryRows(items: unknown): SummaryCell[][] {
  const rows = tableSummaryRows(items)
  if (!rows.length) return []
  const out: SummaryCell[][] = []
  for (const rawRow of rows) {
    const cells: SummaryCell[] = []
    for (const rawItem of rawRow) {
      if (!rawItem || typeof rawItem !== 'object') continue
      const rec = rawItem as Row
      const span = Number(rec.colSpan)
      const cell = {
        ...rec,
        colSpan: Number.isFinite(span) && span > 1 ? span : 1,
      } as SummaryCell
      const { colSpan: _c, fixed: _f, cellClassName: _cn, ...rest } = cell as Row
      cell.rawSchema = rest as SchemaObject
      cells.push(cell)
    }
    if (!cells.length) continue
    // 对齐 Amis SummaryRow：首个总结格吸收左侧内置列（拖拽 / 勾选 / 左展开），末格吸收右侧展开列。
    if (builtinsLeft.value.length) cells[0].colSpan = (Number(cells[0].colSpan) || 1) + builtinsLeft.value.length
    if (builtinsRight.value.length) {
      const last = cells[cells.length - 1]
      last.colSpan = (Number(last.colSpan) || 1) + builtinsRight.value.length
    }
    out.push(cells)
  }
  return out
}

const headSummaryRows = computed<SummaryCell[][]>(() => buildSummaryRows(props.schema.headSummary))
const footSummaryRows = computed<SummaryCell[][]>(() => buildSummaryRows(props.schema.footSummary))
// Amis sticky（无 scrollY）时 renderBody 不画 headSummary；对齐这一分支。
const renderHeadSummaryRows = computed(() => (!hasScrollY.value && props.schema.sticky === true ? [] : headSummaryRows.value))

function summaryCellFixed(cell: SummaryCell): FixedSide {
  return cell.fixed === 'left' || cell.fixed === true ? 'left' : cell.fixed === 'right' ? 'right' : ''
}

function summaryCellStart(cells: SummaryCell[], index: number): number {
  let cursor = 0
  for (let i = 0; i < index; i++) cursor += Number(cells[i].colSpan) || 1
  return cursor
}

function summarySticky(cell: SummaryCell, index: number, cells: SummaryCell[]): { className: string; style?: CSSProperties } {
  const fixed = summaryCellFixed(cell)
  if (!fixed) return { className: '' }
  if (fixed === 'left') {
    let left = 0
    for (let i = 0; i < index; i++) {
      if (summaryCellFixed(cells[i]) === 'left') left += colPx.value[summaryCellStart(cells, i)] || 0
    }
    const last = !cells.slice(index + 1).some((item) => summaryCellFixed(item) === 'left')
    return {
      className: `is-sticky is-sticky-left${last ? ' is-sticky-last-left' : ''}`,
      style: { insetInlineStart: `${round2(left)}px` },
    }
  }
  let right = 0
  for (let i = cells.length - 1; i > index; i--) {
    if (summaryCellFixed(cells[i]) === 'right') right += colPx.value[summaryCellStart(cells, i)] || 0
  }
  const first = !cells.slice(0, index).some((item) => summaryCellFixed(item) === 'right')
  return {
    className: `is-sticky is-sticky-right${first ? ' is-sticky-first-right' : ''}`,
    style: { insetInlineEnd: `${round2(right)}px` },
  }
}

function summaryCellClasses(cell: SummaryCell, index: number, cells: SummaryCell[]): Array<string | Record<string, boolean>> {
  const classes: Array<string | Record<string, boolean>> = [
    'vamis-table2-cell',
    typeof cell.cellClassName === 'string' ? cell.cellClassName : '',
  ]
  const sticky = summarySticky(cell, index, cells)
  if (sticky.className) classes.push(...sticky.className.split(' ').filter(Boolean))
  return classes
}

function summaryCellStyle(cell: SummaryCell, index: number, cells: SummaryCell[]): CSSProperties | undefined {
  return summarySticky(cell, index, cells).style
}

function summarySchema(cell: SummaryCell): SchemaObject {
  const schema = (cell.rawSchema || { type: 'tpl', tpl: '' }) as Row
  if (schema.type === 'text') {
    const { type: _type, text, ...rest } = schema
    return { ...rest, type: 'tpl', tpl: text == null ? '' : String(text) } as SchemaObject
  }
  return schema as SchemaObject
}

function headSummaryRowStyle(si: number): CSSProperties | undefined {
  if (!stickyHeader.value) return undefined
  return { top: `${round2(headSummaryTops.value[si] ?? theadHeight.value)}px` }
}

function builtinLogicalIndex(b: BuiltinColumn): number {
  const leftIndex = builtinsLeft.value.indexOf(b)
  if (leftIndex >= 0) return leftIndex
  return dataStart.value + leaves.value.length + builtinsRight.value.indexOf(b)
}

function builtinSticky(b: BuiltinColumn): { className: string; style?: CSSProperties } {
  return stickyAt(builtinLogicalIndex(b))
}

function builtinCellSticky(b: BuiltinColumn): string {
  return builtinSticky(b).className
}

function builtinCellStickyStyle(b: BuiltinColumn): CSSProperties | undefined {
  return builtinSticky(b).style
}

function builtinHeadClass(item: RenderHeadCell): Array<string | Record<string, boolean>> {
  if (!item.builtin) return []
  return [
    {
      'vamis-table2-drag-cell': item.builtin.kind === 'drag',
      'vamis-table2-check-cell': item.builtin.kind === 'check',
      'vamis-table2-expand-head-cell': item.builtin.kind.startsWith('expand'),
    },
    builtinCellSticky(item.builtin),
  ]
}

function builtinBodyStickyClass(b: BuiltinColumn): string {
  return builtinSticky(b).className
}

function headerRowSpan(item: RenderHeadCell): number | undefined {
  if (item.builtin) {
    // Amis Head：展开列 th 的 rowSpan 写的是顶层列数（amis-ui 原样落属性），勾选列 / 拖拽列才是表头行数。
    const n = item.builtin.kind.startsWith('expand') ? rawTopColumns.value.length : renderHeadRows.value.length
    return n > 1 ? n : undefined
  }
  const n = item.data?.rowSpan ?? 1
  return n > 1 ? n : undefined
}

function headerColSpan(item: RenderHeadCell): number | undefined {
  const n = item.data?.colSpan ?? 1
  return n > 1 ? n : undefined
}

function dataHeadClasses(item: RenderHeadCell, ri: number): Array<string | Record<string, boolean>> {
  const col = item.data?.column || {}
  return [
    'vamis-table2-cell',
    'vamis-table2-head-cell',
    ...headCellStickyClasses(item, ri),
    { 'vamis-table2-cell-last': headCellIsLast(item), 'vamis-table2-group-head-cell': !!item.data && !item.data.leaf },
  ]
}

function rowHasFixedCheck(): boolean {
  return builtinsLeft.value.some((b) => b.fixed === 'left')
}

function isTrailingExpanded(node: Table2RowTreeNode): boolean {
  return expandableActive.value && rowExpanded(node)
}

function builtinHeaderClasses(item: RenderHeadCell, ri: number): Array<string | Record<string, boolean>> {
  return [
    'vamis-table2-cell',
    'vamis-table2-head-cell',
    ...headCellStickyClasses(item, ri),
    ...builtinHeadClass(item),
  ]
}

/* ------------------------------------------------------------------ 组件 API / 动作 */

function selectByAction(args: Row) {
  const keys: Array<string | number> = []
  const expr = args?.selected || args?.selectedRowKeysExpr
  if (typeof expr === 'string' && expr) {
    sourceRows.value.forEach((row, rowIndex) => {
      if (evalRowExpression(expr, row, rowIndex)) {
        const raw = row[selectionKeyField.value]
        if (raw != null && raw !== '') keys.push(raw as string | number)
      }
    })
  } else if (Array.isArray(args?.selectedRowKeys)) {
    for (const key of args.selectedRowKeys) if (key != null && key !== '') keys.push(key as string | number)
  }
  applySelection(keys)
}

function expandByAction(args: Row) {
  if (!props.schema.expandable) return
  if (args?.value != null && args.value !== '') {
    const keyField = table2ExpandableKeyField(props.schema)
    const node = allSourceNodes.value.find((item) => String(item.data[keyField]) === String(args.value))
    if (node && rowExpandable(node)) setRowExpanded(node, !rowExpanded(node))
    return
  }
  if (typeof args?.expandedRowsExpr === 'string' && args.expandedRowsExpr) {
    const next = new Set(expandedKeys.value)
    for (const node of tree.value) {
      if (!rowExpandable(node)) continue
      if (!evalRowExpression(args.expandedRowsExpr, node.data, node.index)) continue
      if (rowExpanded(node)) next.delete(expandKeyOf(node))
      else next.add(expandKeyOf(node))
    }
    expandedKeys.value = next
  }
}

const tableApi = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  type: 'table2',
  setData(values: unknown, replace?: boolean, index?: unknown, condition?: unknown) {
    const rows = sourceRows.value.slice()
    const nextRows = (list: Row[]): Row[] => list.map((row) => ({ ...row }))
    if (index !== undefined && index !== null && index !== '') {
      const list = rows.slice()
      String(index)
        .split(',')
        .forEach((part) => {
          const at = Number(part)
          if (Number.isFinite(at) && at >= 0 && at < list.length && values && typeof values === 'object' && !Array.isArray(values)) {
            list[at] = replace ? ({ ...(values as Row) } as Row) : ({ ...list[at], ...(values as Row) } as Row)
          }
        })
      localRows.value = nextRows(list)
      pristine.value = new Map()
      return
    }
    if (condition !== undefined && condition !== null && condition !== '') {
      const list = rows.map((row, rowIndex) => {
        const hit =
          typeof condition === 'string'
            ? evalRowExpression(condition, row, rowIndex)
            : typeof condition === 'object' && condition
              ? evalExpression(String((condition as Row).expression || ''), rowExprContext(row, rowIndex))
              : false
        if (!hit || !values || typeof values !== 'object' || Array.isArray(values)) return row
        return replace ? ({ ...(values as Row) } as Row) : ({ ...row, ...(values as Row) } as Row)
      })
      localRows.value = nextRows(list)
      pristine.value = new Map()
      return
    }
    if (Array.isArray(values)) {
      localRows.value = nextRows(values as Row[])
      pristine.value = new Map()
      return
    }
    if (values && typeof values === 'object') {
      const rec = values as Row
      const list = Array.isArray(rec.items) ? rec.items : Array.isArray(rec.rows) ? rec.rows : null
      if (list) {
        localRows.value = nextRows(list as Row[])
        pristine.value = new Map()
      }
    }
  },
  getData() {
    const items = sourceRows.value.map((row) => row)
    const picked = rowsForKeys(selectedKeys.value)
    const pickedKeys = new Set(selectedKeys.value)
    const unselected = flattenAll(sourceRows.value).filter(
      (row) => !pickedKeys.has(row[selectionKeyField.value] as string | number),
    )
    return {
      ...ctx.value,
      items,
      rows: items,
      total: totalCount.value,
      selectedItems: picked,
      unSelectedItems: unselected,
    }
  },
  async doAction(action: { actionType?: string; args?: unknown }, actionData?: Row) {
    const type = action?.actionType
    const rawArgs = action?.args
    const base = { ...ctx.value, ...(actionData || {}) }
    const args =
      rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
        ? (dataMapping(rawArgs, base) as Row)
        : {}
    if (type === 'selectAll') toggleAll(true)
    else if (type === 'clearAll') applySelection([])
    else if (type === 'select') selectByAction(args)
    else if (type === 'expand') expandByAction(args)
    else if (type === 'initDrag') resetOrderBaseline()
    else if (type === 'submitQuickEdit') await submitQuickEdit()
  },
}
scoped?.register(tableApi as never)

/* ------------------------------------------------------------------ 生命周期 / class */

const wrapClass = computed(() => [
  'vamis-table2',
  'vamis-table-wrap',
  `is-${size.value}`,
  {
    'is-bordered': bordered.value,
    'is-scroll-x': hasScrollX.value,
    'is-scroll-y': hasScrollY.value,
    'is-unsaved': showHeading.value,
    'is-sticky-head': stickyHeader.value,
    'is-width-locked': widthLocked.value,
    'is-mobile': env.mobileUI === true,
  },
])

const tableClass = computed(() => ({
  'is-scrolled-left': scrollState.value.left,
  'is-scrolled-right': scrollState.value.right,
}))

watch(
  [() => perPage.value, () => propRows.value],
  () => {
    page.value = 1
  },
)

watch(
  () => [viewRows.value.length, perPage.value] as const,
  () => {
    if (page.value > pageCount.value) page.value = pageCount.value || 1
  },
)

watch(
  () => initialExpandSig.value,
  () => {
    // watcher 本身在 initialExpandSig 上（保持顺序）
  },
)

watch(
  () => [dragMode.value, expandableActive.value, visibleNodes.value.length] as const,
  () => {
    void nextTick(() => {
      startSortable()
      measure()
    })
  },
  { flush: 'post' },
)

watch(
  propRows,
  (next, prev) => {
    if (prev !== undefined && next !== prev) {
      // 新数据到达：对齐 Amis syncRows/initRows，清空本地编辑与拖拽快照。
      localRows.value = null
      pristine.value = new Map()
    }
    resetOrderBaseline()
    void nextTick(measure)
  },
  { immediate: true },
)

watch(
  () => [leaves.value.length, columnsModel.value.maxDepth, showHeader.value, showHeading.value] as const,
  () => {
    widthLocked.value = false
    measuredWidths.value = null
    void nextTick(measure)
  },
  { flush: 'post' },
)

watch(
  () => [propRows.value, leaves.value.map((col) => col.name || col.title || '').join('|')] as const,
  () => {
    if (hasScrollY.value) {
      widthLocked.value = false
      measuredWidths.value = null
      void nextTick(measure)
    }
  },
)

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  const el = contentEl.value
  el?.addEventListener('scroll', onContentScroll, { passive: true })
  if (typeof document !== 'undefined') document.addEventListener('scroll', onAnyScroll, { capture: true, passive: true })
  window.addEventListener('resize', onWindowResize)
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => measure())
    if (tableEl.value) resizeObserver.observe(tableEl.value)
    if (theadEl.value) resizeObserver.observe(theadEl.value)
  }
  void nextTick(() => {
    measure()
    startSortable()
  })
})

onBeforeUnmount(() => {
  onColResizeUp()
  destroySortable()
  resizeObserver?.disconnect()
  contentEl.value?.removeEventListener('scroll', onContentScroll)
  if (typeof document !== 'undefined') document.removeEventListener('scroll', onAnyScroll, true)
  window.removeEventListener('resize', onWindowResize)
  scoped?.unregister(tableApi as never)
})
</script>

<template>
  <div :class="wrapClass">
    <div v-if="toolbarVisible" class="vamis-table2-toolbar">
      <SchemaRenderer
        v-for="(action, ai) in actionList"
        :key="'action-' + ai"
        :schema="{ type: 'button', ...action }"
      />
      <ColumnToggler v-if="showToggler" :schema="togglerSchema" runtime-prefix="Table2" />
    </div>

    <div v-if="showHeading" class="vamis-table2-heading vamis-table__heading" :class="headingClass">
      <span v-if="headingMode === 'modified'">
        {{ modifiedTip }}
        <Button type="button" size="xs" variant="success" class="m-l-sm" @click="submitQuickEdit">
          <VamisTableIcon name="check" />{{ t('Form.submit', { fallback: '提交' }) }}
        </Button>
        <Button type="button" size="xs" variant="destructive" class="m-l-sm" @click="discardQuickEdit">
          <VamisTableIcon name="close" />{{ t('Table.discard', { fallback: '放弃' }) }}
        </Button>
      </span>
      <span v-else>
        {{ movedTip }}
        <Button type="button" size="xs" variant="success" class="m-l-sm" @click="saveOrder">
          <VamisTableIcon name="check" />{{ t('Form.submit', { fallback: '提交' }) }}
        </Button>
        <Button type="button" size="xs" variant="destructive" class="m-l-sm" @click="discardQuickEdit">
          <VamisTableIcon name="close" />{{ t('Table.discard', { fallback: '放弃' }) }}
        </Button>
      </span>
    </div>

    <div v-if="titlePresent" class="vamis-table2-title">
      <SchemaRenderer v-if="titleNode" :schema="titleNode" />
      <template v-else>{{ titleText }}</template>
    </div>

    <div
      ref="contentEl"
      class="vamis-table2-content"
      :class="{ 'is-scroll-y': hasScrollY, 'is-scroll-x': hasScrollX }"
      :style="contentStyle"
      @mouseleave="clearHover"
      @scroll="onContentScroll"
    >
      <div
        v-if="hoverRow && itemActionsList.length"
        class="vamis-table__item-actions-wrap"
        :style="{ top: hoverRow.top + 'px', height: hoverRow.height + 'px' }"
      >
        <div class="vamis-table__item-actions">
          <SchemaRenderer
            v-for="(action, ai) in itemActionsList"
            :key="ai"
            :schema="action"
            :extra-data="rowScope(hoverRow.node)"
          />
        </div>
      </div>

      <table ref="tableEl" data-slot="table" class="vamis-table2-table" :class="tableClass" :style="tableStyle">
        <colgroup>
          <col v-for="(b, bi) in builtinsLeft" :key="'col-l-' + bi" :data-logical="bi" :style="colStyleForBuiltin(b, bi)" />
          <col v-for="(col, ci) in leaves" :key="'col-' + ci + '-' + colKey(col, ci)" :data-logical="dataStart + ci" :style="colStyleForLeaf(col, ci, dataStart + ci)" />
          <col v-for="(b, bi) in builtinsRight" :key="'col-r-' + bi" :data-logical="dataStart + leaves.length + bi" :style="colStyleForBuiltin(b, dataStart + leaves.length + bi)" />
        </colgroup>

        <thead
          v-if="showHeader && renderHeadRows.length"
          ref="theadEl"
          data-slot="table-header"
          class="vamis-table2-thead"
        >
          <tr v-for="(row, ri) in renderHeadRows" :key="ri" data-slot="table-row" class="vamis-table2-head-row">
            <template v-for="item in row" :key="item.key">
              <th
                v-if="item.builtin"
                data-slot="table-head"
                :rowspan="headerRowSpan(item)"
                :class="builtinHeaderClasses(item, ri)"
                :style="headCellStickyStyle(item, ri)"
              >
                <template v-if="item.builtin.kind === 'check' && !isRadio">
                  <span class="vamis-table2-check-wrap">
                    <Checkbox
                      :model-value="headerCheckboxState"
                      @update:model-value="(v) => v !== 'indeterminate' && toggleAll(v === true)"
                    />
                  </span>
                  <div v-if="selections.length" class="vamis-table2-selection">
                    <button
                      type="button"
                      class="vamis-table2-selection-btn"
                      :aria-expanded="selectionMenuOpen"
                      :aria-label="t('Table2.runtime.selectionMenu', { fallback: '选择菜单' })"
                      @click.stop="toggleSelectionMenu"
                      @mousedown.stop
                    >
                      <VamisCaret variant="dropdown" :open="selectionMenuOpen" />
                    </button>
                    <VamisOverlay
                      :show="selectionMenuOpen"
                      :target="selectionMenuTrigger"
                      :container="popContainer"
                      :gap="4"
                      layer-class="vamis-overlay--popover"
                      @outside="closeSelectionMenu"
                    >
                      <ul class="vamis-dropdown-menu vamis-table2-selection-menu" @click.stop>
                        <li
                          v-for="option in selections"
                          :key="option.key"
                          class="vamis-dropdown-item"
                          @click="applyMenu(option.key)"
                        >
                          {{ option.text }}
                        </li>
                      </ul>
                    </VamisOverlay>
                  </div>
                </template>
                <template v-else-if="item.builtin.kind === 'drag'">
                  <VamisTableIcon name="drag" />
                </template>
              </th>
              <th
                v-else-if="item.data"
                data-slot="table-head"
                :rowspan="headerRowSpan(item)"
                :colspan="headerColSpan(item)"
                :data-col="item.data.leaf ? item.data.leafIndex : undefined"
                :data-depth="item.data.depth || undefined"
                :class="dataHeadClasses(item, ri)"
                :style="headCellStickyStyle(item, ri)"
              >
                <div
                  class="vamis-table2-head-cell-wrapper"
                  :class="[
                    item.data.leaf ? item.data.column.className : '',
                    item.data.leaf ? item.data.column.titleClassName : '',
                  ]"
                  :style="{ justifyContent: headerJustify(item.data.column) }"
                >
                  <div
                    class="vamis-table2-head-cell-title"
                    :class="[
                      item.data.column.headerAlign || item.data.column.align ? 'flex-1' : '',
                      headerAlignClass(item.data.column),
                    ]"
                  >
                    <SchemaRenderer v-if="colTitleSchema(item.data.column)" :schema="colTitleSchema(item.data.column)!" />
                    <template v-else>{{ colTitle(item.data.column) }}</template>
                  </div>
                  <SchemaRenderer
                    v-if="remarkSchemaOf(item.data.column)"
                    :schema="remarkSchemaOf(item.data.column)!"
                  />
                  <template v-if="item.data.leaf">
                    <TableHeadSearch
                      v-if="item.data.column.searchable && item.data.column.name"
                      :column="searchColumn(item.data.column)"
                      :values="searchValues"
                      :container="popContainer"
                      :search="(values) => searchBy(item.data!.column, values)"
                      :reset="resetSearch"
                      runtime-prefix="Table2"
                    />
                    <span
                      v-if="canSort(item.data.column)"
                      class="vamis-table__sort-btn"
                      role="button"
                      :aria-label="
                        t('Table2.runtime.sortColumn', {
                          data: { col: colTitle(item.data.column) },
                          fallback: `排序${colTitle(item.data.column)}`,
                        })
                      "
                      @click.stop="sortBy(item.data.column)"
                    >
                      <i
                        class="vamis-table__sort-icon is-down"
                        :class="{ 'is-active': sortDir(item.data.column) === 'desc' }"
                      >
                        <VamisTableIcon name="sort-desc" />
                      </i>
                      <i
                        class="vamis-table__sort-icon is-up"
                        :class="{ 'is-active': sortDir(item.data.column) === 'asc' }"
                      >
                        <VamisTableIcon name="sort-asc" />
                      </i>
                      <i
                        class="vamis-table__sort-icon is-default"
                        :class="{ 'is-active': !sortDir(item.data.column) }"
                      >
                        <VamisTableIcon name="sort-default" />
                      </i>
                    </span>
                    <TableHeadFilter
                      v-if="filterOptionsOf(item.data.column).length"
                      :column="filterColumn(item.data.column)"
                      :options="filterOptionsOf(item.data.column)"
                      :value="filterValues[String(item.data.column.name || '')]"
                      :container="popContainer"
                      runtime-prefix="Table2"
                      @change="(value) => filterBy(item.data!.column, value)"
                    />
                    <div
                      v-if="table2ColumnResizable(item.data.column, schema)"
                      class="vamis-table__col-resizer"
                      :class="{
                        'is-resizing': resizingKey === colKey(item.data.column, item.data.leafIndex),
                        'is-last': item.data.leafIndex === leaves.length - 1,
                      }"
                      @mousedown="onColResizeDown(item.data.column, item.data.leafIndex, $event)"
                      @click.stop
                    />
                  </template>
                </div>
              </th>
            </template>
          </tr>
        </thead>

        <tbody ref="tbodyEl" data-slot="table-body" class="vamis-table2-tbody">
          <tr
            v-for="(cells, si) in renderHeadSummaryRows"
            :key="'head-summary-' + si"
            data-slot="table-row"
            class="vamis-table2-row vamis-table2-summary-row vamis-table2-head-summary-row"
            :class="{ 'vamis-table2-sticky-summary': stickyHeader }"
            :style="headSummaryRowStyle(si)"
          >
            <td
              v-for="(cell, ci) in cells"
              :key="ci"
              data-slot="table-cell"
              :colspan="Number(cell.colSpan) > 1 ? Number(cell.colSpan) : undefined"
              :class="summaryCellClasses(cell, ci, cells)"
              :style="summaryCellStyle(cell, ci, cells)"
            >
              <SchemaRenderer :schema="summarySchema(cell)" />
            </td>
          </tr>

          <tr
            v-if="!visibleNodes.length && !loadingVisible"
            data-slot="table-row"
            class="vamis-table2-row vamis-table2-empty-row vamis-table__placeholder"
          >
            <td
              data-slot="table-cell"
              :colspan="totalCols || 1"
              class="vamis-table2-cell vamis-table2-empty"
            >
              <SchemaRenderer v-if="placeholderNode" :schema="placeholderNode" />
              <template v-else>{{ placeholderText }}</template>
            </td>
          </tr>

          <template v-for="node in visibleNodes" :key="node.path + ':' + node.key">
            <tr
              data-slot="table-row"
              :class="rowClasses(node)"
              v-bind="rowAttributes(node)"
              @click="onRowClick(node, $event)"
              @dblclick="onRowDbClick(node, $event)"
              @mouseenter="onRowEnter(node, $event)"
              @mouseleave="onRowLeave(node, $event)"
            >
              <template v-for="b in builtinsLeft" :key="'left-' + b.kind">
                <td
                  v-if="b.kind === 'drag'"
                  data-slot="table-cell"
                  class="vamis-table2-cell vamis-table2-drag-cell"
                  :class="builtinBodyStickyClass(b)"
                  :style="builtinCellStickyStyle(b)"
                >
                  <VamisTableIcon name="drag-bar" />
                </td>
                <td
                  v-else-if="b.kind === 'check'"
                  data-slot="table-cell"
                  class="vamis-table2-cell vamis-table2-check-cell"
                  :class="builtinBodyStickyClass(b)"
                  :style="builtinCellStickyStyle(b)"
                  @click.stop
                >
                  <span class="vamis-table2-check-wrap">
                    <button
                      v-if="isRadio"
                      type="button"
                      class="vamis-radio-dot vamis-table2-radio"
                      role="radio"
                      :aria-checked="rowSelected(node.data)"
                      :disabled="rowDisabled(node.data, node.index)"
                      @click.stop="toggleRowByNode(node, true)"
                    />
                    <Checkbox
                      v-else
                      :model-value="rowPartial(node) ? 'indeterminate' : rowSelected(node.data)"
                      :disabled="rowDisabled(node.data, node.index)"
                      @update:model-value="(v) => onRowCheckChange(node, v)"
                      @click.stop
                    />
                  </span>
                </td>
                <td
                  v-else-if="b.kind === 'expand-left'"
                  data-slot="table-cell"
                  class="vamis-table2-cell vamis-table2-expand-cell"
                  :class="[builtinBodyStickyClass(b), { 'is-expanded': rowExpanded(node) }]"
                  :style="builtinCellStickyStyle(b)"
                  @click.stop
                >
                  <a
                    v-if="rowExpandable(node)"
                    class="vamis-table__expand-btn"
                    :class="{ 'is-active': rowExpanded(node) }"
                    role="button"
                    :aria-expanded="rowExpanded(node)"
                    @click.stop="toggleRowExpanded(node)"
                  >
                    <VamisCaret variant="tree" />
                  </a>
                </td>
              </template>

              <template v-for="(col, ci) in leaves" :key="'data-' + ci + '-' + colKey(col, ci)">
                <td
                  v-if="spanOf(node, ci).rowSpan !== 0 && spanOf(node, ci).colSpan !== 0"
                  data-slot="table-cell"
                  :data-col="ci"
                  :rowspan="spanOf(node, ci).rowSpan > 1 ? spanOf(node, ci).rowSpan : undefined"
                  :colspan="spanOf(node, ci).colSpan > 1 ? spanOf(node, ci).colSpan : undefined"
                  :class="dataCellClass(node, col, ci)"
                  :style="dataCellStyle(ci)"
                >
                  <div
                    class="vamis-table2-cell-wrapper"
                    :class="{
                      'vamis-table2-cell-wrapper-prefix': isTreePrimaryCell(ci, node),
                      ['vamis-table2-cell-height-' + lineHeight]: !!lineHeight,
                    }"
                  >
                    <template v-if="isTreePrimaryCell(ci, node)">
                      <span
                        v-if="node.depth > 1"
                        class="vamis-table2-row-indent"
                        :class="`indent-level-${node.depth - 1}`"
                        :style="treeIndentStyle(node)"
                      />
                      <a
                        v-if="node.children.length"
                        class="vamis-table__expand-btn"
                        :class="{ 'is-active': rowExpanded(node) }"
                        role="button"
                        :aria-expanded="rowExpanded(node)"
                        @click.stop="toggleRowExpanded(node)"
                      >
                        <VamisCaret variant="tree" />
                      </a>
                    </template>
                    <BadgeHost
                      v-if="ci === 0 && schema.showBadge && itemBadge"
                      :schema="itemBadge!"
                      :data="node.data"
                    />
                    <div :class="cellInnerClass(node, col)">
                      <TableCellBody
                        :column="col"
                        :row="node.data"
                        :ctx="ctx"
                        :index="node.index"
                        :quick-edit-reset-version="quickEditResetVersion"
                        @quick-edit="(values, immediate) => onQuickEdit(node, col, values, immediate)"
                        @change="(payload) => onCellChange(node, payload)"
                      />
                    </div>
                  </div>
                </td>
              </template>

              <template v-for="b in builtinsRight" :key="'right-' + b.kind">
                <td
                  v-if="b.kind === 'expand-right'"
                  data-slot="table-cell"
                  class="vamis-table2-cell vamis-table2-expand-cell"
                  :class="[builtinBodyStickyClass(b), { 'is-expanded': rowExpanded(node) }]"
                  :style="builtinCellStickyStyle(b)"
                  @click.stop
                >
                  <a
                    v-if="rowExpandable(node)"
                    class="vamis-table__expand-btn"
                    :class="{ 'is-active': rowExpanded(node) }"
                    role="button"
                    :aria-expanded="rowExpanded(node)"
                    @click.stop="toggleRowExpanded(node)"
                  >
                    <VamisCaret variant="tree" />
                  </a>
                </td>
              </template>
            </tr>

            <tr
              v-if="isTrailingExpanded(node)"
              data-slot="table-row"
              class="vamis-table2-row vamis-table2-expanded-row"
              :class="expandedRowClass(node)"
            >
              <td
                data-slot="table-cell"
                class="vamis-table2-cell vamis-table2-expanded-cell"
                :colspan="totalCols || 1"
              >
                <SchemaRenderer
                  v-if="expandableBodySchema"
                  :schema="expandableBodySchema"
                  :extra-data="expandedContentData(node)"
                />
              </td>
            </tr>
          </template>

          <tr
            v-if="loadingVisible"
            data-slot="table-row"
            class="vamis-table2-row vamis-table2-loading-row"
          >
            <td
              data-slot="table-cell"
              :colspan="totalCols || 1"
              class="vamis-table2-cell vamis-table2-loading-cell"
            >
              <div v-if="loadingNode" class="vamis-table2-loading">
                <SchemaRenderer :schema="loadingNode" />
              </div>
              <div
                v-else
                class="vamis-table2-loading"
                :aria-label="t('Table2.runtime.loading', { fallbackKey: 'loading', fallback: '加载中' })"
              >
                <VamisSpinnerMark />
              </div>
            </td>
          </tr>
        </tbody>

        <tfoot v-if="footSummaryRows.length" data-slot="table-footer" class="vamis-table2-tfoot">
          <tr
            v-for="(cells, si) in footSummaryRows"
            :key="'foot-summary-' + si"
            data-slot="table-row"
            class="vamis-table2-row vamis-table2-summary-row vamis-table2-foot-summary-row"
            :class="{ 'vamis-table2-sticky-summary': hasScrollY }"
          >
            <td
              v-for="(cell, ci) in cells"
              :key="ci"
              data-slot="table-cell"
              :colspan="Number(cell.colSpan) > 1 ? Number(cell.colSpan) : undefined"
              :class="summaryCellClasses(cell, ci, cells)"
              :style="summaryCellStyle(cell, ci, cells)"
            >
              <SchemaRenderer :schema="summarySchema(cell)" />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>

    <div v-if="footerPresent" class="vamis-table2-footer">
      <SchemaRenderer v-for="(node, ni) in footerNodeList" :key="'footer-' + ni" :schema="node" />
      <template v-if="!footerNodeList.length">{{ footerText }}</template>
    </div>

    <div v-if="showPager" class="vamis-table2-pager">
      <Button type="button" size="sm" variant="outline" :disabled="page <= 1" @click="page -= 1">
        {{ t('Pagination.prev', { fallback: '上一页' }) }}
      </Button>
      <span class="vamis-table2-pager-info">{{ page }} / {{ pageCount }}</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        :disabled="page >= pageCount"
        @click="page += 1"
      >
        {{ t('Pagination.next', { fallback: '下一页' }) }}
      </Button>
    </div>
  </div>
</template>
