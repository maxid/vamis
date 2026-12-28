<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import {
  SchemaRenderer,
  cardsCardSchema,
  cardsCheckAll,
  cardsCheckOnItemClick,
  cardsColumnsCount,
  cardsFooter,
  cardsHeader,
  cardsHideCheckToggler,
  cardsItemClassName,
  cardsMasonry,
  cardsMasonryClassName,
  cardsMultiple,
  cardsPlaceholderNode,
  cardsSelectable,
  cardsSource,
  cardsTitle,
  createVamisEvent,
  eventEvalData,
  getByPath,
  resolveClassName,
  runOnEvent,
  setByPathCopy,
  useCustomStyle,
  useEnv,
  useFormApi,
  useOverlay,
  useScope,
  useScoped,
  type CustomStyleClassName,
  type SchemaObject,
} from '@maxid-open/vamis-core'
import { Button, VamisIcon } from '@maxid-open/vamis-ui'
import { matchListRows } from './list-utils'
import { useCrudHost } from './data/crudHost'
import RowValueHost from './data/RowValueHost.vue'
import { provideCardsSelect } from './cardsSelect'
import { consumeSortableDrag, useSortableDrag } from './useSortable'
import { useActionLoading } from '../actionLoadingContext'
import { registerComponentRuntimeLocales, translateComponentRuntime } from '../component-runtime-locale'
import { CARDS_RUNTIME_LOCALES } from './Cards.locale'

registerComponentRuntimeLocales(CARDS_RUNTIME_LOCALES)

const props = defineProps<{
  schema: SchemaObject
  data: Record<string, any>
  items?: Record<string, any>[]
}>()

const host = useCrudHost()
const scoped = useScoped()
const env = useEnv()
const overlay = useOverlay()
const form = useFormApi()
const scope = useScope()
const actionLoading = useActionLoading()
const CARDS_CUSTOM_STYLE_CLASSES: CustomStyleClassName[] = [
  { key: 'baseControlClassName' },
]
const { themeClass: cardsThemeClass, wrapperClass: cardsWrapperClass } =
  useCustomStyle(() => props.schema, { classNames: CARDS_CUSTOM_STYLE_CLASSES })
const ORIGIN = Symbol('cardsOrigin')
const localSelected = ref<Record<string, any>[]>([])
const localRows = ref<Record<string, any>[] | null>(null)
const snapshot = ref<Record<string, any>[] | null>(null)
const dragging = ref(false)
const moved = ref(0)
const bodyEl = ref<HTMLElement | null>(null)
const rows = computed(() => {
  if (localRows.value) return localRows.value
  return cardsSource(props.schema, props.data || {}, props.items)
})
function asSchema(node: unknown): SchemaObject {
  return node as SchemaObject
}
const card = computed(() => cardsCardSchema(props.schema))
const title = computed(() => cardsTitle(props.schema, props.data || {}))
const masonry = computed(() => cardsMasonry(props.schema))
const columnsCount = computed(() => cardsColumnsCount(props.schema))
const placeholder = computed(() => {
  const raw = props.schema.placeholder
  if (raw == null || raw === '' || raw === 'placeholder.noData' || typeof raw === 'object') {
    return env.translate('placeholder.noData')
  }
  return env.translate(String(raw))
})
const placeholderNode = computed(() => cardsPlaceholderNode(props.schema))
const header = computed(() => cardsHeader(props.schema))
const footer = computed(() => cardsFooter(props.schema))
const selectable = computed(() => cardsSelectable(props.schema))
const checkOnItemClick = computed(() => cardsCheckOnItemClick(props.schema))
const hideCheckToggler = computed(() => cardsHideCheckToggler(props.schema))
const multiple = computed(() => cardsMultiple(props.schema))
const checkAll = computed(() => cardsCheckAll(props.schema))
const headerClass = computed(() => resolveClassName(props.schema.headerClassName, props.data || {}))
const footerClass = computed(() => resolveClassName(props.schema.footerClassName, props.data || {}))
const masonryClass = computed(() => {
  if (!masonry.value) return ''
  const raw = props.schema.itemClassName
  const base =
    columnsCount.value > 0 || raw == null || typeof raw === 'string'
      ? cardsItemClassName(props.schema)
      : String(resolveClassName(raw, props.data || {}) || '')
  return cardsMasonryClassName(base)
})
function itemClass(row: Record<string, any>, index: number) {
  const raw = props.schema.itemClassName
  if (columnsCount.value > 0 || raw == null || typeof raw === 'string') {
    return cardsItemClassName(props.schema)
  }
  return resolveClassName(raw, { ...(props.data || {}), ...row, index })
}

function rowKey(row: Record<string, any>) {
  if (host?.primaryField && row[host.primaryField] != null && row[host.primaryField] !== '') {
    return String(row[host.primaryField])
  }
  return row.id != null && row.id !== '' ? String(row.id) : JSON.stringify(row)
}

function selectedList() {
  return host ? host.selectedItems : localSelected.value
}

function itemKey(row: Record<string, any>) {
  if (row.cardsItemKey != null && row.cardsItemKey !== '') return String(row.cardsItemKey)
  return rowKey(row)
}

function sourceRow(row: Record<string, any>) {
  const key = itemKey(row)
  return rows.value.find((item) => rowKey(item) === key) || row
}

function isSelected(row: Record<string, any>) {
  const key = itemKey(row)
  return selectedList().some((item) => rowKey(item) === key)
}

function setSelected(items: Record<string, any>[]) {
  if (host) host.setSelectedItems(items)
  else localSelected.value = items
}

function eventCtx(name: string, extra: Record<string, unknown>, native?: Event) {
  const payload = { ...(props.data || {}), ...extra }
  const event = createVamisEvent(name, payload, native)
  return {
    event,
    ctx: {
      env,
      data: eventEvalData(payload, event),
      scoped,
      overlay,
      form,
      scope: scope.value,
      loading: actionLoading,
      event,
    },
  }
}

async function emitSelected() {
  const selectItems = selectedList()
  const keys = new Set(selectItems.map((item) => rowKey(item)))
  const unSelectItems = rows.value.filter((item) => !keys.has(rowKey(item)))
  const { ctx } = eventCtx('selected', { selectItems, unSelectItems })
  await runOnEvent(props.schema, 'selected', ctx)
}

async function emitSelectedChange(item: Record<string, any>) {
  const { ctx } = eventCtx('selectedChange', { item })
  await runOnEvent(props.schema, 'selectedChange', ctx)
}

function dataOf(row: Record<string, any>) {
  const out: Record<string, any> = {}
  for (const key of Object.keys(row)) out[key] = row[key]
  return out
}

function stampOrigin(row: Record<string, any>, orig?: Record<string, any>) {
  const copy = dataOf(row)
  ;(copy as Record<PropertyKey, unknown>)[ORIGIN] = orig ? dataOf(orig) : dataOf(row)
  return copy
}

function originOf(row: Record<string, any>) {
  return (row as Record<PropertyKey, unknown>)[ORIGIN] as Record<string, any> | undefined
}

function rowIsModified(row: Record<string, any>) {
  const orig = originOf(row)
  if (!orig) return false
  const keys = new Set([...Object.keys(row), ...Object.keys(orig)])
  for (const key of keys) {
    const a = row[key]
    const b = orig[key]
    if (Object.is(a, b)) continue
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      try {
        if (JSON.stringify(a) !== JSON.stringify(b)) return true
      } catch {
        return true
      }
      continue
    }
    return true
  }
  return false
}

function isModified(row?: Record<string, any>) {
  if (!row) return false
  const i = Number(row.index)
  const list = localRows.value || rows.value
  if (Number.isFinite(i) && i >= 0 && i < list.length) return rowIsModified(list[i])
  const key = itemKey(row)
  const found = list.find((item) => rowKey(item) === key)
  return found ? rowIsModified(found) : false
}

function adoptRows(list: Record<string, any>[]) {
  return list.map((row) => stampOrigin(row))
}

function ensureLocal() {
  if (!localRows.value) localRows.value = adoptRows(rows.value)
}

/**
 * 卡片里脱离表单的表单项写回这一行。Card 自己有数据域，SchemaRenderer 会先写本层再交给这里。
 * 行记录整体换新并保住 ORIGIN；init 写入算原始值，不进「修改了内容」。
 */
function onRowChange(row: Record<string, any>, payload: { name: string; value: unknown; init: boolean }) {
  if (!payload.name) return
  ensureLocal()
  const key = rowKey(row)
  const patch = (item: Record<string, any>) => {
    if (rowKey(item) !== key) return item
    if (getByPath(item, payload.name) === payload.value) return item
    const next = setByPathCopy(dataOf(item), payload.name, payload.value)
    return stampOrigin(next, payload.init ? next : originOf(item) || dataOf(item))
  }
  localRows.value = (localRows.value || []).map(patch)
  setSelected(selectedList().map(patch))
}

function applySetValue(
  values: Record<string, unknown> | unknown[] | undefined,
  replace?: boolean,
  index?: unknown,
  condition?: unknown,
) {
  ensureLocal()
  const data = props.data || {}
  if (index != null || condition != null) {
    const next = (localRows.value || []).slice()
    const targets = matchListRows(next, data, index, condition)
    const patch = (values && typeof values === 'object' && !Array.isArray(values) ? values : {}) as Record<string, any>
    for (const i of targets) {
      const current = next[i]
      if (!current) continue
      const orig = originOf(current) || dataOf(current)
      const patched = replace ? dataOf(patch) : { ...dataOf(current), ...patch }
      next[i] = stampOrigin(patched, orig)
    }
    localRows.value = next
    return
  }
  if (Array.isArray(values)) {
    localRows.value = adoptRows(values as Record<string, any>[])
    setSelected([])
    return
  }
  const next = values?.items ?? values?.rows
  if (Array.isArray(next)) {
    localRows.value = adoptRows(next as Record<string, any>[])
    setSelected([])
  }
}

useSortableDrag({
  target: () => bodyEl.value,
  enabled: () => dragging.value,
  deps: () => [rows.value.length],
  options: () => ({
    animation: 150,
    handle: '.vamis-card-drag',
    ghostClass: 'is-dragging',
    onEnd(event) {
      const indexes = consumeSortableDrag(event)
      if (!indexes) return
      const { from, to } = indexes
      ensureLocal()
      const next = (localRows.value || []).slice()
      const [movedRow] = next.splice(from, 1)
      next.splice(to, 0, movedRow)
      localRows.value = next
      if (!snapshot.value) snapshot.value = rows.value.map((row) => ({ ...row }))
      moved.value += 1
    },
  }),
})

async function toggle(row: Record<string, any>, checked?: boolean) {
  const actual = sourceRow(row)
  const on = checked == null ? !isSelected(actual) : checked
  if (!multiple.value) {
    setSelected(on ? [actual] : [])
  } else if (on) {
    if (!isSelected(actual)) setSelected([...selectedList(), actual])
  } else {
    const key = rowKey(actual)
    setSelected(selectedList().filter((item) => rowKey(item) !== key))
  }
  await emitSelectedChange(actual)
  await emitSelected()
}

async function onItemClick(row: Record<string, any>, native: MouseEvent) {
  const actual = sourceRow(row)
  const index = Number(row.index)
  const { ctx } = eventCtx(
    'rowClick',
    { item: actual, index: Number.isFinite(index) ? index : rows.value.indexOf(actual) },
    native,
  )
  await runOnEvent(props.schema, 'rowClick', ctx)
}

provideCardsSelect({
  selectable,
  checkOnItemClick,
  hideCheckToggler,
  multiple,
  dragging: computed(() => dragging.value),
  isSelected,
  isModified,
  toggle,
  onItemClick,
})

const allChecked = computed(
  () => rows.value.length > 0 && rows.value.every((row) => isSelected(row)),
)
const showCheckAllBtn = computed(
  () =>
    selectable.value &&
    checkAll.value &&
    multiple.value &&
    rows.value.length > 0 &&
    !dragging.value,
)
const showHeaderCheckAll = computed(() => showCheckAllBtn.value)
const showFooterCheckAll = computed(() => showCheckAllBtn.value)
const modifiedRows = computed(() => {
  const out: Array<{ row: Record<string, any>; index: number }> = []
  ;(localRows.value || []).forEach((row, index) => {
    if (rowIsModified(row)) out.push({ row, index })
  })
  return out
})
const modifiedCount = computed(() => modifiedRows.value.length)
const showQuickSave = computed(() => modifiedCount.value > 0 && props.schema.hideQuickSaveBtn !== true)
const unsaved = computed(() => showQuickSave.value || moved.value > 0)
const tModifiedTip = computed(() =>
  translateComponentRuntime(env, 'Cards.runtime.modifiedTip', {
    data: { count: modifiedCount.value },
    fallback: '当前有 {{count}} 条记录修改了内容, 但并没有提交。请选择:',
  }),
)
const tOrderTip = computed(() =>
  translateComponentRuntime(env, 'Cards.runtime.orderTip', {
    data: { count: moved.value },
    fallback: '当前有 {{count}} 条记录修改了顺序, 但并没有提交。请选择:',
  }),
)
const tSubmit = computed(() =>
  translateComponentRuntime(env, 'Cards.runtime.submit', { fallback: '提交' }),
)
const tDiscard = computed(() =>
  translateComponentRuntime(env, 'Cards.runtime.discard', { fallback: '放弃' }),
)
const tSelectAll = computed(() =>
  translateComponentRuntime(env, 'Cards.runtime.selectAll', { fallback: '全选' }),
)
const tToggleSelectAll = computed(() =>
  translateComponentRuntime(env, 'Cards.runtime.toggleSelectAll', { fallback: '切换全选' }),
)
const tDragTip = computed(() =>
  translateComponentRuntime(env, 'Cards.runtime.dragTip', { fallback: '请拖动顶部的按钮进行排序' }),
)

async function toggleCheckAll() {
  if (allChecked.value) setSelected([])
  else setSelected(rows.value.slice())
  await emitSelected()
}

async function saveOrder() {
  const movedItems = (localRows.value || []).map((row) => ({ ...row }))
  const { event, ctx } = eventCtx('orderChange', { movedItems })
  await runOnEvent(props.schema, 'orderChange', ctx)
  if (event.prevented) return
  snapshot.value = movedItems
  moved.value = 0
  dragging.value = false
}

async function submitQuickEdit() {
  const list = localRows.value
  const modified = modifiedRows.value
  if (!list || !modified.length) return
  const rows = modified.map(({ row }) => dataOf(row))
  const rowsDiff = modified.map(({ row }) => {
    const origin = originOf(row) || {}
    const diff: Record<string, any> = {}
    for (const key of Object.keys(row)) {
      if (!Object.is(row[key], origin[key])) diff[key] = row[key]
    }
    return diff
  })
  const rowsOrigin = modified.map(({ row }) => dataOf(originOf(row) || {}))
  const indexes = modified.map(({ index }) => index)
  const modifiedIndexes = new Set(indexes)
  const unModifiedItems = list
    .filter((_, index) => !modifiedIndexes.has(index))
    .map((row) => dataOf(row))
  const { event, ctx } = eventCtx('quickEditSubmit', {
    rows,
    rowsDiff,
    rowsOrigin,
    indexes,
    unModifiedItems,
  })
  await runOnEvent(props.schema, 'quickEditSubmit', ctx)
  if (event.prevented) return
  localRows.value = (localRows.value || list).map((row) => stampOrigin(row))
}

function resetModified() {
  if (!localRows.value) return
  localRows.value = localRows.value.map((row) => {
    const orig = originOf(row)
    return orig ? stampOrigin(orig, orig) : stampOrigin(row)
  })
}

function resetOrder() {
  if (snapshot.value) localRows.value = snapshot.value.map((row) => ({ ...row }))
  moved.value = 0
  dragging.value = false
}

const cardsApi = {
  name: String(props.schema.id || props.schema.name || ''),
  id: props.schema.id ? String(props.schema.id) : undefined,
  getData: () => ({
    items: rows.value,
    rows: rows.value,
    total: rows.value.length,
    selectedItems: selectedList(),
  }),
  setData: (
    values?: Record<string, unknown> | unknown[],
    replace?: boolean,
    index?: unknown,
    condition?: unknown,
  ) => applySetValue(values, replace, index, condition),
  async doAction(action: { actionType?: string; args?: Record<string, unknown> }) {
    const type = action?.actionType
    const args = action?.args || {}
    if (type === 'selectAll') {
      setSelected(rows.value.slice())
      await emitSelected()
    } else if (type === 'clearAll') {
      setSelected([])
      await emitSelected()
    } else if (type === 'select') {
      const indexes = matchListRows(rows.value, props.data || {}, args.index, args.condition)
      setSelected(indexes.map((i) => rows.value[i]).filter(Boolean) as Record<string, any>[])
      await emitSelected()
    } else if (type === 'initDrag') {
      ensureLocal()
      if (!snapshot.value) snapshot.value = (localRows.value || []).map((row) => ({ ...row }))
      setSelected([])
      dragging.value = true
      await emitSelected()
    } else if (type === 'cancelDrag') {
      dragging.value = false
    } else if (type === 'setValue') {
      cardsApi.setData(
        (args.value || {}) as Record<string, unknown>,
        Boolean(args.replace),
        args.index,
        args.condition,
      )
    } else if (type === 'submitQuickEdit') {
      await submitQuickEdit()
    }
  },
}
scoped?.register(cardsApi as never)
onBeforeUnmount(() => {
  scoped?.unregister(cardsApi as never)
})
</script>

<template>
  <div
    class="vamis-cards-wrap"
    :class="[
      { 'is-unsaved': unsaved },
      cardsThemeClass('baseControlClassName'),
      cardsWrapperClass,
    ]"
  >
    <div v-if="showQuickSave" class="vamis-cards-title">
      {{ tModifiedTip }}
      <Button type="button" size="xs" variant="success" class="m-l-sm" @click="submitQuickEdit">
        <VamisIcon name="check" class="icon m-r-xs" />
        {{ tSubmit }}
      </Button>
      <Button type="button" size="xs" variant="destructive" class="m-l-sm" @click="resetModified">
        <VamisIcon name="close" class="icon m-r-xs" />
        {{ tDiscard }}
      </Button>
    </div>
    <div v-else-if="moved" class="vamis-cards-title">
      {{ tOrderTip }}
      <Button type="button" size="xs" variant="success" class="m-l-sm" @click="saveOrder">
        <VamisIcon name="check" class="icon m-r-xs" />
        {{ tSubmit }}
      </Button>
      <Button type="button" size="xs" variant="destructive" class="m-l-sm" @click="resetOrder">
        <VamisIcon name="close" class="icon m-r-xs" />
        {{ tDiscard }}
      </Button>
    </div>
    <div v-else-if="title" class="vamis-cards-title">{{ title }}</div>
    <div v-if="header.length" class="vamis-cards-header" :class="headerClass">
      <SchemaRenderer v-for="(node, i) in header" :key="'h' + i" :schema="asSchema(node)" />
    </div>
    <div v-if="showHeaderCheckAll || dragging || $slots.headerToolbar" class="vamis-cards-toolbar">
      <div v-if="showHeaderCheckAll || dragging" class="vamis-cards-actions">
        <Button
          v-if="showHeaderCheckAll"
          type="button"
          size="sm"
          :variant="allChecked ? 'default' : 'outline'"
          :title="tToggleSelectAll"
          @click="toggleCheckAll"
        >
          {{ tSelectAll }}
        </Button>
      </div>
      <slot name="headerToolbar" />
      <div v-if="dragging" class="vamis-cards-dragTip">{{ tDragTip }}</div>
    </div>
    <div
      v-if="rows.length"
      ref="bodyEl"
      class="vamis-cards"
      :class="[masonryClass, { 'is-masonry': masonry }]"
    >
      <div v-for="(row, i) in rows" :key="i" class="vamis-cards-item" :class="itemClass(row, i)">
        <RowValueHost isolate-names @change="onRowChange(row, $event)">
          <SchemaRenderer :schema="asSchema(card)" :extra-data="{ ...row, index: i, cardsItemKey: rowKey(row) }" />
        </RowValueHost>
      </div>
    </div>
    <div v-else class="vamis-cards-placeholder">
      <SchemaRenderer v-if="placeholderNode" :schema="asSchema(placeholderNode)" />
      <template v-else>{{ placeholder }}</template>
    </div>
    <div v-if="showFooterCheckAll || $slots.footerToolbar" class="vamis-cards-toolbar">
      <div v-if="showFooterCheckAll" class="vamis-cards-actions">
        <Button
          type="button"
          size="sm"
          :variant="allChecked ? 'default' : 'outline'"
          :title="tToggleSelectAll"
          @click="toggleCheckAll"
        >
          {{ tSelectAll }}
        </Button>
      </div>
      <slot name="footerToolbar" />
    </div>
    <div v-if="footer.length" class="vamis-cards-footer" :class="footerClass">
      <SchemaRenderer v-for="(node, i) in footer" :key="'f' + i" :schema="asSchema(node)" />
    </div>
  </div>
</template>
