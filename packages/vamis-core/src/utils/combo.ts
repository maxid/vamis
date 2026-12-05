/** Combo 行初始值与嵌套校验：对齐 Amis Combo.addItem / Combo.validate。 */

import { isVisible } from '../formula'
import type { TranslateFn } from '../locale'
import type { PlainObject, SchemaObject } from '../types'
import { validateValue } from '../validate'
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
