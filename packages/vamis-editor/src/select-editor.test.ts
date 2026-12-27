// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  fieldInput,
  fieldItems,
  fieldNumberInput,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt1 U1 select real VamisEditor writeback and event menu', () => {
  it('edits label, selectMode, maxTagCount, sentinel value and options list-items to canvas/schema with exact undo/redo and event binding', async () => {
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'select',
            name: 'city',
            label: '初始城市标签',
            options: [{ label: '北京', value: 'bj' }, { label: '上海', value: 'sh' }],
          },
        ],
      },
      { vamisEnv: { locale: 'zh-CN', notify: vi.fn() } },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const labelDom = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-form-item__label-text')

    await setInputValue(fieldInput(el, 'label'), '修改后城市标签')
    expect(node().label).toBe('修改后城市标签')
    expect(labelDom()?.textContent).toContain('修改后城市标签')
    m.undo()
    await flush()
    expect(node().label).toBe('初始城市标签')
    expect(labelDom()?.textContent).toContain('初始城市标签')
    m.redo()
    await flush()
    expect(node().label).toBe('修改后城市标签')
    m.undo()
    await flush()

    expect(node().joinValues).toBeUndefined()
    expect(node().autoCheckChildren).toBeUndefined()
    expect(node().initiallyOpen).toBeUndefined()

    await chooseSelectOption(el, 'selectMode', '树模式')
    expect(node().selectMode).toBe('tree')
    expect(el.querySelector('[data-editor-canvas] .vamis-select.is-tree')).toBeTruthy()
    m.undo()
    await flush()
    expect(node().selectMode).toBeUndefined()
    expect(el.querySelector('[data-editor-canvas] .vamis-select.is-tree')).toBeNull()

    const numInput = fieldNumberInput(el, 'maxTagCount')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(numInput, '3')
    numInput.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(node().maxTagCount).toBe(3)
    expect(typeof node().maxTagCount).toBe('number')
    m.undo()
    await flush()
    expect(node().maxTagCount).toBeUndefined()

    await setInputValue(fieldInput(el, 'value'), '0')
    expect(node().value).toBe(0)
    expect(typeof node().value).toBe('number')
    await setInputValue(fieldInput(el, 'value'), 'false')
    expect(node().value).toBe(false)
    m.undo()
    await flush()
    expect(node().value).toBe(0)
    m.undo()
    await flush()
    expect(node().value).toBeUndefined()

    const optionsItem = fieldItems(el, 'options')[0]
    const rowInputs = optionsItem.querySelectorAll('input')
    expect(rowInputs.length).toBeGreaterThan(0)
    await setInputValue(rowInputs[0], '北京改')
    expect((node().options as SchemaObject[])[0].label).toBe('北京改')
    expect((node().options as SchemaObject[])[0].value).toBe('bj')
    m.undo()
    await flush()
    expect((node().options as SchemaObject[])[0].label).toBe('北京')

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['change', 'focus', 'blur', 'addConfirm', 'editConfirm', 'deleteConfirm', 'deferLoadFinished', 'click', 'mouseenter', 'mouseleave'])
    expect(menu.find((x) => x.name === 'focus')?.label).toBe('获取焦点')
    el.querySelector<HTMLElement>('[data-event-option="focus"]')!.click()
    await flush()
    expect(node().onEvent).toHaveProperty('focus')
    m.undo()
    await flush()
    expect(node().onEvent || {}).not.toHaveProperty('focus')
  }, 90000)
})
