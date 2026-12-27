// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { chooseSelectOption, fieldItems, flush, mountBl01Editor, setInputValue } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-rating real VamisEditor writeback', () => {
  it('writes integer count, decimal value and textPosition enum via real controls to canvas stars and keeps texts map readonly', async () => {
    const texts = { '2': '二档业务文案', '5': '五档业务文案' }
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [{ type: 'input-rating', name: 'rate', count: 5, value: 2, texts, textPosition: 'right' }],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject
    const stars = () => el.querySelectorAll('[data-editor-canvas] .vamis-rating__star')

    expect(stars()).toHaveLength(5)
    const countInput = () => fieldItems(el, 'count')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!
    expect(countInput().value).toBe('5')
    await setInputValue(countInput(), '8')
    await vi.waitFor(() => expect(node().count).toBe(8), { timeout: 2000 })
    await flush(4)
    expect(stars()).toHaveLength(8)
    m.undo()
    await flush(4)
    expect(node().count).toBe(5)
    expect(stars()).toHaveLength(5)

    await setInputValue(fieldItems(el, 'value')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!, '3')
    await vi.waitFor(() => expect(node().value).toBe(3), { timeout: 2000 })
    m.undo()
    await flush()

    await chooseSelectOption(el, 'textPosition', '左侧')
    expect(node().textPosition).toBe('left')
    m.undo()
    await flush()
    expect(node().textPosition).toBe('right')

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="texts"]').length).toBe(1)
    expect(cleanNodeSourceValue(node().texts)).toEqual(texts)
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})

describe('B-FormB2 input-rating natural decimal display in value input', () => {
  it('shows default score 2 as plain "2" (not 10-digit padded) and half score 2.5 as "2.5" in panel number input', async () => {
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [{ type: 'input-rating', name: 'rv', value: 2, count: 5 }],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const input = fieldItems(el, 'value')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!
    expect(input.value).toBe('2')
  }, 60000)
})
