// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 input-number A/B and B->A->B fidelity', () => {
  it('upgrades auto kilobitSeparator, displayMode.enhance and focus event only in B and preserves explicit 0/unitOptions/unknown payloads', async () => {
    const initial: SchemaObject = {
      type: 'input-number',
      name: 'inOrig',
      label: '原数字标签',
      value: 0,
      min: 0,
      max: 100,
      precision: 0,
      step: 1,
      displayMode: 'base',
      borderMode: 'full',
      unitOptions: [
        { label: '业务单位甲', value: 'ja' },
        { label: '业务单位乙', value: 'jb' },
      ],
      unknownInMeta: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownInTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-in': { letterSpacing: '1px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'KEEP-IN-CH' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-number',
      initial,
      filter: {
        excludeProps: ['kilobitSeparator'],
        excludeEvents: ['focus'],
        excludeOptionValues: { displayMode: ['enhance'] },
      },
      bEventNames: ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'kilobitSeparator',
      bOnlyEventName: 'focus',
      bWrite: { kind: 'switch', name: 'kilobitSeparator', expectValue: true },
      aWrite: { kind: 'input', name: 'prefix', value: 'A改数字前缀', expectValue: 'A改数字前缀' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-number')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(54)
    expect(res.aPropNames).toHaveLength(53)
    expect(res.b1StyleNames).toEqual([])
    expect(res.managerB2.schema.min).toBe(0)
    expect(res.managerB2.schema.precision).toBe(0)
    expect(res.managerB2.schema.value).toBe(0)
    expect(cleanNodeSourceValue(res.managerB2.schema.unitOptions)).toEqual([
      { label: '业务单位甲', value: 'ja' },
      { label: '业务单位乙', value: 'jb' },
    ])
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownInMeta)).toEqual({ zero: 0, empty: '', flag: false, nil: null })
  }, 90000)
})
