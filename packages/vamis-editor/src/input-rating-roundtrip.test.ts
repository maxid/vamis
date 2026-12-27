// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-rating A/B and B->A->B fidelity', () => {
  it('upgrades textClassName, textPosition.left option and mouseleave only in B and preserves explicit 0, map shapes and unknown enum values', async () => {
    const lookup = getComponentContract('input-rating')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((p) => p.name)).toContain('textClassName')

    const texts = { '1': '业务差', '2.5': '半星文案', '5': '业务好' }
    const colors = { '1': '#111111', '4': { nested: 'keep-me' } }
    const initial: SchemaObject = {
      type: 'input-rating',
      name: 'rateOrig',
      label: '原评分',
      value: 0,
      count: 10,
      textPosition: 'left',
      textClassName: 'orig-text-cls',
      half: false,
      texts,
      colors,
      unknownRating: { zero: 0, empty: '', flag: false, nil: null },
      themeCss: { unknownRatingTheme: { color: 'red' } },
      wrapperCustomStyle: { '.keep-irt': { margin: '1px' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customRateEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-IRT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'input-rating',
      initial,
      filter: {
        excludeProps: ['textClassName'],
        excludeEvents: ['mouseleave'],
        excludeOptionValues: { textPosition: ['left'] },
      },
      bEventNames: ['change', 'click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'textClassName',
      bOnlyEventName: 'mouseleave',
      bWrite: { kind: 'input', name: 'textClassName', value: 'b-text-cls-new', expectValue: 'b-text-cls-new' },
      aWrite: { kind: 'input', name: 'char', value: '✦业务星', expectValue: '✦业务星' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-rating')?.closest('.vamis-node') as Element,
    })
    expect(res.fullPropNames).toHaveLength(48)
    expect(res.aPropNames).toHaveLength(47)
    expect(res.b1StyleNames).toEqual([])
    const b2 = cleanNodeSourceValue(res.managerB2.schema) as Record<string, unknown>
    expect(b2.textClassName).toBe('orig-text-cls')
    expect(b2.char).toBe('✦业务星')
    expect(b2.value).toBe(0)
    expect(b2.count).toBe(10)
    expect(b2.textPosition).toBe('left')
    expect(b2.texts).toEqual(texts)
    expect(b2.colors).toEqual(colors)
    expect(b2.unknownRating).toEqual(initial.unknownRating)
    expect(b2.themeCss).toEqual(initial.themeCss)
    expect(b2.wrapperCustomStyle).toEqual(initial.wrapperCustomStyle)
    expect(b2.onEvent).toEqual(initial.onEvent)
  }, 120000)
})
