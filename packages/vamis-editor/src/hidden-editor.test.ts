// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import {
  fieldItems,
  flush,
  mountBl01Editor,
  setTextareaValue,
} from './bl01-test-harness-fixtures'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 hidden real VamisEditor minimal panel and JSON value writeback', () => {
  it('edits typed value through single JSON control with type preservation and undo/redo while omitting FormItem shell fields', async () => {
    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [{ type: 'hidden', name: 'token', value: 0 }],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const pSchema = () => (m.schema.body as SchemaObject[])[0] as SchemaObject

    expect(fieldItems(el, 'value')).toHaveLength(1)
    expect(fieldItems(el, 'label')).toHaveLength(0)
    expect(fieldItems(el, 'description')).toHaveLength(0)
    expect(fieldItems(el, 'mode')).toHaveLength(0)
    expect(m.getPluginEvents('hidden')).toEqual([])

    const ta = fieldItems(el, 'value')[0].querySelector<HTMLTextAreaElement>('textarea')!
    expect(ta.value).toBe('0')

    await setTextareaValue(ta, '{"nested":[1,"2",false,null]}')
    expect(pSchema().value).toEqual({ nested: [1, '2', false, null] })
    expect(typeof pSchema().value).toBe('object')
    m.undo()
    await flush()
    expect(pSchema().value).toBe(0)
    m.redo()
    await flush()
    expect(pSchema().value).toEqual({ nested: [1, '2', false, null] })

    const ta2 = fieldItems(el, 'value')[0].querySelector<HTMLTextAreaElement>('textarea')!
    await setTextareaValue(ta2, '"Y"')
    expect(pSchema().value).toBe('Y')
    await setTextareaValue(fieldItems(el, 'value')[0].querySelector<HTMLTextAreaElement>('textarea')!, 'false')
    expect(pSchema().value).toBe(false)
    m.undo()
    await flush()
    expect(pSchema().value).toBe('Y')
    expect(manager().getPropertyContractDiagnostics()).toEqual([])
  }, 60000)
})
