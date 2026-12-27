// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-verification-code A/B and B->A->B fidelity', () => {
  it('upgrades resetValue and finish event only in B, preserves leading-zero string value, template separator and unknown payloads', async () => {
    const lookup = getComponentContract('input-verification-code')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((p) => p.name)).toContain('resetValue')

    const initial: SchemaObject = {
      type: 'input-verification-code',
      name: 'vcOrig',
      label: '原验证码',
      value: '0123',
      length: 4,
      masked: false,
      separator: '${index === 1 ? "-" : ""}',
      resetValue: '9999',
      unknownVc: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownVcTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-vc': { margin: '3px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        change: { actions: [{ actionType: 'toast', msg: 'KEEP-VC-CH' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-verification-code',
      initial,
      filter: { excludeProps: ['resetValue'], excludeEvents: ['finish'] },
      bEventNames: ['change', 'finish', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'resetValue',
      bOnlyEventName: 'finish',
      bWrite: { kind: 'input', name: 'resetValue', value: '8888', expectValue: '8888' },
      aWrite: { kind: 'input', name: 'value', value: '0078', expectValue: '0078' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-verification-code')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(41)
    expect(res.aPropNames).toHaveLength(40)
    expect(res.b1StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.resetValue).toBe('9999')
    expect(b2.value).toBe('0078')
    expect(b2.length).toBe(4)
    expect(b2.separator).toBe('${index === 1 ? "-" : ""}')
    expect(b2.unknownVc).toEqual(initial.unknownVc)
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
