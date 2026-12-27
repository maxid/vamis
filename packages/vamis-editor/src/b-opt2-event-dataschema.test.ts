import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { eventsForType, flattenEventVariables } from './event-actions'

const TYPES = ['picker', 'input-city', 'input-tree', 'tree-select', 'nested-select', 'chained-select', 'location-picker']
const HOST_MOUSE = new Set(['click', 'mouseenter', 'mouseleave'])

describe('B-Opt2 event dataSchema localized variable hints and exact keys', () => {
  it('flattens paths matching real event.data keys with zh/en parity and nativeEvent only on host mouse events', () => {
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
        for (const h of zhHints) {
          expect(h.title.length).toBeGreaterThan(0)
          expect(h.title).not.toContain('.data.')
        }
        total++
        const paths = zhHints.map((h) => h.path)
        const hasContext = paths.some((p) => p === 'context' || p.startsWith('context.'))
        if (HOST_MOUSE.has(contractEv.eventName)) {
          expect(paths).toEqual(expect.arrayContaining(['context', 'context.nativeEvent']))
          expect(zhHints.find((h) => h.path === 'context')?.title).toBe('上下文')
          expect(enHints.find((h) => h.path === 'context')?.title).toBe('Context')
          continue
        }
        expect(hasContext, `${type}.${contractEv.eventName} should not declare context`).toBe(false)
        expect(paths).toContain('data')
        if (type === 'picker' && contractEv.eventName === 'change') {
          expect(paths).toEqual(expect.arrayContaining(['data.value', 'data.option', 'data.selectedItems', 'data.items']))
          expect(paths).not.toContain('data.options')
        } else if ((type === 'input-city' || type === 'chained-select' || type === 'location-picker') && contractEv.eventName === 'change') {
          expect(paths).toEqual(['data', 'data.value'])
        } else if (contractEv.eventName === 'change' || contractEv.eventName === 'focus' || contractEv.eventName === 'blur') {
          expect(paths).toEqual(expect.arrayContaining(['data.value', 'data.options', 'data.items', 'data.selectedItems']))
        } else if (contractEv.eventName === 'itemClick') {
          expect(paths).toContain('data.item')
          expect(paths).not.toContain('data.value')
          expect(paths).not.toContain('data.selectedItems')
        } else if (['addConfirm', 'editConfirm', 'deleteConfirm'].includes(contractEv.eventName)) {
          expect(paths).toEqual(expect.arrayContaining(['data.value', 'data.options', 'data.items', 'data.item']))
          expect(paths).not.toContain('data.selectedItems')
        } else if (contractEv.eventName === 'deferLoadFinished') {
          expect(paths).toEqual(expect.arrayContaining(['data.result', 'data.items', 'data.value']))
        }
      }
    }
    expect(total).toBe(43)
  })
})
