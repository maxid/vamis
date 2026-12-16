/** Combo 行初始值与嵌套校验：对齐 Amis Combo.addItem / Combo.validate。 */

import { isVisible } from '../formula'
import type { TranslateFn } from '../locale'
import type { PlainObject, SchemaObject } from '../types'
import { validateValue } from '../validate'
import type { OptionItem } from './options'
import { getPathValue } from './path-value'

export type ComboRowError = {
  index: number
  name: string
  path: string
  message: string
}

const NESTED_COMBO_TYPES = new Set(['combo', 'input-array'])

function asSchemaItems(raw: unknown): SchemaObject[] {
  if (raw == null) return []
  const list = Array.isArray(raw) ? raw : [raw]
  return list.filter(
    (node): node is SchemaObject => !!node && typeof node === 'object' && !Array.isArray(node),
  )
}

function asRowData(row: unknown): PlainObject {
  if (row && typeof row === 'object' && !Array.isArray(row)) return row as PlainObject
  return {}
}

function nestedComboRows(value: unknown, multiple: boolean): unknown[] {
  if (Array.isArray(value)) return value
  if (!multiple && value && typeof value === 'object') return [value]
  return []
}

/** Amis addItem / addItemWith：flat 用 `?? ''`，对象用 `{...(condition.scaffold || scaffold)}`。 */
export function comboRowScaffold(
  schema: SchemaObject,
  options?: { condition?: SchemaObject; flat?: boolean },
): unknown {
  const conditionScaffold = options?.condition?.scaffold
  const scaffold = conditionScaffold !== undefined && conditionScaffold !== null
    ? conditionScaffold
    : schema.scaffold
  if (options?.flat) return scaffold ?? ''
  if (scaffold && typeof scaffold === 'object' && !Array.isArray(scaffold)) {
    return { ...(scaffold as Record<string, unknown>) }
  }
  return {}
}

/**
 * Amis Combo deleteItem 用 `createObject(data, value[key])`（父域在原型上）。
 * Vamis `filterTpl` 只读自有字段，所以这里摊成可枚举副本，行字段覆盖父域。
 */
export function comboRowRequestData(parent: PlainObject, row: unknown): PlainObject {
  const own = row && typeof row === 'object' && !Array.isArray(row)
    ? { ...(row as PlainObject) }
    : {}
  return { ...parent, ...own }
}

let comboRowKeySeq = 0

/** Amis Combo `this.keys` 的 guid：只给 Vue key 用，不写进表单值。 */
export function comboRowKey(): string {
  comboRowKeySeq += 1
  return `combo-row-${comboRowKeySeq}`
}

export function comboEnsureRowKeys(
  keys: readonly string[],
  length: number,
  makeKey: () => string = comboRowKey,
): string[] {
  const size = Math.max(0, length)
  const next = keys.slice(0, size).map((key) => key || makeKey())
  while (next.length < size) next.push(makeKey())
  return next
}

/**
 * Sortable 只看见当前页 DOM。页内 from/to 要加上 offset 才是完整 Combo 数组下标。
 * 对齐 Amis ComboStore.offset + getRangeByPage；Amis onEnd 漏了 offset，Vamis 补上。
 */
export function comboDragIndexes(
  localFrom: number,
  localTo: number,
  options: { page?: number; perPage?: number; length: number },
): { from: number; to: number } | null {
  const perPage = options.perPage && options.perPage > 0 ? options.perPage : 0
  const page = options.page && options.page > 0 ? options.page : 1
  const offset = perPage > 0 ? (page - 1) * perPage : 0
  const from = offset + localFrom
  const to = offset + localTo
  if (
    from === to
    || from < 0
    || to < 0
    || from >= options.length
    || to >= options.length
  ) {
    return null
  }
  return { from, to }
}

export function comboMoveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = list.slice()
  if (
    from === to
    || from < 0
    || to < 0
    || from >= next.length
    || to >= next.length
  ) {
    return next
  }
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

export function comboChildByName(items: SchemaObject[], name: string): SchemaObject | undefined {
  if (!name) return undefined
  return items.find((item) => String(item.name || '') === name)
}

export function comboValidateRows(
  items: SchemaObject[],
  rows: unknown[],
  translate?: TranslateFn,
  pathPrefix = '',
): ComboRowError[] {
  const failures: ComboRowError[] = []
  rows.forEach((row, index) => {
    const data = asRowData(row)
    const prefix = pathPrefix ? `${pathPrefix}.${index}` : String(index)
    for (const item of items) {
      if (!item.name) continue
      if (!isVisible(item, data)) continue
      const name = String(item.name)
      const value = getPathValue(data, name)
      const message = validateValue(item, value, data, translate)
      if (message) {
        failures.push({ index, name, path: `${prefix}.${name}`, message })
      }
      const type = String(item.type || '').toLowerCase()
      if (!NESTED_COMBO_TYPES.has(type)) continue
      const nested = comboValidateRows(
        asSchemaItems(item.items || item.columns),
        nestedComboRows(value, item.multiple === true),
        translate,
        `${prefix}.${name}`,
      )
      for (const fail of nested) {
        failures.push({
          index,
          name: fail.name,
          path: fail.path,
          message: fail.message,
        })
      }
    }
  })
  return failures
}

/** Amis Combo `unique`：空值不算重复，相同非空值的行都要标错。 */
export function comboDuplicateIndexes(rows: unknown[], name: string): number[] {
  if (!name) return []
  const groups = new Map<string, number[]>()
  rows.forEach((row, index) => {
    const value = getPathValue(asRowData(row), name)
    if (value === undefined || value === null || value === '') return
    const key = `${typeof value}:${JSON.stringify(value)}`
    const list = groups.get(key) || []
    list.push(index)
    groups.set(key, list)
  })
  const indexes: number[] = []
  for (const list of groups.values()) {
    if (list.length > 1) indexes.push(...list)
  }
  return indexes
}

/** Amis UniqueGroup：其它行已选值，当前行自己的值不进禁用名单。 */
export function comboUniqueFlattenValue(value: unknown, valueField = 'value'): unknown[] {
  if (value === undefined || value === null || value === '') return []
  if (Array.isArray(value)) {
    return value.flatMap((item) => comboUniqueFlattenValue(item, valueField))
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const inner = (value as PlainObject)[valueField]
    return inner === undefined ? [] : [inner]
  }
  return [value]
}

export function comboUniqueUsedValues(
  rows: unknown[],
  name: string,
  exceptIndex: number,
  valueField = 'value',
): unknown[] {
  if (!name) return []
  const used: unknown[] = []
  rows.forEach((row, index) => {
    if (index === exceptIndex) return
    used.push(...comboUniqueFlattenValue(getPathValue(asRowData(row), name), valueField))
  })
  return used
}

/**
 * 对齐 Amis FormItemStore.syncOptions：`mapTree` 把其它行已选 value 标 disabled。
 * 作用在 resolved options（含 source / NestedSelect 树），不是 schema.options。
 */
export function disableComboUniqueOptions(
  options: OptionItem[],
  used: unknown[],
  valueField = 'value',
): OptionItem[] {
  if (!used.length || !options.length) return options
  return options.map((item) => {
    const value = item && typeof item === 'object' && !Array.isArray(item)
      ? (item as PlainObject)[valueField]
      : item
    const hit = used.some((candidate) => candidate === value)
    const nextChildren = Array.isArray(item.children) && item.children.length
      ? disableComboUniqueOptions(item.children, used, valueField)
      : item.children
    if (!hit && nextChildren === item.children) return item
    return {
      ...item,
      ...(hit ? { disabled: true } : {}),
      ...(nextChildren !== item.children ? { children: nextChildren } : {}),
    }
  })
}

/** Amis ComboStore.addable：`countTree(options, value !== undefined)`。 */
export function comboUniqueOptionCount(options: unknown[] | undefined): number {
  let count = 0
  const walk = (nodes: unknown[] | undefined) => {
    if (!Array.isArray(nodes)) return
    for (const node of nodes) {
      if (node && typeof node === 'object' && !Array.isArray(node)) {
        if ((node as OptionItem).value !== undefined) count += 1
        walk((node as OptionItem).children)
      } else if (node !== undefined && node !== null) {
        count += 1
      }
    }
  }
  walk(options)
  return count
}

/** Amis `total && selected >= total`：选项树耗尽后不可再新增。 */
export function comboUniqueGroupFull(
  items: Array<{ options: unknown[]; selected: number }>,
): boolean {
  if (!items.length) return false
  const total = comboUniqueOptionCount(items[0].options)
  const current = items.reduce((sum, item) => sum + item.selected, 0)
  return Boolean(total && current >= total)
}
