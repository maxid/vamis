// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-sub-form A/B and B->A->B fidelity', () => {
  it('upgrades draggableTip and mouseleave only in B and roundtrips complex form schema and object-array values without stringification', async () => {
    const lookup = getComponentContract('input-sub-form')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((p) => p.name)).toContain('draggableTip')

    const formObj = {
      title: '业务弹窗标题',
      size: 'md',
      lazyLoad: false,
      body: [
        { type: 'input-text', name: 'title', label: '标题', validations: { isRequired: true } },
        { type: 'select', name: 'city', label: '城市', options: [{ label: '北京', value: 'bj' }, { label: '上海', value: 'sh' }] },
      ],
    }
    const valueArr = [{ title: '行一', nested: { arr: [0, ''] } }, { title: '行二' }]
    const initial: SchemaObject = {
      type: 'input-sub-form',
      name: 'subOrig',
      label: '原子表单',
      multiple: true,
      form: formObj,
      value: valueArr,
      draggableTip: '原拖拽提示',
      labelField: 'title',
      minLength: 0,
      unknownSub: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownSubTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-sub': { gap: '4px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customSubEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-SUB' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-sub-form',
      initial,
      filter: { excludeProps: ['draggableTip'], excludeEvents: ['mouseleave'] },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'draggableTip',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'input', name: 'draggableTip', value: 'B改拖拽提示', expectValue: 'B改拖拽提示' },
      aWrite: { kind: 'input', name: 'labelField', value: 'name', expectValue: 'name' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-subform')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(53)
    expect(res.aPropNames).toHaveLength(52)
    expect(res.b1StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.draggableTip).toBe('原拖拽提示')
    expect(b2.labelField).toBe('name')
    expect(cleanNodeSourceValue(b2.form)).toEqual(formObj)
    expect(cleanNodeSourceValue(b2.value)).toEqual(valueArr)
    expect(b2.minLength).toBe(0)
    expect(b2.unknownSub).toEqual(initial.unknownSub)
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
