import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { eventsForType, flattenEventVariables } from './event-actions'

const TYPES = ['select', 'checkboxes', 'radios', 'button-group-select', 'list-select', 'chart-radios', 'input-tag', 'matrix-checkboxes']

describe('B-Opt1 event dataSchema localized variable hints', () => {
  it('flattens paths matching real event.data keys and translates titles without changing paths', () => {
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
        const zhHints = flattenEventVariables(zhItem.dataSchema)
        const enHints = flattenEventVariables(enItem.dataSchema)
        expect(zhHints.map((h) => h.path)).toEqual(enHints.map((h) => h.path))
        expect(zhHints.map((h) => h.path)).toEqual(enHints.map((h) => h.path))
        expect(zhHints.length).toBeGreaterThan(0)
        for (const h of zhHints) expect(h.title.length).toBeGreaterThan(0)
        total++
        const paths = zhHints.map((h) => h.path)
        if (contractEv.eventName === 'change') {
          expect(paths).toContain('data')
          expect(paths).toContain('data.value')
          if (type === 'matrix-checkboxes') {
            expect(paths).toEqual(['data', 'data.value'])
          } else {
            expect(paths).toEqual(expect.arrayContaining(['data.value', 'data.options', 'data.items', 'data.selectedItems']))
          }
        }
        if (['addConfirm', 'editConfirm', 'deleteConfirm'].includes(contractEv.eventName)) {
          expect(paths).toContain('data.item')
          expect(paths).not.toContain('data.selectedItems')
        }
        if (contractEv.eventName === 'click') {
          expect(paths).toEqual(expect.arrayContaining(['context', 'context.nativeEvent']))
          expect(zhHints.find((h) => h.path === 'context')?.title).toBe('上下文')
          expect(enHints.find((h) => h.path === 'context')?.title).toBe('Context')
        }
      }
    }
    expect(total).toBe(41)
  })
})
