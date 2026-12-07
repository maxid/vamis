import { describe, expect, it } from 'vitest'
import {
  hboxColumnBody,
  hboxColumnHorizontal,
  hboxColumnLabel,
  hboxColumnMode,
  hboxColumnStyle,
  hboxColumnVAlign,
  hboxColumnWidthMode,
  hboxGapToken,
  hboxHAlign,
  hboxSubFormHorizontal,
  hboxSubFormMode,
  hboxVAlign,
} from '../src/utils/hbox'

describe('hboxGapToken', () => {
  it('defaults to xs like Amis defaultProps', () => {
    expect(hboxGapToken({})).toBe('xs')
  })

  it('keeps Amis gap tokens', () => {
    expect(hboxGapToken({ gap: 'none' })).toBe('none')
    expect(hboxGapToken({ gap: 'sm' })).toBe('sm')
    expect(hboxGapToken({ gap: 'base' })).toBe('base')
    expect(hboxGapToken({ gap: 'md' })).toBe('md')
    expect(hboxGapToken({ gap: 'lg' })).toBe('lg')
  })
})

describe('hboxHAlign / hboxVAlign', () => {
  it('keeps row align and valign', () => {
    expect(hboxHAlign({ align: 'center' })).toBe('center')
    expect(hboxHAlign({ align: 'between' })).toBe('between')
    expect(hboxHAlign({})).toBeUndefined()
    expect(hboxVAlign({ valign: 'middle' })).toBe('middle')
    expect(hboxColumnVAlign({ valign: 'bottom' })).toBe('bottom')
  })
})

describe('hboxColumnWidthMode', () => {
  it('uses equal-share when width is omitted', () => {
    expect(hboxColumnWidthMode({})).toBeUndefined()
  })

  it('marks auto and custom widths like Hbox-col--auto / --customWidth', () => {
    expect(hboxColumnWidthMode({ width: 'auto' })).toBe('auto')
    expect(hboxColumnWidthMode({ width: 120 })).toBe('custom')
    expect(hboxColumnWidthMode({ width: '30%' })).toBe('custom')
  })
})

describe('hboxColumnStyle', () => {
  it('puts width/height on the cell and lets style override', () => {
    expect(hboxColumnStyle({ width: 120, height: 40 })).toEqual({ width: 120, height: 40 })
    expect(hboxColumnStyle({ width: 120, style: { width: '30%' } })).toEqual({ width: '30%' })
  })
})

describe('hbox column form scope', () => {
  it('reads column mode and horizontal', () => {
    expect(hboxColumnMode({ mode: 'row' })).toBe('row')
    expect(hboxColumnMode({ mode: '' })).toBeUndefined()
    expect(hboxColumnHorizontal({ horizontal: { left: 4, right: 8 } })).toEqual({ left: 4, right: 8 })
    expect(hboxColumnHorizontal({ horizontal: 'left' })).toBeUndefined()
  })

  it('reads root subFormMode and subFormHorizontal as column defaults', () => {
    expect(hboxSubFormMode({ subFormMode: 'inline' })).toBe('inline')
    expect(hboxSubFormMode({})).toBeUndefined()
    expect(hboxSubFormHorizontal({ subFormHorizontal: { leftFixed: true } })).toEqual({ leftFixed: true })
    expect(hboxSubFormHorizontal({ subFormHorizontal: [] })).toBeUndefined()
  })
})

describe('hboxColumnBody', () => {
  it('uses body when present', () => {
    expect(hboxColumnBody({ body: { type: 'tpl', tpl: 'a' } })).toEqual([{ type: 'tpl', tpl: 'a' }])
  })

  it('renders a typed column as itself when body is missing', () => {
    expect(hboxColumnBody({ type: 'plain', text: 'Col A' })).toEqual([{ type: 'plain', text: 'Col A' }])
  })

  it('keeps string columns for SchemaRenderer', () => {
    expect(hboxColumnBody('Col B')).toEqual(['Col B'])
  })

  it('treats nameless-type columns with popOver as field', () => {
    expect(hboxColumnBody({ name: 'engine', label: 'Engine', popOver: '全文甲' })).toEqual([
      { type: 'field', name: 'engine', label: 'Engine', popOver: '全文甲' },
    ])
  })

  it('reads column label for ListItem-field', () => {
    expect(hboxColumnLabel({ name: 'engine', label: 'Engine' })).toBe('Engine')
    expect(hboxColumnLabel({ name: 'engine', label: false })).toBe('')
    expect(hboxColumnLabel('Engine')).toBe('')
  })
})
