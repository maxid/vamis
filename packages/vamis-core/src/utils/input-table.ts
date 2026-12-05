/** InputTable 行身份、行数限制与行内校验：对齐 Amis InputTable.validate / entityId。 */

import { isVisible, resolveValue } from '../formula'
import type { TranslateFn } from '../locale'
import { isFormItemType } from '../schema-type-catalog'
import type { PlainObject, SchemaObject } from '../types'
import { validateValue } from '../validate'
import { getPathValue } from './path-value'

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

export type InputTableCellMode = 'edit' | 'static' | 'idle'

/**
 * 对齐 Amis `buildColumns` + `columnToQuickEdit()` + `buildItemProps.quickEditEnabled`。
 * - `edit`：确认态当前行 / `needConfirm: false`，无 type 补 input-text
 * - `static`：确认态其它行（quickEdit 关掉），表单项收成 static
 * - `idle`：未开 addable/editable，无 type 当文本，显式表单项仍可点
 */
export function inputTableCellSchema(
  col: SchemaObject,
  mode: InputTableCellMode = 'edit',
): SchemaObject {
  const type = String(col.type || '')
  if (type === 'operation') return { ...col, label: false }

  const { quickEdit, ...column } = col
  if (quickEdit === false || mode === 'static') {
    if (type && !isFormItemType(type) && type !== 'group') {
      return { ...col, label: false }
    }
    return { ...column, type: 'static', label: false }
  }

  if (mode === 'idle') {
    if (!type || type === 'text' || type === 'tpl' || type === 'plain') {
      return { ...column, type: 'static', label: false }
    }
    return { ...col, label: false }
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
