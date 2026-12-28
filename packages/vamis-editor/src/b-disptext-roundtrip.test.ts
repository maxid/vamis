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
  excludeOptionValues?: Record<string, string[]>
  bEventNames: string[]
  bOnlyPropName: string
  bOnlyEventName: string
  bWrite: { kind: 'input' | 'switch' | 'select'; name: string; value?: string; optionLabel?: string; expectValue: unknown }
  aWrite: { kind: 'input' | 'switch' | 'select'; name: string; value?: string; optionLabel?: string; expectValue: unknown }
  targetSelector: string
}

const initialBase = (type: string, extra: SchemaObject): SchemaObject => ({
  type,
  unknownDisplay: { zero: 0, empty: '', false: false, nil: null, list: [1, 'two', null] },
  unknownEnum: 'legacy-display-value',
  themeCss: { unknownDisplayTheme: { color: 'navy' } },
  wrapperCustomStyle: { '.keep-display': { padding: '2px' } },
  onEvent: {
    mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
    customDisplayEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-DISPLAY' }] },
  },
  ...extra,
})

const CASES: readonly RoundtripCase[] = [
  {
    canonical: 'code',
    initial: initialBase('code', { value: 'const a = 1', language: 'javascript' }),
    excludeProps: ['source'],
    excludeEvents: ['mouseenter'],
    excludeOptionValues: { editorTheme: ['hc-black'] },
    bEventNames: HOST,
    bOnlyPropName: 'source',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'source', value: 'ctx.code', expectValue: 'ctx.code' },
    aWrite: { kind: 'input', name: 'language', value: 'typescript', expectValue: 'typescript' },
    targetSelector: '.vamis-code',
  },
  ...(['date', 'datetime', 'time', 'month'] as const).map((type) => ({
    canonical: type,
    initial: initialBase(type, { value: '2026-12-28', placeholder: '-' }),
    excludeProps: ['displayTimeZone'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'displayTimeZone',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input' as const, name: 'displayTimeZone', value: 'UTC', expectValue: 'UTC' },
    aWrite: { kind: 'input' as const, name: 'placeholder', value: 'A_PLACEHOLDER', expectValue: 'A_PLACEHOLDER' },
    targetSelector: '.vamis-date-field',
  })),
  {
    canonical: 'tpl',
    initial: initialBase('tpl', { tpl: 'Hello ${name}', name: 'Vamis' }),
    excludeProps: ['source'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'source',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'source', value: 'ctx.tpl', expectValue: 'ctx.tpl' },
    aWrite: { kind: 'input', name: 'wrapperComponent', value: 'p', expectValue: 'p' },
    targetSelector: '.vamis-html',
  },
  {
    canonical: 'json',
    initial: initialBase('json', { value: { a: 1 }, placeholder: '-' }),
    excludeProps: ['sortKeys'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'sortKeys',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'switch', name: 'sortKeys', expectValue: true },
    aWrite: { kind: 'input', name: 'placeholder', value: 'A_NULL', expectValue: 'A_NULL' },
    targetSelector: '.vamis-json',
  },
  {
    canonical: 'link',
    initial: initialBase('link', { href: '/a', body: 'A' }),
    excludeProps: ['name'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'name',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'name', value: 'b_link', expectValue: 'b_link' },
    aWrite: { kind: 'input', name: 'href', value: '/changed', expectValue: '/changed' },
    targetSelector: '.vamis-link',
  },
  {
    canonical: 'mapping',
    initial: initialBase('mapping', { name: 'status', map: { online: '在线' }, labelField: 'lab' }),
    excludeProps: ['placeholder'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'placeholder',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'placeholder', value: 'A_MISS', expectValue: 'A_MISS' },
    aWrite: { kind: 'input', name: 'labelField', value: 'label', expectValue: 'label' },
    targetSelector: '.vamis-mapping',
  },
  {
    canonical: 'markdown',
    initial: initialBase('markdown', { value: '# Hello' }),
    excludeProps: ['source'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'source',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'source', value: 'ctx.md', expectValue: 'ctx.md' },
    aWrite: { kind: 'input', name: 'name', value: 'md_field', expectValue: 'md_field' },
    targetSelector: '.vamis-markdown',
  },
  {
    canonical: 'remark',
    initial: initialBase('remark', { content: 'tip', icon: 'fa fa-info' }),
    excludeProps: ['tooltipArrowClassName'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'tooltipArrowClassName',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'tooltipArrowClassName', value: 'arrow-b', expectValue: 'arrow-b' },
    aWrite: { kind: 'input', name: 'icon', value: 'fa fa-warning', expectValue: 'fa fa-warning' },
    targetSelector: '.vamis-remark',
  },
  {
    canonical: 'search-box',
    initial: initialBase('search-box', { name: 'q', placeholder: '-' }),
    excludeProps: ['mobileUI'],
    excludeEvents: ['focus'],
    bEventNames: ['search', 'change', 'focus', 'blur', ...HOST],
    bOnlyPropName: 'mobileUI',
    bOnlyEventName: 'focus',
    bWrite: { kind: 'switch', name: 'mobileUI', expectValue: true },
    aWrite: { kind: 'input', name: 'placeholder', value: 'A_SEARCH', expectValue: 'A_SEARCH' },
    targetSelector: '.vamis-searchbox',
  },
]

describe('B-DispText A/B and B→A→B fidelity for all display text canonicals', () => {
  for (const testCase of CASES) {
    it(`${testCase.canonical} upgrades ${testCase.bOnlyPropName}/${testCase.bOnlyEventName} only in B and preserves unknown schema through A`, async () => {
      const initial = testCase.initial
      const res = await runBf01Roundtrip({
        canonical: testCase.canonical,
        initial,
        filter: {
          excludeProps: testCase.excludeProps,
          excludeEvents: testCase.excludeEvents,
          excludeOptionValues: testCase.excludeOptionValues,
        },
        bEventNames: testCase.bEventNames,
        bOnlyPropName: testCase.bOnlyPropName,
        bOnlyEventName: testCase.bOnlyEventName,
        bWrite: testCase.bWrite,
        aWrite: testCase.aWrite,
        eventTarget: (el) =>
          el.querySelector(`[data-editor-canvas] ${testCase.targetSelector}`)?.closest('.vamis-node') as Element,
      })
      const baseLookup = (await import('@maxid-open/vamis/contracts')).getComponentContract(testCase.canonical)
      if (baseLookup.status !== 'found') throw new Error('missing base contract')
      expect(res.fullPropNames).toHaveLength(baseLookup.contract.properties!.length)
      expect(res.aPropNames).toHaveLength(baseLookup.contract.properties!.length - 1)
      expect(res.aPropNames).not.toContain(testCase.bOnlyPropName)
      expect(res.b1StyleNames).toEqual([])
      const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
      expect(b2[testCase.bOnlyPropName]).toBeUndefined()
      expect(b2[testCase.aWrite.name]).toBe(testCase.aWrite.expectValue)
      expect(b2.unknownDisplay).toEqual(initial.unknownDisplay)
      expect(b2.unknownEnum).toBe(initial.unknownEnum)
      expect(b2.themeCss).toEqual(initial.themeCss)
      expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
      expect(b2.onEvent).toEqual(initial.onEvent)
    }, 120000)
  }
})
