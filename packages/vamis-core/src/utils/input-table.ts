/** InputTable 行身份、行数限制与行内校验：对齐 Amis InputTable.validate / entityId。 */

import { createObject } from '../context'
import { evalExpression, isVisible, resolveValue } from '../formula'
import type { TranslateFn } from '../locale'
import { isFormItemType } from '../schema-type-catalog'
import type { PlainObject, SchemaObject } from '../types'
import { validateValue } from '../validate'
import { comboRowScaffold } from './combo'
import { dataMapping } from './data-mapping'
import { getPathValue } from './path-value'
import { tableConditionMatch, tableSortRows } from './table'

export type InputTableRowError = {
  rowPath: string
  name: string
  message: string
}

export type InputTableKeyNode = {
  key: string
  children: InputTableKeyNode[]
}

let inputTableRowKeySeq = 0

/** Amis InputTable entityId：只给 Vue key 用，不写进表单值。 */
export function inputTableRowKey(): string {
  inputTableRowKeySeq += 1
  return `input-table-row-${inputTableRowKeySeq}`
}

function asRows(rows: unknown): PlainObject[] {
  if (!Array.isArray(rows)) return []
  return rows.map((row) => (
    row && typeof row === 'object' && !Array.isArray(row) ? (row as PlainObject) : {}
  ))
}

function childrenOf(row: PlainObject, childrenField: string): unknown[] {
  const kids = row[childrenField]
  return Array.isArray(kids) ? kids : []
}

/**
 * 对齐 Amis InputTable.resolveVariableProps。
 * 未写 / 非法回落 0 或 Infinity；maxLength 0 视为不限制。
 */
export function inputTableResolveLimit(
  schema: SchemaObject,
  data: PlainObject,
  key: 'minLength' | 'maxLength',
): number {
  const fallback = key === 'minLength' ? 0 : Number.POSITIVE_INFINITY
  const raw = schema[key]
  if (raw == null || raw === '' || raw === false) return fallback
  const resolved = typeof raw === 'string' ? resolveValue(raw, data) : raw
  const parsed = typeof resolved === 'number'
    ? resolved
    : Number.parseInt(String(resolved), 10)
  if (!Number.isFinite(parsed) || parsed < 0) return fallback
  if (key === 'maxLength' && parsed === 0) return Number.POSITIVE_INFINITY
  return parsed
}

/** Amis `maxLength ? maxLength > items.length : true`。 */
export function inputTableCanAdd(maxLength: number, count: number): boolean {
  return !maxLength || maxLength > count
}

/** Amis `minLength ? minLength < items.length : true`。 */
export function inputTableCanRemove(minLength: number, count: number): boolean {
  return !minLength || minLength < count
}

/**
 * 对齐 Amis InputTable `perPage`：表达式先 resolve，正整数才分页。
 * 未写 / 非法回落 0（不显示分页器）。
 */
export function inputTablePerPage(schema: SchemaObject, data: PlainObject): number {
  const raw = schema.perPage
  if (raw == null || raw === '' || raw === false) return 0
  const resolved = typeof raw === 'string' ? resolveValue(raw, data) : raw
  const parsed = typeof resolved === 'number'
    ? resolved
    : Number.parseInt(String(resolved), 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

export function inputTablePageCount(total: number, perPage: number): number {
  if (!perPage) return 1
  return Math.max(1, Math.ceil(Math.max(0, total) / perPage))
}

/** 对齐 Amis `transformState`：只 slice 顶层 items，length ≤ perPage 不切。 */
export function inputTableSlice<T>(items: T[], page: number, perPage: number): T[] {
  if (!perPage || items.length <= perPage) return items
  const current = Math.min(
    Math.max(1, page || 1),
    inputTablePageCount(items.length, perPage),
  )
  const start = (current - 1) * perPage
  return items.slice(start, start + perPage)
}

/** 对齐 Amis `activeRow`：`page = Math.ceil((index + 1) / perPage)`。 */
export function inputTablePageForIndex(index: number, perPage: number): number {
  if (!perPage || index < 0) return 1
  return Math.max(1, Math.ceil((index + 1) / perPage))
}

/** 当前页 / 当前列表里把 from 挪到 to。越界或同位返回副本。 */
export function inputTableReorder<T>(items: readonly T[], from: number, to: number): T[] {
  const next = items.slice()
  if (
    from === to
    || from < 0
    || to < 0
    || from >= next.length
    || to >= next.length
  ) {
    return next
  }
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

/**
 * 把当前页顶层重排写回完整数组。无 perPage 时 pageOrder 就是整表。
 * Amis InputTable `onChange(rows)` 只看见当前页，会把其它页冲掉；Vamis 补 offset。
 */
export function inputTableApplyPageOrder<T>(
  items: readonly T[],
  pageOrder: readonly T[],
  options: { page?: number; perPage?: number } = {},
): T[] {
  const perPage = options.perPage && options.perPage > 0 ? options.perPage : 0
  if (!perPage) return pageOrder.slice() as T[]
  const page = options.page && options.page > 0 ? options.page : 1
  const offset = (page - 1) * perPage
  if (offset < 0 || offset > items.length) return items.slice()
  const next = items.slice()
  next.splice(offset, pageOrder.length, ...pageOrder)
  return next
}

export type InputTableCellMode = 'edit' | 'static' | 'idle'

/**
 * 对齐 Amis `buildColumns` + `columnToQuickEdit()` + `buildItemProps.quickEditEnabled`。
 * - `edit`：确认态当前行 / `needConfirm: false`，无 type 补 input-text
 * - `static`：确认态其它行（quickEdit 关掉）。无 type 走 Amis TableCell 默认 `plain`（行内 `-`），表单项才收成 static
 * - `idle`：未开 addable/editable，无 type 当 PlainField；列 `quickEdit` 留给 QuickEditHost，显式表单项仍可点
 */
export function inputTableCellSchema(
  col: SchemaObject,
  mode: InputTableCellMode = 'edit',
  createMode = false,
): SchemaObject {
  const type = String(col.type || '')
  if (type === 'operation') return { ...col, label: false }

  // Amis：更新态（非新建行）优先用 quickEditOnUpdate，新建行仍用 quickEdit。
  const quickEdit = !createMode && Object.prototype.hasOwnProperty.call(col, 'quickEditOnUpdate')
    ? col.quickEditOnUpdate
    : col.quickEdit
  const { quickEdit: _quickEdit, quickEditOnUpdate: _quickEditOnUpdate, ...column } = col
  if (quickEdit === false || mode === 'static') {
    if (type && !isFormItemType(type) && type !== 'group') {
      return { ...col, label: false }
    }
    if (!type || type === 'plain' || type === 'tpl' || type === 'text') {
      return { ...column, type: 'plain', label: false }
    }
    return { ...column, type: 'static', label: false }
  }

  if (mode === 'idle') {
    if (!type || type === 'text' || type === 'tpl' || type === 'plain') {
      return {
        ...column,
        type: 'plain',
        label: false,
        ...(quickEdit && quickEdit !== false ? { quickEdit } : {}),
      }
    }
    // 显式表单项仍可点；Amis idle 的 isFormMode 不走铅笔。column 已剥掉 quickEdit。
    return { ...column, label: false }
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

/**
 * 对齐 Amis InputTable `needConfirm` + addable/editable：
 * 非确认模式或当前草稿行走 edit；确认态其它行 static；未开增删改走 idle。
 */
export function inputTableCellMode(options: {
  needConfirm: boolean
  editing: boolean
  wrapped: boolean
}): InputTableCellMode {
  if (!options.needConfirm || options.editing) return 'edit'
  if (options.wrapped) return 'static'
  return 'idle'
}

/** 对齐 Amis confirmEdit：成功响应按 replaceData 盖回当前行。 */
export function inputTableMergeRemote(
  item: PlainObject,
  remote: { ok?: boolean; data?: unknown; replaceData?: boolean } | null | undefined,
): PlainObject {
  if (!remote?.ok) return { ...item }
  const data = remote.data && typeof remote.data === 'object' && !Array.isArray(remote.data)
    ? (remote.data as PlainObject)
    : {}
  return remote.replaceData ? { ...data } : { ...item, ...data }
}

export function inputTableEnsureTreeKeys(
  keys: readonly InputTableKeyNode[],
  rows: unknown,
  childrenField = 'children',
  makeKey: () => string = inputTableRowKey,
): InputTableKeyNode[] {
  return asRows(rows).map((row, index) => {
    const prev = keys[index]
    return {
      key: prev?.key || makeKey(),
      children: inputTableEnsureTreeKeys(
        prev?.children || [],
        childrenOf(row, childrenField),
        childrenField,
        makeKey,
      ),
    }
  })
}

export function inputTableInsertKey(
  keys: readonly InputTableKeyNode[],
  parentPath: number[],
  index: number,
  makeKey: () => string = inputTableRowKey,
): InputTableKeyNode[] {
  if (!parentPath.length) {
    const node: InputTableKeyNode = { key: makeKey(), children: [] }
    const next = keys.slice()
    const at = Math.max(0, Math.min(index, next.length))
    next.splice(at, 0, node)
    return next
  }
  const [head, ...rest] = parentPath
  return keys.map((item, i) => {
    if (i !== head) return item
    return {
      ...item,
      children: inputTableInsertKey(item.children, rest, index, makeKey),
    }
  })
}

export function inputTableRemoveKey(
  keys: readonly InputTableKeyNode[],
  path: number[],
): InputTableKeyNode[] {
  if (!path.length) return keys.slice()
  const [head, ...rest] = path
  if (!rest.length) return keys.filter((_, i) => i !== head)
  return keys.map((item, i) => {
    if (i !== head) return item
    return { ...item, children: inputTableRemoveKey(item.children, rest) }
  })
}

export function inputTableKeyAt(
  keys: readonly InputTableKeyNode[],
  path: number[],
): string {
  let list: readonly InputTableKeyNode[] = keys
  let node: InputTableKeyNode | undefined
  for (const index of path) {
    node = list[index]
    if (!node) return path.join('.')
    list = node.children
  }
  return node?.key || path.join('.')
}

/**
 * 对齐 Amis InputTable.validate 列 unique：空值也参与比较，文案走 InputTable.uniqueError。
 * 只扫顶层 value 数组，不进 children。
 */
export function inputTableUniqueError(
  columns: SchemaObject[],
  rows: unknown[],
  translate: TranslateFn,
): string | null {
  const list = asRows(rows)
  for (const col of columns) {
    if (!col.unique || !col.name) continue
    const name = String(col.name)
    const exists: unknown[] = []
    for (const row of list) {
      const value = getPathValue(row, name)
      if (exists.includes(value)) {
        return translate('InputTable.uniqueError', {
          label: String(col.label || name),
        })
      }
      exists.push(value)
    }
  }
  return null
}

function childrenRows(row: PlainObject, childrenField: string): PlainObject[] {
  return asRows(childrenOf(row, childrenField))
}

/** 对齐 Amis `spliceTree`：`path` 末位是 splice 下标，`deleteCount=0` 为插入。 */
export function inputTableSplice(
  items: PlainObject[],
  path: number[],
  deleteCount: number,
  inserts: PlainObject[] = [],
  childrenField = 'children',
): PlainObject[] {
  if (!path.length) return items.slice()
  const list = items.map((row) => ({ ...row }))
  if (path.length === 1) {
    list.splice(path[0], deleteCount, ...inserts)
    return list
  }
  const [head, ...rest] = path
  return list.map((item, i) => {
    if (i !== head) return item
    return {
      ...item,
      [childrenField]: inputTableSplice(
        childrenRows(item, childrenField),
        rest,
        deleteCount,
        inserts,
        childrenField,
      ),
    }
  })
}

export function inputTableGetAt(
  items: PlainObject[],
  path: number[],
  childrenField = 'children',
): PlainObject | undefined {
  let list: PlainObject[] | undefined = items
  let node: PlainObject | undefined
  for (const index of path) {
    node = list?.[index]
    if (!node) return undefined
    list = childrenRows(node, childrenField)
  }
  return node
}

/** `addItem` 单点插入：数字或 `"1.2"` 树路径。没写则追加。 */
export function inputTableInsertPath(index: unknown): number[] {
  if (typeof index === 'number' && Number.isInteger(index) && index >= 0) return [index]
  if (typeof index === 'string' && /^\d+(\.\d+)*$/.test(index.trim())) {
    return index.trim().split('.').map((n) => Number.parseInt(n, 10))
  }
  return []
}

/** `deleteItem`：`"1,2,3"` 或 `"1.2"` 多路径。 */
export function inputTableParseIndexPaths(index: unknown): number[][] {
  if (typeof index === 'number' && Number.isInteger(index) && index >= 0) return [[index]]
  if (index == null || index === '') return []
  return String(index)
    .split(',')
    .map((part) => part.trim().split('.').map((n) => Number.parseInt(n, 10)))
    .filter((path) => path.length > 0 && path.every((n) => Number.isInteger(n) && n >= 0))
}

/** 从右向左删，避免下标失效。对齐 Amis deleteItem indexes.sort。 */
export function inputTableComparePaths(a: number[], b: number[]): number {
  const len = Math.max(a.length, b.length)
  for (let i = 0; i < len; i++) {
    const aVal = a[i] || 0
    const bVal = b[i] || 0
    if (aVal !== bVal) return bVal - aVal
  }
  return 0
}

export function inputTableIncomingItems(
  incoming: unknown,
  existing: PlainObject[],
  valueField?: string,
): PlainObject[] {
  const list = (Array.isArray(incoming) ? incoming : [incoming]).filter(
    (item): item is PlainObject => !!item && typeof item === 'object' && !Array.isArray(item),
  )
  if (!valueField) return list
  return list.filter(
    (item) => !existing.some((row) => row[valueField] == item[valueField]),
  )
}

export function inputTableDeleteByIndexes(
  items: PlainObject[],
  index: unknown,
  childrenField = 'children',
): { items: PlainObject[]; deleted: PlainObject[] } {
  const deleted: PlainObject[] = []
  let next = items
  for (const path of inputTableParseIndexPaths(index).sort(inputTableComparePaths)) {
    const found = inputTableGetAt(next, path, childrenField)
    if (!found) continue
    deleted.push(found)
    next = inputTableSplice(next, path, 1, [], childrenField)
  }
  return { items: next, deleted }
}

function walkRows(
  items: PlainObject[],
  childrenField: string,
  parent: number[] = [],
): { path: number[]; item: PlainObject }[] {
  const out: { path: number[]; item: PlainObject }[] = []
  items.forEach((item, index) => {
    const path = [...parent, index]
    out.push({ path, item })
    const kids = childrenRows(item, childrenField)
    if (kids.length) out.push(...walkRows(kids, childrenField, path))
  })
  return out
}

export function inputTableDeleteByCondition(
  items: PlainObject[],
  condition: unknown,
  childrenField = 'children',
): { items: PlainObject[]; deleted: PlainObject[] } {
  const deleted: PlainObject[] = []
  const matches = walkRows(items, childrenField)
    .filter((entry) => tableConditionMatch(condition, entry.item))
    .map((entry) => entry.path)
    .sort(inputTableComparePaths)
  let next = items
  for (const path of matches) {
    const found = inputTableGetAt(next, path, childrenField)
    if (!found) continue
    deleted.push(found)
    next = inputTableSplice(next, path, 1, [], childrenField)
  }
  return { items: next, deleted }
}

export function inputTableFindPathByValue(
  items: PlainObject[],
  value: unknown,
  valueField: string,
  childrenField = 'children',
  parent: number[] = [],
): number[] | null {
  for (let i = 0; i < items.length; i++) {
    const path = [...parent, i]
    if (items[i]?.[valueField] == value) return path
    const found = inputTableFindPathByValue(
      childrenRows(items[i], childrenField),
      value,
      valueField,
      childrenField,
      path,
    )
    if (found) return found
  }
  return null
}

/** 行内 required / validations；children 行树递归，不把子项收成父表单字段。 */
export function inputTableValidateRows(
  columns: SchemaObject[],
  rows: unknown[],
  translate?: TranslateFn,
  childrenField = 'children',
  pathPrefix = '',
): InputTableRowError[] {
  const items = columns.map(col => inputTableCellSchema(col))
  const failures: InputTableRowError[] = []
  asRows(rows).forEach((row, index) => {
    const rowPath = pathPrefix ? `${pathPrefix}.${index}` : String(index)
    for (const item of items) {
      if (!item.name) continue
      if (!isVisible(item, row)) continue
      const name = String(item.name)
      const message = validateValue(item, getPathValue(row, name), row, translate)
      if (message) failures.push({ rowPath, name, message })
    }
    const kids = childrenOf(row, childrenField)
    if (kids.length) {
      failures.push(
        ...inputTableValidateRows(columns, kids, translate, childrenField, rowPath),
      )
    }
  })
  return failures
}

export type InputTableMatchFn = (
  items: PlainObject[],
  itemsRaw: PlainObject[],
  options: { query: PlainObject; columns: SchemaObject[]; matchSorter?: unknown },
) => PlainObject[]

/** 对齐 Amis InputTable `copyItem`：`copyData` 默认 `{&: $$}`，在 `createObject(parent, src)` 上 mapping。 */
/**
 * 对齐 Amis InputTable `childrenAddable`：boolean 或行表达式，且 `showTableAddBtn !== false`。
 * 行数据需带 `index`（Amis `row.locals`）。
 */
export function inputTableCanAddChild(
  schema: SchemaObject,
  row: PlainObject,
): boolean {
  if (schema.showTableAddBtn === false) return false
  const rule = schema.childrenAddable
  if (!rule) return false
  return typeof rule === 'string' ? evalExpression(rule, row) : true
}

/** Amis `subAddItem(index + '.-1')`：splice 下标是父路径再跟 0，插成第一个孩子。 */
export function inputTableChildPath(parentPath: number[]): number[] {
  return [...parentPath, 0]
}

/** 对齐 Amis `editIndex === convertToRawPath(item.path)`：草稿只认路径，不认行对象身份。 */
export function inputTableIsPendingPath(
  rowPath: string,
  pending: { parentPath: readonly number[]; index: number } | null | undefined,
): boolean {
  if (!pending) return false
  return rowPath === [...pending.parentPath, pending.index].join('.')
}

/**
 * 对齐 Amis `addItem` scaffold：`dataMapping(scaffold, injectObjectChain(data, { parent }))`。
 * 子行才传 parent；兄弟新增 parent 可省略。
 */
export function inputTableScaffoldRow(
  schema: SchemaObject,
  data: PlainObject,
  parent?: PlainObject,
): PlainObject {
  const seeded = comboRowScaffold(schema)
  const raw = seeded && typeof seeded === 'object' && !Array.isArray(seeded)
    ? { ...(seeded as PlainObject) }
    : {}
  const mapped = dataMapping(raw, createObject(data, parent ? { parent } : {}))
  if (mapped && typeof mapped === 'object' && !Array.isArray(mapped)) {
    return mapped as PlainObject
  }
  return raw
}

/** 只替换 `parentPath` 下那一层兄弟，不拍扁整棵树。顶层 `parentPath=[]`。 */
export function inputTableApplySiblingOrder<T extends PlainObject>(
  items: readonly T[],
  parentPath: number[],
  siblingOrder: readonly T[],
  childrenField = 'children',
): T[] {
  if (!parentPath.length) return siblingOrder.slice() as T[]
  const [head, ...rest] = parentPath
  return items.map((item, i) => {
    if (i !== head) return item
    if (!rest.length) {
      return { ...item, [childrenField]: siblingOrder.slice() }
    }
    return {
      ...item,
      [childrenField]: inputTableApplySiblingOrder(
        childrenRows(item, childrenField) as T[],
        rest,
        siblingOrder,
        childrenField,
      ),
    }
  }) as T[]
}

export function inputTableCopyData(
  copyData: unknown,
  parent: PlainObject,
  src: PlainObject,
): PlainObject {
  const mapping = copyData && typeof copyData === 'object' && !Array.isArray(copyData)
    ? copyData
    : { '&': '$$' }
  const mapped = dataMapping(mapping, createObject(parent, src))
  if (mapped && typeof mapped === 'object' && !Array.isArray(mapped)) {
    return { ...(mapped as PlainObject) }
  }
  return { ...src }
}

/** 函数直接用；字符串只在 `env.trusted` 编译。签名对齐 Amis `matchFunc(items, itemsRaw, options)`。 */
export function compileInputTableMatchFunc(raw: unknown, trusted: boolean): InputTableMatchFn | null {
  if (typeof raw === 'function') return raw as InputTableMatchFn
  if (typeof raw !== 'string' || !raw.trim() || !trusted) return null
  try {
    return new Function('items', 'itemsRaw', 'options', raw) as InputTableMatchFn
  } catch {
    return null
  }
}

function queryHasValue(value: unknown): boolean {
  if (value == null || value === '') return false
  return !(Array.isArray(value) && value.length === 0)
}

function filterTokens(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter(queryHasValue).map(String)
  if (typeof value === 'string' && value.includes(',')) {
    return value.split(',').map((item) => item.trim()).filter(Boolean)
  }
  return [String(value)]
}

function applyColumnFilters<T extends PlainObject>(
  items: T[],
  query: PlainObject,
  columns: SchemaObject[],
): T[] {
  let next = items
  for (const column of columns) {
    const key = column.name == null ? '' : String(column.name)
    if (!key || (!column.searchable && !column.filterable)) continue
    const value = Object.prototype.hasOwnProperty.call(query, key)
      ? query[key]
      : getPathValue(query, key)
    if (!queryHasValue(value)) continue
    const tokens = filterTokens(value).map((token) => token.toLowerCase())
    if (!tokens.length) continue
    next = next.filter((item) => {
      const hay = String(getPathValue(item, key) ?? '').toLowerCase()
      return tokens.some((token) => hay.includes(token))
    })
  }
  return next
}

/**
 * 对齐 Amis `transformState` / `applyFilters`：先去掉 `orderBy` / `orderDir`，
 * 剩余 query 按列 `searchable` / `filterable` 做 CONTAINS（或 `matchFunc`），再 `sortArray`。
 * 分页仍由 `inputTableSlice` 负责。
 */
export function inputTableApplyQuery<T extends PlainObject>(
  items: readonly T[],
  query: PlainObject | undefined,
  columns: SchemaObject[],
  matchFunc?: InputTableMatchFn | null,
): T[] {
  const raw = query && typeof query === 'object' ? query : {}
  const rest: PlainObject = { ...raw }
  const orderBy = rest.orderBy
  const orderDir = rest.orderDir
  delete rest.orderBy
  delete rest.orderDir

  let next = items.slice() as T[]
  const hasFilter = Object.keys(rest).some((key) => queryHasValue(rest[key]))
  if (hasFilter) {
    if (matchFunc) {
      try {
        const result = matchFunc(next, items.slice() as T[], { query: rest, columns })
        if (Array.isArray(result)) next = result as T[]
      } catch {
        next = applyColumnFilters(next, rest, columns)
      }
    } else {
      next = applyColumnFilters(next, rest, columns)
    }
  }

  if (orderBy != null && String(orderBy) !== '') {
    const dir = typeof orderDir === 'string' && /desc/i.test(String(orderDir)) ? 'desc' : 'asc'
    const key = String(orderBy)
    next = tableSortRows(next, dir, (row) => getPathValue(row, key))
  }
  return next
}

export type InputTableRowEventName = 'rowClick' | 'rowDbClick' | 'rowMouseEnter' | 'rowMouseLeave'

/**
 * 对齐 Amis Table `handleRowClick` / `handleRowDbClick` / `handleRowMouseEnter` / `handleRowMouseLeave`。
 * InputTable 把 `onEvent` 转给内层 Table，所以 payload 跟 Table 一样；只有 `rowClick` 带兼容字段 `rowItem`。
 */
export function inputTableRowEventPayload(
  row: { data: PlainObject; index: number; path: string },
  kind: InputTableRowEventName,
): PlainObject {
  if (kind === 'rowClick') {
    return {
      rowItem: row.data,
      item: row.data,
      index: row.index,
      indexPath: row.path,
    }
  }
  return {
    item: row.data,
    index: row.index,
    indexPath: row.path,
  }
}

/** 对齐 Amis Table：`defer: true` 且还没拉过时也算可展开。 */
export function inputTableIsDeferred(data: PlainObject, loaded = false): boolean {
  return !!data.defer && !loaded
}

/** 对齐 Amis `loadDeferredRow`：行上的 `deferApi` 优先于表格。 */
export function inputTableDeferApiOf(row: PlainObject, schema: SchemaObject): unknown {
  return row.deferApi || schema.deferApi
}
