// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  chooseSelectOption,
  clickSwitch,
  fieldItems,
  flush,
  mountBl01Editor,
  openEventMenuNamesAndLabels,
  setInputValue,
  switchRightTab,
} from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 input-number real VamisEditor writeback', () => {
  it('writes min/step/precision numeric pipes including explicit 0 and clear-to-delete, displayMode enhance and auto kilobitSeparator to canvas DOM with undo/redo', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        body: [
          {
            type: 'input-number',
            name: 'qty',
            label: '数量',
            value: 12345,
            min: 1,
            step: 1,
            precision: 0,
            displayMode: 'base',
            borderMode: 'full',
            onEvent: { change: { actions: [{ actionType: 'toast', msg: 'keep-in-ch' }] } },
          },
        ],
      },
      { vamisEnv },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const pSchema = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const nativeInput = () => el.querySelector<HTMLInputElement>('[data-editor-canvas] input.vamis-number__native')!
    const numBox = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-number')!

    expect(nativeInput().value).toBe('12345')
    await clickSwitch(el, 'kilobitSeparator')
    expect(pSchema().kilobitSeparator).toBe(true)
    await flush(4)
    expect(nativeInput().value).toBe('12,345')
    m.undo()
    await flush()
    expect('kilobitSeparator' in pSchema()).toBe(false)
    expect(nativeInput().value).toBe('12345')

    const minInput = () => fieldItems(el, 'min')[0].querySelector('input')!
    await setInputValue(minInput(), '0')
    expect(pSchema().min).toBe(0)
    expect(typeof pSchema().min).toBe('number')
    m.undo()
    await flush()
    expect(pSchema().min).toBe(1)

    await setInputValue(minInput(), '')
    expect('min' in pSchema()).toBe(false)
    m.undo()
    await flush()
    expect(pSchema().min).toBe(1)

    const stepInput = () => fieldItems(el, 'step')[0].querySelector('input')!
    await setInputValue(stepInput(), '0')
    expect(pSchema().step).toBe(0)
    expect(typeof pSchema().step).toBe('number')
    m.undo()
    await flush()
    expect(pSchema().step).toBe(1)
    await setInputValue(stepInput(), '2.5')
    expect(pSchema().step).toBe(2.5)
    m.undo()
    await flush()

    const precisionInput = () => fieldItems(el, 'precision')[0].querySelector('input')!
    await setInputValue(precisionInput(), '3')
    expect(pSchema().precision).toBe(3)
    m.undo()
    await flush()
    expect(pSchema().precision).toBe(0)

    await chooseSelectOption(el, 'displayMode', '增强模式')
    expect(pSchema().displayMode).toBe('enhance')
    expect(numBox().querySelector('.vamis-number__enhance-btn--plus')).toBeTruthy()
    expect(numBox().querySelector('.vamis-number__handlers')).toBeNull()
    m.undo()
    await flush()
    expect(pSchema().displayMode).toBe('base')
    expect(numBox().querySelector('.vamis-number__enhance-btn--plus')).toBeNull()

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="unitOptions"]').length).toBe(1)
    expect(el.querySelector('[data-contract-readonly][data-field-name="unitOptions"] [data-source-entry="available"]')).toBeTruthy()
    expect(fieldItems(el, 'unit')).toHaveLength(0)

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    await switchRightTab(el, 'properties')

    const beforeLocale = cleanNodeSourceValue(m.schema)
    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Minimum value')
    expect(fieldItems(el, 'min')).toHaveLength(1)
    expect(cleanNodeSourceValue(m.schema)).toEqual(beforeLocale)
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
