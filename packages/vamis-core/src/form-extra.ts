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
    __comboFormValueTransform: true,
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
    __comboFormValueTransform: true,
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
  { value: 'less', label: '小于' },
  { value: 'less_or_equal', label: '小于或等于' },
  { value: 'greater', label: '大于' },
  { value: 'greater_or_equal', label: '大于或等于' },
  { value: 'between', label: '属于范围' },
  { value: 'not_between', label: '不属于范围' },
  { value: 'is_empty', label: '为空' },
  { value: 'is_not_empty', label: '不为空' },
  { value: 'like', label: '模糊匹配' },
  { value: 'not_like', label: '不匹配' },
  { value: 'starts_with', label: '匹配开头' },
  { value: 'ends_with', label: '匹配结尾' },
  { value: 'select_equals', label: '等于' },
  { value: 'select_not_equals', label: '不等于' },
  { value: 'select_any_in', label: '包含' },
  { value: 'select_not_any_in', label: '不包含' },
] as const

/** 对齐 Amis `AMISConditionRule`：左值 + 操作符 + 右值。 */
export type ConditionRule = {
  id?: string
  left?: { type?: string; field?: string; [key: string]: unknown }
  op?: string
  right?: unknown
  /** Amis `showIf`：规则级启动条件（公式串）。 */
  if?: string
  disabled?: boolean
  /** 兼容旧 Vamis 扁平结构，仅输入侧读取。 */
  field?: string
  value?: unknown
}

export type ConditionGroup = {
  id?: string
  conjunction: 'and' | 'or'
  not?: boolean
  disabled?: boolean
  children: ConditionNode[]
}

export type ConditionNode = ConditionGroup | ConditionRule

export function isConditionGroup(value: unknown): value is ConditionGroup {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const rec = value as Record<string, unknown>
  return !rec.op && (Array.isArray(rec.children) || rec.conjunction === 'and' || rec.conjunction === 'or')
}

/** 对齐 Amis `guid()`：12 位十六进制。 */
export function conditionGuid(): string {
  const s4 = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).substring(1)
  return s4() + s4() + s4()
}

export function emptyConditionRule(): ConditionRule {
  return { id: conditionGuid(), left: { type: 'field', field: '' }, op: '', right: '' }
}

export function emptyConditionGroup(): ConditionGroup {
  return { id: conditionGuid(), conjunction: 'and', children: [emptyConditionRule()] }
}

/** 给缺少 id 的条件组/条件补上 Amis 同款随机 id；已有 id 保持不变。 */
export function ensureConditionIds(group: ConditionGroup): ConditionGroup {
  const children = group.children.map((child) => {
    if (isConditionGroup(child)) return ensureConditionIds(child)
    return child.id ? child : { ...child, id: conditionGuid() }
  })
  const sameChildren = children.every((child, index) => child === group.children[index])
  if (group.id && sameChildren) return group
  return { ...group, id: group.id || conditionGuid(), children }
}

export function conditionIdsMissing(group: ConditionGroup): boolean {
  if (!group.id) return true
  return group.children.some((child) => (isConditionGroup(child) ? conditionIdsMissing(child) : !child.id))
}

/** 归一化 Amis condition-builder 值：group `{conjunction, children}` / rule `{left, op, right}`，兼容旧 field/value。 */
export function normalizeConditionValue(value: unknown): ConditionGroup {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>
    const conjunction: 'and' | 'or' = obj.conjunction === 'or' ? 'or' : 'and'
    const raw = Array.isArray(obj.children) ? obj.children : []
    const children: ConditionNode[] = raw.map((item) => {
      if (!item || typeof item !== 'object') return emptyConditionRule()
      const rule = item as Record<string, unknown>
      if (isConditionGroup(rule)) return normalizeConditionValue(rule)
      const leftRaw = rule.left && typeof rule.left === 'object' ? (rule.left as Record<string, unknown>) : null
      const left = leftRaw
        ? { ...leftRaw, type: String(leftRaw.type || 'field'), ...(leftRaw.type === 'field' || !leftRaw.type ? { field: String(leftRaw.field ?? leftRaw.name ?? '') } : {}) }
        : { type: 'field', field: String(rule.field ?? '') }
      return {
        ...(rule.id ? { id: String(rule.id) } : {}),
        ...(typeof rule.if === 'string' ? { if: rule.if } : {}),
        ...(rule.disabled === true ? { disabled: true } : {}),
        left,
        op: rule.op != null && rule.op !== '' ? String(rule.op) : '',
        right: rule.right !== undefined ? rule.right : rule.value !== undefined ? rule.value : '',
      }
    })
    return {
      ...(obj.id ? { id: String(obj.id) } : {}),
      conjunction,
      ...(obj.not === true ? { not: true } : {}),
      ...(obj.disabled === true ? { disabled: true } : {}),
      children,
    }
  }
  return { conjunction: 'and', children: [] }
}

/** 收集条件树中已使用的字段名（对齐 Amis `uniqueFields` 的 `findTree` 判重口径）。 */
export function conditionUsedFields(group: ConditionGroup): string[] {
  const used = new Set<string>()
  const walk = (node: ConditionNode) => {
    if (isConditionGroup(node)) {
      node.children.forEach(walk)
      return
    }
    if (node.left?.type === 'field' && node.left.field) used.add(String(node.left.field))
  }
  walk(group)
  return [...used]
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
