<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from 'vue'
import {
  SchemaRenderer,
  asArray,
  compileCrudMatchFuncResult,
  countVisibleTagsByWidth,
  createStoreId,
  createVamisEvent,
  crudApplyColumnFilters,
  crudApplyFilters,
  crudFilterFieldNames,
  crudQuickSaveData,
  crudQuickSaveItemData,
  crudRowDiff,
  crudRowsToCsv,
  evalExpression,
  eventEvalData,
  filterTarget,
  filterTpl,
  getByPath,
  getQuickEditApi,
  hydrateSelectedOptions,
  isApiOutdated,
  isEffectiveApi,
  isFormItemType,
  isVisible,
  notifyActionMessage,
  overlayContainerFrom,
  quickEditConfig,
  quickEditEnabled,
  requestApi,
  resolveClassName,
  resolveActionMessage,
  runHostAction,
  runOnEvent,
  setByPathCopy,
  tableBuildRows,
  tableFlattenRows,
  textAlignForDirection,
  useAppRouteOwner,
  useEnv,
  useFormApi,
  useOverlay,
  useRendererHub,
  useScope,
  useScoped,
  type ActionSchema,
  type PlainObject,
  type Payload,
  type SchemaApi,
  type SchemaObject,
  type TableRowNode,
} from '@maxid-open/vamis-core'
import {
  Button,
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  VamisCaret,
  VamisClose,
  VamisTableIcon,
} from '@maxid-open/vamis-ui'
import Cards from './Cards.vue'
import List from './List.vue'
import ImageGallery, { type ImageGalleryItem } from '../overlay/ImageGallery.vue'
import { ImageGalleryHostKey } from './imageGalleryContext'
import CopyableHost from './CopyableHost.vue'
import CrudPerPageSelect from './data/CrudPerPageSelect.vue'
import QuickEditHost from './QuickEditHost.vue'
import Pagination from './Pagination.vue'
import PopOverHost from './PopOverHost.vue'
import Spinner from './Spinner.vue'
import RowValueHost from './data/RowValueHost.vue'
import { exportTableExcel } from './table/exportExcel'
import { columnWidthBoxStyle } from './table/column-style'
import VamisTooltipLayer from '../overlay/VamisTooltipLayer.vue'
import { useActionLoading } from '../actionLoadingContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { CRUD_RUNTIME_LOCALES } from './CRUD.locale'
import {
  asToolbarSchema,
  CrudHostKey,
  isBulkToolbar,
  parseListPayload,
  provideColumnToggle,
  resolveTableSource,
  selectedIdsOf,
  toolbarType,
  useColumnToggle,
} from './data/crudHost'

registerComponentRuntimeLocales(CRUD_RUNTIME_LOCALES)

const props = defineProps<{
  schema: SchemaObject
  data: Record<string, any>
}>()

const env = useEnv()
const t = (key: string, options: Parameters<typeof translateComponentRuntime>[2] = {}) =>
  translateComponentRuntime(env, key, options)
const hub = useRendererHub()
const scoped = useScoped()
const overlay = useOverlay()
const form = useFormApi()
const scope = useScope()
const appRouteOwner = useAppRouteOwner()
const actionLoading = useActionLoading()
const store = hub.add({
  id: createStoreId('crud'),
  type: 'crud',
  name: props.schema.name,
  perPage: Number(props.schema.perPage || 10),
})
/** 列表请求失败态：失败时不渲染“暂无数据”空态（API-01）。 */
const listError = ref('')
const LOAD_FAILED_KEY = 'CRUD.runtime.loadFailed'
const crudTarget = String(props.schema.name || props.schema.id || store.id)

const rawColumns = computed(() => (props.schema.columns || []) as SchemaObject[])
/** Amis `persistKey`：与 Table.vue 同一存储格式（key 即 persistKey，值为 `{ unToggledColumns, columnOrder }`），未传时 0 读写。 */
const persistKey = computed(() => {
  const raw = props.schema.persistKey
  return typeof raw === 'string' && raw ? String(filterTpl(raw, props.data || {}) || '') : ''
})

function persistColKey(col: SchemaObject, index: number): string {
  return String(col.name || col.label || index)
}

function readPersistedHidden(): Set<string> | null {
  if (!persistKey.value || typeof localStorage === 'undefined') return null
  try {
    const meta = JSON.parse(localStorage.getItem(persistKey.value) || 'null')
    return Array.isArray(meta?.unToggledColumns) ? new Set<string>(meta.unToggledColumns.map(String)) : null
  } catch {
    return null
  }
}

const persistedHidden = shallowRef<Set<string> | null>(readPersistedHidden())
watch(persistKey, () => {
  persistedHidden.value = readPersistedHidden()
})

function savePersistedHidden(visible: SchemaObject[]) {
  if (!persistKey.value || typeof localStorage === 'undefined') return
  const all = rawColumns.value
  const hidden = all.filter((col) => !visible.includes(col)).map((col) => persistColKey(col, all.indexOf(col)))
  try {
    localStorage.setItem(
      persistKey.value,
      JSON.stringify({ unToggledColumns: hidden, columnOrder: all.map((col, i) => persistColKey(col, i)) }),
    )
  } catch {
    // 隐私模式 / 配额满：忽略存储异常
  }
}

const columnToggle = useColumnToggle(rawColumns, (visible) => {
  savePersistedHidden(visible)
  const payload = { columns: visible }
  const event = createVamisEvent('columnToggled', payload)
  void runOnEvent(props.schema, 'columnToggled', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form,
    scope: scope.value,
    loading: actionLoading,
    event,
  })
}, (col, index) => (persistedHidden.value ? !persistedHidden.value.has(persistColKey(col, index)) : undefined))
provideColumnToggle(columnToggle)
const columns = computed(() => columnToggle.visibleColumns.value)
const filterSchema = computed(() => props.schema.filter as SchemaObject | undefined)
const filterFieldNames = computed(() => crudFilterFieldNames(filterSchema.value))
const pristine = shallowRef<Map<string, Record<string, any>>>(new Map())
/** 放弃 / 成功后让内联编辑器重挂，避免保留旧 draft（QuickEditPane 以 props.data 初始化一次）。 */
const quickEditResetVersion = ref(0)
const allItems = ref<Record<string, any>[]>([])
const seededValueKey = ref('')
const selectionBarEl = ref<HTMLElement | null>(null)
const selectionLabelEl = ref<HTMLElement | null>(null)
const selectionClearEl = ref<HTMLElement | null>(null)
const selectionMeasureEl = ref<HTMLElement | null>(null)
const selectionMoreEl = ref<HTMLElement | null>(null)
const selectionOverflowTip = ref(false)
const visibleSelectionByWidth = ref(Number.POSITIVE_INFINITY)
let selectionOverflowHideTimer: ReturnType<typeof setTimeout> | undefined
let selectionFoldObserver: ResizeObserver | undefined
const primaryField = computed(() => String(props.schema.primaryField || 'id'))
const strictMode = computed(() => props.schema.strictMode === true)
const bulkActions = computed(() => asArray(props.schema.bulkActions) as SchemaObject[])
const pickerMode = computed(() => props.schema.pickerMode === true)
const multiple = computed(() => props.schema.multiple !== false)
const selectable = computed(
  () =>
    pickerMode.value ||
    props.schema.selectable === true ||
    bulkActions.value.length > 0,
)
const isCardsMode = computed(() => {
  const mode = String(props.schema.mode || 'table').toLowerCase()
  return mode === 'cards' || mode === 'card'
})
const isListMode = computed(() => String(props.schema.mode || 'table').toLowerCase() === 'list')
const configuredHeaderToolbar = computed(() =>
  props.schema.headerToolbar != null
    ? asArray(props.schema.headerToolbar)
    : ['bulkActions'],
)
/** table / list 的顶部工具栏：Amis 默认 `['bulkActions']`；`columnsTogglable` 按 >5 列或显式 true 自动注入列显隐。 */
const tableHeaderToolbar = computed(() => {
  const configured = configuredHeaderToolbar.value
  const hasToggler = configured.some((node) => {
    const type =
      typeof node === 'string'
        ? node
        : node && typeof node === 'object'
          ? String((node as SchemaObject).type || '')
          : ''
    return type === 'columns-toggler' || type === 'column-toggler'
  })
  const autoToggler =
    !hasToggler &&
    !isCardsMode.value &&
    !isListMode.value &&
    props.schema.columnsTogglable !== false &&
    (props.schema.columnsTogglable === true || rawColumns.value.length > 5)
  return autoToggler
    ? [...configured, { type: 'columns-toggler', label: false, size: 'sm' }]
    : configured
})
const childrenColumnName = computed(() =>
  String(props.schema.childrenColumnName || 'children'),
)
const crudRowTree = computed<TableRowNode[]>(() => {
  const seen = new Set<string>()
  return tableBuildRows(store.items, childrenColumnName.value, (row, path) => {
    const primary = row[primaryField.value]
    let id = primary == null ? path : String(primary)
    if (seen.has(id)) id = `${id}@${path}`
    seen.add(id)
    return id
  })
})
const allCrudRows = computed(() => tableFlattenRows(crudRowTree.value))
const isNested = computed(() =>
  allCrudRows.value.some((row) => row.children.length > 0),
)
const expandedCrudRows = ref(new Set<string>())
const expandAllEnabled = computed(() => {
  const config = props.schema.expandConfig
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    return true
  }
  const conf = config as Record<string, unknown>
  return conf.expandAll !== false && conf.accordion !== true
})
const visibleCrudRows = computed(() =>
  tableFlattenRows(crudRowTree.value, crudRowExpanded),
)
const allCrudExpanded = computed(() => {
  const expandable = allCrudRows.value.filter(crudRowExpandable)
  return (
    expandable.length > 0 &&
    expandable.every((row) => expandedCrudRows.value.has(row.id))
  )
})
const listDisplayColumn = computed(
  () => columns.value.find((col) => col.type !== 'operation') || columns.value[0],
)

/** CRUD / Table 多行图片图集：点击单元格 Image 时聚合该列全部行的图片（Amis Table.handleImageEnlarge）。 */
const crudGallery = ref<{
  items: ImageGalleryItem[]
  index: number
  showToolbar: boolean
  toolbarActions: unknown
  galleryClass: string
} | null>(null)
provide(ImageGalleryHostKey, {
  enlarge(info, imageSchema) {
    if (props.schema.enlargeWithGallary === false || imageSchema.enlargeWithGallary === false) return false
    const imageName = typeof imageSchema.name === 'string' ? imageSchema.name : ''
    let column = imageName ? columns.value.find((col) => col.name === imageName) : undefined
    if (!column) {
      for (const candidate of columns.value) {
        if (candidate.type !== 'image' || !candidate.name) continue
        for (const row of store.items) {
          const raw = getByPath(row, String(candidate.name))
          const list = Array.isArray(raw) ? raw : [raw]
          if (list.some((value) => value === info.src || value === info.originalSrc)) {
            column = candidate
            break
          }
        }
        if (column) break
      }
    }
    if (!column?.name) return false
    const items: ImageGalleryItem[] = []
    let found = -1
    for (const row of store.items) {
      const rawValue = getByPath(row, String(column.name))
      if (rawValue == null || rawValue === '') continue
      const images = Array.isArray(rawValue) ? rawValue : [rawValue]
      const rowData = { ...(props.data || {}), ...row }
      for (const item of images) {
        const src = item == null ? '' : String(item)
        const originalSrc = column.originalSrc
          ? filterTpl(String(column.originalSrc), rowData)
          : src
        const title = column.enlargeTitle
          ? filterTpl(String(column.enlargeTitle), rowData)
          : column.title
            ? filterTpl(String(column.title), rowData)
            : undefined
        const caption = column.enlargeCaption
          ? filterTpl(String(column.enlargeCaption), rowData)
          : column.caption
            ? filterTpl(String(column.caption), rowData)
            : undefined
        if (found < 0 && (src === info.src || originalSrc === info.originalSrc)) found = items.length
        items.push({ src, originalSrc, title, caption })
      }
    }
    if (items.length <= 1) return false
    crudGallery.value = {
      items,
      index: found < 0 ? 0 : found,
      showToolbar: info.showToolbar === true,
      toolbarActions: info.toolbarActions,
      galleryClass: info.imageGallaryClassName || '',
    }
    return true
  },
})

/** Amis CRUD list 模式：有 listItem 时走 List 渲染器（listItem / actions / itemAction 复用）。 */
const crudListSchema = computed<SchemaObject>(() => ({
  ...props.schema,
  type: 'list',
  listItem: props.schema.listItem,
}))
function onCrudListQuickEdit(payload: {
  index: number
  values: Record<string, unknown>
  saveImmediately?: boolean | { api?: unknown }
}) {
  const row = store.items[payload.index]
  if (!row) return
  const node = { data: row, path: String(payload.index), index: payload.index } as unknown as TableRowNode
  applyQuickEdit(
    node,
    { quickEdit: payload.saveImmediately || true } as SchemaObject,
    payload.values,
    payload.saveImmediately,
  )
}
async function onCrudListQuickEditSubmit() {
  await submitQuickEdit()
}

function crudRowExpanded(row: TableRowNode) {
  return expandedCrudRows.value.has(row.id)
}

function crudRowExpandable(row: TableRowNode) {
  return row.children.length > 0
}

function seedCrudExpansion(preserveUserState = false) {
  const config = props.schema.expandConfig
  const conf =
    config && typeof config === 'object' && !Array.isArray(config)
      ? (config as Record<string, unknown>)
      : {}
  if (preserveUserState && expandedCrudRows.value.size) {
    const current = new Set(
      [...expandedCrudRows.value].filter((id) =>
        allCrudRows.value.some((row) => row.id === id),
      ),
    )
    expandedCrudRows.value = current
    return
  }
  const next = new Set<string>()
  if (conf.expand === 'all' && conf.accordion !== true) {
    for (const row of allCrudRows.value) {
      if (crudRowExpandable(row)) next.add(row.id)
    }
  } else if (conf.expand === 'first') {
    const first = crudRowTree.value.find(crudRowExpandable)
    if (first) next.add(first.id)
  }
  expandedCrudRows.value = next
}

function toggleCrudRowExpanded(row: TableRowNode) {
  if (!crudRowExpandable(row)) return
  const next = new Set(expandedCrudRows.value)
  if (next.has(row.id)) {
    next.delete(row.id)
  } else if (props.schema.expandConfig && typeof props.schema.expandConfig === 'object') {
    const conf = props.schema.expandConfig as Record<string, unknown>
    if (conf.accordion === true) {
      for (const other of allCrudRows.value) {
        if (other.depth === row.depth) next.delete(other.id)
      }
    }
    next.add(row.id)
  } else {
    next.add(row.id)
  }
  expandedCrudRows.value = next
}

function toggleCrudExpandAll() {
  if (!expandAllEnabled.value) return
  const expandable = allCrudRows.value.filter(crudRowExpandable)
  const allExpanded =
    expandable.length > 0 &&
    expandable.every((row) => expandedCrudRows.value.has(row.id))
  expandedCrudRows.value = allExpanded
    ? new Set()
    : new Set(expandable.map((row) => row.id))
}

watch(
  crudRowTree,
  () => seedCrudExpansion(true),
  { immediate: true },
)
watch(() => props.schema.expandConfig, () => seedCrudExpansion(), {
  deep: true,
})
const showSelectionBar = computed(
  () =>
    multiple.value &&
    props.schema.keepItemSelectionOnPageChange === true &&
    store.selectedItems.length > 0,
)
const selectionMaxCount = computed(() => {
  const count = Number(props.schema.maxTagCount)
  return Number.isFinite(count) && count > 0 ? count : 0
})
const foldSelection = computed(() => selectionMaxCount.value > 0)

function measureSelectionTags() {
  const bar = selectionBarEl.value
  const measure = selectionMeasureEl.value
  if (!foldSelection.value || !bar || !measure) {
    visibleSelectionByWidth.value = Number.POSITIVE_INFINITY
    return
  }
  if (!bar.clientWidth) return
  const labelWidth = selectionLabelEl.value?.offsetWidth || 0
  const clearWidth = selectionClearEl.value?.offsetWidth || 0
  const gap =
    Number.parseFloat(getComputedStyle(bar).columnGap || '') || 4
  const chips = Array.from(
    measure.querySelectorAll('[data-fold-chip]'),
  ) as HTMLElement[]
  const more = measure.querySelector('[data-fold-more]') as HTMLElement | null
  visibleSelectionByWidth.value = countVisibleTagsByWidth({
    containerWidth: Math.max(0, bar.clientWidth - labelWidth - clearWidth - gap * 2),
    itemWidths: chips.map((el) => el.offsetWidth),
    moreWidth: more?.offsetWidth || 30,
    maxVisibleCount: selectionMaxCount.value,
  })
}

function scheduleSelectionMeasure() {
  void nextTick(measureSelectionTags)
}

const visibleSelectedItems = computed(() => {
  const cap = foldSelection.value
    ? Math.min(selectionMaxCount.value, store.selectedItems.length)
    : store.selectedItems.length
  const visible = Number.isFinite(visibleSelectionByWidth.value)
    ? Math.min(cap, Math.max(0, visibleSelectionByWidth.value))
    : cap
  return store.selectedItems.slice(0, visible)
})
const hiddenSelectedItems = computed(() =>
  store.selectedItems.slice(visibleSelectedItems.value.length),
)
const hiddenSelectedCount = computed(() =>
  hiddenSelectedItems.value.length,
)
watch(
  () => [store.selectedItems, selectionMaxCount.value] as const,
  scheduleSelectionMeasure,
  { deep: true },
)
const selectionOverflowContainer = computed(() =>
  overlayContainerFrom(
    { popOverContainerSelector: props.schema.popOverContainerSelector },
    env,
  ),
)
const selectionOverflowTooltip = computed(() => {
  const value = props.schema.overflowTagPopover
  const extra =
    value && typeof value === 'object' && !Array.isArray(value)
      ? { ...(value as Record<string, unknown>) }
      : {}
  delete extra.children
  delete extra.content
  const extraClass =
    extra.tooltipClassName != null ? String(extra.tooltipClassName) : ''
  return {
    placement: 'bottom',
    showArrow: false,
    enterable: true,
    offset: [0, 10],
    ...extra,
    tooltipClassName: ['vamis-crud-selection-overflow', extraClass]
      .filter(Boolean)
      .join(' '),
  }
})
/** Amis CRUD `headerToolbar` 默认 `['bulkActions']`。cards 把这条注入 Cards-toolbar，不要在 CRUD 根上另画一段 flex。 */
const resolvedHeaderToolbar = computed(() =>
  isCardsMode.value ? configuredHeaderToolbar.value : tableHeaderToolbar.value,
)
const cardsHeaderToolbarOpen = computed(() =>
  resolvedHeaderToolbar.value.some((node) => (isBulkToolbar(node) ? bulkActions.value.length > 0 : true)),
)
const CARDS_CRUD_EVENTS = ['selected', 'rowClick', 'orderChange'] as const
const cardsOnEvent = computed(() => {
  const raw = props.schema.onEvent
  if (!raw || typeof raw !== 'object') return undefined
  const out: Record<string, unknown> = {}
  for (const key of CARDS_CRUD_EVENTS) {
    if (raw[key]) out[key] = raw[key]
  }
  return Object.keys(out).length ? out : undefined
})
const cardsChild = computed(
  () =>
    ({
      type: 'cards',
      source: '$items',
      card: props.schema.card,
      onEvent: cardsOnEvent.value,
      selectable: selectable.value,
      multiple: props.schema.multiple !== false,
      checkOnItemClick: props.schema.checkOnItemClick === true,
      hideCheckToggler: props.schema.hideCheckToggler === true,
      checkAll: props.schema.checkAll !== false,
      itemClassName: props.schema.itemClassName,
    }) as SchemaObject,
)
const cardsData = computed(() => ({ items: store.items }))
const lastPage = computed(() => Math.max(1, Math.ceil((store.total || 0) / (store.perPage || 10)) || 1))
const statisticsText = computed(() =>
  t('CRUD.stat', {
    data: {
      page: store.page,
      lastPage: lastPage.value,
      total: store.total,
    },
    fallback: `${store.page}/${lastPage.value} 共：${store.total} 项`,
  }),
)
const pagerSchema = computed(
  () =>
    ({
      type: 'pagination',
      activePage: store.page,
      lastPage: lastPage.value,
      total: store.total,
      perPage: store.perPage,
      // cxd 主题默认 maxButtons: 9（组件自身默认 5），文档站 CRUD 才会画出 1 2 3 4 5 6 7 … N
      maxButtons: 9,
      showPageInput: lastPage.value > 9,
    }) as SchemaObject,
)
const resolvedFooterToolbar = computed(() =>
  props.schema.footerToolbar == null
    ? ['statistics', pagerSchema.value]
    : asArray(props.schema.footerToolbar),
)
const toolbarData = computed<PlainObject>(() => ({
  ...(props.data || {}),
  ...store.query,
  items: store.items,
  rows: store.items,
  total: store.total,
  count: store.total,
  page: store.page,
  perPage: store.perPage,
}))
const showStatisticsWidget = computed(
  () => lastPage.value > 1 || props.schema.alwaysShowPagination === true,
)
const showPaginationWidget = computed(
  () => lastPage.value > 1 || props.schema.alwaysShowPagination === true,
)
const perPageAvailable = computed(() => {
  const raw = props.schema.perPageAvailable
  const list = Array.isArray(raw) ? raw.map(Number).filter((n) => Number.isFinite(n) && n > 0) : []
  return list.length ? list : [5, 10, 20, 50, 100]
})
const filterTogglable = computed<boolean | PlainObject>(() => {
  const raw = props.schema.filterTogglable
  return raw === true || (!!raw && typeof raw === 'object' && !Array.isArray(raw))
    ? (raw as boolean | PlainObject)
    : false
})
const filterDefaultVisible = computed(() => props.schema.filterDefaultVisible !== false)
const filterVisible = ref(filterDefaultVisible.value)
watch(
  () => [props.schema.filterTogglable, props.schema.filterDefaultVisible] as const,
  () => {
    filterVisible.value = filterDefaultVisible.value
  },
)
const showFilter = computed(
  () => !!filterSchema.value && (!filterTogglable.value || filterVisible.value),
)
const visibleHeaderToolbar = computed(() =>
  tableHeaderToolbar.value.filter((node) => toolbarNodeVisible(node)),
)
const visibleFooterToolbar = computed(() =>
  resolvedFooterToolbar.value.filter((node) => toolbarNodeVisible(node)),
)
const toolbarClass = computed(() => resolveClassName(props.schema.toolbarClassName, toolbarData.value))
const headerToolbarClass = computed(() =>
  resolveClassName(props.schema.headerToolbarClassName, toolbarData.value),
)
const footerToolbarClass = computed(() =>
  resolveClassName(props.schema.footerToolbarClassName, toolbarData.value),
)
const headingClass = computed(() =>
  resolveClassName(props.schema.headingClassName, toolbarData.value),
)
/** 对齐 Amis Table：`Spinner overlay show={store.loading}` 盖表格区，不盖底栏。 */
const spinnerSchema = computed(
  () =>
    ({
      type: 'spinner',
      show: store.fetching,
      overlay: true,
      loadingConfig: props.schema.loadingConfig,
    }) as SchemaObject,
)

/** App 路由页内由导航所有者统一读写白名单 query；独立 CRUD 保持原 `syncLocation` 行为。 */
const initialListQuery = appRouteOwner
  ? appRouteOwner.readListQuery(filterFieldNames.value, {
      perPage: Number(props.schema.perPage || 10),
      perPageOptions: perPageAvailable.value,
    })
  : undefined
const initialFilterData = initialListQuery && Object.keys(initialListQuery.filters).length
  ? { ...initialListQuery.filters }
  : undefined
const filterFormSchema = computed<SchemaObject | undefined>(() => {
  const base = filterSchema.value
  if (!base) return undefined
  return {
    ...base,
    type: base.type || 'form',
    mode: base.mode || 'inline',
    title: base.title ?? t('CRUD.filter', { fallback: '筛选' }),
    wrapWithPanel: base.wrapWithPanel !== false,
    ...(initialFilterData
      ? { data: { ...((base.data as PlainObject | undefined) || {}), ...initialFilterData } }
      : {}),
    api: undefined,
    reload: crudTarget,
    submitText: base.submitText ?? t('search', { fallback: '搜索' }),
    resetAfterSubmit: false,
  }
})

function syncBridgeLocation() {
  if (!appRouteOwner) return
  const filters: Record<string, string> = {}
  for (const key of filterFieldNames.value) {
    const val = store.query[key]
    if (val != null && val !== '') filters[key] = String(val)
  }
  appRouteOwner.writeListQuery(
    { page: store.page, perPage: store.perPage, filters },
    filterFieldNames.value,
    { perPage: Number(props.schema.perPage || 10) },
  )
}

function syncFromLocation() {
  if (appRouteOwner || props.schema.syncLocation !== true || typeof window === 'undefined') return
  try {
    const params = new URLSearchParams(window.location.search)
    const page = Number(params.get('page'))
    const perPage = Number(params.get('perPage'))
    if (Number.isFinite(page) && page >= 1) store.page = page
    if (Number.isFinite(perPage) && perPage >= 1) store.perPage = perPage
  } catch {
    /* ignore */
  }
}

function syncToLocation() {
  if (appRouteOwner || props.schema.syncLocation !== true || typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    url.searchParams.set('page', String(store.page))
    url.searchParams.set('perPage', String(store.perPage))
    window.history.replaceState(window.history.state, '', url.toString())
  } catch {
    /* ignore */
  }
}

function crudRowKey(row: Record<string, any>, path = ''): string {
  const primary = row?.[primaryField.value]
  return primary == null ? `@${path}` : String(primary)
}

/** 快速编辑：列 `quickEdit` 开且 `quickEditEnabledOn`（Amis TableColumn 扩展）为真才启用。 */
function quickEditSchemaFor(col: SchemaObject, row: Record<string, any>): SchemaObject {
  if (!quickEditEnabled(col)) return { ...col, quickEdit: false }
  const rule = col.quickEditEnabledOn
  if (typeof rule === 'string' && rule.trim()) {
    let allowed = false
    try {
      allowed = !!evalExpression(rule, { ...(props.data || {}), ...store.query, ...row })
    } catch {
      allowed = false
    }
    if (!allowed) return { ...col, quickEdit: false }
  }
  return col
}

function mapCrudRows(
  rows: Record<string, any>[],
  lookup: Map<string, Record<string, any>>,
  prefix = '',
): Record<string, any>[] {
  let changed = false
  const childName = childrenColumnName.value
  const out = rows.map((row, index) => {
    const path = prefix ? `${prefix}.${index}` : String(index)
    const key = crudRowKey(row, path)
    let next = lookup.has(key) ? lookup.get(key)! : row
    if (next !== row) changed = true
    const kids = next?.[childName]
    if (Array.isArray(kids) && kids.length) {
      const nextKids = mapCrudRows(kids, lookup, path)
      if (nextKids !== kids) {
        next = { ...next, [childName]: nextKids }
        changed = true
      }
    }
    return next
  })
  return changed ? out : rows
}

function replaceStoresWithLookup(lookup: Map<string, Record<string, any>>) {
  const nextItems = mapCrudRows(store.items, lookup)
  if (nextItems !== store.items) store.items = nextItems
  if (allItems.value.length) {
    const nextAll = mapCrudRows(allItems.value, lookup)
    if (nextAll !== allItems.value) allItems.value = nextAll
  }
  if (store.selectedItems.length) {
    const nextSelected = mapCrudRows(store.selectedItems, lookup)
    if (nextSelected !== store.selectedItems) store.selectedItems = nextSelected
  }
}

function crudNodeModified(node: TableRowNode): boolean {
  return pristine.value.has(crudRowKey(node.data, node.path))
}
const modifiedRows = computed(() => allCrudRows.value.filter((node) => crudNodeModified(node)))

function clearPristineRow(key: string) {
  if (!pristine.value.has(key)) return
  const next = new Map(pristine.value)
  next.delete(key)
  pristine.value = next
}

function clearAllPristine() {
  if (pristine.value.size) pristine.value = new Map()
}

function discardQuickEdit() {
  if (!pristine.value.size) return
  replaceStoresWithLookup(new Map(pristine.value))
  pristine.value = new Map()
  quickEditResetVersion.value += 1
}

/**
 * 对齐 Amis `Table.handleQuickChange` → `CRUD.handleSave`：
 * 行记录整体换新并记下 pristine；`saveImmediately` 时立刻走 quickSaveItemApi。
 */
function applyQuickEdit(
  node: TableRowNode,
  col: SchemaObject,
  values: PlainObject,
  saveImmediately?: boolean | { api?: unknown },
) {
  const key = crudRowKey(node.data, node.path)
  const current = node.data
  let next = current
  let changed = false
  for (const [name, value] of Object.entries(values || {})) {
    if (!name) continue
    if (getByPath(current, name) === value) continue
    next = setByPathCopy(next, name, value)
    changed = true
  }
  if (!changed) return
  const origin = pristine.value.get(key) || current
  replaceStoresWithLookup(new Map([[key, next]]))
  const nextPristine = new Map(pristine.value)
  if (Object.keys(crudRowDiff(next, origin)).length) nextPristine.set(key, origin)
  else nextPristine.delete(key)
  pristine.value = nextPristine
  if (!saveImmediately) return
  const conf = quickEditConfig(col) || {}
  const modified = crudRowDiff(next, origin, ['id', primaryField.value])
  void saveQuickItem(next, modified, origin, conf, saveImmediately, key)
}

const saveImmediateColumns = computed(() =>
  rawColumns.value
    .filter((col) => {
      const conf = quickEditConfig(col)
      return !!conf && conf.saveImmediately != null && conf.saveImmediately !== false
    })
    .map((col) => String(col.name || ''))
    .filter(Boolean),
)
/** Amis `renderHeading`：唯一改动只落在 `saveImmediately` 列时不画提交/放弃栏。 */
const isModifiedColumnSaveImmediately = computed(() => {
  if (modifiedRows.value.length !== 1) return false
  const node = modifiedRows.value[0]
  const origin = pristine.value.get(crudRowKey(node.data, node.path))
  if (!origin) return false
  const diff = crudRowDiff(node.data, origin)
  return saveImmediateColumns.value.some((name) => Object.prototype.hasOwnProperty.call(diff, name))
})
const showQuickSaveHeading = computed(() => {
  if (!modifiedRows.value.length) return false
  if (props.schema.hideQuickSaveBtn === true) return false
  if (props.schema.quickSaveApi == null) return false
  if (props.schema.saveImmediately === true) return false
  return !isModifiedColumnSaveImmediately.value
})

function quickSaveBaseData(): PlainObject {
  return {
    ...(props.data || {}),
    ...store.query,
    items: store.items,
    rows: store.items,
    total: store.total,
    count: store.total,
    page: store.page,
    perPage: store.perPage,
  }
}

function crudMessage(key: string, fallback = ''): string {
  const messages = props.schema.messages
  if (messages && typeof messages === 'object' && !Array.isArray(messages)) {
    const value = (messages as Record<string, unknown>)[key]
    if (typeof value === 'string' && value) {
      return filterTpl(value, quickSaveBaseData())
    }
  }
  return fallback
}

function quickSaveFailedMessage(api: SchemaApi, payload?: Payload, fallback?: string): string {
  return resolveActionMessage('failed', payload, {
    api,
    data: quickSaveBaseData(),
    fallback:
      fallback ||
      crudMessage('quickSaveFailed') ||
      crudMessage('saveFailed') ||
      t('saveFailed', { fallback: '保存失败' }),
  })
}

async function reloadAfterQuickSave(target?: unknown) {
  if (target == null || target === '' || target === false) {
    if (props.schema.loadDataOnce === true && props.schema.api) allItems.value = []
    await reload()
    quickEditResetVersion.value += 1
    return
  }
  const raw = String(target)
  if (raw === 'none') return
  const data = quickSaveBaseData()
  const resolved = filterTarget(raw, data)
  if (resolved === 'none') return
  if (
    resolved === crudTarget ||
    resolved === String(props.schema.name || '') ||
    resolved === String(props.schema.id || '')
  ) {
    if (props.schema.loadDataOnce === true && props.schema.api) allItems.value = []
    await reload()
    quickEditResetVersion.value += 1
    return
  }
  await scoped?.reload(resolved, undefined, false, data)
  quickEditResetVersion.value += 1
}

async function saveQuickItem(
  item: PlainObject,
  modified: PlainObject,
  origin: PlainObject,
  conf: Record<string, unknown>,
  saveImmediately: boolean | { api?: unknown },
  key?: string,
) {
  const api = getQuickEditApi(saveImmediately, props.schema.quickSaveItemApi as SchemaApi | undefined)
  if (!isEffectiveApi(api, {})) {
    env.alert(
      t('CRUD.runtime.quickSaveItemApiRequired', { fallback: 'CRUD quickSaveItemApi is required!' }),
    )
    return false
  }
  const payload = crudQuickSaveItemData(quickSaveBaseData(), item, modified, origin)
  const silent = typeof api === 'object' && api?.silent === true
  try {
    const result = await requestApi(
      api,
      { env, data: payload.request, reason: 'action' },
      { defaultMethod: 'post', autoAppend: true },
    )
    if (result.skipped) return false
    if (!result.ok) throw new Error(quickSaveFailedMessage(api, result.payload))
    notifyActionMessage(env, 'success', result.payload, {
      api,
      data: quickSaveBaseData(),
      silent,
      fallback: crudMessage('quickSaveSuccess') || crudMessage('saveSuccess'),
    })
    const eventData = { ...payload.data, result: result.data }
    const event = createVamisEvent('quickSaveItemSucc', eventData)
    await runOnEvent(props.schema, 'quickSaveItemSucc', {
      env,
      data: eventEvalData(eventData, event),
      scoped,
      overlay,
      form,
      scope: scope.value,
      loading: actionLoading,
      event,
    })
    if (event.prevented) return true
    if (key) clearPristineRow(key)
    await reloadAfterQuickSave(conf.reload)
    return true
  } catch (error) {
    const message =
      error instanceof Error ? error.message : quickSaveFailedMessage(api, undefined, String(error || ''))
    notifyActionMessage(env, 'failed', undefined, {
      silent,
      fallback: message || crudMessage('quickSaveFailed') || crudMessage('saveFailed') || t('saveFailed', { fallback: '保存失败' }),
    })
    const eventData = { ...(props.data || {}), ...store.query, error }
    const event = createVamisEvent('quickSaveItemFail', eventData)
    await runOnEvent(props.schema, 'quickSaveItemFail', {
      env,
      data: eventEvalData(eventData, event),
      scoped,
      overlay,
      form,
      scope: scope.value,
      loading: actionLoading,
      event,
    })
    if (conf.resetOnFailed === true) discardQuickEdit()
    return false
  }
}

async function submitQuickEdit(): Promise<boolean> {
  const nodes = modifiedRows.value
  if (!nodes.length) return false
  const api = props.schema.quickSaveApi as SchemaApi | undefined
  if (!isEffectiveApi(api, {})) {
    env.alert(t('CRUD.runtime.quickSaveApiRequired', { fallback: 'CRUD quickSaveApi is required' }))
    return false
  }
  const rows = nodes.map((node) => node.data)
  const origins = nodes.map(
    (node) => pristine.value.get(crudRowKey(node.data, node.path)) || node.data,
  )
  const rowsDiff = rows.map((row, index) =>
    crudRowDiff(row, origins[index], ['id', primaryField.value]),
  )
  const indexes = nodes.map((node) => node.path)
  const unModifiedItems = allCrudRows.value
    .filter((node) => !pristine.value.has(crudRowKey(node.data, node.path)))
    .map((node) => node.data)
  const data = crudQuickSaveData(
    quickSaveBaseData(),
    rows,
    rowsDiff,
    indexes,
    origins,
    primaryField.value,
    unModifiedItems,
  )
  const silent = typeof api === 'object' && api?.silent === true
  try {
    const result = await requestApi(
      api,
      { env, data, reason: 'action' },
      { defaultMethod: 'post', autoAppend: true },
    )
    if (result.skipped) return false
    if (!result.ok) throw new Error(quickSaveFailedMessage(api, result.payload))
    notifyActionMessage(env, 'success', result.payload, {
      api,
      data: quickSaveBaseData(),
      silent,
      fallback: crudMessage('quickSaveSuccess') || crudMessage('saveSuccess'),
    })
    const eventData = { ...data, result: result.data }
    const event = createVamisEvent('quickSaveSucc', eventData)
    await runOnEvent(props.schema, 'quickSaveSucc', {
      env,
      data: eventEvalData(eventData, event),
      scoped,
      overlay,
      form,
      scope: scope.value,
      loading: actionLoading,
      event,
    })
    if (event.prevented) return true
    clearAllPristine()
    await reloadAfterQuickSave(props.schema.reload)
    return true
  } catch (error) {
    const message =
      error instanceof Error ? error.message : quickSaveFailedMessage(api, undefined, String(error || ''))
    notifyActionMessage(env, 'failed', undefined, {
      silent,
      fallback: message || crudMessage('quickSaveFailed') || crudMessage('saveFailed') || t('saveFailed', { fallback: '保存失败' }),
    })
    const eventData = { ...(props.data || {}), ...store.query, error }
    const event = createVamisEvent('quickSaveFail', eventData)
    await runOnEvent(props.schema, 'quickSaveFail', {
      env,
      data: eventEvalData(eventData, event),
      scoped,
      overlay,
      form,
      scope: scope.value,
      loading: actionLoading,
      event,
    })
    return false
  }
}

/** 列是表单项（开关、输入框…）时不画它自己的 label，表头已经有了。 */
function cellSchema(col: SchemaObject): SchemaObject {
  return isFormItemType(String(col.type || '')) ? { ...col, label: false, inputOnly: true } : col
}

/** 纯文本列空值走 Amis PlainField 的占位（默认 `-`）。 */
function crudCellText(col: SchemaObject, row: Record<string, any>): string {
  const value = col.name != null ? row[String(col.name)] : undefined
  if (value == null || value === '') {
    return col.placeholder != null ? String(col.placeholder) : '-'
  }
  return String(value)
}

/**
 * 单元格里的表单项改了值：写回这一行（Amis `TableRow.handleChange`），同一行其它列跟着变。
 * 行记录整体换新，不原地改；已勾选的同一行、`loadDataOnce` 的全量缓存一起换。
 */
function onCellChange(row: Record<string, any>, payload: { name: string; value: unknown; init: boolean }) {
  if (!payload.name || getByPath(row, payload.name) === payload.value) return
  const key = rowKey(row)
  const next = setByPathCopy(row, payload.name, payload.value)
  // 当前页按对象身份换；勾选和全量缓存里是另一份引用，按主键找
  const swap = (list: Record<string, any>[]) => list.map((item) => (rowKey(item) === key ? next : item))
  store.items = store.items.map((item) => (item === row ? next : item))
  store.selectedItems = swap(store.selectedItems)
  if (allItems.value.length) allItems.value = swap(allItems.value)
}

function onPagerChange(page: number, perPage?: number) {
  if (perPage != null && perPage !== store.perPage) {
    store.perPage = perPage
    store.page = 1
  } else {
    store.page = page
  }
  syncToLocation()
  void reload()
}

function seedLocalItems() {
  const items = resolveTableSource(props.schema, props.data)
  allItems.value = items
  paginateLocal()
}

const exportExcelLoading = ref(false)
const exportCsvLoading = ref(false)

async function runCrudExport(toolbar: SchemaObject) {
  if (exportExcelLoading.value) return
  exportExcelLoading.value = true
  try {
    const rows = allCrudRows.value.map((node) => ({ data: node.data }))
    await exportTableExcel({
      data: props.data || {},
      columns: columns.value,
      rows,
      schema: props.schema,
      toolbar,
      env,
      query: { ...store.query, page: store.page, perPage: store.perPage },
    })
  } catch (error) {
    console.error(error)
  } finally {
    exportExcelLoading.value = false
  }
}

function exportExcelSchema(toolbar: SchemaObject, template: boolean): SchemaObject {
  const { type: _type, ...rest } = toolbar
  const fallback = t(template ? 'CRUD.exportExcelTemplate' : 'CRUD.exportExcel', {
    fallback: template ? '导出 Excel 模板' : '导出 Excel',
  })
  return {
    ...rest,
    type: 'button',
    label: rest.label != null && rest.label !== '' ? rest.label : fallback,
    loading: rest.loading !== undefined ? rest.loading : exportExcelLoading.value,
    onClick: (native?: Event) => {
      native?.preventDefault?.()
      void runCrudExport(toolbar)
    },
  } as SchemaObject
}

function triggerBlobDownload(blob: Blob, filename: string) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** 对齐 Amis `store.exportAsCSV`：loadDataOnce 用全量 `itemsRaw`，否则当前页；可单独配 `api`。 */
async function runCrudExportCsv(toolbar: SchemaObject) {
  const loadDataOnce = props.schema.loadDataOnce === true
  let items: PlainObject[] = loadDataOnce ? allItems.value.slice() : store.items.slice()
  const filename =
    toolbar.filename != null && toolbar.filename !== ''
      ? filterTpl(String(toolbar.filename), quickSaveBaseData()) || 'data'
      : 'data'
  try {
    if (toolbar.api) {
      const query = {
        ...quickSaveBaseData(),
        ...store.query,
        page: store.page,
        perPage: store.perPage,
      }
      const result = await requestApi(
        toolbar.api as SchemaApi,
        { env, data: query, reason: 'action' },
        { autoAppend: true },
      )
      if (result.skipped || !result.ok) {
        if (!result.skipped && !result.ok) {
          env.notify(
            'error',
            resolveActionMessage('failed', result.payload, {
              api: toolbar.api as SchemaApi,
              data: query,
              fallback: t('saveFailed', { fallback: '保存失败' }),
            }),
          )
        }
        return
      }
      const parsed = parseListPayload(result.data)
      items = parsed.items
    }
    const csv = crudRowsToCsv(items)
    if (!csv) return
    const blob = new Blob([new Uint8Array([0xef, 0xbb, 0xbf]), csv], {
      type: 'text/plain;charset=utf-8',
    })
    triggerBlobDownload(blob, `${filename}.csv`)
  } catch (error) {
    env.notify(
      'error',
      error instanceof Error
        ? error.message
        : t('CRUD.runtime.exportCsvFailed', { fallback: '导出 CSV 失败' }),
    )
  }
}

function exportCsvSchema(toolbar: SchemaObject): SchemaObject {
  const { type: _type, ...rest } = toolbar
  return {
    ...rest,
    type: 'button',
    label:
      rest.label != null && rest.label !== ''
        ? rest.label
        : t('CRUD.exportCSV', { fallback: '导出 CSV' }),
    loading: rest.loading !== undefined ? rest.loading : exportCsvLoading.value,
    onClick: (native?: Event) => {
      native?.preventDefault?.()
      if (exportCsvLoading.value) return
      exportCsvLoading.value = true
      void runCrudExportCsv(toolbar).finally(() => {
        exportCsvLoading.value = false
      })
    },
  } as SchemaObject
}

/** Amis `renderToolbar` 的 `reload` 关键字：默认 sync 图标按钮，点击重拉当前 CRUD。 */
function reloadToolbarSchema(node: unknown): SchemaObject {
  const rec = node && typeof node === 'object' ? (node as SchemaObject) : {}
  const { type: _type, align: _align, ...rest } = rec
  return {
    label: '',
    icon: 'fa fa-sync',
    tooltip: t('reload', { fallback: '刷新' }),
    tooltipPlacement: 'top',
    type: 'button',
    ...rest,
    actionType: 'reload',
    target: rest.target || crudTarget,
  } as SchemaObject
}

function toolbarNode(node: unknown): SchemaObject {
  const type =
    typeof node === 'string'
      ? node
      : node && typeof node === 'object'
        ? String((node as Record<string, unknown>).type || '')
        : ''
  if ((type === 'export-excel' || type === 'export-excel-template') && !isCardsMode.value && !isListMode.value) {
    const rec = node && typeof node === 'object' ? (node as SchemaObject) : {}
    return exportExcelSchema({ ...rec, type }, type === 'export-excel-template')
  }
  if (type === 'export-csv') {
    const rec = node && typeof node === 'object' ? (node as SchemaObject) : {}
    return exportCsvSchema({ ...rec, type })
  }
  if (type === 'reload') return reloadToolbarSchema(node)
  const next = asToolbarSchema(node)
  if ((next.actionType === 'ajax' || next.actionType === 'dialog') && !next.reload) {
    return { ...next, reload: crudTarget }
  }
  return next
}

function toolbarAlign(node: unknown): 'left' | 'right' {
  const rec = node && typeof node === 'object' ? (node as Record<string, unknown>) : null
  if (rec?.align === 'right' || rec?.align === 'left') return rec.align
  const type = typeof node === 'string' ? node : String(rec?.type || '')
  return type === 'pagination' ? 'right' : 'left'
}

function isStatisticsNode(node: unknown) {
  const type = toolbarType(node)
  return type === 'statistics' || type === 'statistics-node'
}

function footerNodeSchema(node: unknown): SchemaObject {
  const type = toolbarType(node)
  if (type === 'pagination') return toolbarPaginationSchema(node)
  return toolbarNode(node)
}

function toolbarPaginationSchema(node: unknown): SchemaObject {
  const rec = node && typeof node === 'object' ? toolbarNode(node) : {}
  return {
    ...pagerSchema.value,
    ...rec,
    activePage: store.page,
    lastPage: lastPage.value,
    total: store.total,
    perPage: store.perPage,
  }
}

function footerNodeAlign(node: unknown): 'left' | 'right' {
  return toolbarAlign(node)
}

/** Amis `renderToolbar` 会跳过返回 null 的内置项；空数组时不画 `.Crud-toolbar`。 */
function toolbarNodeVisible(node: unknown): boolean {
  if (node == null) return false
  const type = toolbarType(node)
  if (type === 'bulkActions' || type === 'bulk-actions') return bulkActions.value.length > 0
  if (type === 'statistics' || type === 'statistics-node') return showStatisticsWidget.value
  if (type === 'pagination') return showPaginationWidget.value
  if (type === 'switch-per-page') return store.items.length > 0
  if (type === 'filter-toggler') return !!filterTogglable.value
  // 列拖拽排序不在此任务范围（已单列 backlog），不能借工具栏关键字偷偷打开。
  if (type === 'drag-toggler') return false
  if (type === 'export-excel' || type === 'export-excel-template') {
    return !isCardsMode.value && !isListMode.value
  }
  if (type === 'load-more' || type === 'reload' || type === 'export-csv' || type === 'columns-toggler' || type === 'column-toggler') {
    return true
  }
  if (typeof node === 'object' && !Array.isArray(node)) {
    return isVisible(node as PlainObject, toolbarData.value)
  }
  return true
}

function filterTogglerSchema(): SchemaObject {
  const conf =
    filterTogglable.value && typeof filterTogglable.value === 'object'
      ? (filterTogglable.value as PlainObject)
      : {}
  const visible = filterVisible.value
  const label = visible
    ? (conf.activeLabel ?? conf.label ?? t('CRUD.filter', { fallback: '筛选' }))
    : (conf.label ?? t('CRUD.filter', { fallback: '筛选' }))
  const icon = visible
    ? (conf.activeIcon ?? conf.icon ?? 'fa fa-filter')
    : (conf.icon ?? 'fa fa-filter')
  return {
    type: 'button',
    label: label === false ? '' : String(label ?? ''),
    icon: icon === false ? undefined : icon,
    active: visible,
    onClick: (native?: Event) => {
      native?.preventDefault?.()
      filterVisible.value = !filterVisible.value
    },
  } as SchemaObject
}

const loadMoreProps = computed<PlainObject>(() => {
  const raw = props.schema.loadMoreProps
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as PlainObject) : {}
})
const loadMoreContentText = computed<PlainObject>(() => {
  const raw = loadMoreProps.value.contentText
  const text = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as PlainObject) : {}
  return {
    contentdown: text.contentdown ?? t('CRUD.runtime.loadMore', { fallback: '点击加载更多' }),
    contentrefresh: text.contentrefresh ?? t('CRUD.runtime.loading', { fallback: '加载中...' }),
    contentnomore: text.contentnomore ?? t('CRUD.runtime.noMore', { fallback: '没有更多数据了' }),
  }
})
const loadMoreShowIcon = computed(() => loadMoreProps.value.showIcon !== false)
const loadMoreShowText = computed(() => loadMoreProps.value.showText !== false)
const loadMoreNoMore = computed(() => store.page >= lastPage.value)
const loadMoreText = computed(() => {
  if (store.fetching) return loadMoreContentText.value.contentrefresh
  if (loadMoreNoMore.value) return loadMoreContentText.value.contentnomore
  return loadMoreContentText.value.contentdown
})

async function loadMore() {
  if (store.fetching || loadMoreNoMore.value) return
  if (!props.schema.api) return
  const nextPage = store.page + 1
  store.fetching = true
  await nextTick()
  try {
    const query = {
      ...store.query,
      page: nextPage,
      perPage: store.perPage,
      orderBy: store.query.orderBy,
      orderDir: store.query.orderDir,
    }
    const result = await requestApi(
      props.schema.api,
      { env, data: query, reason: 'reload' },
      { autoAppend: true },
    )
    if (result.skipped) return
    if (!result.ok) {
      throw new Error(
        result.payload.msg || t('CRUD.runtime.loadFailed', { fallback: '加载失败' }),
      )
    }
    const { items, total } = parseListPayload(result.data)
    const appendTo = loadMoreProps.value.dataAppendTo || props.schema.dataAppendTo
    store.items = appendTo === 'top' ? [...items, ...store.items] : [...store.items, ...items]
    store.total = Math.max(store.total, total || 0)
    store.page = nextPage
  } catch (error) {
    env.notify(
      'error',
      error instanceof Error
        ? error.message
        : t('CRUD.runtime.loadFailed', { fallback: '加载失败' }),
    )
  } finally {
    store.fetching = false
  }
}

function bulkActionSchema(btn: SchemaObject): SchemaObject {
  return {
    ...btn,
    disabled: !store.selectedItems.length || btn.disabled,
    reload: btn.reload || crudTarget,
  }
}

function sanitizeQuery(extra: Record<string, any>) {
  const next: Record<string, any> = {}
  for (const [key, value] of Object.entries(extra)) {
    if (key === 'page' || key === 'perPage') continue
    next[key] = value
  }
  return next
}

function paginateLocal() {
  const filterOnAllColumns = props.schema.loadDataOnceFetchOnFilter === false
  const compiled = compileCrudMatchFuncResult(props.schema.matchFunc, env.trusted === true)
  let list: Record<string, any>[]
  try {
    list = crudApplyFilters(
      allItems.value,
      allItems.value,
      store.query,
      rawColumns.value,
      compiled.fn,
      filterOnAllColumns,
    )
  } catch (error) {
    console.warn('[vamis] CRUD matchFunc failed, falling back to column filters', error)
    list = crudApplyColumnFilters(
      allItems.value,
      store.query,
      rawColumns.value,
      filterOnAllColumns,
    )
  }
  const orderBy = String(store.query.orderBy || '')
  if (orderBy) {
    const dir = String(store.query.orderDir || 'asc') === 'desc' ? -1 : 1
    list = [...list].sort((a, b) => String(a?.[orderBy] ?? '').localeCompare(String(b?.[orderBy] ?? ''), 'zh-CN', { numeric: true }) * dir)
  }
  const start = (store.page - 1) * store.perPage
  store.items = list.slice(start, start + store.perPage)
  store.total = list.length
  seedSelectionFromValue()
}

let pollTimer: ReturnType<typeof setTimeout> | undefined
let disposed = false

function pollIntervalMs(): number {
  const raw = Number(props.schema.interval)
  if (!Number.isFinite(raw) || raw <= 0) return 0
  return Math.max(raw, 1000)
}

function clearPollTimer() {
  if (pollTimer !== undefined) {
    clearTimeout(pollTimer)
    pollTimer = undefined
  }
}

function hasModalOpenForPolling(): boolean {
  const state = overlay?.state
  if (!state) return false
  const count = (state.dialogs?.length || 0) + (state.drawers?.length || 0)
  if (count > 0) return true
  return !!(state.dialog || state.drawer)
}

function shouldStopPolling(): boolean {
  if (disposed || !pollIntervalMs()) return true
  if (props.schema.stopAutoRefreshWhenModalIsOpen === true && hasModalOpenForPolling()) return true
  const expr = props.schema.stopAutoRefreshWhen
  if (typeof expr === 'string' && expr.trim()) {
    try {
      if (evalExpression(expr, { ...(props.data || {}), ...store.query, items: store.items })) return true
    } catch {
      // 表达式异常不中断既有周期调度
    }
  }
  return false
}

/** 链式 setTimeout：上一次请求成功落定后才排下一次，避免请求重叠与多 timer 并存。 */
function schedulePolling() {
  clearPollTimer()
  const ms = pollIntervalMs()
  if (!ms || disposed || !props.schema.api || props.schema.loadDataOnce === true) return
  if (shouldStopPolling()) return
  pollTimer = setTimeout(() => {
    pollTimer = undefined
    if (disposed || shouldStopPolling()) return
    void fetchData({}, props.schema.silentPolling === true)
  }, ms)
}

async function reload(extra: Record<string, any> = {}) {
  return fetchData(extra, false)
}

async function fetchData(extra: Record<string, any> = {}, silent = false) {
  clearPollTimer()
  if (!props.schema.api) {
    listError.value = ''
    const queryPatch = sanitizeQuery(extra)
    store.query = { ...store.query, ...queryPatch }
    syncBridgeLocation()
    paginateLocal()
    if (!props.schema.keepItemSelectionOnPageChange) store.selectedItems = []
    return
  }
  if (props.schema.loadDataOnce === true) {
    if (!silent) store.fetching = true
    listError.value = ''
    await nextTick()
    const queryPatch = sanitizeQuery(extra)
    store.query = { ...store.query, ...queryPatch }
    syncBridgeLocation()
    try {
      if (!allItems.value.length) {
        const result = await requestApi(props.schema.api, {
          env,
          data: { ...store.query, page: 1, perPage: 999999, orderBy: store.query.orderBy, orderDir: store.query.orderDir },
          reason: 'reload',
        }, { autoAppend: true })
        if (result.skipped) return
        if (!result.ok) {
          listError.value = result.payload.msg || LOAD_FAILED_KEY
          env.notify('error', t(listError.value))
          return
        }
        allItems.value = parseListPayload(result.data).items
      }
      listError.value = ''
      paginateLocal()
      if (!props.schema.keepItemSelectionOnPageChange) store.selectedItems = []
    } catch (error) {
      listError.value = error instanceof Error ? error.message : LOAD_FAILED_KEY
      env.notify('error', t(listError.value))
    } finally {
      if (!silent) store.fetching = false
    }
    return
  }
  if (!silent) store.fetching = true
  listError.value = ''
  await nextTick()
  if (disposed) {
    if (!silent) store.fetching = false
    return
  }
  const queryPatch = sanitizeQuery(extra)
  store.query = { ...store.query, ...queryPatch }
  if (Object.keys(queryPatch).length) store.page = 1
  syncBridgeLocation()
  let succeeded = false
  try {
    const query = {
      ...store.query,
      page: store.page,
      perPage: store.perPage,
      orderBy: store.query.orderBy,
      orderDir: store.query.orderDir,
    }
    const result = await requestApi(props.schema.api, { env, data: query, reason: 'reload' }, { autoAppend: true })
    if (result.skipped || disposed) return
    if (!result.ok) {
      listError.value = result.payload.msg || LOAD_FAILED_KEY
      env.notify('error', t(listError.value))
      return
    }
    let { items, total } = parseListPayload(result.data)
    // 数据减少导致当前页超出最大有效页码且返回为空时，直接收敛到最后一页（轮询开启时不自动跳页，同 Amis !interval）。
    const lastPage = Math.max(1, Math.ceil(total / Math.max(1, store.perPage)))
    if (!pollIntervalMs() && !items.length && store.page > lastPage) {
      const lastQuery = {
        ...store.query,
        page: lastPage,
        perPage: store.perPage,
        orderBy: store.query.orderBy,
        orderDir: store.query.orderDir,
      }
      const retry = await requestApi(props.schema.api, { env, data: lastQuery, reason: 'reload' }, { autoAppend: true })
      if (retry.skipped || disposed) return
      if (!retry.ok) {
        listError.value = retry.payload.msg || LOAD_FAILED_KEY
        env.notify('error', t(listError.value))
        return
      }
      const parsed = parseListPayload(retry.data)
      store.page = lastPage
      items = parsed.items
      total = parsed.total
      syncBridgeLocation()
    }
    listError.value = ''
    store.items = items
    store.total = total
    seedSelectionFromValue()
    if (!props.schema.keepItemSelectionOnPageChange) store.selectedItems = []
    succeeded = true
  } catch (error) {
    listError.value = error instanceof Error ? error.message : LOAD_FAILED_KEY
    env.notify('error', t(listError.value))
  } finally {
    if (!silent) store.fetching = false
    if (succeeded) schedulePolling()
  }
}

function operationButtons(col: SchemaObject): SchemaObject[] {
  return asArray(col.buttons || col.body)
    .filter((node) => node != null)
    .map((node) => (typeof node === 'object' && !Array.isArray(node)
      ? node as SchemaObject
      : { type: 'button', label: String(node) }))
}

/**
 * Operation 列必须像 Amis OperationField 一样再走一次 SchemaRenderer。
 * 这样 visibleOn / hiddenOn / disabledOn、动作上下文和 loading 都只维护一套规则。
 */
function operationButtonSchema(button: SchemaObject): SchemaObject {
  const next: SchemaObject = {
    type: 'button',
    size: 'sm',
    ...button,
  }
  if (next.actionType === 'ajax' && next.reload == null) next.reload = crudTarget
  return next
}

function toggleSort(col: SchemaObject) {
  if (!col.name || col.sortable === false || col.type === 'operation') return
  const current = String(store.query.orderBy || '')
  const dir = String(store.query.orderDir || 'asc')
  store.query.orderBy = col.name
  store.query.orderDir = current === col.name && dir === 'asc' ? 'desc' : 'asc'
  store.page = 1
  reload()
}

function sortMark(col: SchemaObject) {
  if (!col.name || store.query.orderBy !== col.name) return ''
  return store.query.orderDir === 'desc' ? ' ↓' : ' ↑'
}

function crudFixedOf(col: SchemaObject): '' | 'left' | 'right' {
  return col.fixed === 'left' || col.fixed === 'right' ? col.fixed : ''
}

const crudContentEl = ref<HTMLElement | null>(null)
const crudColPx = ref<number[]>([])

const crudFixedSides = computed<Array<'' | 'left' | 'right'>>(() => columns.value.map(crudFixedOf))
const hasCrudFixed = computed(() => crudFixedSides.value.some(Boolean))

function crudColFallbackWidth(col: SchemaObject): number {
  if (typeof col.width === 'number' && Number.isFinite(col.width)) return col.width
  if (typeof col.width === 'string') {
    const match = col.width.trim().match(/^(\d+(?:\.\d+)?)px$/)
    if (match) return Number(match[1])
  }
  return 0
}

function crudColWidth(index: number): number {
  return crudColPx.value[index] || crudColFallbackWidth(columns.value[index] || {}) || 0
}

function measureCrudFixedColumns() {
  if (!hasCrudFixed.value || !crudContentEl.value) return
  const allThs = Array.from(crudContentEl.value.querySelectorAll<HTMLElement>('thead th'))
  const ths = selectable.value && multiple.value ? allThs.slice(1) : allThs
  if (ths.length !== columns.value.length) return
  const next = ths.map((th, index) => Math.round(th.getBoundingClientRect().width * 100) / 100)
  if (next.some((w, i) => w > 0 && w !== crudColPx.value[i])) crudColPx.value = next
}

function crudSticky(colIndex: number, isHead: boolean): { className: string; style?: Record<string, string | number> } {
  const fixed = crudFixedSides.value
  const side = fixed[colIndex] || ''
  if (!side) return { className: '' }
  if (side === 'left') {
    let left = 0
    for (let k = 0; k < colIndex; k++) if (fixed[k] === 'left') left += crudColWidth(k)
    const last = !fixed.slice(colIndex + 1).includes('left')
    return {
      className: `is-sticky is-sticky-left${last ? ' is-sticky-last-left' : ''}`,
      style: {
        position: 'sticky',
        insetInlineStart: `${left}px`,
        zIndex: isHead ? 21 : 20,
        backgroundColor: isHead ? 'var(--table-thead-bg)' : 'var(--table-bg)',
      },
    }
  }
  let right = 0
  for (let k = colIndex + 1; k < fixed.length; k++) if (fixed[k] === 'right') right += crudColWidth(k)
  const first = !fixed.slice(0, colIndex).includes('right')
  return {
    className: `is-sticky is-sticky-right${first ? ' is-sticky-first-right' : ''}`,
    style: {
      position: 'sticky',
      insetInlineEnd: `${right}px`,
      zIndex: isHead ? 21 : 20,
      backgroundColor: isHead ? 'var(--table-thead-bg)' : 'var(--table-bg)',
    },
  }
}

function crudHeadClass(col: SchemaObject, colIndex: number): string[] {
  const sortClass = col.name && col.sortable !== false && col.type !== 'operation' ? 'cursor-pointer select-none' : ''
  const stickyClass = crudSticky(colIndex, true).className
  return [sortClass, stickyClass]
}

function crudCellClass(col: SchemaObject, colIndex: number): string[] {
  return [
    isNested.value && colIndex === 0 ? 'vamis-table__primary-cell' : '',
    crudSticky(colIndex, false).className,
  ]
}

function crudHeadStyle(col: SchemaObject, colIndex?: number) {
  const sticky = colIndex != null ? crudSticky(colIndex, true).style : undefined
  return [
    columnWidthBoxStyle(col.width),
    { textAlign: textAlignForDirection((col.headerAlign || col.align || 'left') as string, env.direction) },
    sticky,
  ]
}

function crudCellStyle(col: SchemaObject, colIndex?: number) {
  const sticky = colIndex != null ? crudSticky(colIndex, false).style : undefined
  return [
    columnWidthBoxStyle(col.width),
    { textAlign: textAlignForDirection((col.align || 'left') as string, env.direction) },
    sticky,
  ]
}

function rowKey(row: Record<string, any>) {
  return row[primaryField.value] ?? JSON.stringify(row)
}

function primaryValueEqual(left: unknown, right: unknown) {
  if (strictMode.value) return left === right
  return (
    left === right ||
    (left != null && right != null && String(left) === String(right))
  )
}

function sameRowIdentity(
  left: Record<string, any>,
  right: Record<string, any>,
) {
  if (left === right) return true
  const leftValue = left?.[primaryField.value]
  const rightValue = right?.[primaryField.value]
  return (
    leftValue != null &&
    rightValue != null &&
    primaryValueEqual(leftValue, rightValue)
  )
}

function hydrateSelectedItems(pool: Record<string, any>[]) {
  if (!pool.length || !store.selectedItems.length) return
  const next = hydrateSelectedOptions([...store.selectedItems], pool, {
    labelField: String(props.schema.labelField || 'label'),
    valueField: primaryField.value,
    equals: (left, right) => sameRowIdentity(left, right),
  })
  if (next.some((item, index) => item !== store.selectedItems[index])) {
    store.selectedItems = next
  }
}

function selectionOptionPool() {
  const embeddedOptions = Array.isArray(props.data.items)
    ? (props.data.items as Record<string, any>[])
    : []
  const embeddedTree = tableFlattenRows(
    tableBuildRows(embeddedOptions, childrenColumnName.value),
  ).map((row) => row.data)
  const currentTree = tableFlattenRows(
    tableBuildRows(store.items, childrenColumnName.value),
  ).map((row) => row.data)
  const fullTree = tableFlattenRows(
    tableBuildRows(allItems.value, childrenColumnName.value),
  ).map((row) => row.data)
  return [...currentTree, ...fullTree, ...embeddedTree]
}

function isSelected(row: Record<string, any>) {
  return store.selectedItems.some((item) => sameRowIdentity(item, row))
}

function selectedIdsForCurrentTree() {
  const ids = new Set<string>()
  for (const node of allCrudRows.value) {
    if (isSelected(node.data)) ids.add(node.id)
  }
  return ids
}

function applyTreeSelection(ids: Set<string>) {
  const currentTree = allCrudRows.value
  const preserved = store.selectedItems.filter(
    (item) => !currentTree.some((node) => sameRowIdentity(node.data, item)),
  )
  store.selectedItems = [
    ...preserved,
    ...currentTree.filter((node) => ids.has(node.id)).map((node) => node.data),
  ]
}

function markTreeNode(
  node: TableRowNode,
  checked: boolean,
  ids: Set<string>,
) {
  if (checked) ids.add(node.id)
  else ids.delete(node.id)
  for (const child of node.children) markTreeNode(child, checked, ids)
}

function refreshTreeAncestors(node: TableRowNode, ids: Set<string>) {
  let parent = node.parent
  while (parent) {
    if (parent.children.every((child) => ids.has(child.id))) ids.add(parent.id)
    else ids.delete(parent.id)
    parent = parent.parent
  }
}

function toggleTreeRow(node: TableRowNode, checked: boolean) {
  const ids = selectedIdsForCurrentTree()
  markTreeNode(node, checked, ids)
  refreshTreeAncestors(node, ids)
  applyTreeSelection(ids)
}

function toggleRow(row: Record<string, any>, checked: boolean) {
  if (!multiple.value) {
    store.selectedItems = checked ? [row] : []
    notifyPickerSelection()
    return
  }
  const node = allCrudRows.value.find((item) =>
    sameRowIdentity(item.data, row),
  )
  if (node && !isListMode.value && !isCardsMode.value) {
    toggleTreeRow(node, checked)
    notifyPickerSelection()
    return
  }
  if (checked) {
    if (!isSelected(row)) store.selectedItems = [...store.selectedItems, row]
    notifyPickerSelection()
    return
  }
  store.selectedItems = store.selectedItems.filter(
    (item) => !sameRowIdentity(item, row),
  )
  notifyPickerSelection()
}

function nodeSelected(node: TableRowNode) {
  return isSelected(node.data)
}

function nodePartial(node: TableRowNode): boolean {
  if (!multiple.value || !node.children.length) return false
  const selectedChildren = node.children.filter((child) =>
    isSelected(child.data),
  ).length
  return (
    (selectedChildren > 0 && selectedChildren < node.children.length) ||
    node.children.some((child) => nodePartial(child))
  )
}

async function onCrudRowClick(
  row: Record<string, any>,
  event: MouseEvent,
  meta?: { index?: number; indexPath?: string },
) {
  const target = event.target
  if (
    target instanceof Element &&
    target.closest(
      'button, a, input, textarea, select, label, [data-slot="checkbox"], [role="radio"], [role="button"], [data-vamis-action]',
    )
  ) {
    return
  }
  const index = meta?.index ?? store.items.indexOf(row)
  const indexPath = meta?.indexPath ?? String(index)
  const action = props.schema.itemAction
  const hasRowClickEvent = Boolean(
    props.schema.onEvent &&
      typeof props.schema.onEvent === 'object' &&
      props.schema.onEvent.rowClick,
  )
  if (!hasRowClickEvent && !(action && typeof action === 'object')) {
    if (pickerMode.value || props.schema.checkOnItemClick === true) {
      toggleRow(row, !isSelected(row))
    }
    return
  }
  const payload = {
    ...(props.data || {}),
    ...row,
    item: row,
    rowItem: row,
    index,
    indexPath,
  }
  const rowEvent = createVamisEvent('rowClick', payload, event)
  await runOnEvent(props.schema, 'rowClick', {
    env,
    data: eventEvalData(payload, rowEvent),
    scoped,
    overlay,
    form,
    scope: scope.value,
    loading: actionLoading,
    event: rowEvent,
  })
  if (rowEvent.prevented) return
  if (action && typeof action === 'object') {
    await runHostAction(
      action as ActionSchema,
      {
        env,
        data: { ...(props.data || {}), ...row, index },
        scoped,
        overlay,
        form,
        scope: scope.value,
        loading: actionLoading,
        rowNav: {
          items: store.items,
          index,
          baseData: {
            ...(props.data || {}),
            ...store.query,
            items: store.items,
            rows: store.items,
            total: store.total,
            page: store.page,
            perPage: store.perPage,
          },
        },
      },
      {
        eventName: 'click',
        native: event,
        payload: { item: row, rowItem: row, index, indexPath },
      },
    )
    return
  }
  if (pickerMode.value || props.schema.checkOnItemClick === true) {
    toggleRow(row, !isSelected(row))
  }
}

const allSelected = computed(
  () => {
    const rows =
      isListMode.value || isCardsMode.value
        ? store.items
        : allCrudRows.value.map((node) => node.data)
    return rows.length > 0 && rows.every((row) => isSelected(row))
  },
)
const someSelected = computed(
  () => {
    const rows =
      isListMode.value || isCardsMode.value
        ? store.items
        : allCrudRows.value.map((node) => node.data)
    return rows.some((row) => isSelected(row)) && !allSelected.value
  },
)

function toggleAll(checked: boolean) {
  if (!isListMode.value && !isCardsMode.value) {
    const ids = selectedIdsForCurrentTree()
    for (const node of allCrudRows.value) {
      if (checked) ids.add(node.id)
      else ids.delete(node.id)
    }
    applyTreeSelection(ids)
    notifyPickerSelection()
    return
  }
  if (checked) {
    store.items.forEach((row) => {
      if (!isSelected(row)) store.selectedItems.push(row)
    })
    notifyPickerSelection()
    return
  }
  store.selectedItems = store.selectedItems.filter(
    (item) => !store.items.some((row) => sameRowIdentity(item, row)),
  )
  notifyPickerSelection()
}

let previousSelection: Record<string, any>[] = []
watch(
  () => store.selectedItems,
  (_next, prev) => {
    previousSelection = Array.isArray(prev) ? prev : []
  },
  { flush: 'sync' },
)

function emitSelectedChange() {
  const nodes = allCrudRows.value
  const payload = {
    selectedItems: [...store.selectedItems],
    selectedIndexes: nodes.filter((node) => isSelected(node.data)).map((node) => node.path),
    unSelectedItems: nodes.filter((node) => !isSelected(node.data)).map((node) => node.data),
  }
  const event = createVamisEvent('selectedChange', payload)
  void runOnEvent(props.schema, 'selectedChange', {
    env,
    data: eventEvalData(payload, event),
    scoped,
    overlay,
    form,
    scope: scope.value,
    loading: actionLoading,
    event,
  })
}

function notifyPickerSelection() {
  const handler = props.schema.__pickerOnSelect
  if (typeof handler === 'function') {
    handler([...store.selectedItems])
  }
  const changed =
    previousSelection.length !== store.selectedItems.length ||
    store.selectedItems.some((item, index) => !sameRowIdentity(previousSelection[index], item))
  if (changed) emitSelectedChange()
}

function selectedItemLabel(item: Record<string, any>) {
  const labelField = String(props.schema.labelField || 'label')
  const valueField = String(
    props.schema.valueField || props.schema.primaryField || primaryField.value,
  )
  return String(
    item?.[labelField] ??
      item?.[valueField] ??
      item?.[primaryField.value] ??
      '',
  )
}

function removeSelectedItem(item: Record<string, any>) {
  store.selectedItems = store.selectedItems.filter(
    (selected) => !sameRowIdentity(selected, item),
  )
  notifyPickerSelection()
}

function clearSelection() {
  store.selectedItems = []
  notifyPickerSelection()
}

function showSelectionOverflow() {
  if (selectionOverflowHideTimer) clearTimeout(selectionOverflowHideTimer)
  selectionOverflowTip.value = true
}

function hideSelectionOverflow() {
  if (selectionOverflowHideTimer) clearTimeout(selectionOverflowHideTimer)
  selectionOverflowHideTimer = setTimeout(() => {
    selectionOverflowTip.value = false
  }, 80)
}

function seedSelectionFromValue() {
  const raw = props.schema.value
  if (raw == null) return
  const values = Array.isArray(raw) ? raw : [raw]
  let key = ''
  try {
    key = JSON.stringify(values)
  } catch {
    return
  }
  const valueChanged = key !== seededValueKey.value
  const pool = selectionOptionPool()
  if (!valueChanged) {
    hydrateSelectedItems(pool)
    return
  }
  const labelField = String(props.schema.labelField || 'label')
  store.selectedItems = values.map((value) => {
    if (value && typeof value === 'object') {
      return value as Record<string, any>
    }
    const row = pool.find((item) =>
      primaryValueEqual(item?.[primaryField.value], value),
    )
    return (
      row ?? {
        [primaryField.value]: value,
        [labelField]: String(value),
      }
    )
  })
  seededValueKey.value = key
}

const bulkData = computed(() => ({
  ids: selectedIdsOf(store.selectedItems, primaryField.value),
  items: store.selectedItems,
  selectedItems: store.selectedItems,
  rows: store.selectedItems,
}))

provide(CrudHostKey, {
  name: props.schema.name,
  reload,
  get primaryField() {
    return primaryField.value
  },
  get selectedItems() {
    return store.selectedItems
  },
  setSelectedItems(items) {
    store.selectedItems = items
    notifyPickerSelection()
  },
  getIds() {
    return selectedIdsOf(store.selectedItems, primaryField.value)
  },
  getItems() {
    return store.items
  },
  getRowIndex(row) {
    if (!row || typeof row !== 'object') return -1
    const direct = store.items.indexOf(row)
    if (direct >= 0) return direct
    const field = primaryField.value
    const value = row[field]
    if (!field || value == null) return -1
    return store.items.findIndex((item) => primaryValueEqual(item?.[field], value))
  },
  getData() {
    return {
      ...(props.data || {}),
      ...store.query,
      items: store.items,
      rows: store.items,
      total: store.total,
      page: store.page,
      perPage: store.perPage,
    }
  },
})

const crudApi = {
  name: crudTarget,
  id: props.schema.id ? String(props.schema.id) : undefined,
  reload,
  /** 对齐 Amis CRUD 动作表：submitQuickEdit 转发 inner table/list；discardQuickEdit 还原未提交行。 */
  async doAction(action: { actionType?: string }) {
    if (action?.actionType === 'submitQuickEdit') {
      await submitQuickEdit()
    } else if (action?.actionType === 'discardQuickEdit' || action?.actionType === 'cancelQuickEdit') {
      discardQuickEdit()
    }
  },
  getData: () => ({
    items: store.items,
    rows: store.items,
    total: store.total,
    page: store.page,
    perPage: store.perPage,
    selectedItems: store.selectedItems,
    selectedIds: selectedIdsOf(store.selectedItems, primaryField.value),
  }),
}
scoped?.register(crudApi)
onMounted(() => {
  if (appRouteOwner && initialListQuery) {
    store.page = initialListQuery.page
    store.perPage = initialListQuery.perPage
    if (Object.keys(initialListQuery.filters).length) {
      store.query = { ...store.query, ...initialListQuery.filters }
    }
    syncBridgeLocation()
  } else {
    syncFromLocation()
  }
  if (!props.schema.api) {
    seedLocalItems()
  } else {
    void reload()
  }
  if (typeof ResizeObserver !== 'undefined') {
    selectionFoldObserver = new ResizeObserver(measureSelectionTags)
    if (selectionBarEl.value) selectionFoldObserver.observe(selectionBarEl.value)
  }
  scheduleSelectionMeasure()
  void nextTick(measureCrudFixedColumns)
})
watch(selectionBarEl, (el, prev) => {
  if (prev) selectionFoldObserver?.unobserve(prev)
  if (el) selectionFoldObserver?.observe(el)
  scheduleSelectionMeasure()
})
watch(
  () => [props.schema.api, props.data] as const,
  (curr, prev) => {
    if (!prev) return
    if (!curr[0]) {
      seedLocalItems()
      return
    }
    if (isApiOutdated(prev[0], curr[0], prev[1], curr[1])) void reload()
  },
)
watch(
  () => props.schema.value,
  () => {
    seededValueKey.value = ''
    seedSelectionFromValue()
  },
  { deep: true },
)
watch(
  () => {
    const state = overlay?.state
    if (!state) return 0
    return (state.dialogs?.length || 0) + (state.drawers?.length || 0) || (state.dialog || state.drawer ? 1 : 0)
  },
  (count, prev) => {
    if (disposed || props.schema.stopAutoRefreshWhenModalIsOpen !== true || !pollIntervalMs()) return
    if (count > 0) clearPollTimer()
    else if (count === 0 && prev > 0) schedulePolling()
  },
)
watch(
  () => [props.schema.interval, props.schema.stopAutoRefreshWhen, props.schema.stopAutoRefreshWhenModalIsOpen],
  () => {
    if (disposed) return
    if (props.schema.api) schedulePolling()
  },
)
watch([columns, hasCrudFixed], () => {
  if (hasCrudFixed.value) void nextTick(measureCrudFixedColumns)
})

onBeforeUnmount(() => {
  disposed = true
  clearPollTimer()
  if (selectionOverflowHideTimer) clearTimeout(selectionOverflowHideTimer)
  selectionFoldObserver?.disconnect()
  scoped?.unregister(crudApi)
  hub.remove(store.id)
})
</script>

<template>
  <div
    class="vamis-crud w-full min-w-0"
    :class="{ 'is-loading': store.fetching, 'is-unsaved': showQuickSaveHeading }"
  >
    <h2 v-if="schema.title" class="vamis-crud__title">{{ schema.title }}</h2>
    <div v-if="filterFormSchema && showFilter" class="vamis-crud-filter">
      <SchemaRenderer :schema="filterFormSchema" />
    </div>
    <div
      v-if="showSelectionBar"
      ref="selectionBarEl"
      class="vamis-crud-selection"
      :class="{ 'is-overflow': foldSelection }"
    >
      <div ref="selectionLabelEl" class="vamis-crud-selection-label">
        {{ t('CRUD.selected', { data: { total: store.selectedItems.length }, fallback: `已选${store.selectedItems.length}条：` }) }}
      </div>
      <div
        v-for="(item, index) in visibleSelectedItems"
        :key="`selection-${index}`"
        class="vamis-crud-selection-value"
      >
        <button
          type="button"
          class="vamis-crud-selection-value-icon"
          :aria-label="t('CRUD.runtime.removeSelected', { data: { label: selectedItemLabel(item) }, fallback: `移除 ${selectedItemLabel(item)}` })"
          @click="removeSelectedItem(item)"
        >
          <VamisClose />
        </button>
        <span class="vamis-crud-selection-value-label">
          {{ selectedItemLabel(item) }}
        </span>
      </div>
      <span
        v-if="hiddenSelectedCount > 0"
        ref="selectionMoreEl"
        class="vamis-crud-selection-more"
        @mouseenter="showSelectionOverflow"
        @mouseleave="hideSelectionOverflow"
      >
        + {{ hiddenSelectedCount }} ...
      </span>
      <div
        v-if="foldSelection"
        ref="selectionMeasureEl"
        class="vamis-crud-selection-measure"
        aria-hidden="true"
      >
        <div
          v-for="(item, index) in store.selectedItems"
          :key="`selection-measure-${index}`"
          class="vamis-crud-selection-value"
          data-fold-chip
        >
          <button
            type="button"
            class="vamis-crud-selection-value-icon"
          >
            <VamisClose />
          </button>
          <span class="vamis-crud-selection-value-label">
            {{ selectedItemLabel(item) }}
          </span>
        </div>
        <span class="vamis-crud-selection-more" data-fold-more>+ 00 ...</span>
      </div>
      <a
        ref="selectionClearEl"
        href="#"
        class="vamis-crud-selection-clear"
        @click.prevent="clearSelection"
      >
        {{ t('clear', { fallback: '清空' }) }}
      </a>
    </div>
    <VamisTooltipLayer
      :show="selectionOverflowTip && hiddenSelectedCount > 0"
      :target="selectionMoreEl"
      :container="selectionOverflowContainer"
      :tooltip="selectionOverflowTooltip"
      :data="props.data"
      @enter="showSelectionOverflow"
      @leave="hideSelectionOverflow"
    >
      <template #body>
        <div class="vamis-crud-selection-overflow__grid">
          <div
            v-for="(item, index) in hiddenSelectedItems"
            :key="`selection-overflow-${index}`"
            class="vamis-crud-selection-value"
          >
            <button
              type="button"
              class="vamis-crud-selection-value-icon"
              :aria-label="t('CRUD.runtime.removeSelected', { data: { label: selectedItemLabel(item) }, fallback: `移除 ${selectedItemLabel(item)}` })"
              @click="removeSelectedItem(item)"
            >
              <VamisClose />
            </button>
            <span class="vamis-crud-selection-value-label">
              {{ selectedItemLabel(item) }}
            </span>
          </div>
        </div>
      </template>
    </VamisTooltipLayer>
    <div
      v-if="!isCardsMode && visibleHeaderToolbar.length"
      class="vamis-table__toolbar vamis-table__head-toolbar"
      :class="[toolbarClass, headerToolbarClass]"
    >
      <div class="vamis-crud-toolbar">
        <div
          v-for="(node, i) in visibleHeaderToolbar"
          :key="'h-' + i"
          class="vamis-crud-toolbar-item"
          :class="[
            toolbarAlign(node) === 'right' ? 'vamis-crud-toolbar-item--right' : 'vamis-crud-toolbar-item--left',
            { 'is-mobile': env.mobileUI === true },
          ]"
        >
          <div v-if="isBulkToolbar(node)" class="vamis-crud-actions">
            <SchemaRenderer
              v-for="(btn, bi) in bulkActions"
              :key="'hb-' + bi"
              :schema="bulkActionSchema(btn)"
              :extra-data="bulkData"
            />
          </div>
          <CrudPerPageSelect
            v-else-if="toolbarType(node) === 'switch-per-page'"
            :value="store.perPage"
            :options="perPageAvailable"
            :mobile="env.mobileUI === true"
            :pop-over-container-selector="schema.popOverContainerSelector"
            @change="(value) => onPagerChange(1, value)"
          />
          <div
            v-else-if="toolbarType(node) === 'load-more'"
            class="vamis-crud-load-more"
            :class="{ 'is-disabled': loadMoreNoMore || store.fetching }"
            role="button"
            @click="loadMore"
          >
            <span
              v-if="loadMoreShowIcon && store.fetching"
              class="vamis-crud-load-more__spinner"
              aria-hidden="true"
            />
            <span v-if="loadMoreShowText">{{ loadMoreText }}</span>
          </div>
          <span v-else-if="isStatisticsNode(node)" class="vamis-crud-statistics">{{ statisticsText }}</span>
          <Pagination
            v-else-if="toolbarType(node) === 'pagination'"
            :schema="toolbarPaginationSchema(node)"
            @page-change="onPagerChange"
          />
          <SchemaRenderer
            v-else-if="toolbarType(node) === 'filter-toggler'"
            :schema="filterTogglerSchema()"
          />
          <SchemaRenderer v-else :schema="toolbarNode(node)" />
        </div>
      </div>
    </div>
    <div
      v-if="showQuickSaveHeading"
      class="vamis-table__heading vamis-crud__heading"
      :class="headingClass"
    >
      <span>
        {{ t('Table.modified', { data: { modified: modifiedRows.length } }) }}<Button type="button" size="xs" variant="success" class="m-l-sm" @click="submitQuickEdit">
          <VamisTableIcon name="check" />{{ t('Form.submit', { fallback: '提交' }) }}
        </Button><Button type="button" size="xs" variant="destructive" class="m-l-sm" @click="discardQuickEdit">
          <VamisTableIcon name="close" />{{ t('Table.discard', { fallback: '放弃' }) }}
        </Button>
      </span>
    </div>
    <div class="vamis-crud-body">
    <div ref="crudContentEl" class="vamis-crud-content">
    <p v-if="listError && !store.fetching" class="vamis-crud__load-error vamis-crud__empty" data-crud-load-error role="alert">{{ t(listError) }}</p>
    <Cards v-if="isCardsMode" :schema="cardsChild" :data="cardsData" :items="store.items">
      <template v-if="cardsHeaderToolbarOpen" #headerToolbar>
        <div class="vamis-crud-toolbar">
          <template v-for="(node, i) in resolvedHeaderToolbar" :key="'ht-' + i">
            <div
              v-if="!isBulkToolbar(node) || bulkActions.length"
              class="vamis-crud-toolbar-item"
              :class="toolbarAlign(node) === 'right' ? 'vamis-crud-toolbar-item--right' : 'vamis-crud-toolbar-item--left'"
            >
              <div v-if="isBulkToolbar(node)" class="vamis-crud-actions">
                <SchemaRenderer
                  v-for="(btn, bi) in bulkActions"
                  :key="'bulk-' + bi"
                  :schema="bulkActionSchema(btn)"
                  :extra-data="bulkData"
                />
              </div>
              <SchemaRenderer v-else :schema="toolbarNode(node)" />
            </div>
          </template>
        </div>
      </template>
    </Cards>
    <template v-else-if="isListMode">
      <List
        v-if="schema.listItem"
        :schema="crudListSchema"
        :data="{ ...(props.data || {}), ...store.query }"
        :items="store.items"
        @quick-edit="onCrudListQuickEdit"
        @quick-edit-submit="onCrudListQuickEditSubmit"
      />
      <div v-else class="vamis-crud-list">
  <div
          v-for="(row, rowIndex) in store.items"
          :key="row.id ?? JSON.stringify(row)"
          class="vamis-crud-list-item"
          :class="{ 'is-checked': isSelected(row) }"
          :data-state="isSelected(row) ? 'selected' : undefined"
          @click="onCrudRowClick(row, $event, { index: rowIndex, indexPath: String(rowIndex) })"
        >
          <div v-if="selectable" class="vamis-crud-list-check">
            <button
              v-if="!multiple"
              type="button"
              class="vamis-radio-dot"
              role="radio"
              :aria-checked="isSelected(row)"
              @click.stop="toggleRow(row, true)"
            />
            <Checkbox
              v-else
              :model-value="isSelected(row)"
              @click.stop
              @update:model-value="toggleRow(row, $event === true)"
            />
          </div>
          <span class="vamis-crud-list-text">
            {{ listDisplayColumn?.name != null ? row[listDisplayColumn.name] ?? '' : '' }}
          </span>
        </div>
        <div v-if="!store.items.length && !listError" class="vamis-crud-list-empty">{{ t('placeholder.noData', { fallback: '暂无数据' }) }}</div>
      </div>
    </template>
    <Table v-else :class="resolveClassName(schema.tableClassName, toolbarData)">
      <TableHeader :class="resolveClassName(schema.headerClassName, toolbarData)">
        <TableRow>
          <TableHead v-if="selectable && multiple" class="w-10">
            <span class="vamis-crud-check">
              <Checkbox
                :model-value="allSelected ? true : someSelected ? 'indeterminate' : false"
                @update:model-value="toggleAll($event === true)"
              />
            </span>
          </TableHead>
          <TableHead
            v-for="(col, colIndex) in columns"
            :key="`${col.name || col.label || ''}`"
            :class="crudHeadClass(col, colIndex)"
            :style="crudHeadStyle(col, colIndex)"
            @click="toggleSort(col)"
          >
            <a
              v-if="isNested && colIndex === 0 && expandAllEnabled"
              class="vamis-table__expand-btn"
              :class="{ 'is-active': allCrudExpanded }"
              role="button"
              :aria-label="t('CRUD.runtime.expandAll', { fallback: '展开全部' })"
              @click.stop="toggleCrudExpandAll"
            >
              <VamisCaret variant="tree" />
            </a>
            {{ col.label || col.name }}{{ sortMark(col) }}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-if="!crudRowTree.length && !listError">
          <TableCell :colspan="Math.max(columns.length, 1) + (selectable ? 1 : 0)" class="vamis-crud__empty py-10 text-center">
            {{ t('placeholder.noData', { fallback: '暂无数据' }) }}
          </TableCell>
        </TableRow>
        <TableRow
          v-for="node in visibleCrudRows"
          :key="node.id"
          :data-state="nodeSelected(node) ? 'selected' : undefined"
          :class="{
            'is-checked': nodeSelected(node),
            'is-modified': crudNodeModified(node),
            'is-expanded': crudRowExpanded(node),
            'is-expandable': crudRowExpandable(node),
          }"
          @click="onCrudRowClick(node.data, $event, { index: node.index, indexPath: node.path })"
        >
          <TableCell v-if="selectable">
            <button
              v-if="!multiple"
              type="button"
              class="vamis-radio-dot"
              role="radio"
              :aria-checked="nodeSelected(node)"
              @click.stop="toggleRow(node.data, true)"
            />
            <span v-else class="vamis-crud-check">
              <Checkbox
                :model-value="nodePartial(node) ? 'indeterminate' : nodeSelected(node)"
                @click.stop
                @update:model-value="toggleRow(node.data, $event === true)"
              />
            </span>
          </TableCell>
          <TableCell
            v-for="(col, colIndex) in columns"
            :key="`${col.name || col.label || ''}`"
            :class="crudCellClass(col, colIndex)"
            :style="crudCellStyle(col, colIndex)"
          >
            <template v-if="isNested && colIndex === 0">
              <span
                class="vamis-table__indent"
                :style="{ paddingInlineStart: `calc(${node.depth - 1} * var(--table-tree-indent))` }"
              />
              <a
                v-if="crudRowExpandable(node)"
                class="vamis-table__expand-btn"
                :class="{ 'is-active': crudRowExpanded(node) }"
                role="button"
                :aria-expanded="crudRowExpanded(node)"
                @click.stop="toggleCrudRowExpanded(node)"
              >
                <VamisCaret variant="tree" />
              </a>
              <span v-else class="vamis-table__expand-space" />
            </template>
            <template v-if="col.type === 'operation'">
              <div class="flex gap-1">
                <SchemaRenderer
                  v-for="(btn, bi) in operationButtons(col)"
                  :key="bi"
                  :schema="operationButtonSchema(btn)"
                  :extra-data="node.data"
                />
              </div>
            </template>
            <template v-else>
              <CopyableHost
                :copyable="col.copyable"
                :name="col.name != null ? String(col.name) : ''"
                :data="node.data"
              >
                <QuickEditHost
                  :key="`qe-${node.id}-${quickEditResetVersion}`"
                  :schema="quickEditSchemaFor(col, node.data)"
                  :data="node.data"
                  @change="(values, immediate) => applyQuickEdit(node, col, values, immediate)"
                >
                  <RowValueHost
                    v-if="col.type && col.type !== 'text' && col.type !== 'plain'"
                    :isolate-names="isFormItemType(String(col.type))"
                    @change="onCellChange(node.data, $event)"
                  >
                    <SchemaRenderer :schema="cellSchema(col)" :extra-data="node.data" />
                  </RowValueHost>
                  <PopOverHost v-else :schema="col" :data="node.data">
                    <span>{{ crudCellText(col, node.data) }}</span>
                  </PopOverHost>
                </QuickEditHost>
              </CopyableHost>
            </template>
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
    <Spinner :schema="spinnerSchema" />
    </div>
    <div
      v-if="!isCardsMode && visibleFooterToolbar.length"
      class="vamis-table-foot-toolbar"
      :class="[toolbarClass, footerToolbarClass, resolveClassName(schema.footerClassName, toolbarData)]"
    >
      <div class="vamis-crud-toolbar">
        <div
          v-for="(node, index) in visibleFooterToolbar"
          :key="`footer-${index}`"
          class="vamis-crud-toolbar-item"
          :class="[
            `vamis-crud-toolbar-item--${footerNodeAlign(node)}`,
            { 'is-mobile': env.mobileUI === true },
          ]"
        >
          <div v-if="isBulkToolbar(node)" class="vamis-crud-actions">
            <SchemaRenderer
              v-for="(btn, bi) in bulkActions"
              :key="'fb-' + bi"
              :schema="bulkActionSchema(btn)"
              :extra-data="bulkData"
            />
          </div>
          <CrudPerPageSelect
            v-else-if="toolbarType(node) === 'switch-per-page'"
            :value="store.perPage"
            :options="perPageAvailable"
            :mobile="env.mobileUI === true"
            :pop-over-container-selector="schema.popOverContainerSelector"
            @change="(value) => onPagerChange(1, value)"
          />
          <div
            v-else-if="toolbarType(node) === 'load-more'"
            class="vamis-crud-load-more"
            :class="{ 'is-disabled': loadMoreNoMore || store.fetching }"
            role="button"
            @click="loadMore"
          >
            <span
              v-if="loadMoreShowIcon && store.fetching"
              class="vamis-crud-load-more__spinner"
              aria-hidden="true"
            />
            <span v-if="loadMoreShowText">{{ loadMoreText }}</span>
          </div>
          <span v-else-if="isStatisticsNode(node)" class="vamis-crud-statistics">{{ statisticsText }}</span>
          <Pagination
            v-else-if="toolbarType(node) === 'pagination'"
            :schema="toolbarPaginationSchema(node)"
            @page-change="onPagerChange"
          />
          <SchemaRenderer
            v-else-if="toolbarType(node) === 'filter-toggler'"
            :schema="filterTogglerSchema()"
          />
          <SchemaRenderer v-else :schema="footerNodeSchema(node)" />
        </div>
      </div>
    </div>
    </div>
    <ImageGallery
      v-if="crudGallery"
      :items="crudGallery.items"
      :index="crudGallery.index"
      :show-toolbar="crudGallery.showToolbar"
      :enlarge-with-gallary="true"
      :toolbar-actions="(crudGallery.toolbarActions as any)"
      :gallery-class="crudGallery.galleryClass"
      @close="crudGallery = null"
    />
  </div>
</template>
