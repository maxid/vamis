/** CRUD 纯函数：matchFunc、quickSave 数据与 CSV。对齐 Amis 6.13.0 `CRUD.tsx` / `store/crud.ts` / `applyFilters`。 */

import type { PlainObject, SchemaObject } from '../types'
import { getPathValue } from './path-value'

export interface CrudMatchSorterOptions {
  keys?: Array<string | { key: string; threshold?: number | string }>
  threshold?: number | string
  [key: string]: unknown
}

export type CrudMatchSorter = ((
  items: any[],
  value: unknown,
  options?: CrudMatchSorterOptions,
) => any[]) & {
  rankings: Record<string, number>
}

export interface CrudMatchFuncOptions {
  query: PlainObject
  columns: SchemaObject[]
  matchSorter: CrudMatchSorter
}

export type CrudMatchFunc = (
  items: any[],
  itemsRaw: any[],
  options: CrudMatchFuncOptions,
) => any[]

/** Amis `match-sorter` 的 ranking 数值（threshold = CONTAINS 为 3）。 */
export const CRUD_MATCH_RANKINGS: Record<string, number> = {
  CASE_SENSITIVE_EQUAL: 7,
  EQUAL: 6,
  STARTS_WITH: 5,
  WORD_STARTS_WITH: 4,
  CONTAINS: 3,
  ACRONYM: 2,
  MATCHES: 1,
  NO_MATCH: 0,
}

function escapeRegExp(value: string): string {
  return value.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&').replace(/-/g, '\\x2d')
}

function matchRank(haystack: string, query: string): number {
  if (!query) return CRUD_MATCH_RANKINGS.EQUAL
  const rawHaystack = haystack
  const rawQuery = query
  if (rawHaystack === rawQuery) return CRUD_MATCH_RANKINGS.CASE_SENSITIVE_EQUAL
  const s = haystack.toLowerCase()
  const q = query.toLowerCase()
  if (s === q) return CRUD_MATCH_RANKINGS.EQUAL
  if (s.startsWith(q)) return CRUD_MATCH_RANKINGS.STARTS_WITH
  if (new RegExp(`(?:^|\\s)${escapeRegExp(q)}`).test(s)) {
    return CRUD_MATCH_RANKINGS.WORD_STARTS_WITH
  }
  if (s.includes(q)) return CRUD_MATCH_RANKINGS.CONTAINS
  return CRUD_MATCH_RANKINGS.NO_MATCH
}

function resolveThreshold(
  threshold: CrudMatchSorterOptions['threshold'],
  fallback = CRUD_MATCH_RANKINGS.CONTAINS,
): number {
  if (typeof threshold === 'number' && Number.isFinite(threshold)) return threshold
  if (typeof threshold === 'string') {
    const key = threshold.toUpperCase().replace(/[-\s]+/g, '_')
    if (CRUD_MATCH_RANKINGS[key] != null) return CRUD_MATCH_RANKINGS[key]
  }
  return fallback
}

function keyThreshold(
  entry: string | { key: string; threshold?: number | string },
  fallback: number,
): number {
  return typeof entry === 'object' && entry && 'threshold' in entry
    ? resolveThreshold(entry.threshold, fallback)
    : fallback
}

function collectStrings(value: unknown, out: string[]): void {
  if (value == null) return
  if (Array.isArray(value)) {
    for (const item of value) collectStrings(item, out)
    return
  }
  if (typeof value === 'object') {
    for (const item of Object.values(value as PlainObject)) collectStrings(item, out)
    return
  }
  out.push(String(value))
}

function rankItem(
  item: unknown,
  query: string,
  keys: CrudMatchSorterOptions['keys'] | undefined,
  threshold: number,
): number {
  if (!keys || !keys.length) {
    const values: string[] = []
    collectStrings(item, values)
    let best = CRUD_MATCH_RANKINGS.NO_MATCH
    for (const value of values) best = Math.max(best, matchRank(value, query))
    return best >= threshold ? best : CRUD_MATCH_RANKINGS.NO_MATCH
  }
  let best = CRUD_MATCH_RANKINGS.NO_MATCH
  for (const entry of keys) {
    const key = typeof entry === 'string' ? entry : entry?.key
    if (!key) continue
    const values = getPathValue(item, key)
    const candidates: string[] = []
    collectStrings(values, candidates)
    const limit = keyThreshold(entry, threshold)
    for (const candidate of candidates) {
      const rank = matchRank(candidate, query)
      if (rank >= limit) best = Math.max(best, rank)
    }
  }
  return best >= threshold ? best : CRUD_MATCH_RANKINGS.NO_MATCH
}

function createCrudMatchSorter(): CrudMatchSorter {
  function sorter(
    items: any[],
    value: unknown,
    options: CrudMatchSorterOptions = {},
  ): any[] {
    if (!Array.isArray(items)) return []
    const query = value == null ? '' : String(value)
    if (!query) return items.slice()
    const threshold = resolveThreshold(options.threshold)
    const scored: Array<{ item: any; rank: number; index: number }> = []
    for (let index = 0; index < items.length; index++) {
      const item = items[index]
      const rank = rankItem(item, query, options.keys, threshold)
      if (rank >= threshold) scored.push({ item, rank, index })
    }
    scored.sort((a, b) => b.rank - a.rank || a.index - b.index)
    return scored.map((entry) => entry.item)
  }
  ;(sorter as CrudMatchSorter).rankings = CRUD_MATCH_RANKINGS
  return sorter as CrudMatchSorter
}

/** 与 `match-sorter` 同签名的精简实现：keys / threshold / rankings，稳定排序。 */
export const crudMatchSorter: CrudMatchSorter = createCrudMatchSorter()

/** 函数直接用；字符串只在 `env.trusted` 编译。签名对齐 Amis `matchFunc(items, itemsRaw, options)`。 */
export function compileCrudMatchFunc(raw: unknown, trusted: boolean): CrudMatchFunc | null {
  if (typeof raw === 'function') return raw as CrudMatchFunc
  if (typeof raw !== 'string' || !raw.trim() || !trusted) return null
  try {
    return new Function('items', 'itemsRaw', 'options', raw) as CrudMatchFunc
  } catch {
    return null
  }
}

/** 采集字符串函数的编译失败与执行失败，供组件降级并给出可诊断提示。 */
export function compileCrudMatchFuncResult(
  raw: unknown,
  trusted: boolean,
): { fn: CrudMatchFunc | null; compiled: boolean; reason?: string } {
  if (typeof raw === 'function') return { fn: raw as CrudMatchFunc, compiled: true }
  if (typeof raw !== 'string' || !raw.trim()) return { fn: null, compiled: true }
  if (!trusted) return { fn: null, compiled: false, reason: 'matchFunc 字符串需要 env.trusted' }
  try {
    return {
      fn: new Function('items', 'itemsRaw', 'options', raw) as CrudMatchFunc,
      compiled: true,
    }
  } catch (error) {
    return {
      fn: null,
      compiled: false,
      reason: error instanceof Error ? error.message : 'matchFunc 编译失败',
    }
  }
}

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key)
}

/** Amis `applyFilters` 的默认列匹配：只命中 `searchable` / `filterable`（或 filterOnAllColumns）。 */
export function crudApplyColumnFilters<T extends PlainObject>(
  items: readonly T[],
  query: PlainObject | undefined,
  columns: SchemaObject[] | undefined,
  filterOnAllColumns = false,
): T[] {
  let next = items.slice()
  if (!Array.isArray(columns)) return next
  const q = query && typeof query === 'object' ? query : {}
  for (const column of columns) {
    const key = typeof column?.name === 'string' ? column.name : undefined
    if (!key) continue
    if (!filterOnAllColumns && !column.searchable && !column.filterable) continue
    const value = hasOwn(q, key) ? q[key] : getPathValue(q, key)
    if (value == null) continue
    if (Array.isArray(value)) {
      if (!value.length) continue
      const picked = new Set<T>()
      for (const entry of value) {
        for (const item of crudMatchSorter(next, entry, {
          keys: [key],
          threshold: CRUD_MATCH_RANKINGS.CONTAINS,
        })) {
          picked.add(item)
        }
      }
      next = next.filter((item) => picked.has(item))
    } else {
      next = crudMatchSorter(next, value, {
        keys: [key],
        threshold: CRUD_MATCH_RANKINGS.CONTAINS,
      })
    }
  }
  return next
}

/**
 * 对齐 Amis `applyFilters`：有 matchFunc 时以
 * `(items, itemsRaw, { query, columns, matchSorter })` 计算过滤结果；
 * 否则按列 `searchable` / `filterable` 做 CONTAINS。
 */
export function crudApplyFilters<T extends PlainObject>(
  items: readonly T[],
  itemsRaw: readonly T[],
  query: PlainObject | undefined,
  columns: SchemaObject[] | undefined,
  matchFunc?: CrudMatchFunc | null,
  filterOnAllColumns = false,
): T[] {
  const q = query && typeof query === 'object' ? query : {}
  if (typeof matchFunc === 'function') {
    const result = matchFunc(items.slice(), itemsRaw.slice(), {
      query: q,
      columns: columns || [],
      matchSorter: crudMatchSorter,
    })
    if (Array.isArray(result)) return result as T[]
    return items.slice()
  }
  return crudApplyColumnFilters(items, q, columns, filterOnAllColumns)
}

function isRecord(value: unknown): value is PlainObject {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((item, index) => deepEqual(item, b[index]))
  }
  if (isRecord(a) && isRecord(b)) {
    const keys = Object.keys(a)
    if (keys.length !== Object.keys(b).length) return false
    return keys.every((key) => hasOwn(b, key) && deepEqual(a[key], b[key]))
  }
  return false
}

function objectDiff(object: PlainObject, base: PlainObject, keepProps?: string[]): PlainObject {
  const result: PlainObject = {}
  const keys = new Set([...Object.keys(object), ...Object.keys(base)])
  for (const key of keys) {
    const a = object[key]
    const b = base[key]
    if (keepProps && keepProps.includes(key)) result[key] = a
    if (hasOwn(object, key) && hasOwn(base, key) && deepEqual(a, b)) continue
    if (!hasOwn(object, key)) {
      result[key] = undefined
    } else if (Array.isArray(a) && Array.isArray(b)) {
      result[key] = a
    } else if (isRecord(a) && isRecord(b)) {
      const child = objectDiff(a, b, keepProps)
      if (Object.keys(child).length) result[key] = child
    } else {
      result[key] = a
    }
  }
  return result
}

/** 对齐 Amis `difference(object, base, keepProps)`：深 diff，keepProps 始终带出。 */
export function crudRowDiff(
  object: PlainObject,
  base: PlainObject,
  keepProps: string[] = [],
): PlainObject {
  return objectDiff(object || {}, base || {}, keepProps)
}

/** 批量 quickSaveApi 请求体：rows / rowsDiff / indexes / rowsOrigin / ids / unModifiedItems。 */
export function crudQuickSaveData(
  baseData: PlainObject,
  rows: PlainObject[],
  rowsDiff: PlainObject[],
  indexes: Array<string | number>,
  rowsOrigin: PlainObject[],
  primaryField?: string,
  unModifiedItems?: PlainObject[],
): PlainObject {
  const field = primaryField || 'id'
  const data: PlainObject = {
    ...(baseData || {}),
    rows,
    rowsDiff,
    indexes,
    rowsOrigin,
  }
  if (rows.length && hasOwn(rows[0], field)) {
    data.ids = rows.map((item) => item[field as string]).join(',')
  }
  if (unModifiedItems) data.unModifiedItems = unModifiedItems
  return data
}

/** 单条 quickSaveItemApi 数据：事件域 `{item, modified, origin}` + 请求体平铺该行字段。 */
export function crudQuickSaveItemData(
  baseData: PlainObject,
  item: PlainObject,
  modified: PlainObject,
  origin: PlainObject,
): { data: PlainObject; request: PlainObject } {
  const data: PlainObject = {
    ...(baseData || {}),
    item,
    modified,
    origin,
  }
  return { data, request: { ...data, ...(item || {}) } }
}

function csvCell(value: unknown): string {
  if (value == null) return ''
  let text: string
  if (typeof value === 'object') {
    try {
      text = JSON.stringify(value)
    } catch {
      text = String(value)
    }
  } else {
    text = String(value)
  }
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Amis `export-csv`：键按首次出现顺序汇总，对象值 JSON 化，对象/逗号/换行按 CSV 规则加引号。 */
export function crudRowsToCsv(items: readonly PlainObject[]): string {
  const rows = Array.isArray(items) ? items : []
  const keys: string[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    for (const key of Object.keys(row)) {
      if (!keys.includes(key)) keys.push(key)
    }
  }
  if (!keys.length) return ''
  const lines = [keys.map(csvCell).join(',')]
  for (const row of rows) {
    lines.push(keys.map((key) => csvCell(row?.[key])).join(','))
  }
  return lines.join('\r\n')
}

/** 提取 CRUD `filter` 表单声明的字段名（白名单），排除分页保留键 `page` / `perPage`。 */
export function crudFilterFieldNames(filter: unknown): string[] {
  const out: string[] = []
  const seen = new Set<string>(['page', 'perPage'])
  const visit = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const item of node) visit(item)
      return
    }
    const rec = node as Record<string, unknown>
    const name = typeof rec.name === 'string' ? rec.name : ''
    if (name && !name.startsWith('$') && !seen.has(name)) {
      seen.add(name)
      out.push(name)
    }
    for (const key of ['body', 'controls', 'items', 'columns', 'children', 'tabs']) {
      if (rec[key] != null) visit(rec[key])
    }
  }
  if (filter && typeof filter === 'object') {
    const schema = filter as Record<string, unknown>
    visit(schema.body ?? schema.controls ?? schema.items)
  }
  return out
}
