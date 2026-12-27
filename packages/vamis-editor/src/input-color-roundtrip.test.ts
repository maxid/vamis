// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 input-color A/B and B->A->B fidelity', () => {
  it('upgrades auto popOverContainerSelector, format.rgba option and mouseleave event only in B and roundtrips unknown payloads cleanly', async () => {
    const initial: SchemaObject = {
      type: 'input-color',
      name: 'colorOrig',
      label: '原始颜色标签',
      value: '#123456',
      format: 'hex',
      presetColors: ['#111111', { color: '#222222', title: '预设业务标题' }],
      unknownColorConfig: { alpha: 0, mode: 'brand-custom-format' },
      themeCss: { keepColorTheme: { background: 'red' } },
      wrapperCustomStyle: { '.keep-ic': { width: '120px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customColorEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-IC' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-color',
      initial,
      filter: {
        excludeProps: ['popOverContainerSelector'],
        excludeEvents: ['mouseleave'],
        excludeOptionValues: { format: ['rgba'] },
      },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'popOverContainerSelector',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'input', name: 'popOverContainerSelector', value: '#b-only-pop-container', expectValue: '#b-only-pop-container' },
      aWrite: { kind: 'input', name: 'placeholder', value: 'A改颜色占位', expectValue: 'A改颜色占位' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-color-picker')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(44)
    expect(res.aPropNames).toHaveLength(43)
    expect(res.b1StyleNames).toEqual([])
    expect(res.b2StyleNames).toEqual([])
    expect(cleanNodeSourceValue(res.managerB2.schema.presetColors)).toEqual(['#111111', { color: '#222222', title: '预设业务标题' }])
    expect(cleanNodeSourceValue(res.managerB2.schema.themeCss)).toEqual({ keepColorTheme: { background: 'red' } })
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(cleanNodeSourceValue(initial.onEvent))
  }, 90000)
})
