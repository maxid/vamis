import type { ApiObject, SchemaObject } from '@maxid-open/vamis-core'

function apiUrl(api: unknown): string {
  if (typeof api === 'string') return api.trim()
  if (api && typeof api === 'object' && !Array.isArray(api)) {
    const url = (api as Record<string, unknown>).url
    return url == null ? '' : String(url).trim()
  }
  return ''
}

export function normalizeScaffoldFetchApi(
  api: unknown,
): ApiObject | null {
  if (typeof api === 'string') {
    const url = api.trim()
    return url ? { url, method: 'get' } : null
  }
  if (api && typeof api === 'object' && !Array.isArray(api)) {
    const url = apiUrl(api)
    if (!url) return null
    const record = api as Record<string, unknown>
    return { ...record, url, method: (typeof record.method === 'string' && record.method ? record.method : 'get') as ApiObject['method'] }
  }
  return null
}

function findArrayInContainer(container: unknown, deep: boolean): unknown[] | null {
  if (!container || typeof container !== 'object' || Array.isArray(container)) return null
  const record = container as Record<string, unknown>
  for (const key of ['items', 'rows', 'records', 'list']) {
    if (Array.isArray(record[key])) return record[key] as unknown[]
  }
  if (Array.isArray(record.data)) return record.data
  if (deep) {
    for (const value of Object.values(record)) {
      if (Array.isArray(value)) return value
    }
  }
  return null
}

/** 兼容数组、{items}/{rows}、{data:[...]}、{data:{items:[...]}} 及多层 data 包裹。 */
export function extractRowsFromApiResponse(response: unknown): unknown[] | null {
  if (Array.isArray(response)) return response
  if (!response || typeof response !== 'object') return null
  const root = response as Record<string, unknown>
  const direct = findArrayInContainer(root, false)
  if (direct) return direct
  if (root.data && typeof root.data === 'object') {
    const fromData = findArrayInContainer(root.data, true)
    if (fromData) return fromData
    const dataRecord = root.data as Record<string, unknown>
    if (dataRecord.data && typeof dataRecord.data === 'object') {
      const nested = findArrayInContainer(dataRecord.data, true)
      if (nested) return nested
    }
  }
  const fallback = findArrayInContainer(root, true)
  return fallback || null
}

export function rowsToScaffoldColumns(rows: unknown[]): SchemaObject[] {
  const first = rows.find((row) => row && typeof row === 'object' && !Array.isArray(row)) as
    | Record<string, unknown>
    | undefined
  if (!first) return []
  return Object.keys(first).map((key) => ({ label: key, name: key, type: 'text' }))
}
