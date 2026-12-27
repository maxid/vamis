// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 switch A/B and B->A->B fidelity', () => {
  it('upgrades auto optionAtLeft, size.sm option and change event only in B and preserves sentinel/union onText/unknown keys', async () => {
    const initial: SchemaObject = {
      type: 'switch',
      name: 'swOrig',
      label: '原开关标签',
      option: '原旁注',
      size: 'md',
      onText: '原开文案',
      offText: '原关文案',
      value: 'OFF',
      trueValue: 'ON',
      falseValue: 'OFF',
      unknownSwMeta: { arr: [0, false, null] },
      themeCss: { unknownSwTheme: { color: 'blue' } },
      wrapperCustomStyle: { '.keep-sw': { marginLeft: '3px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'KEEP-SW-CH' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'switch',
      initial,
      filter: {
        excludeProps: ['optionAtLeft'],
        excludeEvents: ['change'],
        excludeOptionValues: { size: ['sm'] },
      },
      bEventNames: ['change', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'optionAtLeft',
      bOnlyEventName: 'change',
      bWrite: { kind: 'switch', name: 'optionAtLeft', expectValue: true },
      aWrite: { kind: 'input', name: 'option', value: 'A改开关旁注', expectValue: 'A改开关旁注' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-switch-control')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(47)
    expect(res.aPropNames).toHaveLength(46)
    expect(res.b1StyleNames).toEqual([])
    expect(res.managerB2.schema.trueValue).toBe('ON')
    expect(res.managerB2.schema.falseValue).toBe('OFF')
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownSwMeta)).toEqual({ arr: [0, false, null] })
  }, 90000)
})
