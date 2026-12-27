import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { eventsForType, flattenEventVariables } from './event-actions'

const TYPES = ['transfer', 'transfer-picker', 'tabs-transfer', 'tabs-transfer-picker']
const HOST_MOUSE = new Set(['click', 'mouseenter', 'mouseleave'])

describe('B-Opt3 event dataSchema localized variable hints', () => {
  it('flattens real event.data keys with zh/en parity and nativeEvent only on host mouse events (25 total)', () => {
    let total = 0
    for (const type of TYPES) {
      const lookup = ns.getComponentContract(type)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') continue
      const zhOpts = eventsForType(type, makeTranslator('zh-CN'))
      const enOpts = eventsForType(type, makeTranslator('en-US'))
      expect(zhOpts.map((o) => o.name)).toEqual(lookup.contract.events!.map((e) => e.eventName))
      for (const contractEv of lookup.contract.events!) {
        const zhItem = zhOpts.find((o) => o.name === contractEv.eventName)!
        const enItem = enOpts.find((o) => o.name === contractEv.eventName)!
        expect(zhItem.label).not.toBe(contractEv.eventLabel)
        expect(zhItem.label).not.toBe(enItem.label)
        const zhHints = flattenEventVariables(zhItem.dataSchema)
        const enHints = flattenEventVariables(enItem.dataSchema)
        expect(zhHints.map((h) => h.path)).toEqual(enHints.map((h) => h.path))
        expect(zhHints.length).toBeGreaterThan(0)
        for (const h of zhHints) expect(h.title).not.toContain('.data.')
        total++
        const paths = zhHints.map((h) => h.path)
        const name = contractEv.eventName
        if (HOST_MOUSE.has(name)) {
          expect(paths).toEqual(expect.arrayContaining(['context', 'context.nativeEvent']))
          expect(zhHints.find((h) => h.path === 'context')?.title).toBe('上下文')
          expect(enHints.find((h) => h.path === 'context')?.title).toBe('Context')
          continue
        }
        expect(paths.some((p) => p === 'context' || p.startsWith('context.')), `${type}.${name} context`).toBe(false)
        if (name === 'focus' || name === 'blur') {
          expect(paths).toEqual(['data', 'data.value'])
        } else if (name === 'tab-change') {
          expect(paths).toEqual(['data', 'data.key'])
        } else if (name === 'deferLoadFinished') {
          expect(paths).toEqual(expect.arrayContaining(['data.result', 'data.items', 'data.value']))
        } else {
          expect(paths).toEqual(expect.arrayContaining(['data.value', 'data.item', 'data.options', 'data.items', 'data.selectedItems']))
        }
      }
    }
    expect(total).toBe(25)
  })
})
