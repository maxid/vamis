import type { SchemaObject } from './types'

export type KvRow = { key: string; value: unknown }

export function kvRowsFromValue(value: unknown): KvRow[] {
  if (Array.isArray(value)) {
    const rows = value.map((item) => {
      if (item && typeof item === 'object') {
        const row = item as Record<string, unknown>
        return { key: String(row.key ?? ''), value: row.value ?? '' }
      }
      return { key: String(item ?? ''), value: '' }
    })
    return rows
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).map(([key, val]) => ({
      key,
      value: val,
    }))
  }
  return []
}

export function valueFromKvRows(rows: KvRow[]): Record<string, unknown> {
  const obj: Record<string, unknown> = {}
  for (const row of rows) {
    const key = String(row.key ?? '').trim()
    if (!key) continue
    obj[key] = row.value ?? ''
  }
  return obj
}

/** Amis `schemaExtend`：input-kv 是 `draggable` 的 Combo，表单值仍是对象。 */
export function inputKvPipeIn(value: unknown): KvRow[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  return Object.entries(value as Record<string, unknown>).map(([key, item]) => {
    const kind = typeof item
    return {
      key,
      value: kind === 'string' || kind === 'number' || kind === 'boolean' || item == null
        ? item ?? ''
        : JSON.stringify(item),
    }
  })
}

export function inputKvPipeOut(
  value: unknown,
  options: { defaultValue?: unknown; autoParseJSON?: boolean } = {},
): Record<string, unknown> {
  if (!Array.isArray(value)) return {}
  const autoParseJSON = options.autoParseJSON !== false
  const obj: Record<string, unknown> = {}
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const key = String(row.key ?? '')
    let cell: unknown = row.value ?? options.defaultValue ?? ''
    if (autoParseJSON && typeof cell === 'string' && cell.startsWith('{')) {
      try {
        cell = JSON.parse(cell)
      } catch {
        // 保持原字符串
      }
    }
    obj[key] = cell
  }
  return obj
}

/** 对齐 Amis `InputArray`：input-array 是 `flat` / `multiple` / `multiLine:false` 的 Combo，仅接受首个 items。 */
export function inputArrayComboSchema(schema: SchemaObject): SchemaObject {
  const raw = schema.items !== undefined ? schema.items : schema.item
  const list = raw == null ? [] : Array.isArray(raw) ? raw : [raw]
  const items = list.length > 1 ? list.slice(0, 1) : list
  return {
    ...schema,
    type: 'combo',
    flat: true,
    multiple: true,
    multiLine: false,
    items,
  }
}

export function inputKvComboSchema(schema: SchemaObject): SchemaObject {
  let cachedValue: unknown
  let cachedRows: KvRow[] | null = null
  const keySchema = schema.keySchema && typeof schema.keySchema === 'object' && !Array.isArray(schema.keySchema)
    ? {
        ...(schema.keySchema as SchemaObject),
        unique: true,
        name: 'key',
        required: true,
        validateOnChange: true,
        label: false,
      }
    : {
        type: 'input-text',
        name: 'key',
        placeholder: schema.keyPlaceholder ?? 'Key',
        unique: true,
        required: true,
        validateOnChange: true,
        label: false,
      }
  const valueSchema = schema.valueSchema && typeof schema.valueSchema === 'object' && !Array.isArray(schema.valueSchema)
    ? { ...(schema.valueSchema as SchemaObject), name: 'value', label: false }
    : {
        type: schema.valueType || 'input-text',
        name: 'value',
        placeholder: schema.valuePlaceholder ?? 'Value',
        label: false,
      }
  return {
    ...schema,
    type: 'combo',
    multiple: true,
    draggable: schema.draggable !== false,
    items: [keySchema, valueSchema],
    pipeIn: (value: unknown) => {
      if (cachedRows && JSON.stringify(value ?? null) === JSON.stringify(cachedValue ?? null)) return cachedRows
      const rows = inputKvPipeIn(value)
      cachedValue = value
      cachedRows = rows
      return rows
    },
    pipeOut: (value: unknown) => {
      const obj = inputKvPipeOut(value, {
        defaultValue: schema.defaultValue,
        autoParseJSON: schema.autoParseJSON !== false,
      })
      cachedValue = obj
      cachedRows = Array.isArray(value)
        ? value
            .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
            .map((item) => ({ ...item }) as unknown as KvRow)
        : []
      return obj
    },
  }
}

function asSchemaList(raw: unknown): SchemaObject[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is SchemaObject => !!item && typeof item === 'object' && !Array.isArray(item),
  )
}

/** Amis `schemaExtend`：input-kvs 是竖排 Combo，value 可以是对象。 */
export function inputKvsPipeIn(data: unknown, flatValue: boolean): Record<string, unknown>[] {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return []
  const rows: Record<string, unknown>[] = []
  for (const [key, value] of Object.entries(data as Record<string, unknown>)) {
    if (flatValue) {
      rows.push({ _key: key || '', _value: value })
    } else if (value && typeof value === 'object') {
      rows.push({ ...(value as Record<string, unknown>), _key: key || '' })
    }
  }
  return rows
}

export function inputKvsPipeOut(
  value: unknown,
  options: { flatValue?: boolean; valueIsArray?: boolean } = {},
): Record<string, unknown> {
  if (!Array.isArray(value)) return {}
  const obj: Record<string, unknown> = {}
  for (const item of value) {
    if (!item || typeof item !== 'object') continue
    const row = item as Record<string, unknown>
    const { _key, ...rest } = row
    const key = String(_key ?? '')
    if (options.flatValue) {
      const cell = options.valueIsArray ? (row._value || []) : (row._value || {})
      obj[key] = Array.isArray(cell) && cell.length === 1 && cell[0] && typeof cell[0] === 'object' && !Object.keys(cell[0] as object).length
        ? []
        : cell
    } else {
      obj[key] = options.valueIsArray ? (rest || []) : { ...rest }
    }
  }
  return obj
}

export function inputKvsComboSchema(schema: SchemaObject): SchemaObject {
  const valueItems = asSchemaList(schema.valueItems)
  const flatValue = valueItems.length === 1 && valueItems[0]?.name === '_value'
  const valueIsArray = schema.valueIsArray === true
  const keyItem = schema.keyItem && typeof schema.keyItem === 'object' && !Array.isArray(schema.keyItem)
    ? schema.keyItem as SchemaObject
    : {}
  let cachedValue: unknown
  let cachedRows: Record<string, unknown>[] | null = null
  return {
    ...schema,
    type: 'combo',
    multiple: true,
    multiLine: schema.multiLine !== false,
    draggable: schema.draggable !== false,
    items: [
      {
        type: 'input-text',
        unique: true,
        name: '_key',
        required: true,
        validateOnChange: true,
        ...keyItem,
      },
      ...valueItems,
    ],
    pipeIn: (value: unknown) => {
      if (cachedRows && JSON.stringify(value ?? null) === JSON.stringify(cachedValue ?? null)) return cachedRows
      const rows = inputKvsPipeIn(value, flatValue)
      cachedValue = value
      cachedRows = rows
      return rows
    },
    pipeOut: (value: unknown) => {
      const obj = inputKvsPipeOut(value, { flatValue, valueIsArray })
      cachedValue = obj
      cachedRows = Array.isArray(value)
        ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
        : []
      return obj
    },
  }
}

export type RangePair = { start: string; end: string }

export function readRangeValue(value: unknown, delimiter?: string): RangePair {
  if (Array.isArray(value)) {
    return { start: String(value[0] ?? ''), end: String(value[1] ?? '') }
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    return {
      start: String(obj.start ?? obj.from ?? obj.min ?? ''),
      end: String(obj.end ?? obj.to ?? obj.max ?? ''),
    }
  }
  if (typeof value === 'string' && value && delimiter) {
    const [start = '', end = ''] = value.split(delimiter)
    return { start, end }
  }
  return { start: '', end: '' }
}

export function writeRangeValue(range: RangePair, delimiter?: string): unknown {
  if (delimiter) return [range.start, range.end].join(delimiter)
  return { start: range.start, end: range.end }
}

export function parseQuarter(value: unknown): { year: string; quarter: string } {
  const text = String(value ?? '').trim()
  const match = text.match(/^(\d{4})[-/\s]?Q?([1-4])$/i)
  if (match) return { year: match[1], quarter: match[2] }
  return { year: '', quarter: '' }
}

export function formatQuarter(year: string, quarter: string): string {
  if (!year && !quarter) return ''
  if (year && quarter) return `${year}-Q${quarter}`
  return year || `Q${quarter}`
}

export const CONDITION_OPERATORS = [
  { value: 'equal', label: '等于' },
  { value: 'not_equal', label: '不等于' },
  { value: 'like', label: '包含' },
  { value: 'greater', label: '大于' },
  { value: 'less', label: '小于' },
  { value: 'is_empty', label: '为空' },
  { value: 'is_not_empty', label: '不为空' },
  { value: 'in', label: '属于' },
] as const

export type ConditionRule = { field: string; op: string; value: unknown }
export type ConditionValue = { conjunction: 'and' | 'or'; children: ConditionRule[] }

export function emptyConditionRule(): ConditionRule {
  return { field: '', op: 'equal', value: '' }
}

export function normalizeConditionValue(value: unknown): ConditionValue {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>
    const conjunction = obj.conjunction === 'or' ? 'or' : 'and'
    const raw = Array.isArray(obj.children) ? obj.children : []
    const children = raw.map((item) => {
      if (!item || typeof item !== 'object') return emptyConditionRule()
      const rule = item as Record<string, unknown>
      const left = rule.left && typeof rule.left === 'object' ? (rule.left as Record<string, unknown>) : null
      return {
        field: String(rule.field ?? left?.field ?? ''),
        op: String(rule.op ?? 'equal'),
        value: rule.value ?? rule.right ?? '',
      }
    })
    return { conjunction, children: children.length ? children : [emptyConditionRule()] }
  }
  return { conjunction: 'and', children: [emptyConditionRule()] }
}

export function inflateArrayRows(value: unknown, fieldName = 'item'): Record<string, unknown>[] {
  if (!Array.isArray(value) || value.length === 0) return [{}]
  return value.map((item) => {
    if (item && typeof item === 'object' && !Array.isArray(item)) return { ...(item as Record<string, unknown>) }
    return { [fieldName]: item }
  })
}

export function flattenArrayRows(
  rows: Record<string, unknown>[],
  fieldName = 'item',
  flat = true,
): unknown[] {
  if (!flat) return rows.map((row) => ({ ...row }))
  return rows.map((row) => (fieldName in row ? row[fieldName] : Object.values(row)[0]))
}

export const DATE_PART_TYPES = [
  'input-month',
  'input-quarter',
  'input-year',
  'input-month-range',
  'input-quarter-range',
  'input-year-range',
] as const

export const FORM_EXTRA_TYPES = [
  'picker',
  'input-tag',
  'input-color',
  'input-range',
  'fieldset',
  'group',
  'input-group',
  'chained-select',
  'input-sub-form',
  'input-array',
  'input-kv',
  'input-rich-text',
  'editor',
  'condition-builder',
  ...DATE_PART_TYPES,
] as const
