import { describe, expect, it } from 'vitest'
import { makeTranslator, registerLocale } from '@maxid-open/vamis-core'
import { registerActionEventLocales } from './event-locale'

describe('action event locale registration timing', () => {
  it('does not auto-register on import or overwrite host translations that were registered earlier', () => {
    expect(makeTranslator('zh-CN')('Action.event.click')).toBe('Action.event.click')

    registerLocale('en-US', { 'Action.event.click': '宿主预设点击' })
    registerActionEventLocales()

    const translate = makeTranslator('en-US')
    expect(translate('Action.event.click')).toBe('宿主预设点击')
    expect(translate('Action.event.mouseenter')).toBe('Mouse enter')
  })
})
