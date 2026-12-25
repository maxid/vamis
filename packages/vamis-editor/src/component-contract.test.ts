import { describe, expect, it } from 'vitest'
import {
  ACTION_CONTRACT,
  ACTION_EVENTS,
  ACTION_EVENT_LOCALES,
  createComponentContractQuery,
  getComponentContract,
  getComponentContractLocales,
} from '@maxid-open/vamis/contracts'

describe('component contract public queries', () => {
  it('returns found canonical/alias contracts and locales with original requestedType and absent for unindexed types', () => {
    const action = getComponentContract('action')
    expect(action.status).toBe('found')
    if (action.status !== 'found') return
    expect(action.requestedType).toBe('action')
    expect(action.canonicalType).toBe('action')
    expect(action.contract.protocol).toBe(1)
    expect(action.contract.type).toBe('action')
    expect(action.contract.events?.map((item) => item.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const button = getComponentContract('button')
    expect(button.status).toBe('found')
    if (button.status !== 'found') return
    expect(button.requestedType).toBe('button')
    expect(button.canonicalType).toBe('action')
    expect(button.contract).toBe(action.contract)

    expect(getComponentContract('input-text').status).toBe('absent')
    expect(getComponentContract('tpl').status).toBe('absent')

    const locales = getComponentContractLocales('button')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    expect(locales.canonicalType).toBe('action')
    expect(locales.locales['zh-CN']?.['Action.event.click']).toBe('点击')
    expect(locales.locales['en-US']?.['Action.event.click']).toBe('Click')
    expect(getComponentContractLocales('input-text').status).toBe('absent')

    expect(ACTION_EVENTS.map((item) => item.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(ACTION_EVENT_LOCALES['zh-CN']?.['Action.event.mouseenter']).toBe('鼠标移入')
  })

  it('returns unsupported with type/path/reason diagnostics for unknown protocols or malformed events without breaking other components', () => {
    const query = createComponentContractQuery([
      { contract: ACTION_CONTRACT, locales: ACTION_EVENT_LOCALES },
      {
        contract: {
          protocol: 99,
          type: 'input-text',
          events: [{ eventName: 'futureEvent', eventLabel: 'Future' }],
        } as unknown as typeof ACTION_CONTRACT,
      },
      {
        contract: {
          protocol: 1,
          type: 'form',
          events: [{ eventLabel: '缺少事件名' }],
        } as unknown as typeof ACTION_CONTRACT,
      },
    ])

    const badProtocol = query.getComponentContract('input-email')
    expect(badProtocol.status).toBe('unsupported')
    if (badProtocol.status !== 'unsupported') return
    expect(badProtocol.requestedType).toBe('input-email')
    expect(badProtocol.diagnostics.length).toBeGreaterThan(0)
    expect(badProtocol.diagnostics[0]).toMatchObject({ type: 'input-email', path: 'contract.protocol' })
    expect(badProtocol.diagnostics[0].reason).toContain('99')
    expect(badProtocol.diagnostics[0].reason).toContain('1')
    expect(query.getComponentContractLocales('input-text').status).toBe('unsupported')

    const malformed = query.getComponentContract('form')
    expect(malformed.status).toBe('unsupported')
    if (malformed.status !== 'unsupported') return
    expect(malformed.diagnostics[0]?.type).toBe('form')
    expect(malformed.diagnostics[0]?.path).toMatch(/^contract\.events/)
    expect(malformed.diagnostics[0]?.reason.length).toBeGreaterThan(0)

    const stillFound = query.getComponentContract('button')
    expect(stillFound.status).toBe('found')
    expect(query.getComponentContract('crud').status).toBe('absent')
  })
})
