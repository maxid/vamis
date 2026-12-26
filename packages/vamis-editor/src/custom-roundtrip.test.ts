// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip, bfFlush } from './bf01-roundtrip-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 custom A/B and B->A->B upgrade fidelity', () => {
  it('upgrades inline and mouseenter in B only while keeping hook strings, complex value/cssVars, themeCss and unknown onEvent exact through A html edit and undo/redo', async () => {
    const onMountCode = 'dom.setAttribute("data-keep-hook", "mount-only");'
    const initial: SchemaObject = {
      type: 'custom',
      className: 'custom-anchor-rt',
      html: '<b class="orig-custom-html">原始自定义HTML</b>',
      name: 'bizField',
      value: { nested: [1, 2], keep: true },
      cssVars: { '--custom-a': '4px' },
      wrapperComponent: 'section',
      inline: false,
      themeCss: { keepCustomTheme: { opacity: '0.7' } },
      wrapperCustomStyle: { '.keep-custom': { border: '0px' } },
      unknownCustomField: ['保留', false],
      onEvent: {
        mouseenter: { actions: [{ actionType: 'toast', msg: 'BF01-MENTER|${event.context.nativeEvent.type}' }] },
        customBusinessEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-CEVT' }] },
      },
      onMount: onMountCode,
      onUpdate: 'dom.setAttribute("data-keep-upd", "u");',
    }
    const res = await runBf01Roundtrip({
      canonical: 'custom',
      initial,
      filter: { excludeProps: ['inline'], excludeEvents: ['mouseenter'] },
      bEventNames: ['click', 'mouseenter', 'mouseleave'],
      bOnlyPropName: 'inline',
      bOnlyEventName: 'mouseenter',
      bWrite: { kind: 'switch', name: 'inline', expectValue: true },
      aWrite: { kind: 'textarea', name: 'html', value: '<b class="new-custom-html">改写后HTML</b>', expectValue: '<b class="new-custom-html">改写后HTML</b>' },
      eventTarget: (el) => {
        const nodes = el.querySelectorAll('[data-editor-canvas] .custom-anchor-rt')
        return nodes[nodes.length - 1] || null
      },
    })
    // Set className via B2 edit to test root owner too
    expect(res.fullPropNames).toHaveLength(11)
    expect(res.aPropNames).toHaveLength(10)
    expect(res.managerB2.schema.html).toBe('<b class="new-custom-html">改写后HTML</b>')
    expect(res.managerB2.schema.onMount).toBe(onMountCode)
    expect(res.b2.querySelector('[data-editor-canvas]')?.innerHTML).toContain('new-custom-html')

    // B2 real html textarea write drives Custom innerHTML and undo restores.
    const ta = res.b2.querySelector<HTMLTextAreaElement>('.vamis-editor-right-panel .vamis-form-item[data-name="html"] textarea')!
    expect(ta).toBeTruthy()
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(ta, '<i>二次B写回</i>')
    ta.dispatchEvent(new Event('input', { bubbles: true }))
    await bfFlush()
    expect(res.b2.querySelector('[data-editor-canvas]')?.innerHTML).toContain('二次B写回')
    res.managerB2.undo()
    await bfFlush()
    expect(res.b2.querySelector('[data-editor-canvas]')?.innerHTML).toContain('new-custom-html')
  }, 60000)
})
