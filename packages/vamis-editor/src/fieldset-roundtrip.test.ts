// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip, bfFlush } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormCore fieldset A/B and B->A->B upgrade fidelity', () => {
  it('upgrades headingClassName, titlePosition.bottom and mouseenter in B only and preserves body/expandIcon/collapseTitle/onEvent through A title edit', async () => {
    const initial: SchemaObject = {
      type: 'fieldset',
      title: '字段集原标题',
      collapseTitle: '展开专用标题',
      collapsable: true,
      collapsed: false,
      titlePosition: 'top',
      expandIcon: { type: 'icon', icon: 'fa fa-star' },
      body: [{ type: 'input-text', name: 'innerA', label: '内部甲', required: true }],
      unknownFieldSetMeta: { zero: 0, flag: false },
      themeCss: { unknownFieldSetTheme: { color: 'red' } },
      wrapperCustomStyle: { '.keep-fs': { display: 'flex' } },
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        fsCustomEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-FS' }] },
      },
    }
    const res = await runBf01Roundtrip({
      canonical: 'fieldset',
      initial,
      filter: {
        excludeProps: ['headingClassName'],
        excludeEvents: ['mouseenter'],
        excludeOptionValues: { titlePosition: ['bottom'] },
      },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'headingClassName',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'input', name: 'headingClassName', value: 'b-only-fs-heading', expectValue: 'b-only-fs-heading' },
      aWrite: { kind: 'input', name: 'title', value: 'A改字段集标题', expectValue: 'A改字段集标题' },
      eventTarget: (el) => {
        const fs = el.querySelector('[data-editor-canvas] fieldset.vamis-fieldset')
        return (fs?.closest('.vamis-node') as HTMLElement) || fs
      },
    })
    expect(res.fullPropNames).toHaveLength(15)
    expect(res.aPropNames).toHaveLength(14)
    expect(cleanNodeSourceValue(res.managerB2.schema.expandIcon)).toEqual({ type: 'icon', icon: 'fa fa-star' })
    const headingInput = res.b2.querySelector<HTMLInputElement>('.vamis-editor-right-panel .vamis-form-item[data-name="headingClassName"] input')!
    expect(headingInput).toBeTruthy()
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(headingInput, 'b2-reopened-heading-cls')
    headingInput.dispatchEvent(new Event('input', { bubbles: true }))
    await bfFlush()
    expect(res.managerB2.schema.headingClassName).toBe('b2-reopened-heading-cls')
    expect(res.b2.querySelector('[data-editor-canvas] .vamis-fieldset__legend')?.classList.contains('b2-reopened-heading-cls')).toBe(true)
  }, 90000)
})
