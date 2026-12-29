import type { SchemaObject } from '@maxid-open/vamis-core'
import { ProCompileError } from '../error'
import type { ProDisplayText } from '../locale'
import type { ProDictSpec } from '../resource/dict'
import { compileProFields, type ProResourceField } from '../resource/fields'
import { isPlainRecord } from '../resource/overrides'

export interface ProCompileDescriptionsOptions {
  fields?: readonly ProResourceField[]
  /** fields 的别名（与 fields 同时给时 fields 优先）。 */
  items?: readonly ProResourceField[]
  dicts?: Record<string, ProDictSpec>
  /** property 列数，默认 3（正整数）。 */
  column?: number
  title?: ProDisplayText
  mode?: 'table' | 'simple'
}

/**
 * 字段元数据 → 原生描述列表 `{ type: 'property', column, items }` 纯函数：
 * items 直接复用 `compileProFields(..., 'detail')`（字典 mapping、span、visibleOn、display.detail 同源）。
 */
export function compileProDescriptions(fields: readonly ProResourceField[]): SchemaObject
export function compileProDescriptions(input: ProCompileDescriptionsOptions): SchemaObject
export function compileProDescriptions(input: ProCompileDescriptionsOptions | readonly ProResourceField[]): SchemaObject {
  const options: ProCompileDescriptionsOptions = Array.isArray(input) ? { fields: input } : (input as ProCompileDescriptionsOptions)
  if (!isPlainRecord(options)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'descriptions')
  const fields = options.fields ?? options.items
  if (!Array.isArray(fields)) throw new ProCompileError('INVALID_RESOURCE_SPEC', 'fields')
  const column = options.column ?? 3
  if (typeof column !== 'number' || !Number.isInteger(column) || column < 1) {
    throw new ProCompileError('INVALID_RESOURCE_SPEC', 'column')
  }
  if (options.title !== undefined && (typeof options.title !== 'string' || !options.title.trim())) {
    throw new ProCompileError('INVALID_RESOURCE_SPEC', 'title')
  }
  if (options.mode !== undefined && options.mode !== 'table' && options.mode !== 'simple') {
    throw new ProCompileError('INVALID_RESOURCE_SPEC', 'mode')
  }
  if (options.dicts !== undefined && !isPlainRecord(options.dicts)) {
    throw new ProCompileError('INVALID_RESOURCE_SPEC', 'dicts')
  }
  const items = compileProFields(fields, 'detail', { dicts: options.dicts as Record<string, ProDictSpec> | undefined, path: 'fields' })
  const out: SchemaObject = { type: 'property', column, items }
  if (options.title !== undefined) out.title = options.title
  if (options.mode !== undefined) out.mode = options.mode
  return out
}
