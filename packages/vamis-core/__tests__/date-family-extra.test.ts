import { describe, expect, it } from 'vitest'
import {
  dayjs,
  dayjsAddQuarters,
  dayjsEndOfQuarter,
  dayjsQuarter,
  dayjsStartOfQuarter,
} from '../src/utils/dayjs'
import {
  addDateDuration,
  clampInputDateTime,
  formatInputDate,
  inputDateDisplayFormat,
  inputDateFromPickerValues,
  inputDatePickerColumns,
  inputDatePickerTitle,
  inputDatePickerTypes,
  inputDateViewMode,
  inputDateTimeIsAllowed,
  inputDateTimeOptions,
  isInputDateQuarterDisabled,
  normalizeTimeConstraints,
  parseTypedInputDate,
  subtractDateDuration,
} from '../src/utils/input-date'
import { table2Source } from '../src/utils/table2'

describe('date family core helpers (Amis 6.13.0)', () => {
  it('maps the six single date types to their default view mode and display format', () => {
    expect(inputDateViewMode({ type: 'input-month' })).toBe('months')
    expect(inputDateViewMode({ type: 'input-quarter' })).toBe('quarters')
    expect(inputDateViewMode({ type: 'input-year' })).toBe('years')
    expect(inputDateViewMode({ type: 'input-date' })).toBe('days')
    expect(inputDateViewMode({ type: 'input-date', viewMode: 'quarters' })).toBe('quarters')
    expect(inputDateDisplayFormat({ type: 'input-month' })).toBe('YYYY-MM')
    expect(inputDateDisplayFormat({ type: 'input-quarter' })).toBe('YYYY [Q]Q')
    expect(inputDateDisplayFormat({ type: 'input-year' })).toBe('YYYY')
    expect(inputDateDisplayFormat({ type: 'input-quarter', displayFormat: 'YYYY-[Q]Q' })).toBe('YYYY-[Q]Q')
  })

  it('formats and parses quarter tokens like moment while preserving escaped [Q]', () => {
    const date = dayjs('2021-07-11T08:00:00')
    expect(formatInputDate(date, 'YYYY [Q]Q')).toBe('2021 Q3')
    expect(formatInputDate(date, 'YYYY-[Q]Q')).toBe('2021-Q3')
    expect(formatInputDate(date, 'Q')).toBe('3')
    expect(formatInputDate(date, '[Q]Q')).toBe('Q3')
    expect(dayjsQuarter(dayjs('2021-01-15'))).toBe(1)
    expect(dayjsQuarter(dayjs('2021-12-15'))).toBe(4)
    expect(parseTypedInputDate('2021 Q2', { type: 'input-quarter' })?.format('YYYY-MM-DD')).toBe('2021-04-01')
    expect(parseTypedInputDate('2021-Q4', { type: 'input-quarter', displayFormat: 'YYYY-[Q]Q' })?.format('YYYY-MM-DD')).toBe(
      '2021-10-01',
    )
  })

  it('supports quarter arithmetic used by shortcuts, ranges and panel navigation', () => {
    const start = dayjsStartOfQuarter(dayjs('2021-08-19T12:30:00'))
    expect(start.format('YYYY-MM-DD HH:mm')).toBe('2021-07-01 00:00')
    expect(dayjsEndOfQuarter(dayjs('2021-08-19')).format('YYYY-MM-DD HH:mm:ss')).toBe('2021-09-30 23:59:59')
    expect(dayjsAddQuarters(start, 2).format('YYYY-MM-DD')).toBe('2022-01-01')
    expect(dayjsAddQuarters(start, -1).format('YYYY-MM-DD')).toBe('2021-04-01')
    expect(addDateDuration(start, { amount: 2, unit: 'quarter' as never }).format('YYYY-MM-DD')).toBe('2022-01-01')
    expect(subtractDateDuration(start, { amount: 1, unit: 'quarter' as never }).format('YYYY-MM-DD')).toBe('2021-04-01')
  })

  it('builds quarter picker columns/types/titles and selected values', () => {
    const schema = { type: 'input-quarter' }
    expect(inputDatePickerTypes(schema)).toEqual(['year', 'quarter'])
    expect(inputDatePickerTitle(['year', 'quarter'] as never)).toBe('选择季度')
    const pack = inputDatePickerColumns(dayjs('2021-07-11T08:00:00'), schema, {}, new Date(2026, 11, 23))
    expect(pack.types).toEqual(['year', 'quarter'])
    expect(pack.title).toBe('选择季度')
    // Amis QuartersView.renderPicker 固定使用当前年 ±100。
    expect(pack.columns[0][0]).toEqual({ value: 1926, text: '1926' })
    expect(pack.columns[0][pack.columns[0].length - 1]).toEqual({ value: 2126, text: '2126' })
    expect(pack.columns[1].map((o: { text: string }) => o.text)).toEqual(['Q1', 'Q2', 'Q3', 'Q4'])
    expect(pack.values).toEqual([2021, 3])
    const picked = inputDateFromPickerValues(pack.values, pack.types, dayjs('2021-07-11T08:00:00'))
    expect(picked.format('YYYY-MM-DD')).toBe('2021-07-01')
  })

  it('maps inputFormat HH:mm:ss to three picker/time columns', () => {
    const dt = { type: 'input-datetime', inputFormat: 'YYYY-MM-DD HH:mm' }
    expect(inputDatePickerTypes(dt)).toEqual(['year', 'month', 'date', 'hours', 'minutes'])
    const full = { type: 'input-datetime' }
    expect(inputDatePickerTypes(full)).toEqual(['year', 'month', 'date', 'hours', 'minutes', 'seconds'])
    expect(inputDatePickerTitle(['hours', 'minutes', 'seconds'] as never)).toBe('选择时间')
    const time = { type: 'input-time', timeFormat: 'HH:mm:ss' }
    expect(inputDatePickerTypes(time)).toEqual(['hours', 'minutes', 'seconds'])
  })

  it('normalizes timeConstraints and derives options / clamping / stepping', () => {
    const defaults = normalizeTimeConstraints(undefined)
    expect(defaults.hours).toEqual({ min: 0, max: 23, step: 1 })
    expect(defaults.minutes).toEqual({ min: 0, max: 59, step: 1 })
    expect(defaults.seconds).toEqual({ min: 0, max: 59, step: 1 })

    const constrained = normalizeTimeConstraints({
      hours: { min: 8, max: 18, step: 2 },
      minutes: { min: 45, step: 15 },
      seconds: { max: 30, step: 10 },
    })
    expect(inputDateTimeOptions('hours', constrained)).toEqual(['08', '10', '12', '14', '16', '18'])
    expect(inputDateTimeOptions('minutes', constrained)).toEqual(['45'])
    expect(inputDateTimeOptions('seconds', constrained)).toEqual(['00', '10', '20', '30'])
    expect(inputDateTimeIsAllowed('hours', 8, constrained)).toBe(true)
    expect(inputDateTimeIsAllowed('hours', 9, constrained)).toBe(false)
    expect(inputDateTimeIsAllowed('hours', 20, constrained)).toBe(false)
    expect(clampInputDateTime('hours', 7, constrained)).toBe(8)
    expect(clampInputDateTime('hours', 19, constrained)).toBe(18)
    expect(clampInputDateTime('minutes', 59, constrained)).toBe(45)
    // 忽略越界/非法输入，回落到默认边界。
    const dirty = normalizeTimeConstraints({ hours: { min: -5, max: 99, step: 0 }, minutes: { min: 'x' } })
    expect(dirty.hours).toEqual({ min: 0, max: 23, step: 1 })
    expect(dirty.minutes).toEqual({ min: 0, max: 59, step: 1 })
  })

  it('disables quarter cells only when the whole quarter is outside min/maxDate', () => {
    const schema = { type: 'input-quarter', minDate: '2021-05-01', maxDate: '2021-10-01' }
    expect(isInputDateQuarterDisabled(2021, 1, schema, {})).toBe(true)
    expect(isInputDateQuarterDisabled(2021, 2, schema, {})).toBe(false)
    expect(isInputDateQuarterDisabled(2021, 3, schema, {})).toBe(false)
    expect(isInputDateQuarterDisabled(2021, 4, schema, {})).toBe(false)
    expect(isInputDateQuarterDisabled(2022, 1, schema, {})).toBe(true)
  })

  it('table2Source resolves `${}` data expressions for the default schedule dialog table', () => {
    const rows = [{ time: '2021-12-11 05:14:00 - 2021-12-11 06:14:00', content: '日程A' }]
    expect(table2Source({ type: 'table', data: '${scheduleData}' }, { scheduleData: rows })).toEqual(rows)
    expect(table2Source({ type: 'table', data: '$scheduleData' }, { scheduleData: rows })).toEqual(rows)
    expect(table2Source({ type: 'table', data: [] }, { scheduleData: rows })).toEqual([])
  })
})
