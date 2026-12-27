// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-repeat A/B and B->A->B fidelity', () => {
  it('upgrades resetValue and mouseleave only in B, preserves 0/empty/array values and unknown payloads across B->A->B', async () => {
    const lookup = getComponentContract('input-repeat')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((p) => p.name)).toContain('resetValue')

    const initial: SchemaObject = {
      type: 'input-repeat',
      name: 'freqOrig',
      label: '原周期',
      value: 'daily:2',
      resetValue: 'hourly:1',
      options: 'hourly,daily,weekly',
      placeholder: '业务占位不翻译',
      minLength: 0,
      unknownRepeat: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownRepeatTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-ir': { width: '200px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'KEEP-IR-CH' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-repeat',
      initial,
      filter: { excludeProps: ['resetValue'], excludeEvents: ['mouseleave'] },
      bEventNames: ['change', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'resetValue',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'input', name: 'resetValue', value: 'monthly:9', expectValue: 'monthly:9' },
      aWrite: { kind: 'input', name: 'placeholder', value: 'A改周期占位', expectValue: 'A改周期占位' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-repeat')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(39)
    expect(res.aPropNames).toHaveLength(38)
    expect(res.b1StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.resetValue).toBe('hourly:1')
    expect(b2.value).toBe('daily:2')
    expect(b2.placeholder).toBe('A改周期占位')
    expect(b2.minLength).toBe(0)
    expect(b2.options).toBe('hourly,daily,weekly')
    expect(b2.unknownRepeat).toEqual(initial.unknownRepeat)
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
