// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import '@maxid-open/vamis'
import { flush, mountBl01Editor } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-F01 Custom real editor self events and wrap:false host boundary', () => {
  it('dispatches click/mouseenter/mouseleave from Custom root exactly once when editor selection wrapper also receives native pointer entry', async () => {
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el } = await mountBl01Editor(
      {
        type: 'custom',
        html: '<div class="inside-editor-html">自定义编辑区</div>',
        className: 'custom-ed-root-cls',
        onEvent: {
          click: { actions: [{ actionType: 'toast', msg: 'CU-ED-CLICK|${event.context.nativeEvent.type}' }] },
          mouseenter: { actions: [{ actionType: 'toast', msg: 'CU-ED-ENTER|${event.context.nativeEvent.type}' }] },
          mouseleave: { actions: [{ actionType: 'toast', msg: 'CU-ED-LEAVE|${event.context.nativeEvent.type}' }] },
        },
      },
      { vamisEnv },
    )
    const editorWrapper = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-node:has(.inside-editor-html)')!
    const canvasRoot = editorWrapper.querySelector<HTMLElement>(':scope > .custom-ed-root-cls') || editorWrapper.querySelector<HTMLElement>('.custom-ed-root-cls')!
    expect(editorWrapper).toBeTruthy()
    expect(canvasRoot).toBeTruthy()
    expect(canvasRoot).not.toBe(editorWrapper)

    editorWrapper.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    canvasRoot.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false }))
    editorWrapper.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    canvasRoot.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }))
    canvasRoot.dispatchEvent(new MouseEvent('click', { bubbles: true }))

    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('CU-ED-')).length).toBe(3), { timeout: 5000 })
    await flush(6)
    expect(notify.mock.calls.filter((c) => c[1] === 'CU-ED-CLICK|click')).toHaveLength(1)
    expect(notify.mock.calls.filter((c) => c[1] === 'CU-ED-ENTER|mouseenter')).toHaveLength(1)
    expect(notify.mock.calls.filter((c) => c[1] === 'CU-ED-LEAVE|mouseleave')).toHaveLength(1)
  }, 45000)
})
