// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody } from './panel-metadata'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

function walk(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    walk(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) walk(tab?.body, out)
  }
  return out
}

describe('B-F01 breadcrumb A/B and B->A->B upgrade fidelity', () => {
  it('auto-collects popOverContainerSelector as B-only property, plus B-only mouseenter and right option, preserving unknown/complex values through A separator edit and undo/redo', async () => {
    const raw = buildPanelBody('breadcrumb', { composeContractProperties: false, composeContractStyles: false })!
    expect(walk(raw).some((n) => n.type === 'contract-property' && n.name === 'popOverContainerSelector')).toBe(false)

    const initial: SchemaObject = {
      type: 'breadcrumb',
      items: [{ label: '首页', href: '/' }, { label: '中间业务节点', dropdown: [{ label: '子页', href: '/sub' }] }, { label: '末级' }],
      separator: '|',
      labelMaxLength: 8,
      tooltipPosition: 'right',
      popOverContainerSelector: '#initial-pop',
      dropdownClassName: 'keep-drop-cls',
      themeCss: { unknownBcToken: { fontSize: '18px' } },
      wrapperCustomStyle: { '.keep-bc': { letterSpacing: '2px' } },
      unknownBcField: { keep: [false, 0, ''] },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        keepBcEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-BC' }] },
      },
    }

    const result = await runBf01Roundtrip({
      canonical: 'breadcrumb',
      initial,
      filter: {
        excludeProps: ['popOverContainerSelector'],
        excludeEvents: ['mouseenter'],
        excludeOptionValues: { tooltipPosition: ['right'] },
      },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'popOverContainerSelector',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'input', name: 'popOverContainerSelector', value: '#b-only-pop', expectValue: '#b-only-pop' },
      aWrite: { kind: 'input', name: 'separator', value: '›', expectValue: '›' },
      eventTarget: (el) => el.querySelector('[data-editor-canvas] .vamis-node'),
    })
    expect(result.fullPropNames).toHaveLength(12)
    expect(result.aPropNames).toHaveLength(11)
    expect(result.aEvents).toEqual(['click', 'mouseleave'])
  }, 60000)
})
