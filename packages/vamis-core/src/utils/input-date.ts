/** InputDate：对齐 Amis DateControl / DatePicker / filterDate（6.13.0）。 */

import type { ManipulateType } from 'dayjs'
import {
  dayjs,
  dayjsAddQuarters,
  dayjsEndOfQuarter,
  dayjsQuarter,
  dayjsStartOfQuarter,
  isDayjs,
  parseDate,
  resolveDayjsLocale,
  type Dayjs,
} from './dayjs'
import { resolveValue } from '../formula'
import { getPathValue } from './path-value'
import { overlayIsMobile } from './overlay-layer'
import {
  calendarMonthCells,
  calendarWeeks,
  isoDay,
  type CalendarCell,
  type CalendarPickerOption,
  type CalendarSchedule,
} from './calendar'
import type { PlainObject, SchemaObject } from '../types'
import { getDefaultLocale, makeTranslator, type TranslateFn } from '../locale'

export type InputDateView = 'days' | 'months' | 'quarters' | 'years' | 'time'

const RELATIVE_RE =
  /^(.+)?(\+|-)(\d+)(minute|min|hour|day|week|month|year|weekday|second|millisecond)s?$/i

const UNIT_MAP: Record<string, ManipulateType> = {
  year: 'year',
  month: 'month',
  quarter: 'quarter' as ManipulateType,
  week: 'week',
  weekday: 'week',
  day: 'day',
  hour: 'hour',
  minute: 'minute',
  min: 'minute',
  second: 'second',
  millisecond: 'millisecond',
}

const SHORTCUT_PRESETS: Record<string, { labelKey: string; apply: (now: Dayjs) => Dayjs }> = {
  now: { labelKey: 'Date.now', apply: (now) => now },
  today: { labelKey: 'Date.today', apply: (now) => now.startOf('day') },
  yesterday: { labelKey: 'Date.yesterday', apply: (now) => now.add(-1, 'days').startOf('day') },
  tomorrow: { labelKey: 'Date.tomorrow', apply: (now) => now.add(1, 'days').startOf('day') },
  thisweek: { labelKey: 'Date.monday', apply: (now) => now.startOf('isoWeek').startOf('day') },
  thismonth: { labelKey: 'Date.startOfMonth', apply: (now) => now.startOf('month') },
  prevmonth: { labelKey: 'Date.startOfLastMonth', apply: (now) => now.startOf('month').add(-1, 'month') },
  prevquarter: { labelKey: 'Date.startOfLastQuarter', apply: (now) => dayjsAddQuarters(dayjsStartOfQuarter(now), -1) },
  thisquarter: { labelKey: 'Date.startOfQuarter', apply: (now) => dayjsStartOfQuarter(now) },
  endofthisweek: { labelKey: 'Date.endOfWeek', apply: (now) => now.endOf('isoWeek') },
  endofthismonth: { labelKey: 'Date.endOfMonth', apply: (now) => now.endOf('month') },
  endoflastmonth: { labelKey: 'Date.endOfLastMonth', apply: (now) => now.add(-1, 'month').endOf('month') },
}

const SHORTCUT_ADVANCE: Array<{
  re: RegExp
  labelKey: string
  variable: string
  apply: (now: Dayjs, n: number) => Dayjs
}> = [
  { re: /^(\d+)hoursago$/, labelKey: 'Date.hoursago', variable: 'hours', apply: (now, n) => now.subtract(n, 'hours') },
  { re: /^(\d+)hourslater$/, labelKey: 'Date.hourslater', variable: 'hours', apply: (now, n) => now.add(n, 'hours') },
  { re: /^(\d+)daysago$/, labelKey: 'Date.daysago', variable: 'days', apply: (now, n) => now.subtract(n, 'days') },
  { re: /^(\d+)dayslater$/, labelKey: 'Date.dayslater', variable: 'days', apply: (now, n) => now.add(n, 'days') },
  { re: /^(\d+)weeksago$/, labelKey: 'Date.weeksago', variable: 'weeks', apply: (now, n) => now.subtract(n, 'weeks') },
  { re: /^(\d+)weekslater$/, labelKey: 'Date.weekslater', variable: 'weeks', apply: (now, n) => now.add(n, 'weeks') },
  { re: /^(\d+)monthsago$/, labelKey: 'Date.monthsago', variable: 'months', apply: (now, n) => now.subtract(n, 'months') },
  { re: /^(\d+)monthslater$/, labelKey: 'Date.monthslater', variable: 'months', apply: (now, n) => now.add(n, 'months') },
  { re: /^(\d+)quartersago$/, labelKey: 'Date.quartersago', variable: 'quarters', apply: (now, n) => now.subtract(n, 'quarters') },
  { re: /^(\d+)quarterslater$/, labelKey: 'Date.quarterslater', variable: 'quarters', apply: (now, n) => now.add(n, 'quarters') },
]

export type InputDateShortcut = { key?: string; label: string; date: Dayjs }

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {}
}

function factory(utc: boolean) {
  return (input?: unknown, format?: string, strict?: boolean) =>
    parseDate(input, format, { utc, strict: strict === true })
}

export function inputDateType(schema: { type?: string } | string | undefined): string {
  if (typeof schema === 'string') return schema
  return String(schema?.type || 'input-date')
}

export function inputDateValueFormat(schema: { format?: unknown; valueFormat?: unknown; type?: string }): string {
  const rec = asRecord(schema)
  const raw = rec.valueFormat ?? rec.format
  if (typeof raw === 'string' && raw) return raw
  return 'X'
}

export function inputDateDisplayFormat(schema: {
  inputFormat?: unknown
  displayFormat?: unknown
  timeFormat?: unknown
  type?: string
}): string {
  const rec = asRecord(schema)
  const raw = rec.displayFormat ?? rec.inputFormat
  if (typeof raw === 'string' && raw) return raw
  const type = inputDateType(schema)
  if (type === 'input-datetime') return 'YYYY-MM-DD HH:mm:ss'
  if (type === 'input-time') return 'HH:mm'
  if (type === 'input-month') return 'YYYY-MM'
  if (type === 'input-quarter') return 'YYYY [Q]Q'
  if (type === 'input-year') return 'YYYY'
  return 'YYYY-MM-DD'
}

export function inputDateTimeFormat(schema: {
  timeFormat?: unknown
  displayFormat?: unknown
  inputFormat?: unknown
  type?: string
}): string {
  const rec = asRecord(schema)
  if (typeof rec.timeFormat === 'string' && rec.timeFormat) return rec.timeFormat
  const display = inputDateDisplayFormat(schema)
  const hasSec = /s/i.test(display)
  if (inputDateType(schema) === 'input-time') return hasSec ? 'HH:mm:ss' : 'HH:mm'
  if (/H|h|m|s/.test(display)) return hasSec ? 'HH:mm:ss' : 'HH:mm'
  return ''
}

export function inputDateShowsTime(schema: { type?: string; timeFormat?: unknown; displayFormat?: unknown; inputFormat?: unknown }): boolean {
  const type = inputDateType(schema)
  if (type === 'input-time' || type === 'input-datetime') return true
  return Boolean(inputDateTimeFormat(schema))
}

export function inputDateViewMode(schema: { type?: string; viewMode?: unknown }): InputDateView {
  const rec = asRecord(schema)
  const raw = String(rec.viewMode || '')
  if (raw === 'time' || raw === 'months' || raw === 'quarters' || raw === 'years' || raw === 'days') return raw
  const type = inputDateType(schema)
  if (type === 'input-time') return 'time'
  if (type === 'input-month') return 'months'
  if (type === 'input-quarter') return 'quarters'
  if (type === 'input-year') return 'years'
  return 'days'
}

export function inputDatePlaceholder(
  schema: { placeholder?: unknown; type?: string },
  translate: TranslateFn = makeTranslator(),
): string {
  if (schema.placeholder != null && schema.placeholder !== '') return String(schema.placeholder)
  const type = inputDateType(schema)
  if (type === 'input-datetime') return translate('DateTime.placeholder')
  if (type === 'input-time') return translate('Time.placeholder')
  if (type === 'input-month') return translate('Month.placeholder')
  if (type === 'input-quarter') return translate('Quarter.placeholder')
  if (type === 'input-year') return translate('Year.placeholder')
  return translate('Date.placeholder')
}

export function inputDateClearable(schema: PlainObject): boolean {
  return schema.clearable !== false
}

export function inputDateCloseOnSelect(schema: { closeOnSelect?: unknown; type?: string }): boolean {
  if (schema.closeOnSelect === false) return false
  if (schema.closeOnSelect === true) return true
  return true
}

function lookupDollar(value: string, data: PlainObject): unknown {
  const key = value.slice(1)
  if (!key || key.startsWith('{')) return undefined
  if (Object.prototype.hasOwnProperty.call(data, key)) return data[key]
  return getPathValue(data, key)
}

/** 对齐 Amis `filterDate`：相对值 / $var / ${} / today / now / format。 */
export function filterDate(
  value: unknown,
  data: PlainObject = {},
  format = 'X',
  utc = false,
  now: Date | Dayjs = new Date(),
): Dayjs | undefined {
  if (value == null || value === '' || value === false) return undefined
  const mm = factory(utc)
  const origin = isDayjs(now) ? now.clone() : mm(now)

  if (isDayjs(value)) return utc ? dayjs.utc(value) : value.clone()
  if (value instanceof Date) return mm(value)

  let next: unknown = value
  if (typeof value === 'string') {
    const text = value.trim()
    if (!text) return undefined
    if (text.startsWith('$') && !text.startsWith('${')) {
      const resolved = lookupDollar(text, data)
      if (resolved == null || resolved === '') return undefined
      next = resolved
    } else if (text.includes('${')) {
      next = resolveValue(text, { ...data, now: origin.toDate(), today: origin.clone().startOf('day').toDate() })
    } else {
      next = text
    }
  }

  if (next == null || next === '') return undefined
  if (isDayjs(next)) return utc ? dayjs.utc(next) : next.clone()
  if (next instanceof Date) return mm(next)

  if (typeof next === 'string') {
    const text = next.trim()
    const relative = RELATIVE_RE.exec(text)
    if (relative) {
      const step = parseInt(relative[3], 10)
      const unit = UNIT_MAP[relative[4].toLowerCase()] || (relative[4].toLowerCase() as ManipulateType)
      const base = relative[1]
        ? filterDate(relative[1], data, format, utc, origin) || origin.clone().startOf('day')
        : /minute|min|hour|second/i.test(relative[4])
          ? origin.clone()
          : origin.clone().startOf('day')
      if ((unit as string) === 'quarter') return dayjsAddQuarters(base, relative[2] === '-' ? -step : step)
      return relative[2] === '-' ? base.subtract(step, unit) : base.add(step, unit)
    }
    if (text === 'now') return origin.clone()
    if (text === 'today') return origin.clone().startOf('day')
    const byFormat = format ? parseDate(text, format, { utc, strict: true }) : undefined
    if (byFormat?.isValid()) return utc ? byFormat.local() : byFormat
    return normalizeDate(text, format, { utc })
  }

  if (typeof next === 'number' && Number.isFinite(next)) {
    return normalizeDate(next, format, { utc })
  }
  return undefined
}

export function normalizeDate(
  value: unknown,
  format?: string,
  options?: { utc?: boolean },
): Dayjs | undefined {
  if (value == null || value === '' || value === '0' || value === false) return undefined
  const utc = options?.utc === true
  const mm = factory(utc)
  if (isDayjs(value)) return utc ? dayjs.utc(value).local() : value.clone()
  if (value instanceof Date) return mm(value)

  if (typeof value === 'string' || typeof value === 'number') {
    const strict = utc
      ? parseDate(value, format, { utc: true }).local()
      : parseDate(value, format, { strict: true })
    if (strict.isValid()) return strict

    let formats = ['', 'YYYY-MM-DD HH:mm:ss', 'X']
    const text = String(value)
    if (/^\d{10}((\.\d+)*)$/.test(text)) formats = ['X', 'x', 'YYYY-MM-DD HH:mm:ss', '']
    else if (/^\d{13}((\.\d+)*)$/.test(text)) formats = ['x', 'X', 'YYYY-MM-DD HH:mm:ss', '']

    for (const item of formats) {
      const date = item ? parseDate(value, item, { utc }) : parseDate(value, undefined, { utc })
      if (date.isValid()) return utc ? date.clone() : date
    }
  }
  return undefined
}

export function formatInputDate(date: Dayjs | undefined, format: string, utc = false, locale?: string): string {
  if (!date || !date.isValid()) return ''
  let m = utc ? dayjs.utc(date) : date
  if (locale) m = m.locale(resolveDayjsLocale(locale, getDefaultLocale()))
  return m.format(expandQuarterTokens(format, m))
}

/**
 * moment 的 `Q` 是季度 token，dayjs core 不含该插件。
 * 把未转义的 `Q` 换成 dayjs 字面量 `[n]`，已转义的 `[Q]` 原样保留。
 */
export function expandQuarterTokens(format: string, date: Dayjs): string {
  const quarter = dayjsQuarter(date)
  let out = ''
  let escaped = false
  for (const ch of format) {
    if (escaped) {
      out += ch
      if (ch === ']') escaped = false
      continue
    }
    if (ch === '[') {
      escaped = true
      out += ch
      continue
    }
    if (ch === 'Q') {
      out += `[${quarter}]`
      continue
    }
    out += ch
  }
  return out
}

export function parseInputDateValue(
  value: unknown,
  schema: SchemaObject,
  data: PlainObject = {},
  now?: Date | Dayjs,
): Dayjs | undefined {
  const format = inputDateValueFormat(schema)
  const utc = schema.utc === true
  return filterDate(value, data, format, utc, now) || normalizeDate(value, format, { utc })
}

export function storeInputDateValue(
  date: Dayjs | undefined,
  schema: SchemaObject,
): string {
  if (!date || !date.isValid()) return ''
  return formatInputDate(date, inputDateValueFormat(schema), schema.utc === true)
}

/** 日历点选：日期模式落到当天 0 点（`isEndDate` 则 23:59:59），时间模式保留时分秒。 */
export function pickInputDateValue(
  date: Dayjs | undefined,
  schema: SchemaObject,
  keepTime?: Dayjs,
): string {
  if (!date || !date.isValid()) return ''
  let next = date.clone()
  if (inputDateType(schema) === 'input-time') {
    return storeInputDateValue(next, schema)
  }
  if (inputDateShowsTime(schema) && keepTime?.isValid()) {
    next = next.hour(keepTime.hour()).minute(keepTime.minute()).second(keepTime.second()).millisecond(keepTime.millisecond())
  } else if (schema.isEndDate === true) {
    next = next.endOf('day')
  } else if (!inputDateShowsTime(schema)) {
    next = next.startOf('day')
  }
  return storeInputDateValue(next, schema)
}

export function displayInputDateValue(
  value: unknown,
  schema: SchemaObject,
  data: PlainObject = {},
  now?: Date | Dayjs,
  locale?: string,
): string {
  const date = parseInputDateValue(value, schema, data, now)
  if (!date) return value == null || value === '' ? '' : String(value)
  return formatInputDate(date, inputDateDisplayFormat(schema), false, locale)
}

export function resolveBoundDate(
  raw: unknown,
  schema: SchemaObject,
  data: PlainObject,
  now?: Date | Dayjs,
): Dayjs | undefined {
  if (raw == null || raw === '') return undefined
  return parseInputDateValue(raw, schema, data, now)
}

export function inputDateMinMax(
  schema: SchemaObject,
  data: PlainObject,
  now?: Date | Dayjs,
): { min?: Dayjs; max?: Dayjs } {
  return {
    min: resolveBoundDate(schema.minDate, schema, data, now),
    max: resolveBoundDate(schema.maxDate, schema, data, now),
  }
}

function compileDisabledDate(body: string): ((currentDate: Dayjs, props: unknown) => boolean) | undefined {
  try {
    return new Function('currentDate', 'props', body) as (currentDate: Dayjs, props: unknown) => boolean
  } catch {
    return undefined
  }
}

export function isInputDateDisabled(
  date: Dayjs,
  schema: SchemaObject,
  data: PlainObject,
  trusted = false,
  now?: Date | Dayjs,
): boolean {
  const { min, max } = inputDateMinMax(schema, data, now)
  if (min && date.clone().endOf('day').isBefore(min)) return true
  if (max && date.clone().startOf('day').isAfter(max)) return true
  const raw = schema.disabledDate
  if (typeof raw === 'function') {
    try {
      return Boolean((raw as (currentDate: Dayjs, props: unknown) => unknown)(date, { ...schema, data }))
    } catch {
      return false
    }
  }
  if (typeof raw === 'string' && raw && trusted) {
    const fn = compileDisabledDate(raw)
    if (!fn) return false
    try {
      return Boolean(fn(date, { ...schema, data }))
    } catch {
      return false
    }
  }
  return false
}

function hasCustomDisabledDate(schema: SchemaObject, trusted: boolean): boolean {
  const raw = schema.disabledDate
  if (typeof raw === 'function') return true
  return typeof raw === 'string' && Boolean(raw) && trusted
}

/** 对齐 Amis MonthsView / YearsView：区间内没有任何合法天才禁用该月/年。 */
function isInputDateUnitDisabled(
  unit: 'month' | 'quarter' | 'year',
  date: Dayjs,
  schema: SchemaObject,
  data: PlainObject,
  trusted = false,
  now?: Date | Dayjs,
): boolean {
  const start = unit === 'quarter' ? dayjsStartOfQuarter(date) : date.clone().startOf(unit)
  const end = unit === 'quarter' ? dayjsEndOfQuarter(date) : date.clone().endOf(unit)
  const { min, max } = inputDateMinMax(schema, data, now)
  if (min && end.isBefore(min, 'day')) return true
  if (max && start.isAfter(max, 'day')) return true
  if (!hasCustomDisabledDate(schema, trusted)) return false
  let cursor = start.clone().startOf('day')
  const last = end.clone().startOf('day')
  while (!cursor.isAfter(last, 'day')) {
    if (!isInputDateDisabled(cursor, schema, data, trusted, now)) return false
    cursor = cursor.add(1, 'day')
  }
  return true
}

export function isInputDateMonthDisabled(
  year: number,
  month: number,
  schema: SchemaObject,
  data: PlainObject,
  trusted = false,
  now?: Date | Dayjs,
): boolean {
  return isInputDateUnitDisabled('month', dayjs().year(year).month(month).date(1), schema, data, trusted, now)
}

export function isInputDateYearDisabled(
  year: number,
  schema: SchemaObject,
  data: PlainObject,
  trusted = false,
  now?: Date | Dayjs,
): boolean {
  return isInputDateUnitDisabled('year', dayjs().year(year).month(0).date(1), schema, data, trusted, now)
}

export function isInputDateQuarterDisabled(
  year: number,
  quarter: number,
  schema: SchemaObject,
  data: PlainObject,
  trusted = false,
  now?: Date | Dayjs,
): boolean {
  const start = dayjs().year(year).month((Math.max(1, Math.min(4, quarter)) - 1) * 3).date(1)
  return isInputDateUnitDisabled('quarter', start, schema, data, trusted, now)
}

export type InputDatePickerType = 'year' | 'quarter' | 'month' | 'date' | 'hours' | 'minutes' | 'seconds'

export type InputDateTimeUnit = 'hours' | 'minutes' | 'seconds'
export type InputDateUnitConstraint = { min: number; max: number; step: number }
export type InputDateConstraints = Record<InputDateTimeUnit, InputDateUnitConstraint>

const TIME_UNIT_LIMITS: Record<InputDateTimeUnit, { min: number; max: number }> = {
  hours: { min: 0, max: 23 },
  minutes: { min: 0, max: 59 },
  seconds: { min: 0, max: 59 },
}

function finiteInt(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  return Number.isFinite(n) ? Math.trunc(n) : fallback
}

/** 对齐 Amis TimeView 默认值 + merge 语义：可为 null，按默认上限 23/59/59、step 1。 */
export function normalizeTimeConstraints(raw: unknown): InputDateConstraints {
  const rec = asRecord(raw)
  const out: InputDateConstraints = {
    hours: { ...TIME_UNIT_LIMITS.hours, step: 1 },
    minutes: { ...TIME_UNIT_LIMITS.minutes, step: 1 },
    seconds: { ...TIME_UNIT_LIMITS.seconds, step: 1 },
  }
  for (const unit of ['hours', 'minutes', 'seconds'] as const) {
    const conf = asRecord(rec[unit])
    const limits = TIME_UNIT_LIMITS[unit]
    const min = Math.min(limits.max, Math.max(limits.min, finiteInt(conf.min, limits.min)))
    const max = Math.max(min, Math.min(limits.max, finiteInt(conf.max, limits.max)))
    const step = Math.max(1, finiteInt(conf.step, 1))
    out[unit] = { min, max, step }
  }
  return out
}

/** 指定 timeFormat 下参与选择的字段；HH:mm:ss 取三段，HH:mm 取两段。 */
export function inputDateTimeUnits(timeFormat: string): Array<{ unit: InputDateTimeUnit; token: string; pad: number }> {
  const seen = new Set<InputDateTimeUnit>()
  const out: Array<{ unit: InputDateTimeUnit; token: string; pad: number }> = []
  for (const part of String(timeFormat || '').split(':')) {
    const text = part.trim()
    if (!text) continue
    const unit: InputDateTimeUnit = /h/i.test(text) ? 'hours' : /m/.test(text) ? 'minutes' : /s/.test(text) ? 'seconds' : /h/i.test(text) ? 'hours' : 'minutes'
    if (seen.has(unit)) continue
    seen.add(unit)
    out.push({ unit, token: unit === 'hours' ? 'HH' : unit === 'minutes' ? 'mm' : 'ss', pad: 2 })
  }
  if (!out.length) out.push({ unit: 'hours', token: 'HH', pad: 2 }, { unit: 'minutes', token: 'mm', pad: 2 })
  return out
}

/** 按 min/max/step 生成列选项（aligned to min，和 Amis computedTimeOptions index % step === 0）。 */
export function inputDateTimeOptions(unit: InputDateTimeUnit, constraints?: unknown): string[] {
  const conf = normalizeTimeConstraints(constraints)[unit]
  const out: string[] = []
  for (let i = 0; i <= conf.max - conf.min; i += 1) {
    if (i % conf.step !== 0) continue
    out.push(String(conf.min + i).padStart(2, '0'))
  }
  return out
}

export function inputDateTimeIsAllowed(unit: InputDateTimeUnit, value: number, constraints?: unknown): boolean {
  const conf = normalizeTimeConstraints(constraints)[unit]
  if (value < conf.min || value > conf.max) return false
  return (value - conf.min) % conf.step === 0
}

/** 把某字段夹到约束内并吸附到 min + n*step（取最近合法值）。 */
export function clampInputDateTime(unit: InputDateTimeUnit, value: number, constraints?: unknown): number {
  const conf = normalizeTimeConstraints(constraints)[unit]
  const clamped = Math.min(conf.max, Math.max(conf.min, Math.trunc(Number.isFinite(value) ? value : conf.min)))
  const steps = Math.round((clamped - conf.min) / conf.step)
  const snapped = conf.min + steps * conf.step
  if (snapped <= conf.max) return snapped
  return conf.min + Math.floor((conf.max - conf.min) / conf.step) * conf.step
}

/** schema / env 显式 `mobileUI` 优先；否则对齐 Calendar 用 `max-width: 768px`。对照桌面 1100 不进 picker。 */
export function inputDateIsMobile(
  schema: SchemaObject,
  env?: { mobileUI?: unknown } | null,
): boolean {
  return overlayIsMobile(schema, env)
}

export function inputDatePickerTypes(schema: SchemaObject): InputDatePickerType[] {
  const view = inputDateViewMode(schema)
  const timeFmt = inputDateTimeFormat(schema)
  const seconds = /s/i.test(timeFmt)
  if (view === 'time') {
    const types: InputDatePickerType[] = ['hours', 'minutes']
    if (seconds) types.push('seconds')
    return types
  }
  const types: InputDatePickerType[] =
    view === 'years'
      ? ['year']
      : view === 'quarters'
        ? ['year', 'quarter']
        : view === 'months'
          ? ['year', 'month']
          : ['year', 'month', 'date']
  if (inputDateShowsTime(schema)) {
    types.push('hours', 'minutes')
    if (seconds) types.push('seconds')
  }
  return types
}

export function inputDatePickerTitle(
  types: InputDatePickerType[],
  translate: TranslateFn = makeTranslator(),
): string {
  if (types[0] === 'hours' || types.length > 3) return translate('Date.titleTime')
  if (types.includes('quarter')) return translate('Date.titleQuarter')
  if (types.length === 1) return translate('Date.titleYear')
  if (types.length === 2) return translate('Date.titleMonth')
  return translate('Date.titleDate')
}

function pickerRange(min: number, max: number): number[] {
  const out: number[] = []
  for (let i = min; i <= max; i++) out.push(i)
  return out
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function readPickerPart(date: Dayjs, type: InputDatePickerType): number {
  if (type === 'year') return date.year()
  if (type === 'quarter') return dayjsQuarter(date)
  if (type === 'month') return date.month()
  if (type === 'date') return date.date()
  if (type === 'hours') return date.hour()
  if (type === 'minutes') return date.minute()
  return date.second()
}

/** 对齐 Amis Calendar.getDateBoundary / getColumns / DaysView getColumnsWithUnit。 */
export function inputDatePickerColumns(
  date: Dayjs,
  schema: SchemaObject,
  data: PlainObject,
  now?: Date | Dayjs,
  translate: TranslateFn = makeTranslator(),
): { types: InputDatePickerType[]; values: number[]; columns: CalendarPickerOption[][]; title: string } {
  const types = inputDatePickerTypes(schema)
  const { min, max } = inputDateMinMax(schema, data, now)
  const constraints = normalizeTimeConstraints(schema.timeConstraints)
  const year = date.year()
  const month = date.month()
  const quarterPicker = inputDateViewMode(schema) === 'quarters' && (isDayjs(now) ? now.year() : dayjs(now || new Date()).year())
  const bound = {
    year: quarterPicker
      ? { min: quarterPicker - 100, max: quarterPicker + 100 }
      : { min: min?.year() ?? year - 100, max: max?.year() ?? year + 100 },
    quarter: {
      min: min && year === min.year() ? dayjsQuarter(min) : 1,
      max: max && year === max.year() ? dayjsQuarter(max) : 4,
    },
    month: {
      min: min && year === min.year() ? min.month() : 0,
      max: max && year === max.year() ? max.month() : 11,
    },
    date: {
      min: min && year === min.year() && month === min.month() ? min.date() : 1,
      max: max && year === max.year() && month === max.month() ? max.date() : date.daysInMonth(),
    },
    hours: { min: constraints.hours.min, max: constraints.hours.max },
    minutes: { min: constraints.minutes.min, max: constraints.minutes.max },
    seconds: { min: constraints.seconds.min, max: constraints.seconds.max },
  }
  bound.date.max = Math.min(bound.date.max, date.daysInMonth())
  const withUnit = !types.includes('quarter') && types[0] === 'year' && (types.length === 2 || types.length === 3)
  const columns = types.map((type) => {
    const { min: lo, max: hi } = bound[type]
    let values = pickerRange(lo, hi)
    if (type === 'hours' || type === 'minutes' || type === 'seconds') {
      const conf = constraints[type]
      values = values.filter((item) => (item - conf.min) % conf.step === 0)
    }
    return values.map((item) => {
      if (type === 'year') {
        return { value: item, text: withUnit ? translate('Date.unitYear', { year: item }) : String(item) }
      }
      if (type === 'quarter') {
        return { value: item, text: `Q${item}` }
      }
      if (type === 'month') {
        const month = pad2(item + 1)
        return { value: item, text: withUnit ? translate('Date.unitMonth', { month }) : month }
      }
      if (type === 'date') {
        const day = pad2(item)
        return { value: item, text: withUnit ? translate('Date.unitDay', { day }) : day }
      }
      return { value: item, text: pad2(item) }
    })
  })
  const values = types.map((type, i) => {
    const raw = readPickerPart(date, type)
    const { min: lo, max: hi } = bound[type]
    const col = columns[i]
    const hit = col.find((item) => item.value === raw)
    if (hit) return raw
    return Math.min(hi, Math.max(lo, raw))
  })
  return { types, values, columns, title: inputDatePickerTitle(types, translate) }
}

export function inputDateFromPickerValues(
  values: number[],
  types: InputDatePickerType[],
  base: Dayjs,
): Dayjs {
  let next = base.clone().date(1)
  types.forEach((type, i) => {
    const raw = values[i]
    if (!Number.isFinite(raw)) return
    if (type === 'year') next = next.year(raw)
    else if (type === 'quarter') next = next.month((Math.max(1, Math.min(4, raw)) - 1) * 3)
    else if (type === 'month') next = next.month(raw)
    else if (type === 'hours') next = next.hour(raw)
    else if (type === 'minutes') next = next.minute(raw)
    else if (type === 'seconds') next = next.second(raw)
  })
  const dateIndex = types.indexOf('date')
  if (dateIndex >= 0 && Number.isFinite(values[dateIndex])) {
    const day = Math.min(values[dateIndex], next.daysInMonth())
    next = next.date(day)
  }
  return next
}

function resolveShortcutPreset(
  key: string,
  translate: TranslateFn,
): { label: string; apply: (now: Dayjs) => Dayjs } | undefined {
  const preset = SHORTCUT_PRESETS[key]
  if (preset) return { label: translate(preset.labelKey), apply: preset.apply }
  for (const item of SHORTCUT_ADVANCE) {
    const match = item.re.exec(key)
    if (!match) continue
    const n = match[1]
    return {
      label: translate(item.labelKey, { [item.variable]: n }),
      apply: (now) => item.apply(now, Number(n)),
    }
  }
  return undefined
}

export function resolveInputDateShortcuts(
  raw: unknown,
  data: PlainObject = {},
  now: Date | Dayjs = new Date(),
  translate: TranslateFn = makeTranslator(),
): InputDateShortcut[] {
  if (raw == null || raw === false || raw === '') return []
  const list: unknown[] = typeof raw === 'string' ? raw.split(',') : Array.isArray(raw) ? raw : [raw]
  const origin = isDayjs(now) ? now.clone() : parseDate(now)
  const out: InputDateShortcut[] = []
  for (const item of list) {
    if (item == null || item === false || item === '') continue
    if (typeof item === 'string') {
      const key = item.trim()
      const preset = resolveShortcutPreset(key, translate)
      if (!preset) continue
      out.push({ key, label: preset.label, date: preset.apply(origin.clone()) })
      continue
    }
    if (typeof item !== 'object' || Array.isArray(item)) continue
    const rec = item as { label?: unknown; date?: unknown }
    const label = rec.label != null ? String(rec.label) : ''
    let dateRaw = rec.date
    if (typeof dateRaw === 'string' && dateRaw.includes('${')) {
      dateRaw = resolveValue(dateRaw, data)
    }
    const date =
      filterDate(dateRaw, data, 'X', false, origin) ||
      (dateRaw instanceof Date ? parseDate(dateRaw) : undefined) ||
      (isDayjs(dateRaw) ? dateRaw.clone() : undefined)
    if (!date || !date.isValid()) continue
    out.push({ label: label || date.format('YYYY-MM-DD'), date })
  }
  return out
}

export function inputDateMonthCells(
  cursor: Date | Dayjs,
  today?: Date | Dayjs,
  weekStart = 1,
  schedules: CalendarSchedule[] = [],
): CalendarCell[][] {
  const date = isDayjs(cursor) ? cursor.toDate() : cursor
  const now = today ? (isDayjs(today) ? today.toDate() : today) : new Date()
  return calendarWeeks(calendarMonthCells(date, schedules, now, weekStart))
}

export function inputDateCellIso(cell: CalendarCell): string {
  return cell.iso || isoDay(cell.date)
}

export function inputDateDefaultStored(
  schema: SchemaObject,
  data: PlainObject,
  current: unknown,
  now?: Date | Dayjs,
): string | undefined {
  const raw = current ?? schema.value
  if (raw == null || raw === '') return undefined
  const date = parseInputDateValue(raw, schema, data, now)
  if (!date) return undefined
  return storeInputDateValue(date, schema)
}

export function inputDateSetDataValue(
  values: Record<string, unknown> | undefined,
  name?: string,
): unknown | undefined {
  if (!values || typeof values !== 'object' || Array.isArray(values)) return undefined
  if (Object.prototype.hasOwnProperty.call(values, 'value')) return values.value
  if (name && Object.prototype.hasOwnProperty.call(values, name)) return values[name]
  return undefined
}

export function inputDateResetValue(schema: PlainObject, pristine: unknown): unknown {
  if (pristine !== undefined) return pristine
  if (schema.resetValue !== undefined) return schema.resetValue
  if (schema.value !== undefined) return schema.value
  return ''
}

export const INPUT_DATE_MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'] as const

export function inputDateHours(): string[] {
  return Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'))
}

export function inputDateMinutes(): string[] {
  return Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'))
}

export function parseTypedInputDate(
  text: string,
  schema: SchemaObject,
  data: PlainObject = {},
): Dayjs | undefined {
  const trimmed = text.trim()
  if (!trimmed) return undefined
  const display = inputDateDisplayFormat(schema)
  const parsed = parseDate(trimmed, display, { strict: true })
  if (parsed.isValid()) return parsed
  if (/Q/i.test(display)) {
    const match = trimmed.match(/^(\d{4})\D*Q?\s*([1-4])$/i)
    if (match) {
      const year = Number(match[1])
      const quarter = Number(match[2])
      return dayjsStartOfQuarter(dayjs().year(year).month((quarter - 1) * 3).date(1))
    }
  }
  return parseInputDateValue(trimmed, schema, data)
}

const DURATION_RE =
  /^((?:-|\+)?(?:\d*\.)?\d+)(minute|min|hour|day|week|month|quarter|year|weekday|second|millisecond)s?$/i

/** 对齐 Amis `parseDuration`：`2days` / `1year`。 */
export function parseDateDuration(str: unknown): { amount: number; unit: ManipulateType } | undefined {
  if (str == null || str === '') return undefined
  const matches = String(str).trim().match(DURATION_RE)
  if (!matches) return undefined
  const unit = UNIT_MAP[matches[2].toLowerCase()]
  if (!unit) return undefined
  const amount = Number.parseFloat(matches[1])
  if (!Number.isFinite(amount)) return undefined
  return { amount, unit }
}

export function addDateDuration(date: Dayjs, duration: { amount: number; unit: ManipulateType }): Dayjs {
  if (duration.unit === ('quarter' as ManipulateType)) return dayjsAddQuarters(date, duration.amount)
  return date.add(duration.amount, duration.unit)
}

export function subtractDateDuration(date: Dayjs, duration: { amount: number; unit: ManipulateType }): Dayjs {
  if (duration.unit === ('quarter' as ManipulateType)) return dayjsAddQuarters(date, -duration.amount)
  return date.subtract(duration.amount, duration.unit)
}

/** 对齐 Amis DateRangePicker.filterDate：按 `timeFormat` 落到 day/hour/minute/second/quarter。 */
export function dateRangeTimeUnit(timeFormat: unknown): ManipulateType {
  const raw = typeof timeFormat === 'string' ? timeFormat : ''
  if (/ss/.test(raw)) return 'second'
  if (/mm/.test(raw)) return 'minute'
  if (/HH/i.test(raw)) return 'hour'
  if (/Q/i.test(raw)) return 'quarter' as ManipulateType
  return 'day'
}

type MomentBox = { current: Dayjs }

function wrapMoment(date: Dayjs) {
  const box: MomentBox = { current: date.clone() }
  const api: Record<string, unknown> = {}
  const setUnit = (unit: ManipulateType | 'millisecond', value?: number) => {
    if (value == null) {
      if (unit === 'hour') return box.current.hour()
      if (unit === 'minute') return box.current.minute()
      if (unit === 'second') return box.current.second()
      return box.current.millisecond()
    }
    if (unit === 'hour') box.current = box.current.hour(value)
    else if (unit === 'minute') box.current = box.current.minute(value)
    else if (unit === 'second') box.current = box.current.second(value)
    else box.current = box.current.millisecond(value)
    return api
  }
  Object.assign(api, {
    hours: (value?: number) => setUnit('hour', value),
    hour: (value?: number) => setUnit('hour', value),
    minutes: (value?: number) => setUnit('minute', value),
    minute: (value?: number) => setUnit('minute', value),
    seconds: (value?: number) => setUnit('second', value),
    second: (value?: number) => setUnit('second', value),
    milliseconds: (value?: number) => setUnit('millisecond', value),
    millisecond: (value?: number) => setUnit('millisecond', value),
    set(obj: Record<string, number>) {
      let next = box.current
      if (obj.hours != null || obj.hour != null) next = next.hour(obj.hours ?? obj.hour)
      if (obj.minutes != null || obj.minute != null) next = next.minute(obj.minutes ?? obj.minute)
      if (obj.seconds != null || obj.second != null) next = next.second(obj.seconds ?? obj.second)
      if (obj.milliseconds != null || obj.millisecond != null) {
        next = next.millisecond(obj.milliseconds ?? obj.millisecond)
      }
      box.current = next
      return api
    },
    clone: () => wrapMoment(box.current),
    format: (pattern?: string) => (pattern ? box.current.format(pattern) : box.current.format()),
    isValid: () => box.current.isValid(),
    startOf: (unit: ManipulateType) => wrapMoment(box.current.startOf(unit)),
    endOf: (unit: ManipulateType) => wrapMoment(box.current.endOf(unit)),
    add: (amount: number, unit: ManipulateType) => wrapMoment(box.current.add(amount, unit)),
    subtract: (amount: number, unit: ManipulateType) => wrapMoment(box.current.subtract(amount, unit)),
    toDayjs: () => box.current,
  })
  Object.defineProperty(api, '__box', { value: box })
  return api
}

function unwrapMoment(value: unknown): Dayjs | undefined {
  if (!value) return undefined
  if (isDayjs(value)) return value
  if (typeof value === 'object' && value && typeof (value as { toDayjs?: unknown }).toDayjs === 'function') {
    const next = (value as { toDayjs: () => Dayjs }).toDayjs()
    return isDayjs(next) && next.isValid() ? next : undefined
  }
  return undefined
}

function momentFactory(input?: unknown, format?: string) {
  if (input && typeof input === 'object' && typeof (input as { toDayjs?: unknown }).toDayjs === 'function') {
    return input
  }
  if (isDayjs(input)) return wrapMoment(input)
  if (input == null || input === '') return wrapMoment(dayjs())
  const parsed = format ? parseDate(input as string | number | Date, format) : dayjs(input as string | number | Date)
  return wrapMoment(parsed.isValid() ? parsed : dayjs())
}

/** 对齐 Amis DateRangePicker `transform`：字符串函数体只在 trusted 编译。 */
export function runDateRangeTransform(
  value: Dayjs,
  config: { type: 'start' | 'end'; originValue?: Dayjs; timeFormat: string },
  schema: SchemaObject,
  data: PlainObject,
  trusted: boolean,
): Dayjs | undefined {
  const raw = schema.transform
  if (typeof raw === 'function') {
    try {
      const wrapped = wrapMoment(value)
      const out = (raw as (...args: unknown[]) => unknown)(wrapped, config, schema, data, momentFactory)
      return unwrapMoment(out) ?? unwrapMoment(wrapped)
    } catch {
      return undefined
    }
  }
  if (typeof raw !== 'string' || !raw.trim() || !trusted) return undefined
  try {
    const fn = new Function('value', 'config', 'props', 'data', 'moment', raw) as (
      value: unknown,
      config: unknown,
      props: unknown,
      data: unknown,
      moment: typeof momentFactory,
    ) => unknown
    const wrapped = wrapMoment(value)
    const out = fn(wrapped, config, schema, data, momentFactory)
    return unwrapMoment(out) ?? unwrapMoment(wrapped)
  } catch {
    return undefined
  }
}

export function applyDateRangePart(
  date: Dayjs,
  type: 'start' | 'end',
  schema: SchemaObject,
  data: PlainObject,
  origin?: Dayjs,
  trusted = false,
): Dayjs {
  const timeFormat = typeof schema.timeFormat === 'string' ? schema.timeFormat : ''
  const unit = origin ? dateRangeTimeUnit(timeFormat) : 'day'
  let value = type === 'start' ? date.startOf(unit) : date.endOf(unit)
  const next = runDateRangeTransform(value, { type, originValue: origin, timeFormat }, schema, data, trusted)
  return next && next.isValid() ? next : value
}
