// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { COLLAPSE_PROPERTIES } from '@maxid-open/vamis/contracts'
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

describe('B-L02 collapse real editor writeback and mount/collapsable semantics', () => {
  it('adds active and mountOnEnter switches, writes title template raw text and toggles collapsed/mountOnEnter/arrow state on real canvas with exact undo/redo', async () => {
    expect(COLLAPSE_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['active', 'mountOnEnter']))
    expect(COLLAPSE_PROPERTIES.find((p) => p.name === 'active')).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(COLLAPSE_PROPERTIES.find((p) => p.name === 'active')?.defaultValue).toBeUndefined()
    expect(COLLAPSE_PROPERTIES.find((p) => p.name === 'mountOnEnter')).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(COLLAPSE_PROPERTIES.find((p) => p.name === 'mountOnEnter')?.defaultValue).toBeUndefined()

    const { el, manager } = await mountBl01Editor({
      type: 'collapse',
      title: '初始折叠标题',
      body: [{ type: 'tpl', tpl: '折叠正文甲' }],
      collapsed: true,
    })
    const m = manager()
    expect(m.canUndo).toBe(false)
    const headerBtn = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-collapse__header')!
    const titleText = () => el.querySelector('[data-editor-canvas] .vamis-collapse__title')?.textContent?.trim()
    const wrapper = () => el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')

    expect(headerBtn().getAttribute('aria-expanded')).toBe('false')
    expect(wrapper()).toBeTruthy()
    expect(wrapper()!.classList.contains('is-collapsed')).toBe(true)

    await setInputValue(fieldInput(el, 'title'), '改写标题文本')
    expect(m.schema.title).toBe('改写标题文本')
    expect(titleText()).toBe('改写标题文本')
    m.undo()
    await flush()
    expect(m.schema.title).toBe('初始折叠标题')
    m.redo()
    await flush()
    expect(m.schema.title).toBe('改写标题文本')

    await setInputValue(fieldInput(el, 'title'), '模板 ${bizName} 原文')
    expect(m.schema.title).toBe('模板 ${bizName} 原文')
    m.undo()
    await flush()
    expect(m.schema.title).toBe('改写标题文本')

    expect(fieldItems(el, 'active')).toHaveLength(1)
    await clickSwitch(el, 'active')
    expect(m.schema.active).toBe(true)
    expect(headerBtn().getAttribute('aria-expanded')).toBe('true')
    m.undo()
    await flush()
    expect('active' in m.schema).toBe(false)
    expect(headerBtn().getAttribute('aria-expanded')).toBe('false')

    await clickSwitch(el, 'showArrow')
    expect(m.schema.showArrow).toBe(false)
    expect(el.querySelector('[data-editor-canvas] .vamis-collapse__arrow')).toBeNull()
    m.undo()
    await flush()
    expect('showArrow' in m.schema).toBe(false)
    expect(el.querySelector('[data-editor-canvas] .vamis-collapse__arrow')).toBeTruthy()

    const lazy = await mountBl01Editor({
      type: 'collapse',
      title: '懒挂载面板',
      body: [{ type: 'tpl', tpl: '懒挂载正文' }],
      collapsed: true,
      mountOnEnter: true,
    })
    const m2 = lazy.manager()
    expect(m2.schema.mountOnEnter).toBe(true)
    expect(lazy.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')).toBeNull()
    expect(fieldItems(lazy.el, 'collapsable')).toHaveLength(1)
    const collapsableInput = fieldItems(lazy.el, 'collapsable')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(collapsableInput.checked).toBe(true)
    expect('collapsable' in m2.schema).toBe(false)
    expect(m2.canUndo).toBe(false)

    await clickSwitch(lazy.el, 'active')
    expect(m2.schema.active).toBe(true)
    expect(lazy.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')).toBeTruthy()

    await clickSwitch(lazy.el, 'active')
    expect(m2.schema.active).toBe(false)
    expect(lazy.el.querySelector('[data-editor-canvas] .vamis-collapse__wrapper')).toBeTruthy()

    await clickSwitch(lazy.el, 'collapsable')
    expect(m2.schema.collapsable).toBe(false)
    const h2 = lazy.el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-collapse__header')!
    expect(h2.getAttribute('aria-expanded')).toBe('true')
    h2.click()
    await flush(6)
    expect(h2.getAttribute('aria-expanded')).toBe('true')
    expect(m2.schema.collapsable).toBe(false)
  }, 45000)
})
