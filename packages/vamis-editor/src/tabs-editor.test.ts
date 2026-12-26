// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { TABS_PROPERTIES } from '@maxid-open/vamis/contracts'
import '@maxid-open/vamis'
import {
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  setInputValue,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 tabs interactive properties writeback and local tab operations', () => {
  it('adds 7 interaction/mount switches with mountOnEnter true hint and drives closable/addable/editable/unmountOnExit on real canvas without mutating business tabs array', async () => {
    const seven = ['closable', 'addable', 'editable', 'draggable', 'swipeable', 'mountOnEnter', 'unmountOnExit']
    expect(TABS_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(seven))
    expect(TABS_PROPERTIES.length).toBeGreaterThanOrEqual(14)
    const byName = new Map(TABS_PROPERTIES.map((p) => [p.name, p]))
    expect(byName.get('mountOnEnter')?.defaultValue).toBe(true)
    for (const k of ['closable', 'addable', 'editable', 'draggable', 'swipeable', 'unmountOnExit']) {
      expect(byName.get(k)).toMatchObject({ valueType: 'boolean', edit: 'auto' })
      expect(byName.get(k)?.defaultValue).toBeUndefined()
    }

    const { el, manager } = await mountBl01Editor({
      type: 'tabs',
      tabsMode: 'line',
      defaultKey: 'b',
      tabs: [
        { title: '签A', key: 'a', body: [{ type: 'tpl', tpl: 'A签正文' }] },
        { title: '签B', key: 'b', body: [{ type: 'tpl', tpl: 'B签正文' }] },
        { title: '签C', key: 'c', body: [{ type: 'tpl', tpl: 'C签正文' }] },
      ],
    })
    const m = manager()
    expect(m.canUndo).toBe(false)
    const links = () => Array.from(el.querySelectorAll<HTMLElement>('[data-editor-canvas] [data-vamis-tabs] .vamis-tabs__links > .vamis-tabs__link:not(.vamis-tabs__more-host)'))
    expect(links()).toHaveLength(3)
    expect(links()[1].classList.contains('is-active')).toBe(true)
    expect(el.querySelectorAll('[data-editor-canvas] .vamis-tabs__close')).toHaveLength(0)

    await setInputValue(fieldInput(el, 'defaultKey'), '1')
    expect(m.schema.defaultKey).toBe(1)
    expect(typeof m.schema.defaultKey).toBe('number')
    m.undo()
    await flush()
    expect(m.schema.defaultKey).toBe('b')

    await setInputValue(fieldInput(el, 'activeKey'), 'c')
    expect(m.schema.activeKey).toBe('c')
    await flush(4)
    expect(links()[2].classList.contains('is-active')).toBe(true)
    m.undo()
    await flush()
    expect('activeKey' in m.schema).toBe(false)

    await clickSwitch(el, 'closable')
    expect(m.schema.closable).toBe(true)
    const closeIcons = () => Array.from(el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-tabs__close'))
    expect(closeIcons()).toHaveLength(3)
    expect(closeIcons()[0].getAttribute('aria-label')).toBe('关闭')

    closeIcons()[0].click()
    await flush(8)
    expect(links()).toHaveLength(2)
    expect(m.schema.tabs).toHaveLength(3)
    m.undo()
    await flush()
    expect(m.schema.closable).toBeUndefined()
    expect(links()).toHaveLength(2)

    await clickSwitch(el, 'addable')
    expect(m.schema.addable).toBe(true)
    const addBtn = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-tabs__add')!
    expect(addBtn).toBeTruthy()
    addBtn.click()
    await flush(6)
    expect(links()).toHaveLength(3)
    expect(m.schema.tabs).toHaveLength(3)

    await clickSwitch(el, 'editable')
    expect(m.schema.editable).toBe(true)
    links()[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await flush(4)
    const editInput = el.querySelector<HTMLInputElement>('[data-vamis-tabs-edit]')
    expect(editInput).toBeTruthy()
    editInput!.value = '双击改名后'
    editInput!.dispatchEvent(new Event('input', { bubbles: true }))
    editInput!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flush(4)
    expect(el.querySelector('[data-vamis-tabs-edit]')).toBeNull()
    expect(links()[0].textContent).toContain('双击改名后')

    await clickSwitch(el, 'draggable')
    expect(m.schema.draggable).toBe(true)
    await clickSwitch(el, 'swipeable')
    expect(m.schema.swipeable).toBe(true)

    expect(fieldItems(el, 'mountOnEnter')).toHaveLength(1)
    const moSwitch = fieldItems(el, 'mountOnEnter')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(moSwitch.checked).toBe(true)
    expect('mountOnEnter' in m.schema).toBe(false)
    await clickSwitch(el, 'unmountOnExit')
    expect(m.schema.unmountOnExit).toBe(true)
  }, 45000)
})
