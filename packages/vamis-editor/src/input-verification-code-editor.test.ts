// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { clickSwitch, fieldItems, flush, mountBl01Editor, openEventMenuNamesAndLabels, setInputValue, switchRightTab } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-verification-code real VamisEditor writeback', () => {
  it('edits length integer and masked to update canvas slot count/type and value string with leading 0, plus 5 contract events in menu', async () => {
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [{ type: 'input-verification-code', name: 'vc', length: 4, value: '01', masked: false }],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const inputs = () => Array.from(el.querySelectorAll<HTMLInputElement>('[data-editor-canvas] .vamis-verification-code input'))

    expect(inputs()).toHaveLength(4)
    await setInputValue(fieldItems(el, 'length')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!, '6')
    await vi.waitFor(() => expect(node().length).toBe(6), { timeout: 2000 })
    expect(inputs()).toHaveLength(6)
    m.undo()
    await flush()
    expect(node().length).toBe(4)
    expect(inputs()).toHaveLength(4)

    await setInputValue(fieldItems(el, 'value')[0].querySelector<HTMLInputElement>('input')!, '0078')
    expect(node().value).toBe('0078')
    expect(inputs().map((i) => i.value)).toEqual(['0', '1', '', ''])
    m.undo()
    await flush()
    expect(node().value).toBe('01')

    await clickSwitch(el, 'masked')
    expect(node().masked).toBe(true)
    expect(inputs()[0].type).toBe('password')
    m.undo()
    await flush()
    expect(node().masked).toBe(false)

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['change', 'finish', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
