// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 button-group A/B and B->A->B upgrade fidelity', () => {
  it('adds disabled switch and mouseenter in B only and preserves buttons/body/btnLevel/unknown fields through A size edit and undo/redo', async () => {
    const initial: SchemaObject = {
      type: 'button-group',
      buttons: [{ type: 'button', label: '按钮甲' }, { type: 'button', label: '按钮乙', size: 'sm' }],
      body: [{ type: 'button', label: 'body备用' }],
      btnLevel: 'enhance',
      size: 'lg',
      vertical: true,
      tiled: true,
      themeCss: { keepBgTheme: { fontSize: '18px' } },
      wrapperCustomStyle: { '.keep-bg': { opacity: '0.5' } },
      unknownBg: { flag: false },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        bgBizEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-BG' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'button-group',
      initial,
      filter: { excludeProps: ['disabled'], excludeEvents: ['mouseenter'], excludeOptionValues: { btnLevel: ['light'] } },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'disabled',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'switch', name: 'disabled', expectValue: true },
      aWrite: { kind: 'select', name: 'size', optionLabel: '超小', expectValue: 'xs' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node'),
    })
    expect(res.fullPropNames).toHaveLength(7)
    expect(res.aPropNames).toHaveLength(6)
    expect(res.managerB2.schema.size).toBe('xs')
  }, 60000)
})
