// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { clickSwitch, fieldItems, flush, mountBl01Editor, setInputValue } from './bl01-test-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 input-group real VamisEditor writeback', () => {
  it('writes label and disabled=false via real controls with undo/redo and keeps body schema array readonly/non-stringified', async () => {
    const body = [{ type: 'input-text', name: 'c1', placeholder: '业务占位' }]
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [{ type: 'input-group', name: 'grp', label: '旧标签', body, disabled: true, validationConfig: { errorMode: 'full' } }],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const node = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    await setInputValue(fieldItems(el, 'label')[0].querySelector('input')!, '新组合标签')
    expect(node().label).toBe('新组合标签')
    m.undo()
    await flush()
    expect(node().label).toBe('旧标签')
    m.redo()
    await flush()
    expect(node().label).toBe('新组合标签')

    await clickSwitch(el, 'disabled')
    expect(node().disabled).toBe(false)
    m.undo()
    await flush()
    expect(node().disabled).toBe(true)

    expect(el.querySelectorAll('[data-contract-readonly][data-field-name="body"]').length).toBe(1)
    expect(cleanNodeSourceValue(node().body)).toEqual(body)
    expect(cleanNodeSourceValue(node().validationConfig)).toEqual({ errorMode: 'full' })
    expect(m.getPropertyContractDiagnostics()).toEqual([])
    expect(m.getStyleContractDiagnostics()).toEqual([])
    expect(m.getEventContractDiagnostics()).toEqual([])
  }, 60000)
})
