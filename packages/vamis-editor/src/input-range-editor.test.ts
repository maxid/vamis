// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { fieldItems, flush, mountBl01Editor, setInputValue, switchRightTab, openEventMenuNamesAndLabels } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-range real VamisEditor writeback', () => {
  it('writes min via numeric text pipe including explicit 0 and clear-delete, edits value to update canvas handle and shows 6 events', async () => {
    const marks = { '0': '零刻度', '50%': '半刻度' }
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [{ type: 'input-range', name: 'rg', value: 20, min: 10, max: 100, showInput: true, marks }],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    const minInput = () => fieldItems(el, 'min')[0].querySelector<HTMLInputElement>('input')!
    await setInputValue(minInput(), '0')
    expect(node().min).toBe(0)
    expect(typeof node().min).toBe('number')
    m.undo()
    await flush()
    expect(node().min).toBe(10)

    await setInputValue(minInput(), '')
    expect('min' in node()).toBe(false)
    m.undo()
    await flush()
    expect(node().min).toBe(10)

    const valInput = fieldItems(el, 'value')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!
    await setInputValue(valInput, '0')
    await vi.waitFor(() => expect(node().value).toBe(0), { timeout: 2000 })
    m.undo()
    await flush()
    expect(node().value).toBe(20)

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="marks"]').length).toBe(1)
    expect(cleanNodeSourceValue(node().marks)).toEqual(marks)
    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
