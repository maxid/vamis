// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-group A/B and B->A->B fidelity', () => {
  it('gates body/controls and mouseleave between A and B, edits label in A via real input and roundtrips nested body/validationConfig payloads', async () => {
    const bodyList = [{ type: 'input-text', name: 'c1', required: true, validations: { minLength: 2 } }]
    const controlsList = [{ type: 'input-text', name: 'c2', label: '备用子项' }]
    const initial: SchemaObject = {
      type: 'input-group',
      name: 'gOrig',
      label: '原组合',
      body: bodyList,
      controls: controlsList,
      validationConfig: { errorMode: 'partial', delimiter: ' | ' },
      unknownGroup: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownGroupTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-ig': { width: '320px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customGroupEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-IG' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-group',
      initial,
      filter: { excludeProps: ['body', 'controls'], excludeEvents: ['mouseleave'] },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'body',
      bOnlyEventName: 'mouseleave',
      aWrite: { kind: 'input', name: 'label', value: 'A改组合标签', expectValue: 'A改组合标签' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-input-group')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(38)
    expect(res.aPropNames).toHaveLength(36)
    expect(res.b1StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.label).toBe('A改组合标签')
    expect(b2.body).toEqual(bodyList)
    expect(b2.controls).toEqual(controlsList)
    expect(b2.validationConfig).toEqual({ errorMode: 'partial', delimiter: ' | ' })
    expect(b2.unknownGroup).toEqual(initial.unknownGroup)
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
