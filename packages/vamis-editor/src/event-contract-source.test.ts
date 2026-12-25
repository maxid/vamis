import { describe, expect, it, vi } from 'vitest'
import { makeTranslator, registerLocale } from '@maxid-open/vamis-core'

vi.mock('@maxid-open/vamis/contracts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@maxid-open/vamis/contracts')>()
  const customEvents = [
    {
      eventName: 'fixtureFocusRing',
      eventLabel: 'CustomContract.event.focusRing',
      description: 'CustomContract.event.focusRing.description',
    },
  ]
  const locales = {
    'zh-CN': {
      ...actual.ACTION_EVENT_LOCALES['zh-CN'],
      'CustomContract.event.focusRing': '自定义聚焦环',
      'CustomContract.event.focusRing.description': '聚焦环描述',
    },
    'en-US': {
      ...actual.ACTION_EVENT_LOCALES['en-US'],
      'CustomContract.event.focusRing': 'Custom Focus Ring',
      'CustomContract.event.focusRing.description': 'Custom focus description',
    },
  }
  return {
    ...actual,
    getComponentContract: (type: string) => {
      if (type.toLowerCase() === 'button' || type.toLowerCase() === 'action') {
        return {
          status: 'found' as const,
          requestedType: type,
          canonicalType: 'action',
          contract: { protocol: 1 as const, type: 'action', events: customEvents },
        }
      }
      return actual.getComponentContract(type)
    },
    getComponentContractLocales: (type: string) => {
      const contract = (type.toLowerCase() === 'action' || type.toLowerCase() === 'button') as boolean
      if (contract) {
        return { status: 'found' as const, requestedType: type, canonicalType: 'action', locales }
      }
      return actual.getComponentContractLocales(type)
    },
  }
})

import { eventsForType } from './event-actions'

describe('eventsForType generic contract source', () => {
  it('resolves button/action from generic contract and locale queries, preserves host preset locale, and keeps submit/reset fallbacks', () => {
    registerLocale('en-US', { 'CustomContract.event.focusRing': '宿主 Focus' })

    expect(eventsForType('button').map((item) => [item.name, item.label, item.description])).toEqual([
      ['fixtureFocusRing', '自定义聚焦环', '聚焦环描述'],
    ])
    expect(eventsForType('action', makeTranslator('en-US')).map((item) => [item.name, item.label])).toEqual([
      ['fixtureFocusRing', '宿主 Focus'],
    ])
    expect(eventsForType('button', makeTranslator('en-US'))[0]?.description).toBe('Custom focus description')

    const submit = eventsForType('submit')
    expect(submit.map((item) => item.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(submit[0]).toMatchObject({ name: 'click', label: '点击', defaultShow: true })

    const reset = eventsForType('reset')
    expect(reset.map((item) => item.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(reset[0]).toEqual({ name: 'click', label: '点击', description: '点击时触发' })
  })
})
