// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  fieldItems,
  flush,
  mountBl01Editor,
  setInputValue,
  setTextareaValue,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 radio real VamisEditor writeback and canvas events', () => {
  it('edits option, optionType and trueValue sentinel type through panel to canvas DOM with undo/redo and single change/click on label click', async () => {
    const notify = vi.fn()
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'radio',
            name: 'r1',
            label: '单选标签',
            option: '原选项文案',
            optionType: 'default',
            value: 'NO',
            trueValue: 'YES',
            falseValue: 'NO',
            onEvent: {
              change: { actions: [{ actionType: 'toast', msg: 'R-CHANGE|${event.data.value}' }] },
              click: { actions: [{ actionType: 'toast', msg: 'R-HOST-CLICK' }] },
            },
          },
        ],
      },
      { vamisEnv: { locale: 'zh-CN', notify } },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const pSchema = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    expect(fieldItems(el, 'option')).toHaveLength(1)
    expect(fieldItems(el, 'placeholder')).toHaveLength(0)
    expect(fieldItems(el, 'trueValue')).toHaveLength(1)
    expect(fieldItems(el, 'falseValue')).toHaveLength(1)

    const sentinelInput = () => {
      const input = fieldItems(el, 'trueValue')[0].querySelector<HTMLInputElement>('input') || null
      expect(input, 'trueValue sentinel input-text editor').not.toBeNull()
      return input!
    }
    expect(sentinelInput().value).toBe('YES')
    await setInputValue(sentinelInput(), 'OFF-STR')
    expect(pSchema().trueValue).toBe('OFF-STR')
    expect(typeof pSchema().trueValue).toBe('string')
    await setInputValue(sentinelInput(), '0')
    expect(pSchema().trueValue).toBe(0)
    expect(typeof pSchema().trueValue).toBe('number')
    await setInputValue(sentinelInput(), 'false')
    expect(pSchema().trueValue).toBe(false)
    expect(typeof pSchema().trueValue).toBe('boolean')
    m.undo()
    await flush()
    expect(pSchema().trueValue).toBe(0)
    m.redo()
    await flush()
    expect(pSchema().trueValue).toBe(false)
    await setInputValue(sentinelInput(), '"false"')
    expect(pSchema().trueValue).toBe('false')
    expect(typeof pSchema().trueValue).toBe('string')
    await setInputValue(sentinelInput(), '')
    expect('trueValue' in pSchema()).toBe(false)
    await setInputValue(sentinelInput(), 'null')
    expect(pSchema().trueValue).toBeNull()
    expect('trueValue' in pSchema()).toBe(true)
    await setInputValue(sentinelInput(), 'YES')
    expect(pSchema().trueValue).toBe('YES')

    await chooseSelectOption(el, 'optionType', '按钮样式')
    expect(pSchema().optionType).toBe('button')
    expect(el.querySelector('[data-editor-canvas] .vamis-radio--button')).toBeTruthy()
    m.undo()
    await flush()
    expect(pSchema().optionType).toBe('default')
    expect(el.querySelector('[data-editor-canvas] .vamis-radio--button')).toBeNull()

    const optInput = fieldItems(el, 'option')[0].querySelector('input')!
    await setInputValue(optInput, '新选项文案')
    expect(pSchema().option).toBe('新选项文案')
    expect(el.querySelector('[data-editor-canvas] .vamis-radio-option')?.textContent).toContain('新选项文案')
    m.undo()
    await flush()
    expect(pSchema().option).toBe('原选项文案')

    const label = el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-radio-option')!
    label.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1] ?? c[0]).startsWith('R-CHANGE|')).length).toBe(1))
    expect(notify.mock.calls.some((c) => String(c[1] ?? c[0]) === 'R-CHANGE|YES')).toBe(true)
    expect(notify.mock.calls.filter((c) => String(c[1] ?? c[0]) === 'R-HOST-CLICK')).toHaveLength(1)
  }, 60000)
})
