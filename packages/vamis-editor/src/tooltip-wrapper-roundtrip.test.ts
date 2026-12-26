// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 tooltip-wrapper A/B and B->A->B upgrade fidelity', () => {
  it('adds mouseLeaveDelay and mouseenter in B only while preserving array trigger, tooltipStyle, themeCss and unknown fields through A placement edit and undo/redo', async () => {
    const triggerArr = ['hover', 'click']
    const offset = [6, 9]
    const tipStyle = { fontSize: '15px', borderRadius: '3px' }
    const initial: SchemaObject = {
      type: 'tooltip-wrapper',
      body: [{ type: 'tpl', tpl: '被提示触发区' }],
      title: '业务提示标题',
      content: '业务提示正文',
      placement: 'top',
      trigger: triggerArr,
      tooltipTheme: 'light',
      tooltipStyle: tipStyle,
      offset,
      enterable: false,
      showArrow: false,
      mouseEnterDelay: 0,
      themeCss: { keepTooltipAmisOnly: { fontSize: '99px' } },
      wrapperCustomStyle: { '.keep-tip': { letterSpacing: '1px' } },
      unknownTipField: { x: [1, 2] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        keepTipEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-TIP' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'tooltip-wrapper',
      initial,
      filter: { excludeProps: ['mouseLeaveDelay'], excludeEvents: ['mouseenter'] },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'mouseLeaveDelay',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'input', name: 'mouseLeaveDelay', value: '150', expectValue: 150 },
      aWrite: { kind: 'select', name: 'placement', optionLabel: '右侧', expectValue: 'right' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node'),
    })
    expect(res.fullPropNames).toHaveLength(21)
    expect(res.aPropNames).toHaveLength(20)
  }, 60000)
})
