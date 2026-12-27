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

describe('B-FormB1 switch real VamisEditor writeback', () => {
  it('edits size, onText, optionAtLeft and trueValue sentinel to canvas with undo/redo, renders object onText as readonly card and dispatches once', async () => {
    const notify = vi.fn()
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        actions: [],
        body: [
          {
            type: 'switch',
            name: 'sw1',
            label: '开关一',
            option: '旁注A',
            onText: '原开启文案',
            offText: '原关闭文案',
            value: true,
            onEvent: {
              change: { actions: [{ actionType: 'toast', msg: 'SW-CH|${event.data.value}' }] },
              click: { actions: [{ actionType: 'toast', msg: 'SW-CLK' }] },
            },
          },
          {
            type: 'switch',
            name: 'sw2',
            label: '对象内容开关',
            onText: { type: 'tpl', tpl: '对象开启模板' },
            value: true,
          },
        ],
      },
      { vamisEnv: { locale: 'zh-CN', notify } },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const pSchema = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    await chooseSelectOption(el, 'size', '紧凑 sm')
    expect(pSchema().size).toBe('sm')
    expect(el.querySelectorAll('[data-editor-canvas] .vamis-switch')[0]?.classList.contains('vamis-switch--sm')).toBe(true)
    m.undo()
    await flush()
    expect(pSchema().size).toBeUndefined()
    expect(el.querySelectorAll('[data-editor-canvas] .vamis-switch')[0]?.classList.contains('vamis-switch--sm')).toBe(false)

    await setInputValue(fieldItems(el, 'onText')[0].querySelector('input')!, '面板开文案')
    expect(pSchema().onText).toBe('面板开文案')
    expect(el.querySelectorAll('[data-editor-canvas] .vamis-switch__text')[0]?.textContent).toBe('面板开文案')
    m.undo()
    await flush()
    expect(pSchema().onText).toBe('原开启文案')

    const swControl = () => el.querySelectorAll<HTMLElement>('[data-editor-canvas] .vamis-switch-control')[0]!
    expect(swControl().firstElementChild?.tagName).toBe('LABEL')
    await clickSwitch(el, 'optionAtLeft')
    expect(pSchema().optionAtLeft).toBe(true)
    expect(swControl().firstElementChild?.classList.contains('vamis-switch-option')).toBe(true)
    m.undo()
    await flush()
    expect(pSchema().optionAtLeft).toBeUndefined()

    const trueInput = () => fieldItems(el, 'trueValue')[0].querySelector('input')!
    await setInputValue(trueInput(), '0')
    expect(pSchema().trueValue).toBe(0)
    m.undo()
    await flush()
    expect(pSchema().trueValue).toBeUndefined()

    m.setActiveId(String((m.schema.body as SchemaObject[])[1].$$id || ''))
    await flush(5)
    expect(fieldItems(el, 'onText')).toHaveLength(0)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="onText"]').length).toBe(1)
    expect(pSchema().name).toBe('sw1')
    const secondSchema = (m.schema.body as SchemaObject[])[1] as SchemaObject
    expect(secondSchema.onText).toEqual(expect.objectContaining({ tpl: '对象开启模板' }))

    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush(5)
    const firstInput = el.querySelectorAll<HTMLInputElement>('[data-editor-canvas] input.vamis-switch__input')[0]!
    firstInput.click()
    await vi.waitFor(() => expect(notify.mock.calls.filter((c) => String(c[1] ?? c[0]).startsWith('SW-CH|')).length).toBe(1))
    expect(notify.mock.calls.some((c) => String(c[1] ?? c[0]) === 'SW-CH|false')).toBe(true)
    expect(notify.mock.calls.filter((c) => String(c[1] ?? c[0]) === 'SW-CLK')).toHaveLength(1)
  }, 60000)
})
