// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  clickSwitch,
  fieldInput,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-Opt1 U7 input-tag real VamisEditor writeback', () => {
  it('writes integer max without zero-padding, preserves 0/false sentinel and verifies event menu once', async () => {
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          { type: 'input-tag', name: 'tags', label: '标签标题', options: [{ label: 'A', value: 'a' }] },
        ],
      },
      { vamisEnv: { locale: 'zh-CN', notify: vi.fn() } },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    const maxInput = fieldInput(el, 'max')
    await setInputValue(maxInput, '5')
    expect(node().max).toBe(5)
    expect(maxInput.value).toBe('5')
    await setInputValue(maxInput, '0')
    expect(node().max).toBe(0)
    expect(maxInput.value).toBe('0')
    m.undo()
    await flush()
    expect(node().max).toBe(5)

    const tipInput = fieldInput(el, 'optionsTip')
    await setInputValue(tipInput, 'false')
    expect(node().optionsTip).toBe(false)
    await setInputValue(tipInput, '自定义业务提示')
    expect(node().optionsTip).toBe('自定义业务提示')
    m.undo()
    await flush()
    expect(node().optionsTip).toBe(false)
    m.undo()
    await flush()
    expect(node().optionsTip).toBeUndefined()

    await clickSwitch(el, 'clearable')
    expect(node().clearable).toBe(true)
    m.undo()
    await flush()
    expect(node().clearable).toBeUndefined()

    expect(fieldItems(el, 'enableBatchAdd')).toHaveLength(1)
    await clickSwitch(el, 'enableBatchAdd')
    expect(node().enableBatchAdd).toBe(true)
    m.undo()
    await flush()

    await switchRightTab(el, 'events')
    expect((await openEventMenuNamesAndLabels(el)).map((x) => x.name)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
  }, 90000)
})
