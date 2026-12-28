// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const HOST = ['click', 'mouseenter', 'mouseleave']

interface RoundtripCase {
  canonical: string
  initial: SchemaObject
  excludeProps: string[]
  excludeEvents: string[]
  bEventNames: string[]
  bOnlyPropName: string
  bOnlyEventName: string
  bWrite: { kind: 'input' | 'switch' | 'select'; name: string; value?: string; optionLabel?: string; expectValue: unknown }
  aWrite: { kind: 'input' | 'switch' | 'select'; name: string; value?: string; optionLabel?: string; expectValue: unknown }
  targetSelector: string
}

const initialBase = (type: string, extra: SchemaObject): SchemaObject => ({
  type,
  unknownCard: { zero: 0, empty: '', false: false, nil: null, list: [1, 'two', null] },
  unknownEnum: 'legacy-card-value',
  themeCss: { unknownCardTheme: { color: 'navy' } },
  wrapperCustomStyle: { '.keep-card': { padding: '2px' } },
  onEvent: {
    mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
    customCardEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-CARD' }] },
  },
  ...extra,
})

const CASES: readonly RoundtripCase[] = [
  {
    canonical: 'card',
    initial: initialBase('card', {
      title: '卡片',
      href: '/a',
      checkOnItemClick: false,
    }),
    excludeProps: ['checkOnItemClick'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'checkOnItemClick',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'switch', name: 'checkOnItemClick', expectValue: true },
    aWrite: { kind: 'input', name: 'title', value: 'CARD_A_TITLE', expectValue: 'CARD_A_TITLE' },
    targetSelector: '.vamis-card',
  },
  {
    canonical: 'cards',
    initial: initialBase('cards', {
      card: { header: { title: '${name}' } },
      source: '$items',
      title: '卡片组',
      checkAll: true,
    }),
    excludeProps: ['checkAll'],
    excludeEvents: ['rowClick'],
    bEventNames: ['selected', 'selectedChange', 'rowClick', 'orderChange', 'quickEditSubmit', ...HOST],
    bOnlyPropName: 'checkAll',
    bOnlyEventName: 'rowClick',
    bWrite: { kind: 'switch', name: 'checkAll', expectValue: false },
    aWrite: { kind: 'input', name: 'title', value: 'CARDS_A_TITLE', expectValue: 'CARDS_A_TITLE' },
    targetSelector: '.vamis-cards-wrap',
  },
  {
    canonical: 'carousel',
    initial: initialBase('carousel', {
      options: [{ image: '/a.png' }, { image: '/b.png' }],
      auto: false,
      alwaysShowArrow: false,
    }),
    excludeProps: ['alwaysShowArrow'],
    excludeEvents: ['change'],
    bEventNames: ['change', ...HOST],
    bOnlyPropName: 'alwaysShowArrow',
    bOnlyEventName: 'change',
    bWrite: { kind: 'switch', name: 'alwaysShowArrow', expectValue: true },
    aWrite: { kind: 'input', name: 'name', value: 'CAROUSEL_A_NAME', expectValue: 'CAROUSEL_A_NAME' },
    targetSelector: '.vamis-carousel',
  },
  {
    canonical: 'each',
    initial: initialBase('each', {
      value: [{ name: 'x' }],
      items: { type: 'tpl', tpl: '${item.name}' },
      name: 'loop',
      indexKeyName: 'index',
    }),
    excludeProps: ['indexKeyName'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'indexKeyName',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'indexKeyName', value: 'entry', expectValue: 'entry' },
    aWrite: { kind: 'input', name: 'name', value: 'EACH_A_NAME', expectValue: 'EACH_A_NAME' },
    targetSelector: '.vamis-each',
  },
  {
    canonical: 'grid-nav',
    initial: initialBase('grid-nav', {
      options: [{ icon: '/a.png', text: 'A' }],
      columnNum: 4,
      reverse: false,
    }),
    excludeProps: ['reverse'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'reverse',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'switch', name: 'reverse', expectValue: true },
    aWrite: { kind: 'input', name: 'name', value: 'GRID_NAV_A_NAME', expectValue: 'GRID_NAV_A_NAME' },
    targetSelector: '.vamis-grid-nav',
  },
  {
    canonical: 'list',
    initial: initialBase('list', {
      source: '$items',
      listItem: { title: '${name}' },
      title: '列表',
      indexBarOffset: 0,
    }),
    excludeProps: ['indexBarOffset'],
    excludeEvents: ['itemClick'],
    bEventNames: ['itemClick', ...HOST],
    bOnlyPropName: 'indexBarOffset',
    bOnlyEventName: 'itemClick',
    bWrite: { kind: 'input', name: 'indexBarOffset', value: '12', expectValue: 12 },
    aWrite: { kind: 'input', name: 'title', value: 'LIST_A_TITLE', expectValue: 'LIST_A_TITLE' },
    targetSelector: '.vamis-list',
  },
]

describe('B-DispCard A/B and B→A→B fidelity for all display card family canonicals', () => {
  for (const testCase of CASES) {
    it(`${testCase.canonical} upgrades ${testCase.bOnlyPropName}/${testCase.bOnlyEventName} only in B and preserves unknown schema through A`, async () => {
      const initial = testCase.initial
      const res = await runBf01Roundtrip({
        canonical: testCase.canonical,
        initial,
        filter: {
          excludeProps: testCase.excludeProps,
          excludeEvents: testCase.excludeEvents,
        },
        bEventNames: testCase.bEventNames,
        bOnlyPropName: testCase.bOnlyPropName,
        bOnlyEventName: testCase.bOnlyEventName,
        bWrite: testCase.bWrite,
        aWrite: testCase.aWrite,
        eventTarget: (el) => {
          const target = el.querySelector(
            `[data-editor-canvas] ${testCase.targetSelector}`,
          ) as Element | null
          if (!target) return null
          return target.closest('.vamis-node') || target
        },
      })
      const baseLookup = (await import('@maxid-open/vamis/contracts')).getComponentContract(testCase.canonical)
      if (baseLookup.status !== 'found') throw new Error('missing base contract')
      expect(res.fullPropNames).toHaveLength(baseLookup.contract.properties!.length)
      expect(res.aPropNames).toHaveLength(baseLookup.contract.properties!.length - 1)
      expect(res.aPropNames).not.toContain(testCase.bOnlyPropName)
      expect(res.b1StyleNames).toEqual(
        ['cards', 'each'].includes(testCase.canonical) ? ['baseControlClassName'] : [],
      )
      const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
      expect(b2[testCase.aWrite.name]).toBe(testCase.aWrite.expectValue)
      expect(b2.unknownCard).toEqual(initial.unknownCard)
      expect(b2.unknownEnum).toBe(initial.unknownEnum)
      expect(b2.themeCss).toEqual(initial.themeCss)
      expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
      expect(b2.onEvent).toEqual(initial.onEvent)
    }, 120000)
  }
})
