// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 anchor-nav A/B and B->A->B upgrade fidelity', () => {
  it('adds direction auto select and mouseenter in B only and preserves active numeric pipeOut/unknown values through A active edit and undo/redo', async () => {
    const initial: SchemaObject = {
      type: 'anchor-nav',
      links: [
        { title: '第一段', href: 's1', body: [{ type: 'tpl', tpl: '正文一' }] },
        { title: '第二段', href: 's2', body: [{ type: 'tpl', tpl: '正文二' }], children: [{ title: '子段', href: 's2-1' }] },
      ],
      direction: 'horizontal',
      active: 's2',
      sectionClassName: 'keep-sec-cls',
      themeCss: { keepAnchorTheme: { fontSize: '13px' } },
      wrapperCustomStyle: { '.keep-anchor': { marginTop: '1px' } },
      unknownAnchor: { a: 0 },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        anchorCustom: { actions: [{ actionType: 'toast', msg: 'KEEP-AE' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'anchor-nav',
      initial,
      filter: { excludeProps: ['direction'], excludeEvents: ['mouseenter'] },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'direction',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'select', name: 'direction', optionLabel: '垂直', expectValue: 'vertical' },
      aWrite: { kind: 'input', name: 'active', value: '0', expectValue: 0 },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node'),
    })
    expect(res.fullPropNames).toHaveLength(5)
    expect(res.aPropNames).toHaveLength(4)
  }, 60000)
})
