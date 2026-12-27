// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 checkbox A/B and B->A->B fidelity', () => {
  it('upgrades auto partial, optionType.button and change event only in B and preserves sentinel/false/null/onEvent across A edit', async () => {
    const initial: SchemaObject = {
      type: 'checkbox',
      name: 'cbOrig',
      label: '原勾选标签',
      option: '原勾选文案',
      optionType: 'default',
      value: 'N',
      trueValue: false,
      falseValue: 'N',
      resetValue: 0,
      unknownCbField: { f: false, z: 0, n: null },
      themeCss: { unknownCbTheme: { background: 'yellow' } },
      wrapperCustomStyle: { '.keep-cb': { opacity: '0.9' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'KEEP-CB-CHANGE' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'checkbox',
      initial,
      filter: {
        excludeProps: ['partial'],
        excludeEvents: ['change'],
        excludeOptionValues: { optionType: ['button'] },
      },
      bEventNames: ['change', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'partial',
      bOnlyEventName: 'change',
      bWrite: { kind: 'switch', name: 'partial', expectValue: true },
      aWrite: { kind: 'input', name: 'option', value: 'A改勾选文案', expectValue: 'A改勾选文案' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-checkbox-control')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(46)
    expect(res.aPropNames).toHaveLength(45)
    expect(res.b1StyleNames).toEqual([])
    expect(res.managerB2.schema.trueValue).toBe(false)
    expect(res.managerB2.schema.resetValue).toBe(0)
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownCbField)).toEqual({ f: false, z: 0, n: null })
  }, 90000)
})
