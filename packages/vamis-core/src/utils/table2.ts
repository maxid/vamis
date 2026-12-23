/** Table2。对齐 Amis Table2：默认 source `${items}`、keyField id、columnsTogglable auto（叶列 > 5）。 */

import { evalExpression, filterTpl, resolveValue } from '../formula'
import type { PlainObject } from '../types'

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

const PURE_VAR = /^\$[a-zA-Z_][\w.]*$/
const SIZES = new Set(['large', 'default', 'small'])

export type Table2Size = 'large' | 'default' | 'small'
export type Table2SelectionType = '' | 'checkbox' | 'radio'
export type Table2SelectionAction = 'all' | 'none' | 'invert' | 'odd' | 'even'
export type Table2Column = Record<string, unknown> & {
  name?: string
  title?: unknown
  label?: unknown
  type?: string
  tpl?: unknown
  sorter?: unknown
  sortable?: unknown
  children?: Table2Column[]
  width?: unknown
}

function readPath(data: PlainObject, path: string): unknown {
  let cur: unknown = data
  for (const key of path.split('.')) {
    if (cur == null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[key]
  }
  return cur
}

function asRows(value: unknown): PlainObject[] {
  if (Array.isArray(value)) return value as PlainObject[]
  const rec = asRecord(value)
  if (Array.isArray(rec.items)) return rec.items as PlainObject[]
  if (Array.isArray(rec.rows)) return rec.rows as PlainObject[]
  return []
}

/**
 * Amis 表达式上下文：`this` / `record` / `rowIndex` 是行，另外 `data` 指回整个上下文，
 * 这样文档里的 `this.record.id`、`data.record.id` 两种写法都能解析（`evalExpression` 会把 `this` 指向 data）。
 */
function exprContext(row: PlainObject, rowIndex: number, extra: PlainObject = {}): PlainObject {
  const context: PlainObject = { record: row, rowIndex, ...row, ...extra }
  context.data = context
  return context
}

export function table2Source(
  schema: unknown,
  data: PlainObject = {},
  items?: PlainObject[],
): PlainObject[] {
  if (Array.isArray(items)) return items
  const rec = asRecord(schema)
  const source = rec.source == null || rec.source === '' ? '${items}' : rec.source
  if (typeof source === 'string') {
    if (PURE_VAR.test(source)) {
      const hit = readPath(data, source.slice(1))
      const rows = asRows(hit)
      if (rows.length || Array.isArray(hit)) return rows
    } else if (source.includes('$')) {
      const hit = resolveValue(source, data)
      const rows = asRows(hit)
      if (rows.length || Array.isArray(hit)) return rows
    }
  }
  if (Array.isArray(rec.data)) return rec.data as PlainObject[]
  if (typeof rec.data === 'string') {
    const dataExpr = rec.data.trim()
    if (dataExpr.startsWith('$')) {
      const hit = resolveValue(dataExpr, data)
      const rows = asRows(hit)
      if (rows.length || Array.isArray(hit)) return rows
    }
  }
  return asRows(rec.data)
}

export function table2KeyField(schema: unknown): string {
  const rec = asRecord(schema)
  const selection = asRecord(rec.rowSelection)
  if (rec.primaryField != null && rec.primaryField !== '') return String(rec.primaryField)
  if (selection.keyField != null && selection.keyField !== '') return String(selection.keyField)
  if (rec.keyField != null && rec.keyField !== '') return String(rec.keyField)
  return 'id'
}

export function table2SelectionType(schema: unknown): Table2SelectionType {
  const rec = asRecord(schema)
  if (rec.selectable === false) return ''
  if (rec.selectable === true) return rec.multiple === false ? 'radio' : 'checkbox'
  const selection = rec.rowSelection
  if (selection === true) return 'checkbox'
  if (!selection || typeof selection !== 'object') return ''
  return asRecord(selection).type === 'radio' ? 'radio' : 'checkbox'
}

export function table2RowClick(schema: unknown): boolean {
  return asRecord(asRecord(schema).rowSelection).rowClick === true
}

export function table2MaxKeep(schema: unknown): number {
  const n = Number(asRecord(schema).maxKeepItemSelectionLength)
  return Number.isFinite(n) && n > 0 ? n : 0
}

export function table2RowId(row: PlainObject, index: number, keyField: string): string | number {
  const value = row[keyField]
  return value == null || value === '' ? index : (value as string | number)
}

export function table2RowDisabled(schema: unknown, row: PlainObject, rowIndex: number): boolean {
  const disableOn = asRecord(asRecord(schema).rowSelection).disableOn
  if (typeof disableOn !== 'string' || !disableOn) return false
  return evalExpression(disableOn, exprContext(row, rowIndex))
}

export function table2SelectedKeys(schema: unknown, rows: PlainObject[]): Array<string | number> {
  const raw = asRecord(asRecord(schema).rowSelection).selectedRowKeys
  if (!Array.isArray(raw)) return []
  const field = table2KeyField(schema)
  const allowed = new Set(rows.map((row, i) => table2RowId(row, i, field)))
  return raw.filter((key) => allowed.has(key as string | number)) as Array<string | number>
}

export function table2ApplySelection(
  action: string,
  keys: Array<string | number>,
  current: Array<string | number>,
): Array<string | number> {
  if (action === 'none') return []
  if (action === 'all') return keys.slice()
  if (action === 'invert') return keys.filter((key) => !current.includes(key))
  if (action === 'odd') return keys.filter((_, index) => index % 2 === 0)
  if (action === 'even') return keys.filter((_, index) => index % 2 !== 0)
  return keys.slice()
}

export function table2Selections(schema: unknown): Array<{ key: string; text: string }> {
  const raw = asRecord(asRecord(schema).rowSelection).selections
  if (!Array.isArray(raw)) return []
  return raw
    .map((item) => {
      const rec = asRecord(item)
      return { key: String(rec.key || ''), text: String(rec.text || rec.key || '') }
    })
    .filter((item) => item.key)
}

export function table2LeafColumns(schema: unknown): Table2Column[] {
  const walk = (list: unknown[]): Table2Column[] => {
    const out: Table2Column[] = []
    for (const item of list) {
      const col = asRecord(item) as Table2Column
      if (Array.isArray(col.children) && col.children.length) out.push(...walk(col.children))
      else out.push(col)
    }
    return out
  }
  const columns = asRecord(schema).columns
  return Array.isArray(columns) ? walk(columns) : []
}

export function table2ColumnsTogglable(schema: unknown, leafCount: number): boolean {
  const value = asRecord(schema).columnsTogglable
  if (value === true) return true
  if (value === false) return false
  return leafCount > 5
}

export function table2Placeholder(schema: unknown): string {
  const value = asRecord(schema).placeholder
  if (value == null || value === '') return '暂无数据'
  if (typeof value === 'object') return '暂无数据'
  return String(value)
}

export function table2PlaceholderNode(schema: unknown): unknown {
  const value = asRecord(schema).placeholder
  return value && typeof value === 'object' ? value : null
}

export function table2Bordered(schema: unknown): boolean {
  return asRecord(schema).bordered === true
}

export function table2Size(schema: unknown): Table2Size {
  const value = String(asRecord(schema).size || 'default')
  return SIZES.has(value) ? (value as Table2Size) : 'default'
}

export function table2ShowHeader(schema: unknown): boolean {
  return asRecord(schema).showHeader !== false
}

export function table2CanAccessSuperData(schema: unknown): boolean {
  return asRecord(schema).canAccessSuperData === true
}

export function table2Loading(schema: unknown): boolean {
  return asRecord(schema).loading === true
}

export function table2CellIsRenderer(col: unknown): boolean {
  const rec = asRecord(col)
  if (rec.tpl != null && rec.tpl !== '') return true
  const type = String(rec.type || '')
  return !!type && type !== 'text' && type !== 'plain'
}

export function table2CanSort(col: unknown): boolean {
  const rec = asRecord(col)
  return !!(rec.name && (rec.sorter || rec.sortable) && rec.type !== 'operation')
}

export type Table2SortDir = '' | 'asc' | 'desc'

export function table2NextSort(
  colName: string,
  current: { orderBy?: string; orderDir?: string },
): { orderBy: string; orderDir: Table2SortDir } {
  if (current.orderBy !== colName || !current.orderDir) {
    return { orderBy: colName, orderDir: 'asc' }
  }
  if (current.orderDir === 'asc') return { orderBy: colName, orderDir: 'desc' }
  return { orderBy: '', orderDir: '' }
}

export function table2Footer(schema: unknown, data: PlainObject = {}): string {
  const footer = asRecord(schema).footer
  if (footer == null || typeof footer === 'object') return ''
  return filterTpl(String(footer), data)
}

export function table2Title(schema: unknown, data: PlainObject = {}): string {
  const title = asRecord(schema).title
  if (title == null || typeof title === 'object') return ''
  return filterTpl(String(title), data)
}

export function table2ColumnWidth(col: unknown): string | undefined {
  const width = asRecord(col).width
  if (width == null || width === '') return undefined
  if (typeof width === 'number' && Number.isFinite(width)) return `${width}px`
  const text = String(width)
  if (/^\d+(\.\d+)?$/.test(text)) return `${text}px`
  return text
}

/* ------------------------------------------------------------------ 列模型 / 表头分组 */

export type Table2FixedSide = '' | 'left' | 'right'

export function table2FixedOf(value: unknown): Table2FixedSide {
  if (value === 'left' || value === true) return 'left'
  if (value === 'right') return 'right'
  return ''
}

export interface Table2HeadCell {
  column: Table2Column
  /** 表头第几层（0 起）。 */
  depth: number
  rowSpan: number
  colSpan: number
  /** 叶列在可见数据列里的下标；分组表头为 -1。 */
  leafIndex: number
  /** 这一格覆盖的第一个 / 最后一个叶列（叶子即自身，分组是其叶后代范围）。 */
  firstLeafIndex: number
  lastLeafIndex: number
  /** 这一组是叶列（画标题、排序、过滤、搜索、列宽手柄）还是纯分组标题。 */
  leaf: boolean
  key: string
  /** 父级固定列继承给子级。 */
  fixed: Table2FixedSide
}

export interface Table2ColumnsModel {
  leaves: Table2Column[]
  headRows: Table2HeadCell[][]
  maxDepth: number
}

/**
 * 对齐 Amis `buildColumns` / `getBuildColumns`：`children` 形成多级表头，父级 `fixed` 继承给子级；
 * 可见性回调按顶层列调用（对应 Table2 的列显示开关只列顶层列）。叶子列保留可见后的顺序。
 */
export function table2ColumnsModel(
  columns: unknown,
  visible?: (col: Table2Column, topIndex: number) => boolean,
): Table2ColumnsModel {
  if (!Array.isArray(columns)) return { leaves: [], headRows: [], maxDepth: 0 }
  const top = columns
    .map((item, index) => ({ col: asRecord(item) as Table2Column, index }))
    .filter(({ col, index }) => {
      if (!Object.keys(col).length) return false
      if (col.toggled === false && col.toggable !== false) return false
      return visible ? visible(col, index) : true
    })

  const leafCount = (col: Table2Column): number => {
    const kids = Array.isArray(col.children) ? col.children.filter((c) => c && typeof c === 'object') : []
    if (!kids.length) return 1
    return kids.reduce((sum, child) => sum + leafCount(asRecord(child) as Table2Column), 0)
  }
  const level = (col: Table2Column): number => {
    const kids = Array.isArray(col.children) ? col.children.filter((c) => c && typeof c === 'object') : []
    if (!kids.length) return 1
    return 1 + Math.max(...kids.map((child) => level(asRecord(child) as Table2Column)))
  }
  const maxDepth = top.length ? Math.max(...top.map(({ col }) => level(col))) : 0
  const headRows: Table2HeadCell[][] = Array.from({ length: maxDepth }, () => [])
  const leaves: Table2Column[] = []

  const walk = (col: Table2Column, depth: number, inherited: Table2FixedSide, path: string) => {
    if (col.toggled === false && col.toggable !== false) return
    const kids = (Array.isArray(col.children) ? col.children : [])
      .filter((c): c is Table2Column => !!c && typeof c === 'object')
      .filter((c) => !(c.toggled === false && c.toggable !== false))
    const ownFixed = table2FixedOf(col.fixed) || inherited
    const leaf = kids.length === 0
    const cell: Table2HeadCell = {
      column: col,
      depth,
      rowSpan: leaf ? maxDepth - depth : 1,
      colSpan: leaf ? 1 : kids.reduce((sum, child) => sum + leafCount(child), 0),
      leafIndex: leaf ? leaves.length : -1,
      firstLeafIndex: leaf ? leaves.length : -1,
      lastLeafIndex: leaf ? leaves.length : -1,
      leaf,
      key: `${path}:${String(col.name ?? col.title ?? col.label ?? '')}`,
      fixed: ownFixed,
    }
    headRows[depth]?.push(cell)
    if (leaf) {
      if (ownFixed && !col.fixed) {
        // 父级 fixed 继承：不污染作者 schema。
        leaves.push({ ...col, fixed: ownFixed })
      } else {
        leaves.push(col)
      }
      return
    }
    const before = leaves.length
    kids.forEach((child, index) => walk(child, depth + 1, ownFixed, `${path}.${index}`))
    cell.firstLeafIndex = before
    cell.lastLeafIndex = leaves.length - 1
  }
  top.forEach(({ col, index }) => walk(col, 0, '', String(index)))
  return { leaves, headRows, maxDepth }
}

/* ------------------------------------------------------------------ 树形行 / 选择 / 展开 */

export interface Table2RowTreeNode<T = PlainObject> {
  data: T
  key: string | number
  path: string
  index: number
  depth: number
  parent?: Table2RowTreeNode<T>
  children: Table2RowTreeNode<T>[]
}

export function table2ChildrenOf(row: unknown, childrenField = 'children'): PlainObject[] {
  const rec = asRecord(row)
  const raw = rec[childrenField]
  return Array.isArray(raw) ? (raw.filter((item) => item && typeof item === 'object') as PlainObject[]) : []
}

/** 树形行树：key 取 `keyField`，缺省退回路径（保证行身份稳定不撞）。 */
export function table2RowTree(
  rows: PlainObject[],
  keyField: string,
  childrenField = 'children',
): Table2RowTreeNode[] {
  const walk = (
    list: PlainObject[],
    parent: Table2RowTreeNode | undefined,
    base: string,
    depth: number,
  ): Table2RowTreeNode[] =>
    list.map((data, index) => {
      const path = base ? `${base}.${index}` : String(index)
      const rawKey = data[keyField]
      const key = rawKey == null || rawKey === '' ? path : (rawKey as string | number)
      const node: Table2RowTreeNode = { data, key, path, index, depth, parent, children: [] }
      const kids = table2ChildrenOf(data, childrenField)
      if (kids.length) node.children = walk(kids, node, path, depth + 1)
      return node
    })
  return walk(rows, undefined, '', 1)
}

export function table2FlattenRowTree(
  tree: Table2RowTreeNode[],
  expanded?: (node: Table2RowTreeNode) => boolean,
): Table2RowTreeNode[] {
  const out: Table2RowTreeNode[] = []
  const walk = (list: Table2RowTreeNode[]) => {
    for (const node of list) {
      out.push(node)
      if (node.children.length && (!expanded || expanded(node))) walk(node.children)
    }
  }
  walk(tree)
  return out
}

export function table2DescendantKeys(
  row: unknown,
  keyField: string,
  childrenField = 'children',
): Array<string | number> {
  const keys: Array<string | number> = []
  const rec = asRecord(row)
  for (const child of table2ChildrenOf(rec, childrenField)) {
    const raw = child[keyField]
    if (raw != null && raw !== '') keys.push(raw as string | number)
    keys.push(...table2DescendantKeys(child, keyField, childrenField))
  }
  return keys
}

export function table2RowOwnKey(
  row: unknown,
  keyField: string,
  fallback?: string | number,
): string | number {
  const raw = asRecord(row)[keyField]
  if (raw != null && raw !== '') return raw as string | number
  return fallback ?? ''
}

/**
 * 点一行勾选后的 key 集合（Amis amis-ui Table `getSelectedRowKeys`）：
 * 多选且允许树级联时，父行带出所有后代；取消父行也清掉后代。单选只留当前行。
 */
export function table2ToggleRowKeys(
  currentKeys: Array<string | number>,
  row: unknown,
  checked: boolean,
  options: {
    keyField: string
    childrenField?: string
    radio?: boolean
    cascade?: boolean
    fallbackKey?: string | number
  },
): Array<string | number> {
  const key = table2RowOwnKey(row, options.keyField, options.fallbackKey)
  if (key === '') return currentKeys.slice()
  if (options.radio) return checked ? [key] : []
  const descendants =
    options.cascade && options.childrenField
      ? table2DescendantKeys(row, options.keyField, options.childrenField)
      : []
  if (checked) {
    const next = currentKeys.slice()
    for (const item of [key, ...descendants]) if (!next.includes(item)) next.push(item)
    return next
  }
  const drop = new Set([key, ...descendants])
  return currentKeys.filter((item) => !drop.has(item))
}

/** 当前树里命中的行（可带级联选择）——按 key 顺序返回，用于 selectedItems。 */
export function table2RowsByKeys(
  rows: PlainObject[],
  keys: Array<string | number>,
  keyField: string,
  childrenField = 'children',
): PlainObject[] {
  const wanted = new Set(keys)
  const out: PlainObject[] = []
  const walk = (list: PlainObject[]) => {
    for (const row of list) {
      const raw = row[keyField]
      if (raw != null && wanted.has(raw as string | number)) out.push(row)
      const kids = table2ChildrenOf(row, childrenField)
      if (kids.length) walk(kids)
    }
  }
  walk(rows)
  return out
}

/** `rowSelection` 初始选中 keys：`selectedRowKeysExpr` 优先于 `selectedRowKeys`（对齐 Table2 构造）。 */
export function table2InitialSelectedKeys(schema: unknown, rows: PlainObject[]): Array<string | number> {
  const rec = asRecord(schema)
  const selection = asRecord(rec.rowSelection)
  const field = table2KeyField(schema)
  if (typeof selection.selectedRowKeysExpr === 'string' && selection.selectedRowKeysExpr) {
    return rows
      .filter((row, rowIndex) =>
        evalExpression(selection.selectedRowKeysExpr as string, exprContext(row, rowIndex, { rowIndexes: [rowIndex] })),
      )
      .map((row) => row[field] as string | number)
      .filter((key) => key != null && key !== '')
  }
  if (Array.isArray(selection.selectedRowKeys)) return selection.selectedRowKeys.slice() as Array<string | number>
  return []
}

/** `expandable` 展开键字段：primaryField > expandable.keyField > keyField。 */
export function table2ExpandableKeyField(schema: unknown): string {
  const rec = asRecord(schema)
  const expandable = asRecord(rec.expandable)
  if (rec.primaryField != null && rec.primaryField !== '') return String(rec.primaryField)
  if (expandable.keyField != null && expandable.keyField !== '') return String(expandable.keyField)
  if (rec.keyField != null && rec.keyField !== '') return String(rec.keyField)
  return 'id'
}

/** `rowSelection.keyField` 独立于行 keyField（Amis `getRowSelectionKeyField`）。 */
export function table2RowSelectionKeyField(schema: unknown): string {
  const rec = asRecord(schema)
  const selection = asRecord(rec.rowSelection)
  if (rec.primaryField != null && rec.primaryField !== '') return String(rec.primaryField)
  if (selection.keyField != null && selection.keyField !== '') return String(selection.keyField)
  if (rec.keyField != null && rec.keyField !== '') return String(rec.keyField)
  return 'id'
}

/** 表头全选：按当前可见行 / 树展平，排除禁用项与 maxKeep 以外的部分。 */
export function table2SelectableKeys(
  rows: PlainObject[],
  options: {
    keyField: string
    rowSelectionKeyField?: string
    childrenField?: string
    expandable?: boolean
    maxKeep?: number
    disabled?: (row: PlainObject, index: number) => boolean
  },
): Array<string | number> {
  const field = options.rowSelectionKeyField || options.keyField
  const list: Array<{ row: PlainObject; index: number }> = []
  if (options.expandable) {
    rows.forEach((row, index) => list.push({ row, index }))
  } else {
    const walk = (items: PlainObject[]) =>
      items.forEach((row, index) => {
        list.push({ row, index })
        walk(table2ChildrenOf(row, options.childrenField || 'children'))
      })
    walk(rows)
  }
  const keys: Array<string | number> = []
  for (const { row, index } of list) {
    if (options.disabled?.(row, index)) continue
    const raw = row[field]
    if (raw == null || raw === '' || keys.includes(raw as string | number)) continue
    if (options.maxKeep && options.maxKeep > 0 && keys.length >= options.maxKeep) break
    keys.push(raw as string | number)
  }
  return keys
}

/** `rowSelection.disableOn` 或达到 maxKeep 时的行禁用（Amis `getCheckboxProps`）。 */
export function table2CheckboxDisabled(
  schema: unknown,
  row: PlainObject,
  rowIndex: number,
  selectedKeys: Array<string | number>,
): boolean {
  if (table2RowDisabled(schema, row, rowIndex)) return true
  const max = table2MaxKeep(schema)
  if (!max || selectedKeys.length < max) return false
  const field = table2RowSelectionKeyField(schema)
  const raw = row[field]
  return raw != null && !selectedKeys.includes(raw as string | number)
}

/** `expandable.expandableOn`：没写时所有行可展开（由调用方区分 `expandable` 默认 true）。 */
export function table2RowExpandable(schema: unknown, row: PlainObject, rowIndex: number): boolean {
  const expandable = asRecord(schema).expandable
  if (!expandable) return false
  const expr = asRecord(expandable).expandableOn
  if (typeof expr !== 'string' || !expr) return true
  return evalExpression(expr, exprContext(row, rowIndex))
}

export function table2RowExpandableKey(schema: unknown, row: PlainObject, rowIndex: number): string | number {
  const field = table2ExpandableKeyField(schema)
  const raw = row[field]
  return raw == null || raw === '' ? rowIndex : (raw as string | number)
}

/** 初始展开 keys：`expandedRowKeysExpr` 优先于 `expandedRowKeys`。 */
export function table2InitialExpandedKeys(schema: unknown, rows: PlainObject[]): Array<string | number> {
  const rec = asRecord(schema)
  const expandable = asRecord(rec.expandable)
  if (!rec.expandable) return []
  if (typeof expandable.expandedRowKeysExpr === 'string' && expandable.expandedRowKeysExpr) {
    const field = table2ExpandableKeyField(schema)
    const out: Array<string | number> = []
    rows.forEach((row, rowIndex) => {
      if (evalExpression(expandable.expandedRowKeysExpr as string, exprContext(row, rowIndex))) {
        const raw = row[field]
        if (raw != null && raw !== '') out.push(raw as string | number)
      }
    })
    return out
  }
  if (Array.isArray(expandable.expandedRowKeys)) {
    return expandable.expandedRowKeys.slice() as Array<string | number>
  }
  return []
}

/** 展开行内容 schema：去掉仅描述展开配置的键，保留 type/body 等渲染字段。 */
export function table2ExpandableBody(schema: unknown): PlainObject | null {
  const raw = asRecord(schema).expandable
  if (!raw || typeof raw !== 'object') return null
  const expandable = asRecord(raw)
  const {
    expandedRowKeys: _keys,
    expandedRowKeysExpr: _expr,
    expandableOn: _on,
    expandedRowClassNameExpr: _cls,
    keyField: _key,
    ...rest
  } = expandable
  return Object.keys(rest).length ? rest : { type: 'tpl', tpl: '' }
}

/** 展开列所在位置：未写 / left → left，right → right，none → none。 */
export function table2ExpandPosition(schema: unknown): 'left' | 'right' | 'none' {
  const pos = String(asRecord(asRecord(schema).expandable).position || 'left')
  if (pos === 'right' || pos === 'none') return pos
  return 'left'
}

/** 展开行的额外类名表达式（`expandedRowClassNameExpr`）。 */
export function table2ExpandedRowClassName(schema: unknown, row: PlainObject, rowIndex: number): string {
  const expr = asRecord(asRecord(schema).expandable).expandedRowClassNameExpr
  if (typeof expr !== 'string' || !expr) return ''
  const out = filterTpl(expr, exprContext(row, rowIndex))
  return String(out || '').trim()
}

/** 行类名：`rowClassName` + `rowClassNameExpr` 模板。 */
export function table2RowClassName(schema: unknown, row: PlainObject, rowIndex: number): string {
  const rec = asRecord(schema)
  const list: string[] = []
  if (typeof rec.rowClassName === 'string' && rec.rowClassName) list.push(rec.rowClassName)
  const expr = rec.rowClassNameExpr
  if (typeof expr === 'string' && expr) {
    const text = filterTpl(expr, exprContext(row, rowIndex))
    if (text) list.push(text)
  }
  return list.join(' ').trim()
}

/** `columnsTogglable` 的对象配置（自定义 icon 等）；`true`/`auto` 返回 `{}`，未开返回 null。 */
export function table2ColumnsTogglableConfig(schema: unknown, leafCount: number): PlainObject | null {
  const value = asRecord(schema).columnsTogglable
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as PlainObject
  return table2ColumnsTogglable(schema, leafCount) ? {} : null
}

/** 列宽调整约束：作者固定 width 的列按 Amis 文档不参与拖宽。 */
export function table2ColumnResizable(col: unknown, schema: unknown): boolean {
  if (asRecord(schema).resizable !== true) return false
  const width = asRecord(col).width
  return !(typeof width === 'number' && Number.isFinite(width)) || width === 0
}

/** 排序键：`sorter` 或 `sortable` 为真才可排。 */
export function table2ColumnSortable(col: unknown): boolean {
  const rec = asRecord(col)
  return !!(rec.name && (rec.sorter || rec.sortable) && rec.type !== 'operation')
}

/** 列筛选选项（Amis `filterable.options` 也兼容 `filters` 数组）。 */
export function table2ColumnFilters(col: unknown): Array<{ text: string; value: string }> | null {
  const rec = asRecord(col)
  const fromFilters = rec.filters
  const fromOptions = asRecord(rec.filterable).options
  const raw = Array.isArray(fromFilters) ? fromFilters : Array.isArray(fromOptions) ? fromOptions : null
  if (!raw) return null
  const out: Array<{ text: string; value: string }> = []
  for (const item of raw) {
    if (typeof item === 'string' || typeof item === 'number') {
      out.push({ text: String(item), value: String(item) })
    } else if (item && typeof item === 'object') {
      const opt = item as PlainObject
      out.push({ text: String(opt.label ?? opt.text ?? opt.value ?? ''), value: String(opt.value ?? opt.label ?? '') })
    }
  }
  return out.length ? out : null
}

/** 行内快速编辑是否即时保存 / api。 */
export function table2ColumnQuickEdit(col: unknown): boolean {
  const qe = asRecord(col).quickEdit
  return !!qe && (qe === true || typeof qe === 'object')
}
