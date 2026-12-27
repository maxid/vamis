// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormCore group A/B and B->A->B upgrade fidelity', () => {
  it('upgrades labelClassName, gap.normal and mouseenter in B only and preserves child body/columnRatio/unknown fields through A label edit', async () => {
    const initial: SchemaObject = {
      type: 'group',
      label: '组标题原文',
      direction: 'vertical',
      gap: 'xs',
      subFormMode: 'horizontal',
      body: [
        { type: 'input-text', name: 'left', label: '左列', columnRatio: 4, unknownChild: { keep: 1 } },
        { type: 'input-text', name: 'right', label: '右列', columnRatio: 8 },
      ],
      unknownGroupMeta: { enabled: false, zero: 0, empty: '' },
      themeCss: { unknownGroupTheme: { fontSize: '17px' } },
      wrapperCustomStyle: { '.keep-group-wrap': { opacity: '0.6' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        groupCustomEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-GEVT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'group',
      initial,
      filter: {
        excludeProps: ['labelClassName'],
        excludeEvents: ['mouseenter'],
        excludeOptionValues: { gap: ['normal'] },
      },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'labelClassName',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'input', name: 'labelClassName', value: 'b-only-label-cls', expectValue: 'b-only-label-cls' },
      aWrite: { kind: 'input', name: 'label', value: 'A只改组标题', expectValue: 'A只改组标题' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node'),
    })
    expect(res.fullPropNames).toHaveLength(14)
    expect(res.aPropNames).toHaveLength(13)
    expect(res.managerB2.schema.label).toBe('A只改组标题')
    expect(res.managerB2.getPluginStyles('group')).toEqual([])
    expect(res.managerB2.getStyleContractDiagnostics()).toEqual([])
    expect(res.b2.querySelector('[data-editor-canvas]')?.textContent).toContain('左列')
    expect(res.b2.querySelector('[data-editor-canvas]')?.textContent).toContain('右列')
  }, 90000)
})
