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

describe('B-FormB1 textarea real VamisEditor writeback', () => {
  it('writes minRows/maxLength/minLength/showCounter/borderMode/readOnly through real controls to canvas DOM with undo/redo, no default pollution and locale stability', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        body: [
          {
            type: 'textarea',
            name: 'memo',
            label: '多行标签',
            value: '初始文本',
            borderMode: 'full',
          },
        ],
      },
      { vamisEnv },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const pSchema = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const ta = () => el.querySelector<HTMLTextAreaElement>('[data-editor-canvas] textarea')!
    const controlBox = () => el.querySelector<HTMLElement>('[data-editor-canvas] .vamis-textarea-control')!

    expect('trimContents' in pSchema()).toBe(false)
    const trimSw = fieldItems(el, 'trimContents')[0].querySelector<HTMLInputElement>('input.vamis-switch__input')!
    expect(trimSw.checked).toBe(true)
    expect('trimContents' in pSchema()).toBe(false)

    const minRowsInput = fieldItems(el, 'minRows')[0].querySelector<HTMLInputElement>('input.vamis-number__native') || fieldItems(el, 'minRows')[0].querySelector('input')!
    await setInputValue(minRowsInput, '5')
    expect(pSchema().minRows).toBe(5)
    expect(ta().getAttribute('rows')).toBe('5')
    m.undo()
    await flush()
    expect(pSchema().minRows).toBeUndefined()
    expect(ta().getAttribute('rows')).toBe('3')

    const maxLenInput = fieldItems(el, 'maxLength')[0].querySelector<HTMLInputElement>('input.vamis-number__native') || fieldItems(el, 'maxLength')[0].querySelector('input')!
    await setInputValue(maxLenInput, '12')
    expect(pSchema().maxLength).toBe(12)
    expect(ta().getAttribute('maxlength')).toBe('12')

    const minLenInput = fieldItems(el, 'minLength')[0].querySelector<HTMLInputElement>('input.vamis-number__native') || fieldItems(el, 'minLength')[0].querySelector('input')!
    await setInputValue(minLenInput, '0')
    expect(pSchema().minLength).toBe(0)
    expect(typeof pSchema().minLength).toBe('number')
    m.undo()
    await flush()
    expect(pSchema().minLength).toBeUndefined()

    await clickSwitch(el, 'showCounter')
    expect(pSchema().showCounter).toBe(true)
    expect(controlBox().querySelector('.vamis-textarea-control__counter')?.textContent).toBe('4/12')
    m.undo()
    await flush()
    expect(pSchema().showCounter).toBeUndefined()
    expect(controlBox().querySelector('.vamis-textarea-control__counter')).toBeNull()

    await chooseSelectOption(el, 'borderMode', '无边框')
    expect(pSchema().borderMode).toBe('none')
    expect(controlBox().classList.contains('vamis-textarea-control--none')).toBe(true)
    m.undo()
    await flush()
    expect(pSchema().borderMode).toBe('full')

    await clickSwitch(el, 'readOnly')
    expect(pSchema().readOnly).toBe(true)
    expect(ta().readOnly).toBe(true)
    m.undo()
    await flush()
    expect(pSchema().readOnly).toBeUndefined()
    expect(ta().readOnly).toBe(false)

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    await switchRightTab(el, 'properties')

    const beforeLocale = cleanNodeSourceValue(m.schema)
    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Minimum rows')
    expect(el.textContent).toContain('Border mode')
    expect(fieldItems(el, 'minRows')).toHaveLength(1)
    expect(cleanNodeSourceValue(m.schema)).toEqual(beforeLocale)
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
