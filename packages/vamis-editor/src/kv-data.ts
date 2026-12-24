export interface KvRow {
  id: string
  key: string
  value: string
}

export function isInternalDataKey(key: string): boolean {
  return key.startsWith('$')
}

export function cleanKvSource(source: unknown): Record<string, unknown> {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return {}
  const result: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(source as Record<string, unknown>)) {
    if (isInternalDataKey(key) || val === undefined) continue
    result[key] = val
  }
  return result
}

export function formatKvCell(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value) ?? String(value)
    } catch {
      return String(value)
    }
  }
  return String(value)
}

export function kvSourceToRows(source: unknown, makeId: () => string): KvRow[] {
  const rows: KvRow[] = []
  for (const [key, val] of Object.entries(cleanKvSource(source))) {
    if (key === '') continue
    rows.push({ id: makeId(), key, value: formatKvCell(val) })
  }
  return rows
}

export function rowsToKvObject(rows: Array<{ key: string; value: string }>): Record<string, string> {
  const result: Record<string, string> = {}
  for (const row of rows) {
    const key = row.key.trim()
    if (key === '' || isInternalDataKey(key)) continue
    result[key] = String(row.value ?? '')
  }
  return result
}

export function serializeKvValue(v: unknown): string {
  return v === undefined ? '__undefined__' : JSON.stringify(cleanKvSource(v))
}
