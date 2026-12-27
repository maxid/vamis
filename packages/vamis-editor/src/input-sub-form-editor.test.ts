// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { clickSwitch, fieldItems, flush, mountBl01Editor, openEventMenuNamesAndLabels, setInputValue, switchRightTab } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-sub-form full VamisEditor path', () => {
  it('writes labelField to update canvas row summary DOM with undo/redo, toggles multiple and keeps nested form/value non-stringified', async () => {
    const formObj = { title: '子表单弹窗', body: [{ type: 'input-text', name: 'title', label: '标题' }, { type: 'input-text', name: 'name', label: '名称' }] }
    const valArr = [{ title: '甲行', name: '甲名称' }, { title: '乙行', name: '乙名称' }]
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [{ type: 'input-sub-form', name: 'subE', multiple: true, labelField: 'title', form: formObj, value: valArr }],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush(10)
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const labels = () => Array.from(el.querySelectorAll('[data-editor-canvas] .vamis-subform__value-label')).map((n) => n.textContent)

    expect(labels()).toEqual(['甲行', '乙行'])
    await setInputValue(fieldItems(el, 'labelField')[0].querySelector('input')!, 'name')
    expect(node().labelField).toBe('name')
    expect(labels()).toEqual(['甲名称', '乙名称'])
    m.undo()
    await flush()
    expect(node().labelField).toBe('title')
    expect(labels()).toEqual(['甲行', '乙行'])
    m.redo()
    await flush()
    expect(labels()).toEqual(['甲名称', '乙名称'])

    await clickSwitch(el, 'multiple')
    expect(node().multiple).toBe(false)
    m.undo()
    await flush()
    expect(node().multiple).toBe(true)

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="form"]').length).toBe(1)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="value"]').length).toBe(1)
    expect(cleanNodeSourceValue(node().form)).toEqual(formObj)
    expect(cleanNodeSourceValue(node().value)).toEqual(valArr)

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 90000)
})
