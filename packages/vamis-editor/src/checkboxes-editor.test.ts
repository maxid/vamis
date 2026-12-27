// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldInput,
  flush,
  mountBl01Editor,
  setInputValue,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt1 U2 checkboxes real VamisEditor writeback', () => {
  it('writes label, optionType, columnsCount and sentinel value to schema/canvas with undo/redo', async () => {
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'checkboxes',
            name: 'cbPanel',
            label: '复选面板标签',
            options: [{ label: '甲', value: 'A' }, { label: '乙', value: 'B' }],
          },
        ],
      },
      { vamisEnv: { locale: 'zh-CN', notify: vi.fn() } },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    await setInputValue(fieldInput(el, 'label'), '面板复选新标题')
    expect(node().label).toBe('面板复选新标题')
    expect(el.querySelector('[data-editor-canvas] .vamis-form-item__label-text')?.textContent).toContain('面板复选新标题')
    m.undo()
    await flush()
    expect(node().label).toBe('复选面板标签')

    await chooseSelectOption(el, 'optionType', '按钮样式')
    expect(node().optionType).toBe('button')
    expect(el.querySelector('[data-editor-canvas] .vamis-checkboxes.is-button')).toBeTruthy()
    m.undo()
    await flush()
    expect(node().optionType).toBeUndefined()

    await setInputValue(fieldInput(el, 'columnsCount'), '2')
    expect(node().columnsCount).toBe(2)
    m.undo()
    await flush()
    expect(node().columnsCount).toBeUndefined()

    await clickSwitch(el, 'checkAll')
    expect(node().checkAll).toBe(true)
    expect(el.querySelector('[data-editor-canvas] .vamis-checkboxes')).toBeTruthy()
    m.undo()
    await flush()
    expect(node().checkAll).toBeUndefined()

    await setInputValue(fieldInput(el, 'value'), '["A","B"]')
    expect(node().value).toEqual(['A', 'B'])
    await setInputValue(fieldInput(el, 'value'), 'null')
    expect(node().value).toBeNull()
    m.undo()
    await flush()
    expect(node().value).toEqual(['A', 'B'])
  }, 90000)
})
