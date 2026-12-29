// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-signature A/B and B->A->B fidelity', () => {
  it('upgrades embedBtnLabel and mouseleave only in B, edits label in A and preserves ebmedCancelLabel/dataURL/unknown payloads', async () => {
    const lookup = getComponentContract('input-signature')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((p) => p.name)).toContain('embedBtnLabel')

    const initial: SchemaObject = {
      type: 'input-signature',
      name: 'sigOrig',
      label: '原签名标签',
      embed: true,
      embedBtnLabel: '原触发文案',
      ebmedCancelLabel: '自定义取消按钮',
      width: 400,
      height: 200,
      bgColor: '#efefef',
      value: 'data:image/png;base64,KEEP',
      unknownSig: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownSigTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-sig': { border: '1px solid red' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customSigEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-SIG' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-signature',
      initial,
      filter: { excludeProps: ['embedBtnLabel'], excludeEvents: ['mouseleave'] },
      bEventNames: ['change', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'embedBtnLabel',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'input', name: 'embedBtnLabel', value: 'B改触发文案', expectValue: 'B改触发文案' },
      aWrite: { kind: 'input', name: 'label', value: 'A改签名标签', expectValue: 'A改签名标签' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-signature')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(55)
    expect(res.aPropNames).toHaveLength(54)
    expect(res.b1StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.embedBtnLabel).toBe('原触发文案')
    expect(b2.label).toBe('A改签名标签')
    expect(b2.ebmedCancelLabel).toBe('自定义取消按钮')
    expect(b2.width).toBe(400)
    expect(b2.height).toBe(200)
    expect(b2.value).toBe('data:image/png;base64,KEEP')
    expect(b2.unknownSig).toEqual(initial.unknownSig)
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
