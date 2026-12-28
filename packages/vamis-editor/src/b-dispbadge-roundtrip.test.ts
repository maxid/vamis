// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const HOST = ['click', 'mouseenter', 'mouseleave']

interface RoundtripCase {
  canonical: string
  type?: string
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
  unknownBadge: { zero: 0, empty: '', false: false, nil: null, list: [1, 'two', null] },
  unknownEnum: 'legacy-badge-value',
  themeCss: { unknownBadgeTheme: { color: 'navy' } },
  wrapperCustomStyle: { '.keep-badge': { padding: '2px' } },
  onEvent: {
    mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
    customBadgeEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-BADGE' }] },
  },
  ...extra,
})

const CASES: readonly RoundtripCase[] = [
  {
    canonical: 'color',
    initial: initialBase('color', { name: 'color_rt', value: '#ff0000' }),
    excludeProps: ['defaultColor'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'defaultColor',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'defaultColor', value: '#abcdef', expectValue: '#abcdef' },
    aWrite: { kind: 'input', name: 'value', value: '#123456', expectValue: '#123456' },
    targetSelector: '.vamis-color-field',
  },
  {
    canonical: 'number',
    initial: initialBase('number', { name: 'number_rt', value: 12.5, precision: 1 }),
    excludeProps: ['affix'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'affix',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'affix', value: 'USD', expectValue: 'USD' },
    aWrite: { kind: 'input', name: 'prefix', value: '$', expectValue: '$' },
    targetSelector: '.vamis-number-field',
  },
  {
    canonical: 'icon',
    initial: initialBase('icon', { icon: 'plus', vendor: 'fa' }),
    excludeProps: ['iconContent'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'iconContent',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'iconContent', value: 'my-icon', expectValue: 'my-icon' },
    aWrite: { kind: 'input', name: 'vendor', value: 'iconfont', expectValue: 'iconfont' },
    targetSelector: '.vamis-icon-host',
  },
  {
    canonical: 'progress',
    initial: initialBase('progress', { name: 'progress_rt', value: 40, mode: 'line' }),
    excludeProps: ['progressClassName'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'progressClassName',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'progressClassName', value: 'b-progress', expectValue: 'b-progress' },
    aWrite: { kind: 'input', name: 'value', value: '75', expectValue: 75 },
    targetSelector: '.vamis-progress',
  },
  {
    canonical: 'qrcode',
    initial: initialBase('qrcode', { name: 'qrcode_rt', value: 'https://vamis.example' }),
    excludeProps: ['pointSizeRandom'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'pointSizeRandom',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'switch', name: 'pointSizeRandom', expectValue: true },
    aWrite: { kind: 'input', name: 'placeholder', value: 'A_QR', expectValue: 'A_QR' },
    targetSelector: '.vamis-qrcode',
  },
  {
    canonical: 'qrcode',
    type: 'qr-code',
    initial: initialBase('qr-code', { name: 'qr_alias_rt', value: 'alias-content' }),
    excludeProps: ['pointSizeRandom'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'pointSizeRandom',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'name', value: 'qr_alias_b', expectValue: 'qr_alias_b' },
    aWrite: { kind: 'input', name: 'placeholder', value: 'A_QR_ALIAS', expectValue: 'A_QR_ALIAS' },
    targetSelector: '.vamis-qrcode',
  },
  {
    canonical: 'barcode',
    initial: initialBase('barcode', { name: 'barcode_rt', value: '12345' }),
    excludeProps: ['source'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'source',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'source', value: 'ctx.barcode', expectValue: 'ctx.barcode' },
    aWrite: { kind: 'input', name: 'value', value: '98765', expectValue: '98765' },
    targetSelector: '.vamis-barcode',
  },
  {
    canonical: 'status',
    initial: initialBase('status', { name: 'status_rt', value: 'success' }),
    excludeProps: ['placeholder'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'placeholder',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'placeholder', value: 'NO_STATUS', expectValue: 'NO_STATUS' },
    aWrite: { kind: 'input', name: 'name', value: 'status_ref', expectValue: 'status_ref' },
    targetSelector: '.vamis-status',
  },
  {
    canonical: 'tag',
    initial: initialBase('tag', { label: '标签', displayMode: 'normal' }),
    excludeProps: ['checked'],
    excludeEvents: ['mouseenter'],
    bEventNames: ['click', 'mouseenter', 'mouseleave', 'close'],
    bOnlyPropName: 'checked',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'switch', name: 'checked', expectValue: true },
    aWrite: { kind: 'input', name: 'label', value: 'A_TAG', expectValue: 'A_TAG' },
    targetSelector: '.vamis-tag',
  },
]

describe('B-DispBadge A/B and B→A→B fidelity for all display badge canonicals', () => {
  for (const testCase of CASES) {
    const label = testCase.type && testCase.type !== testCase.canonical
      ? `${testCase.canonical} (${testCase.type} alias)`
      : testCase.canonical
    it(`${label} upgrades ${testCase.bOnlyPropName}/${testCase.bOnlyEventName} only in B and preserves unknown schema through A`, async () => {
      const initial = testCase.initial
      const res = await runBf01Roundtrip({
        canonical: testCase.canonical,
        type: testCase.type,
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
        eventTarget: (el) =>
          testCase.canonical === 'tag'
            ? (el.querySelector(`[data-editor-canvas] ${testCase.targetSelector}`) as Element | null)
            : (el.querySelector(`[data-editor-canvas] ${testCase.targetSelector}`)?.closest('.vamis-node') as Element),
      })
      const baseLookup = (await import('@maxid-open/vamis/contracts')).getComponentContract(
        testCase.type || testCase.canonical,
      )
      if (baseLookup.status !== 'found') throw new Error('missing base contract')
      expect(res.fullPropNames).toHaveLength(baseLookup.contract.properties!.length)
      expect(res.aPropNames).toHaveLength(baseLookup.contract.properties!.length - 1)
      expect(res.aPropNames).not.toContain(testCase.bOnlyPropName)
      expect(res.b1StyleNames).toEqual([])
      const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
      expect(b2[testCase.bOnlyPropName]).toBeUndefined()
      expect(b2[testCase.aWrite.name]).toBe(testCase.aWrite.expectValue)
      expect(b2.unknownBadge).toEqual(initial.unknownBadge)
      expect(b2.unknownEnum).toBe(initial.unknownEnum)
      expect(b2.themeCss).toEqual(initial.themeCss)
      expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
      expect(b2.onEvent).toEqual(initial.onEvent)
    }, 120000)
  }
})
