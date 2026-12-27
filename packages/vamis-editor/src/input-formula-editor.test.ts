// @vitest-environment happy-dom
import { reactive } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { chooseSelectOption, fieldItems, flush, mountBl01Editor, openEventMenuNamesAndLabels, setInputValue, switchRightTab } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-formula full VamisEditor path', () => {
  it('writes formula value verbatim with undo/redo, switches inputMode to button on canvas and level enum, keeps variables/functions non-stringified', async () => {
    const vamisEnv = reactive({ locale: 'zh-CN', notify: vi.fn() })
    const variables = [{ label: '业务变量甲', value: 'a' }, { label: '变量乙', value: 'b', meta: { group: 0 } }]
    const functions = ['SUM', { name: 'MYFN', label: '我的函数' }]
    const { el, manager } = await mountBl01Editor(
      {
        type: 'form',
        body: [{ type: 'input-formula', name: 'fxE', inputMode: 'input-button', value: 'a + 1', level: 'primary', variables, functions }],
      },
      { vamisEnv },
    )
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    await setInputValue(fieldItems(el, 'value')[0].querySelector('input')!, '  a + 2 * b  ')
    expect(node().value).toBe('  a + 2 * b  ')
    m.undo()
    await flush()
    expect(node().value).toBe('a + 1')
    m.redo()
    await flush()
    expect(node().value).toBe('  a + 2 * b  ')

    await chooseSelectOption(el, 'inputMode', '按钮')
    expect(node().inputMode).toBe('button')
    await flush(4)
    expect(el.querySelector('[data-editor-canvas] .vamis-formula-picker__button')).toBeTruthy()
    m.undo()
    await flush(4)
    expect(node().inputMode).toBe('input-button')
    expect(el.querySelector('[data-editor-canvas] .vamis-formula-picker__action')).toBeTruthy()

    await chooseSelectOption(el, 'level', '链接 link')
    expect(node().level).toBe('link')
    m.undo()
    await flush()
    expect(node().level).toBe('primary')

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="variables"]').length).toBe(1)
    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="functions"]').length).toBe(1)
    expect(cleanNodeSourceValue(node().variables)).toEqual(variables)
    expect(cleanNodeSourceValue(node().functions)).toEqual(functions)

    const beforeLocale = cleanNodeSourceValue(m.schema)
    vamisEnv.locale = 'en-US'
    await flush(8)
    expect(el.textContent).toContain('Input mode & button style')
    expect(cleanNodeSourceValue(m.schema)).toEqual(beforeLocale)

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 90000)
})
