// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-range A/B and B->A->B fidelity', () => {
  it('upgrades showInputUnit, focus event and tooltipPlacement.bottom only in B and preserves step:0, range object and marks schema', async () => {
    const lookup = getComponentContract('input-range')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((p) => p.name)).toContain('showInputUnit')

    const marks = { '0': '业务起点', '50%': { label: '业务中点', style: { color: 'navy' } } }
    const initial: SchemaObject = {
      type: 'input-range',
      name: 'rOrig',
      label: '原滑块',
      multiple: true,
      joinValues: false,
      value: { min: 0, max: 50 },
      min: 0,
      max: 100,
      step: 0,
      tooltipPlacement: 'bottom',
      precision: 2,
      marks,
      unknownRange: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownRangeTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-rg': { padding: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customRangeEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-RG' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-range',
      initial,
      filter: {
        excludeProps: ['showInputUnit'],
        excludeEvents: ['focus'],
        excludeOptionValues: { tooltipPlacement: ['bottom'] },
      },
      bEventNames: ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'showInputUnit',
      bOnlyEventName: 'focus',
      bWrite: { kind: 'switch', name: 'showInputUnit', expectValue: true },
      aWrite: { kind: 'input', name: 'unit', value: 'cm-unit', expectValue: 'cm-unit' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-range')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(54)
    expect(res.aPropNames).toHaveLength(53)
    expect(res.b1StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.showInputUnit).toBeUndefined()
    expect(b2.unit).toBe('cm-unit')
    expect(b2.step).toBe(0)
    expect(b2.min).toBe(0)
    expect(b2.tooltipPlacement).toBe('bottom')
    expect(b2.value).toEqual({ min: 0, max: 50 })
    expect(b2.marks).toEqual(marks)
    expect(b2.precision).toBe(2)
    expect(b2.unknownRange).toEqual(initial.unknownRange)
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
