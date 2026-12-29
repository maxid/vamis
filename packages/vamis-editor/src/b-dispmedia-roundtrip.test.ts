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
  unknownEnum: 'legacy-media-value',
  themeCss: { unknownMediaTheme: { color: 'navy' } },
  wrapperCustomStyle: { '.keep-media': { padding: '2px' } },
  onEvent: {
    mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
    customMediaEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-MEDIA' }] },
  },
  ...extra,
})

const CASES: readonly RoundtripCase[] = [
  {
    canonical: 'iframe',
    initial: initialBase('iframe', {
      src: '/embed/A',
      allow: 'camera',
      name: 'frameA',
      width: '300px',
    }),
    excludeProps: ['name'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'name',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'name', value: 'frameB', expectValue: 'frameB' },
    aWrite: { kind: 'input', name: 'allow', value: 'cameraA', expectValue: 'cameraA' },
    targetSelector: '.vamis-iframe',
  },
  {
    canonical: 'image',
    initial: initialBase('image', {
      src: '/img/A.png',
      alt: 'ALT_A',
      name: 'imgA',
    }),
    excludeProps: ['alt'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'alt',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'alt', value: 'ALT_B', expectValue: 'ALT_B' },
    aWrite: { kind: 'input', name: 'src', value: '/img/A2.png', expectValue: '/img/A2.png' },
    targetSelector: '.vamis-image-field',
  },
  {
    canonical: 'images',
    initial: initialBase('images', {
      options: ['/a.png'],
      name: 'imgsA',
      delimiter: ',',
      placeholder: 'empty',
    }),
    excludeProps: ['delimiter'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'delimiter',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'delimiter', value: ';', expectValue: ';' },
    aWrite: { kind: 'input', name: 'name', value: 'imgsB', expectValue: 'imgsB' },
    targetSelector: '.vamis-images-field',
  },
  {
    canonical: 'log',
    initial: initialBase('log', {
      source: 'static log line',
      encoding: 'utf-8',
      placeholder: 'loading',
    }),
    excludeProps: ['encoding'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'encoding',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'encoding', value: 'gbk', expectValue: 'gbk' },
    aWrite: { kind: 'input', name: 'placeholder', value: 'waitA', expectValue: 'waitA' },
    targetSelector: '.vamis-log',
  },
  {
    canonical: 'office-viewer',
    initial: initialBase('office-viewer', {
      name: 'docField',
      display: true,
      loading: false,
      enableVar: false,
      trackExpression: '${users}',
      wordOptions: { padding: '8px' },
      excelOptions: { height: 500 },
    }),
    excludeProps: ['name'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'name',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'name', value: 'docB', expectValue: 'docB' },
    aWrite: { kind: 'input', name: 'trackExpression', value: '${orders}', expectValue: '${orders}' },
    targetSelector: '[data-slot="office-viewer"]',
  },
  {
    canonical: 'pdf-viewer',
    initial: initialBase('pdf-viewer', {
      name: 'pdfA',
      width: 400,
      height: 300,
      background: '#fff',
    }),
    excludeProps: ['name'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'name',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'name', value: 'pdfB', expectValue: 'pdfB' },
    aWrite: { kind: 'input', name: 'background', value: '#f5f5f5', expectValue: '#f5f5f5' },
    targetSelector: '[data-slot="pdf-viewer"]',
  },
  {
    canonical: 'video',
    initial: initialBase('video', {
      src: 'raw:/video/A.mp4',
      poster: 'raw:/poster-A.png',
      framesClassName: 'fcA',
      loop: false,
    }),
    excludeProps: ['framesClassName'],
    excludeEvents: ['mouseenter'],
    bEventNames: ['play', 'pause', 'ended', ...HOST],
    bOnlyPropName: 'framesClassName',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'framesClassName', value: 'fcB', expectValue: 'fcB' },
    aWrite: { kind: 'switch', name: 'loop', expectValue: true },
    targetSelector: '.vamis-video',
  },
]

describe('B-DispMedia A/B and B→A→B fidelity for all 7 canonicals', () => {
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
      expect(res.b1StyleNames).toEqual([])
      expect(res.b2StyleNames).toEqual([])
      const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
      expect(b2[testCase.aWrite.name]).toBe(testCase.aWrite.expectValue)
      expect(b2.unknownCard).toEqual(initial.unknownCard)
      expect(b2.unknownEnum).toBe(initial.unknownEnum)
      expect(b2.themeCss).toEqual(initial.themeCss)
      expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
      expect(b2.onEvent).toEqual(initial.onEvent)
    }, 180000)
  }
})
