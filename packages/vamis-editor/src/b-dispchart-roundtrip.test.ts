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
  skipEvents?: boolean
  bEventNames: string[]
  bOnlyPropName: string
  bOnlyEventName?: string
  bWrite: { kind: 'input' | 'switch' | 'select'; name: string; value?: string; optionLabel?: string; expectValue: unknown }
  aWrite: { kind: 'input' | 'switch' | 'select'; name: string; value?: string; optionLabel?: string; expectValue: unknown }
  targetSelector: string
}

const initialBase = (type: string, extra: SchemaObject): SchemaObject => ({
  type,
  unknownChart: { zero: 0, empty: '', false: false, nil: null, list: [1, 'two', null] },
  unknownEnum: 'legacy-chart-value',
  themeCss: { unknownChartTheme: { color: 'navy' } },
  wrapperCustomStyle: { '.keep-chart': { padding: '2px' } },
  onEvent: {
    mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
    customChartEvent: { actions: [{ actionType: 'toast', msg: 'KEEP-CHART' }] },
  },
  ...extra,
})

const CASES: readonly RoundtripCase[] = [
  {
    canonical: 'calendar',
    initial: initialBase('calendar', { name: 'calendar_rt', value: '2026-12-28', schedules: [] }),
    excludeProps: ['largeMode'],
    excludeEvents: ['change'],
    bEventNames: ['change', 'click', 'mouseenter', 'mouseleave'],
    bOnlyPropName: 'largeMode',
    bOnlyEventName: 'change',
    bWrite: { kind: 'switch', name: 'largeMode', expectValue: true },
    aWrite: { kind: 'input', name: 'format', value: 'YYYY/MM/DD', expectValue: 'YYYY/MM/DD' },
    targetSelector: '.vamis-cal tbody td:not(.is-disabled)',
  },
  {
    canonical: 'chart',
    initial: initialBase('chart', {
      name: 'chart_rt',
      config: { series: [{ type: 'line', data: [1, 2] }] },
      width: '100%',
    }),
    excludeProps: ['initFetch'],
    excludeEvents: ['legendselectchanged'],
    bEventNames: ['init', 'click', 'mouseover', 'legendselectchanged', 'finished'],
    bOnlyPropName: 'initFetch',
    bOnlyEventName: 'legendselectchanged',
    bWrite: { kind: 'switch', name: 'initFetch', expectValue: false },
    aWrite: { kind: 'input', name: 'width', value: '480px', expectValue: '480px' },
    targetSelector: '.vamis-chart',
  },
  {
    canonical: 'steps',
    initial: initialBase('steps', { name: 'steps_rt', steps: [{ title: '第一步' }], value: 0 }),
    excludeProps: ['iconPosition'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'iconPosition',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'switch', name: 'iconPosition', expectValue: true },
    aWrite: { kind: 'input', name: 'name', value: 'steps_a', expectValue: 'steps_a' },
    targetSelector: '.vamis-steps',
  },
  {
    canonical: 'property',
    initial: initialBase('property', {
      title: '属性',
      items: [{ label: '名称', content: '值' }],
      column: 3,
    }),
    excludeProps: ['separator'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'separator',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'separator', value: '|', expectValue: '|' },
    aWrite: { kind: 'input', name: 'title', value: 'A_TITLE', expectValue: 'A_TITLE' },
    targetSelector: '.vamis-property',
  },
  {
    canonical: 'sparkline',
    initial: initialBase('sparkline', { name: 'sparkline_rt', value: [1, 2, 3] }),
    excludeProps: ['placeholder'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'placeholder',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'placeholder', value: 'N/A', expectValue: 'N/A' },
    aWrite: { kind: 'input', name: 'name', value: 'sparkline_a', expectValue: 'sparkline_a' },
    targetSelector: '.vamis-sparkline',
  },
  {
    canonical: 'timeline',
    initial: initialBase('timeline', {
      name: 'timeline_rt',
      items: [{ time: '2026-12-28', title: '节点一' }],
    }),
    excludeProps: ['itemKeyName'],
    excludeEvents: ['mouseenter'],
    bEventNames: HOST,
    bOnlyPropName: 'itemKeyName',
    bOnlyEventName: 'mouseenter',
    bWrite: { kind: 'input', name: 'itemKeyName', value: 'entry', expectValue: 'entry' },
    aWrite: { kind: 'input', name: 'name', value: 'timeline_a', expectValue: 'timeline_a' },
    targetSelector: '.vamis-timeline',
  },
  {
    canonical: 'shape',
    initial: initialBase('shape', { shapeType: 'square', width: 200, height: 200 }),
    excludeProps: ['strokeWidth'],
    excludeEvents: [],
    skipEvents: true,
    bEventNames: ['click'],
    bOnlyPropName: 'strokeWidth',
    bWrite: { kind: 'input', name: 'strokeWidth', value: '4', expectValue: 4 },
    aWrite: { kind: 'input', name: 'shapeType', value: 'triangle', expectValue: 'triangle' },
    targetSelector: '.vamis-shape',
  },
  {
    canonical: 'slider',
    initial: initialBase('slider', {
      body: [{ type: 'tpl', tpl: 'body' }],
      left: [{ type: 'tpl', tpl: 'left' }],
      right: [{ type: 'tpl', tpl: 'right' }],
      bodyWidth: '60%',
      canSwitch: true,
    }),
    excludeProps: ['canSwitch'],
    excludeEvents: ['leftShow'],
    bEventNames: ['leftShow', 'leftHide', 'rightShow', 'rightHide', ...HOST],
    bOnlyPropName: 'canSwitch',
    bOnlyEventName: 'leftShow',
    bWrite: { kind: 'switch', name: 'canSwitch', expectValue: false },
    aWrite: { kind: 'input', name: 'bodyWidth', value: '50%', expectValue: '50%' },
    targetSelector: '.vamis-slider',
  },
]

describe('B-DispChart A/B and B→A→B fidelity for all display chart family canonicals', () => {
  for (const testCase of CASES) {
    it(`${testCase.canonical} upgrades ${testCase.bOnlyPropName}${testCase.bOnlyEventName ? `/${testCase.bOnlyEventName}` : ''} only in B and preserves unknown schema through A`, async () => {
      const initial = testCase.initial
      const res = await runBf01Roundtrip({
        canonical: testCase.canonical,
        initial,
        filter: {
          excludeProps: testCase.excludeProps,
          excludeEvents: testCase.excludeEvents,
        },
        skipEvents: testCase.skipEvents,
        bEventNames: testCase.bEventNames,
        bOnlyPropName: testCase.bOnlyPropName,
        bOnlyEventName: testCase.bOnlyEventName,
        bWrite: testCase.bWrite,
        aWrite: testCase.aWrite,
        eventTarget: testCase.skipEvents
          ? undefined
          : (el) => {
              const target = el.querySelector(
                `[data-editor-canvas] ${testCase.targetSelector}`,
              ) as Element | null
              if (!target) return null
              // Calendar mouseenter/mouseleave 是日期格自派事件，直接命中 td；
              // 其余组件由外层 .vamis-node 宿主派发。
              return testCase.canonical === 'calendar' ? target : target.closest('.vamis-node') || target
            },
      })
      const baseLookup = (await import('@maxid-open/vamis/contracts')).getComponentContract(testCase.canonical)
      if (baseLookup.status !== 'found') throw new Error('missing base contract')
      expect(res.fullPropNames).toHaveLength(baseLookup.contract.properties!.length)
      expect(res.aPropNames).toHaveLength(baseLookup.contract.properties!.length - 1)
      expect(res.aPropNames).not.toContain(testCase.bOnlyPropName)
      expect(res.b1StyleNames).toEqual(
        testCase.canonical === 'chart' ? ['baseControlClassName'] : [],
      )
      const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
      if (testCase.bWrite.kind === 'switch' || testCase.bWrite.kind === 'input') {
        // B-only property was written by the B1 generation and then undone; B2 only carries A write.
      }
      expect(b2[testCase.aWrite.name]).toBe(testCase.aWrite.expectValue)
      expect(b2.unknownChart).toEqual(initial.unknownChart)
      expect(b2.unknownEnum).toBe(initial.unknownEnum)
      expect(b2.themeCss).toEqual(initial.themeCss)
      expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
      expect(b2.onEvent).toEqual(initial.onEvent)
    }, 120000)
  }
})
