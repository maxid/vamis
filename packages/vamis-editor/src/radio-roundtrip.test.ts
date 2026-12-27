// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 radio A/B and B->A->B fidelity', () => {
  it('upgrades auto partial, optionType.button and change event only in B and preserves sentinels/onEvent/unknown themeCss across A edit', async () => {
    const initial: SchemaObject = {
      type: 'radio',
      name: 'rOrig',
      label: '原单选标签',
      option: '原选项',
      optionType: 'default',
      value: 'NO',
      trueValue: 'YES',
      falseValue: 'NO',
      unknownRadioField: { list: [0, false, 'x'] },
      themeCss: { unknownRadioTheme: { color: 'purple' } },
      wrapperCustomStyle: { '.keep-r': { paddingLeft: '2px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'KEEP-R-CHANGE' }] },
        customRadioEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-R-EVT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'radio',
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
      aWrite: { kind: 'input', name: 'option', value: 'A改单选文案', expectValue: 'A改单选文案' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-radio-control')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(46)
    expect(res.aPropNames).toHaveLength(45)
    expect(res.b1StyleNames).toEqual([])
    expect(res.managerB2.schema.trueValue).toBe('YES')
    expect(res.managerB2.schema.falseValue).toBe('NO')
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
    expect(cleanNodeSourceValue(res.managerB2.schema.themeCss)).toEqual({ unknownRadioTheme: { color: 'purple' } })
  }, 90000)
})
