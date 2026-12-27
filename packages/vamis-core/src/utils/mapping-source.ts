import type { PlainObject, SchemaApi } from '../types'
import { normalizeApi } from './api'

/** Amis Mapping.reload：远程 source 默认缓存 30s。作者写了 cache（含 0）则不覆盖。 */
export const MAPPING_SOURCE_CACHE_MS = 30 * 1000

export function mappingSourceApi(source: SchemaApi, data: PlainObject = {}): Exclude<SchemaApi, string> {
  const api = normalizeApi(source, data, 'get')
  api.cache = api.cache ?? MAPPING_SOURCE_CACHE_MS
  return api
}
