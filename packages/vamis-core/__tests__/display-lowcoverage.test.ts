import { describe, expect, it } from 'vitest'
import { decimalToFixed, numberDisplay } from '../src/utils/display-number'
import { displayDate } from '../src/utils/display-date'
import { shapePaths, shapeStrokeProps, SHAPE_TYPES } from '../src/utils/shape'

describe('Shape path generator (Amis SvgPathGenerator parity)', () => {
  it('builds every declared shape without NaN and square path matches Amis', () => {
    expect(shapePaths('square', { radius: 0 })).toEqual(['M0,0L200,0L200,200L0,200Z'])
    for (const type of SHAPE_TYPES) {
      const paths = shapePaths(type, { radius: 4 })
      expect(paths.length, type).toBe(1)
      expect(paths[0].length, type).toBeGreaterThan(10)
      expect(paths[0], type).not.toContain('NaN')
      expect(paths[0].startsWith('M'), type).toBe(true)
    }
  })
  it('supports custom paths, radius rounding and no-radius straight edges', () => {
    expect(shapePaths('custom', { paths: ['M0 0Z'] })).toEqual(['M0 0Z'])
    expect(shapePaths('square', { radius: 2 })[0]).toContain('A')
    expect(shapePaths('square', { radius: 2 })[0]).not.toContain('NaN')
    expect(shapePaths('unknown')).toEqual([])
    expect(shapePaths('', {})).toEqual([])
  })
  it('returns stroke props for line / dash / dot', () => {
    expect(shapeStrokeProps('red', 2, 'line')).toEqual({ stroke: 'red', 'stroke-width': 2 })
    expect(shapeStrokeProps('red', 2, 'dash')).toEqual({ stroke: 'red', 'stroke-width': 2, 'stroke-dasharray': '4,2' })
    expect(shapeStrokeProps('red', 2, 'dot')).toEqual({
      stroke: 'red',
      'stroke-width': 2,
      'stroke-dasharray': '1,4',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'miter',
    })
  })
})

describe('DateField display (valueFormat / displayFormat / timezone / fromNow)', () => {
  it('formats X timestamps with per-type defaults', () => {
    const ts = 1591326307
    expect(displayDate(ts, { type: 'date', locale: 'zh-CN' }).text).toMatch(/^2020-06-0[56]$/)
    expect(displayDate(ts, { type: 'datetime', locale: 'zh-CN' }).text).toMatch(/^2020-06-0[56] \d{2}:05:07$/)
    expect(displayDate(ts, { type: 'month', locale: 'zh-CN' }).text).toMatch(/^2020-06$/)
    expect(displayDate(ts, { type: 'time', displayTimeZone: 'UTC', locale: 'zh-CN' }).text).toBe('03:05')
  })
  it('respects valueFormat and format / displayFormat precedence', () => {
    const result = displayDate('2020/4/14 19:59:50', {
      type: 'date',
      valueFormat: 'YYYY/MM/DD HH:mm:ss',
      format: 'YYYY年MM月DD日 HH时mm分ss秒',
      locale: 'zh-CN',
    })
    expect(result.text).toBe('2020年04月14日 19时59分50秒')
    const display = displayDate('2020/4/14 19:59:50', {
      type: 'date',
      valueFormat: 'YYYY/MM/DD HH:mm:ss',
      format: 'YYYY-MM-DD',
      displayFormat: 'YYYY/MM/DD',
    })
    expect(display.text).toBe('2020/04/14')
  })
  it('converts displayTimeZone and builds fromNow title', () => {
    const ts = 1698389999
    expect(displayDate(ts, { type: 'datetime', displayTimeZone: 'UTC' }).text).toBe('2023-10-27 06:59:59')
    expect(displayDate(ts, { type: 'datetime', displayTimeZone: 'Asia/Tokyo' }).text).toBe('2023-10-27 15:59:59')
    expect(displayDate(ts, { type: 'datetime', displayTimeZone: 'America/Los_Angeles' }).text).toBe('2023-10-26 23:59:59')
    const rel = displayDate(1591326307, { type: 'date', fromNow: true, locale: 'zh-CN' })
    expect(rel.text).toMatch(/(前|ago)$/)
    expect(rel.title).toMatch(/^2020-06-0[56]$/)
  })
  it('handles placeholders and invalid values like Amis DateField', () => {
    expect(displayDate('', {})).toEqual({ text: '-', placeholder: true, invalid: false })
    expect(displayDate('not-a-date', {})).toEqual({ text: '-', placeholder: true, invalid: false })
    expect(displayDate('', { placeholder: '' })).toEqual({ text: '日期无效', placeholder: false, invalid: true })
    expect(displayDate('not-a-date', { placeholder: '' }).invalid).toBe(true)
    expect(displayDate(0, {})).toEqual({ text: '-', placeholder: true, invalid: false })
  })
})

describe('NumberField display (precision / percent / kilobit / unitOptions)', () => {
  it('formats numbers with precision and kilobit separators', () => {
    expect(numberDisplay(13525646.3, { precision: 2 }).text).toBe('13,525,646.30')
    expect(numberDisplay(13525646.3, { kilobitSeparator: false }).text).toBe('13525646.3')
    expect(numberDisplay(1589.98, {}).text).toBe('1,589.98')
    expect(numberDisplay(0, {})).toEqual({ kind: 'value', text: '0', prefix: '', suffix: '' })
    expect(numberDisplay(-1234567.891, { precision: 2 }).text).toBe('-1,234,567.89')
  })
  it('supports percent decimals, prefix/suffix/affix and unitOptions', () => {
    expect(numberDisplay(0.896, { percent: 1 }).text).toBe('89.6%')
    expect(numberDisplay(0.896, { percent: true }).text).toBe('90%')
    expect(numberDisplay(0, { percent: 2 }).text).toBe('0.00%')
    expect(numberDisplay(1589.98, { prefix: '￥', suffix: '元' })).toEqual({
      kind: 'value',
      text: '1,589.98',
      prefix: '￥',
      suffix: '元',
    })
    expect(numberDisplay('1589.98公里', { unitOptions: ['公里', '米'] })).toEqual({
      kind: 'value',
      text: '1,589.98',
      prefix: '',
      suffix: '公里',
    })
  })
  it('handles placeholder / invalid and mini-decimal half-up rounding', () => {
    expect(numberDisplay(undefined, {})).toEqual({ kind: 'placeholder', text: '-', prefix: '', suffix: '' })
    expect(numberDisplay('abc', {})).toEqual({ kind: 'invalid', text: '数字无效', prefix: '', suffix: '' })
    expect(numberDisplay(null, { placeholder: '' })).toEqual({ kind: 'invalid', text: '数字无效', prefix: '', suffix: '' })
    expect(decimalToFixed(1.005, 2)).toBe('1.01')
    expect(decimalToFixed(-1.005, 2)).toBe('-1.01')
    expect(decimalToFixed(2.5, 0)).toBe('3')
    expect(decimalToFixed(0.004, 2)).toBe('0.00')
  })
})
