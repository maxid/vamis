// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { clickSwitch, fieldItems, flush, mountBl01Editor, setInputValue } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-array real VamisEditor writeback', () => {
  it('edits minLength number with integer display and clear-to-delete, toggles addable false->true and keeps items schema/value array non-stringified', async () => {
    const itemsSchema = { type: 'input-text', placeholder: '业务占位', validations: { isRequired: true } }
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [
        {
          type: 'input-array',
          name: 'arr',
          value: ['a', ''],
          items: itemsSchema,
          minLength: 0,
          maxLength: 5,
          addable: false,
        },
      ],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    const minNative = () => fieldItems(el, 'minLength')[0].querySelector<HTMLInputElement>('input.vamis-number__native')!
    expect(minNative().value).toBe('0')
    await setInputValue(minNative(), '3')
    await vi.waitFor(() => expect(node().minLength).toBe(3), { timeout: 2000 })
    expect(typeof node().minLength).toBe('number')
    m.undo()
    await flush()
    expect(node().minLength).toBe(0)

    await setInputValue(minNative(), '')
    expect('minLength' in node()).toBe(false)
    m.undo()
    await flush()
    expect(node().minLength).toBe(0)

    await clickSwitch(el, 'addable')
    expect(node().addable).toBe(true)
    m.undo()
    await flush()
    expect(node().addable).toBe(false)

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="items"]').length).toBe(1)
    expect(cleanNodeSourceValue(node().items)).toEqual(itemsSchema)
    expect(cleanNodeSourceValue(node().value)).toEqual(['a', ''])
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
