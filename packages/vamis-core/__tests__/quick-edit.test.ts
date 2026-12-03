import { describe, expect, it } from 'vitest'
import {
  getQuickEditApi,
  quickEditBodyItems,
  quickEditEnabled,
  quickEditFormItemType,
  quickEditIsInline,
  quickEditMode,
} from '../src/utils/quick-edit'

describe('quickEdit helpers', () => {
  it('treats true as an input-text editor', () => {
    expect(quickEditEnabled({ quickEdit: true })).toBe(true)
    expect(quickEditEnabled({ quickEdit: true, quickEditEnabled: false })).toBe(false)
    expect(quickEditBodyItems({ quickEdit: true }, 'static')).toEqual([
      { type: 'input-text', name: 'static', label: false },
    ])
  })

  it('maps display type number to input-number', () => {
    expect(quickEditFormItemType('number')).toBe('input-number')
    const items = quickEditBodyItems({ quickEdit: { type: 'number' } }, 'static')
    expect(items).toEqual([
      { type: 'input-number', name: 'static', label: false, mode: undefined },
    ])
  })

  it('reads saveImmediately.api and inline mode', () => {
    expect(getQuickEditApi({ api: '/save' })).toBe('/save')
    expect(getQuickEditApi(true, '/item')).toBe('/item')
    expect(quickEditIsInline({ quickEdit: { mode: 'inline' } })).toBe(true)
    expect(quickEditMode({ quickEdit: { isFormMode: true } })).toBe('inline')
    expect(quickEditMode({ quickEdit: { type: 'input-text' } })).toBe('popOver')
  })

  it('passes custom body through', () => {
    const body = { type: 'textarea', name: 'note', label: false }
    expect(quickEditBodyItems({ quickEdit: { body } }, 'static')).toEqual([body])
  })
})
