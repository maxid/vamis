// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import '@maxid-open/vamis'
import {
  chooseSelectOption,
  clickSwitch,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormCore fieldset real VamisEditor behavior', () => {
  it('toggles local collapse without fake events and writes titlePosition/collapsable/disabled with exact undo/redo and host click once', async () => {
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'fieldset',
        title: '字段集标题',
        collapsable: true,
        collapsed: false,
        body: [{ type: 'input-text', name: 'f1', label: '子字段' }],
        onEvent: {
          click: { actions: [{ actionType: 'toast', msg: 'FS-CLICK|${event.context.nativeEvent.type}' }] },
          change: { actions: [{ actionType: 'toast', msg: 'SHOULD-NOT-FIRE' }] },
        },
      },
      { vamisEnv },
    )
    const m = manager()
    expect(m.canUndo).toBe(false)
    const fieldsetEl = () => el.querySelector<HTMLElement>('[data-editor-canvas] fieldset.vamis-fieldset')!

    fieldsetEl().querySelector<HTMLButtonElement>('.vamis-fieldset__toggle')!.click()
    await flush()
    expect(fieldsetEl().classList.contains('is-collapsed')).toBe(true)
    expect(m.canUndo).toBe(false)
    expect(notify.mock.calls.some((c) => c[1] === 'SHOULD-NOT-FIRE')).toBe(false)
    notify.mockClear()

    await chooseSelectOption(el, 'titlePosition', '底部')
    expect(m.schema.titlePosition).toBe('bottom')
    expect(fieldsetEl().classList.contains('is-bottom')).toBe(true)
    expect(fieldsetEl().querySelector('div.vamis-fieldset__legend')).toBeTruthy()
    m.undo()
    await flush()
    expect(m.schema.titlePosition).toBeUndefined()
    expect(fieldsetEl().classList.contains('is-bottom')).toBe(false)
    m.redo()
    await flush()
    expect(m.schema.titlePosition).toBe('bottom')

    await clickSwitch(el, 'disabled')
    expect(m.schema.disabled).toBe(true)
    expect(fieldsetEl().hasAttribute('disabled')).toBe(true)
    expect(fieldsetEl().querySelector<HTMLButtonElement>('.vamis-fieldset__toggle')!.disabled).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.disabled).toBeUndefined()

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((i) => i.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(menu.map((i) => i.name)).not.toContain('expand')
    expect(menu.map((i) => i.name)).not.toContain('collapse')
    await switchRightTab(el, 'properties')

    const canvasNode = fieldsetEl().closest('.vamis-node') as HTMLElement
    canvasNode.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => c[1] === 'FS-CLICK|click')).toHaveLength(1))
    await flush(5)
    expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('FS-CLICK|'))).toHaveLength(1)

    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Title position')
    expect(el.textContent).toContain('Collapsible')
    expect(m.schema.titlePosition).toBe('bottom')
  }, 45000)
})
