// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import '@maxid-open/vamis'
import {
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

const openMenus = () => [...document.querySelectorAll<HTMLElement>('ul.vamis-dropdown-menu[role="menu"]')]

describe('B-F01 dropdown-button real editor writeback, menu interactions and host events', () => {
  it('edits label/hideCaret/btnClassName with canvas DOM and exact undo/redo, honors closeOnClick/closeOnOutside and host click once', async () => {
    const notify = vi.fn()
    const vamisEnv = reactive({ locale: 'zh-CN', notify })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'dropdown-button',
        label: '初始菜单文案',
        buttons: [{ type: 'button', label: '子按钮甲' }, { type: 'button', label: '子按钮乙' }],
        onEvent: {
          click: { actions: [{ actionType: 'toast', msg: 'DD-CLICK|${event.context.nativeEvent.type}' }] },
        },
      },
      { vamisEnv },
    )
    const m = manager()
    expect('closeOnOutside' in m.schema).toBe(false)
    expect(m.canUndo).toBe(false)
    const coSwitch = fieldItems(el, 'closeOnOutside')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(coSwitch.checked).toBe(true)

    await setInputValue(fieldInput(el, 'label'), '改写菜单文案')
    const rootButton = () => el.querySelector<HTMLButtonElement>('[data-editor-canvas] [data-vamis-dropdown-button] > button')!
    expect(rootButton().textContent).toContain('改写菜单文案')
    m.undo()
    await flush()
    expect(rootButton().textContent).toContain('初始菜单文案')
    m.redo()
    await flush()
    expect(rootButton().textContent).toContain('改写菜单文案')

    const childCountBefore = rootButton().children.length
    await clickSwitch(el, 'hideCaret')
    expect(m.schema.hideCaret).toBe(true)
    expect(rootButton().children.length).toBe(childCountBefore - 1)
    m.undo()
    await flush()
    expect(rootButton().children.length).toBe(childCountBefore)

    await switchRightTab(el, 'appearance')
    await setInputValue(fieldInput(el, 'btnClassName'), 'dd-real-btn-cls')
    expect(rootButton().classList.contains('dd-real-btn-cls')).toBe(true)
    m.undo()
    await flush()
    expect(rootButton().classList.contains('dd-real-btn-cls')).toBe(false)
    m.redo()
    await flush()
    expect(rootButton().classList.contains('dd-real-btn-cls')).toBe(true)
    await switchRightTab(el, 'properties')

    notify.mockClear()
    rootButton().click()
    await vi.waitFor(() => expect(openMenus().length).toBe(1))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1]).startsWith('DD-CLICK|')).length).toBe(1), { timeout: 4000 })
    expect(notify.mock.calls.filter((c) => c[1] === 'DD-CLICK|click')).toHaveLength(1)

    // Default closeOnClick false: clicking a menu item button keeps menu open unless item action itself handles it.
    await clickSwitch(el, 'closeOnClick')
    expect(m.schema.closeOnClick).toBe(true)
    const itemBtn = openMenus()[0].querySelector<HTMLElement>('.vamis-dropdown-item button, .vamis-dropdown-item a')!
    itemBtn.click()
    await vi.waitFor(() => expect(openMenus().length).toBe(0))

    rootButton().click()
    await vi.waitFor(() => expect(openMenus().length).toBe(1))
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await vi.waitFor(() => expect(openMenus().length).toBe(0))

    await clickSwitch(el, 'closeOnOutside')
    expect(m.schema.closeOnOutside).toBe(false)
    rootButton().click()
    await vi.waitFor(() => expect(openMenus().length).toBe(1))
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await new Promise((r) => setTimeout(r, 60))
    expect(openMenus().length).toBe(1)
    rootButton().click()
    await vi.waitFor(() => expect(openMenus().length).toBe(0))
  }, 45000)
})
