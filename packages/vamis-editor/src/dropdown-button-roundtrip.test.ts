// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 dropdown-button A/B and B->A->B upgrade fidelity', () => {
  it('adds mobileUI and mouseenter in B only and preserves Action-shared fragments, tooltip and unknown fields through A align edit and undo/redo', async () => {
    const initial: SchemaObject = {
      type: 'dropdown-button',
      label: 'B/业务下拉',
      level: 'brand-legacy-dd-level',
      size: 'sm',
      buttons: [{ type: 'button', label: '子按钮一', actionType: 'toast', msg: '按钮一业务动作' }],
      body: [{ type: 'tpl', tpl: '备用body' }],
      trigger: 'hover',
      closeOnClick: false,
      closeOnOutside: false,
      tooltip: '提示业务文案',
      themeCss: { keepDdAmisCss: { fontSize: '22px' } },
      wrapperCustomStyle: { '.keep-dd': { letterSpacing: '2px' } },
      unknownDdField: { keep: false },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        keepDdEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-DD' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'dropdown-button',
      initial,
      filter: { excludeProps: ['mobileUI'], excludeEvents: ['mouseenter'] },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'mobileUI',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'switch', name: 'mobileUI', expectValue: true },
      aWrite: { kind: 'select', name: 'align', optionLabel: '右对齐', expectValue: 'right' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node'),
    })
    expect(res.fullPropNames).toHaveLength(27)
    expect(res.aPropNames).toHaveLength(26)
  }, 60000)
})
