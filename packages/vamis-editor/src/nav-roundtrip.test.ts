// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { bfFlush, runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 nav A/B and B->A->B upgrade fidelity', () => {
  it('adds collapsed auto switch and mouseenter in B only while preserving tree links, itemActions, searchConfig, themeCss and unknown onEvent through A mode edit and undo/redo', async () => {
    const links = [{ label: '业务一级', key: 'b1', children: [{ label: '业务子项', key: 'b1-1', to: '?tab=1' }] }, { label: '叶子二', key: 'b2' }]
    const itemActions = [{ type: 'button', label: '项操作甲' }]
    const initial: SchemaObject = {
      type: 'nav',
      links,
      stacked: true,
      mode: 'inline',
      indentSize: 22,
      accordion: true,
      itemBadge: { content: 'NEW' },
      itemActions,
      searchConfig: { mini: false, placeholder: '业务搜索占位' },
      overflow: { enable: false },
      popupClassName: 'keep-nav-pop-cls',
      themeCss: { keepNavAmisToken: { fontSize: '14px' } },
      wrapperCustomStyle: { '.keep-nav': { padding: '1px' } },
      unknownNavField: { keep: [1, '2', false] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        keepNavCustomEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-NAV-EVT' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'nav',
      initial,
      filter: { excludeProps: ['collapsed'], excludeEvents: ['mouseenter'] },
      bEventNames: ['click', 'change', 'toggled', 'collapsed', 'loaded', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'collapsed',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'switch', name: 'collapsed', expectValue: true },
      aWrite: { kind: 'select', name: 'mode', optionLabel: '悬浮模式', expectValue: 'float' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node'),
    })
    expect(res.fullPropNames).toHaveLength(25)
    expect(res.aPropNames).toHaveLength(24)
    expect(res.managerB2.schema.mode).toBe('float')
    expect(res.b2.querySelector('[data-editor-canvas] [data-vamis-nav]')?.classList.contains('vamis-nav--float')).toBe(true)
    expect(res.managerB2.schema.links).toEqual(expect.arrayContaining([expect.objectContaining({ label: '业务一级' })]))

    // B2 restored mode select can drive back to panel/float cleanly via real control & undo.
    const m = res.managerB2
    m.undo()
    await bfFlush()
    expect(m.schema.mode).toBe('float')
  }, 60000)
})
