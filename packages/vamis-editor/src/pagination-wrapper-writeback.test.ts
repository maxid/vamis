// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import {
  fieldInput,
  fieldItems,
  fieldNumberInput,
  flush,
  mountBl01Editor,
  openReadonlySourceAndParseYaml,
  setInputValue,
  switchRightTab,
  chooseSelectOption,
} from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-L02 pagination-wrapper real editor property writeback and complex fidelity', () => {
  it('writes perPage/position/inputName via real controls with exact undo/redo, keeps 0/false/empty-string and complex body/themeCss/wrapperCustomStyle fidelity', async () => {
    const body = [
      { type: 'tpl', tpl: '第一行业务原文' },
      { type: 'container', body: [{ type: 'tpl', tpl: '嵌套块' }] },
    ]
    const { el, manager } = await mountBl01Editor({
      type: 'pagination-wrapper',
      perPage: 2,
      position: 'top',
      inputName: 'rows',
      outputName: 'pageRows',
      showPageInput: true,
      body,
      themeCss: { unknownPwRegion: { fontSize: '15px', customKey: [1, 2] } },
      wrapperCustomStyle: { '.keep-pw-box': { letterSpacing: '2px' }, root: { marginTop: '3px' } },
      unknownPwField: { list: [0, false, '', null] },
      onEvent: { bizPwCustom: { actions: [{ actionType: 'toast', msg: 'PW-BIZ' }] } },
    })
    const m = manager()
    expect(fieldItems(el, 'perPage')).toHaveLength(1)
    expect(m.canUndo).toBe(false)
    expect(m.schema.perPage).toBe(2)

    const canvasRoot = () => el.querySelector<HTMLElement>('[data-editor-canvas] [data-vamis-pagination-wrapper]')!
    expect(canvasRoot().firstElementChild?.hasAttribute('data-vamis-pagination-wrapper-pager')).toBe(true)
    expect(canvasRoot().textContent).toContain('第一行业务原文')

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="body"]')).toHaveLength(1)
    expect(fieldItems(el, 'body')).toHaveLength(0)
    const doc = await openReadonlySourceAndParseYaml(el, 'body')
    expect(doc.body).toEqual(body)
    expect(Array.isArray(doc.body)).toBe(true)
    expect(m.canUndo).toBe(false)

    await setInputValue(fieldNumberInput(el, 'perPage'), '4')
    expect(m.schema.perPage).toBe(4)
    expect(typeof m.schema.perPage).toBe('number')
    m.undo()
    await flush()
    expect(m.schema.perPage).toBe(2)
    m.redo()
    await flush()
    expect(m.schema.perPage).toBe(4)

    await setInputValue(fieldNumberInput(el, 'perPage'), '0')
    expect(m.schema.perPage).toBe(0)
    m.undo()
    await flush()
    expect(m.schema.perPage).toBe(4)

    await setInputValue(fieldNumberInput(el, 'perPage'), '')
    expect('perPage' in m.schema).toBe(false)
    m.undo()
    await flush()
    expect(m.schema.perPage).toBe(4)

    await chooseSelectOption(el, 'position', '底部')
    expect(m.schema.position).toBe('bottom')
    expect(canvasRoot().lastElementChild?.hasAttribute('data-vamis-pagination-wrapper-pager')).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.position).toBe('top')
    expect(canvasRoot().firstElementChild?.hasAttribute('data-vamis-pagination-wrapper-pager')).toBe(true)

    await setInputValue(fieldInput(el, 'inputName'), '')
    expect(m.schema.inputName).toBe('')
    expect('inputName' in m.schema).toBe(true)
    m.undo()
    await flush()
    expect(m.schema.inputName).toBe('rows')

    await switchRightTab(el, 'appearance')
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-theme-base-fields')).toHaveLength(0)
    expect(el.querySelectorAll('.vamis-editor-right-panel .vamis-css-code-field')).toHaveLength(0)
    await setInputValue(fieldInput(el, 'className'), 'pw-outer-cls')
    expect(el.querySelector('[data-editor-canvas] .vamis-node.pw-outer-cls')).toBeTruthy()
    m.undo()
    await flush()
    expect(el.querySelector('[data-editor-canvas] .vamis-node.pw-outer-cls')).toBeNull()

    expect(cleanNodeSourceValue(m.schema.body)).toEqual(body)
    expect(cleanNodeSourceValue(m.schema.themeCss)).toEqual({ unknownPwRegion: { fontSize: '15px', customKey: [1, 2] } })
    expect(cleanNodeSourceValue(m.schema.wrapperCustomStyle)).toEqual({ '.keep-pw-box': { letterSpacing: '2px' }, root: { marginTop: '3px' } })
    expect(cleanNodeSourceValue(m.schema.unknownPwField)).toEqual({ list: [0, false, '', null] })
    expect(m.schema.showPageInput).toBe(true)
    expect(m.schema.outputName).toBe('pageRows')
  }, 30000)
})
