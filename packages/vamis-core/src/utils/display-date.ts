/**
 * DateField 展示计算（对齐 Amis 6.13.0 `Date.tsx`）：
 * valueFormat 默认 X，format 按 type，displayFormat 优先；displayTimeZone 走 dayjs timezone，fromNow 走 relativeTime。
 */
import { formatInputDate, normalizeDate } from './input-date'
import { dayjs, resolveDayjsLocale, type Dayjs } from './dayjs'
import { getDefaultLocale } from '../locale'

export type DisplayDateType = 'date' | 'datetime' | 'time' | 'month'

export interface DateDisplayOptions {
  type?: string
  format?: unknown
  displayFormat?: unknown
  valueFormat?: unknown
  fromNow?: unknown
  placeholder?: unknown
  displayTimeZone?: unknown
  locale?: string
  now?: Date | Dayjs
}

export interface DateDisplayResult {
  /** 最终文本（占位 / 无效 / 格式化值）。 */
  text: string
  /** 展示的是占位符（无值或无法解析且占位非空）。 */
  placeholder: boolean
  /** 无效态（值存在但不可解析，且占位为空）。 */
  invalid: boolean
  /** fromNow 时的绝对时间 tooltip。 */
  title?: string
}

export function defaultDateDisplayFormat(type?: string): string {
  if (type === 'datetime') return 'YYYY-MM-DD HH:mm:ss'
  if (type === 'time') return 'HH:mm'
  if (type === 'month') return 'YYYY-MM'
  return 'YYYY-MM-DD'
}

export function dateDisplayFormat(schema: Record<string, unknown>, type?: string): string {
  const display = schema.displayFormat
  if (display != null && display !== '') return String(display)
  const format = schema.format
  if (format != null && format !== '') return String(format)
  return defaultDateDisplayFormat(type)
}

/** Amis `normalizeDate(value, valueFormat)` + `displayTimeZone`。 */
export function normalizeDisplayDate(value: unknown, valueFormat?: unknown, timeZone?: unknown): Dayjs | undefined {
  const format = valueFormat != null && valueFormat !== '' ? String(valueFormat) : 'X'
  const date = normalizeDate(value, format)
  if (!date || !date.isValid()) return undefined
  const zone = timeZone != null ? String(timeZone) : ''
  if (zone) {
    try {
      return date.tz(zone)
    } catch {
      return date
    }
  }
  return date
}

export function displayDate(value: unknown, options: DateDisplayOptions = {}): DateDisplayResult {
  const type = options.type
  const placeholderRaw = options.placeholder
  const placeholder = placeholderRaw !== undefined ? String(placeholderRaw) : '-'
  const hasValue = value != null && value !== '' && value !== 0 && value !== '0' && value !== false
  if (!hasValue) {
    return placeholder
      ? { text: placeholder, placeholder: true, invalid: false }
      : { text: '日期无效', placeholder: false, invalid: true }
  }
  const date = normalizeDisplayDate(value, options.valueFormat, options.displayTimeZone)
  if (!date) {
    return placeholder
      ? { text: placeholder, placeholder: true, invalid: false }
      : { text: '日期无效', placeholder: false, invalid: true }
  }
  const pattern = dateDisplayFormat(options as Record<string, unknown>, type)
  const locale = resolveDayjsLocale(options.locale, getDefaultLocale())
  let formatted = ''
  try {
    formatted = formatInputDate(date, pattern, false, locale)
  } catch {
    formatted = ''
  }
  let text = formatted
  let title: string | undefined
  if (options.fromNow) {
    const localized = date.locale(locale)
    text = typeof localized.fromNow === 'function' ? localized.fromNow() : formatted
    if (formatted) title = formatted
  }
  if (!text) {
    return placeholder
      ? { text: placeholder, placeholder: true, invalid: false }
      : { text: '日期无效', placeholder: false, invalid: true }
  }
  return { text, placeholder: false, invalid: false, title }
}
