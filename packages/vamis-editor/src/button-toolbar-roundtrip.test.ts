// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 button-toolbar A/B and B->A->B upgrade fidelity', () => {
  it('adds G4 inline switch and mouseenter in B only and preserves FormItem fragments/buttons/complex owners through A label edit and undo/redo', async () => {
    const labelRemark = { content: '工具栏提示', placement: 'right' }
    const initial: SchemaObject = {
      type: 'button-toolbar',
      label: '业务工具栏',
      description: '业务说明',
      labelRemark,
      mode: 'horizontal',
      horizontal: { labelWidth: '120px' },
      buttons: [{ type: 'button', label: '工具按钮' }],
      validations: { maxLength: 20 },
      themeCss: { keepBtTheme: { fontSize: '15px' } },
      wrapperCustomStyle: { '.keep-bt': { marginTop: '3px' } },
      unknownBtField: { k: 0 },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        keepBtEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-BT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'button-toolbar',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['mouseenter'], excludeOptionValues: { mode: ['row'] } },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'inline',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'input', name: 'label', value: 'A改工具条标签', expectValue: 'A改工具条标签' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node'),
    })
    expect(res.fullPropNames).toHaveLength(35)
    expect(res.aPropNames).toHaveLength(34)
    expect(res.managerB2.schema.label).toBe('A改工具条标签')
  }, 60000)
})
