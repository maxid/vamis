// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldItems,
  flush,
  mountBl01Editor,
  setInputValue,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 checkbox real VamisEditor writeback', () => {
  it('edits option, optionType, partial and trueValue sentinel via panel to canvas classes/indeterminate with undo/redo and single change/click', async () => {
    const notify = vi.fn()
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'checkbox',
            name: 'cb1',
            label: '勾选标签',
            option: '初始勾选文案',
            optionType: 'default',
            value: 'N',
            trueValue: 'Y',
            falseValue: 'N',
            onEvent: {
              change: { actions: [{ actionType: 'toast', msg: 'CB-CH|${event.data.value}' }] },
              click: { actions: [{ actionType: 'toast', msg: 'CB-CLK' }] },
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
    const innerLabel = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-checkbox-option')!

    await setInputValue(fieldItems(el, 'option')[0].querySelector('input')!, '面板勾选文案')
    expect(pSchema().option).toBe('面板勾选文案')
    expect(innerLabel().textContent).toContain('面板勾选文案')
    m.undo()
    await flush()
    expect(pSchema().option).toBe('初始勾选文案')

    await chooseSelectOption(el, 'optionType', '按钮样式')
    expect(pSchema().optionType).toBe('button')
    expect(el.querySelector('[data-editor-canvas] .vamis-checkbox--button')).toBeTruthy()
    m.undo()
    await flush()
    expect(pSchema().optionType).toBe('default')

    await clickSwitch(el, 'partial')
    expect(pSchema().partial).toBe(true)
    expect(innerLabel().classList.contains('is-partial')).toBe(true)
    expect((innerLabel().querySelector('input') as HTMLInputElement).indeterminate).toBe(true)
    m.undo()
    await flush()
    expect(pSchema().partial).toBeUndefined()
    expect(innerLabel().classList.contains('is-partial')).toBe(false)

    const trueInput = () => fieldItems(el, 'trueValue')[0].querySelector('input')!
    await setInputValue(trueInput(), '0')
    expect(pSchema().trueValue).toBe(0)
    expect(typeof pSchema().trueValue).toBe('number')
    await setInputValue(trueInput(), 'false')
    expect(pSchema().trueValue).toBe(false)
    await setInputValue(trueInput(), '"false"')
    expect(pSchema().trueValue).toBe('false')
    m.undo()
    await flush()
    expect(pSchema().trueValue).toBe(false)

    const label = innerLabel()
    label.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1] ?? c[0]).startsWith('CB-CH|')).length).toBe(1))
    expect(notify.mock.calls.some((c) => String(c[1] ?? c[0]) === 'CB-CH|false')).toBe(true)
    expect(notify.mock.calls.filter((c) => String(c[1] ?? c[0]) === 'CB-CLK')).toHaveLength(1)
  }, 60000)
})
