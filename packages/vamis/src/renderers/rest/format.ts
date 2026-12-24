import { filterTpl, formatInputDate, normalizeDate, type SchemaObject } from '@maxid-open/vamis-core'

export function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function parseDate(raw: unknown): Date | null {
  const date = normalizeDate(raw, typeof raw === 'number' && raw < 1e12 ? 'X' : undefined)
  if (!date || !date.isValid()) return null
  return date.toDate()
}

export function defaultDatePattern(type?: string) {
  if (type === 'datetime') return 'YYYY-MM-DD HH:mm:ss'
  if (type === 'time') return 'HH:mm:ss'
  if (type === 'month') return 'YYYY-MM'
  return 'YYYY-MM-DD'
}

/** Amis DateField：默认 `valueFormat: X`，展示 `format` / `displayFormat`。 */
export function formatStaticDate(
  raw: unknown,
  type?: string,
  schema?: SchemaObject | { format?: unknown; displayFormat?: unknown; valueFormat?: unknown },
): string {
  if (raw == null || raw === '') return ''
  const rec = schema || {}
  const valueFormat =
    rec.valueFormat != null && rec.valueFormat !== '' ? String(rec.valueFormat) : 'X'
  const pattern = String(rec.displayFormat || rec.format || defaultDatePattern(type))
  const date = normalizeDate(raw, valueFormat)
  if (!date || !date.isValid()) return String(raw)
  return formatInputDate(date, pattern)
}

export function formatDate(raw: unknown, pattern: string): string {
  return formatStaticDate(raw, undefined, { format: pattern })
}

export function readValue(schema: { value?: unknown; name?: string }, data: Record<string, any>) {
  const value =
    schema.value != null && schema.value !== ''
      ? schema.value
      : schema.name
        ? data?.[schema.name]
        : undefined
  return typeof value === 'string' ? filterTpl(value, data) : value
}
