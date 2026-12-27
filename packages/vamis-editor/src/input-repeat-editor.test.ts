// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { fieldItems, flush, mountBl01Editor, openEventMenuNamesAndLabels, setInputValue, switchRightTab } from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-repeat real VamisEditor writeback', () => {
  it('writes options string to update canvas select options, keeps explicit empty string on clear, and shows 4 contract events in menu', async () => {
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [{ type: 'input-repeat', name: 'freq', value: 'daily:2', options: 'daily,weekly' }],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const canvasOptions = () => Array.from(el.querySelectorAll<HTMLOptionElement>('[data-editor-canvas] .vamis-repeat__select option')).map((o) => o.value)
    expect(canvasOptions()).toEqual(['', 'daily', 'weekly'])

    const optInput = () => fieldItems(el, 'options')[0].querySelector('input')!
    await setInputValue(optInput(), 'hourly,monthly')
    expect(node().options).toBe('hourly,monthly')
    expect(canvasOptions()).toEqual(['', 'hourly', 'monthly'])
    m.undo()
    await flush()
    expect(node().options).toBe('daily,weekly')
    expect(canvasOptions()).toEqual(['', 'daily', 'weekly'])

    await setInputValue(optInput(), '')
    expect(node().options).toBe('')
    expect(canvasOptions()).toEqual([''])
    m.undo()
    await flush()
    expect(node().options).toBe('daily,weekly')

    await switchRightTab(el, 'events')
    const menu = await openEventMenuNamesAndLabels(el)
    expect(menu.map((x) => x.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getPluginEvents('input-repeat')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
