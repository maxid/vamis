// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-array A/B and B->A->B fidelity', () => {
  it('upgrades draggableTip and mouseleave only in B and preserves flat:false, explicit 0 limits, array rows and item schema', async () => {
    const lookup = getComponentContract('input-array')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((p) => p.name)).toContain('draggableTip')

    const initial: SchemaObject = {
      type: 'input-array',
      name: 'arrOrig',
      label: '原数组标签',
      value: ['r0', ''],
      flat: false,
      minLength: 0,
      maxLength: 0,
      addable: true,
      draggable: false,
      draggableTip: '原拖拽提示',
      items: { type: 'input-text', placeholder: '成员占位业务值', validations: { isRequired: true } },
      unknownArr: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownArrTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-ia': { width: '240px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customArrEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-IA' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-array',
      initial,
      filter: { excludeProps: ['draggableTip'], excludeEvents: ['mouseleave'] },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'draggableTip',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'input', name: 'draggableTip', value: 'B改拖拽提示', expectValue: 'B改拖拽提示' },
      aWrite: { kind: 'input', name: 'addButtonText', value: 'A新增按钮', expectValue: 'A新增按钮' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-form-item')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(54)
    expect(res.aPropNames).toHaveLength(53)
    expect(res.b1StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.flat).toBe(false)
    expect(b2.minLength).toBe(0)
    expect(b2.maxLength).toBe(0)
    expect(b2.draggableTip).toBe('原拖拽提示')
    expect(b2.addButtonText).toBe('A新增按钮')
    expect(b2.value).toEqual(['r0', ''])
    expect(b2.items).toEqual({ type: 'input-text', placeholder: '成员占位业务值', validations: { isRequired: true } })
    expect(b2.unknownArr).toEqual(initial.unknownArr)
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
