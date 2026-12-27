// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { fieldItems, flush, mountBl01Editor, setInputValue } from './bl01-test-harness-fixtures'
import * as ns from '@maxid-open/vamis/contracts'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 integer-only auto fields display plain integers via editorPrecision hint', () => {
  it('declares editorPrecision:0 on integer props and renders panel number inputs without 10-digit decimal padding while keeping numeric values', async () => {
    for (const [type, field] of [['uuid', 'length'], ['textarea', 'minRows'], ['textarea', 'maxRows'], ['textarea', 'maxLength'], ['textarea', 'minLength']] as const) {
      const lookup = ns.getComponentContract(type)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') return
      const prop = lookup.contract.properties?.find((p) => p.name === field) as (Record<string, unknown> | undefined)
      expect(prop?.edit, `${type}.${field} stays auto`).toBe('auto')
      expect(prop?.editorPrecision, `${type}.${field} editorPrecision`).toBe(0)
    }

    const { el, manager } = await mountBl01Editor({
      type: 'form',
      body: [
        { type: 'uuid', name: 'u1', length: 10 },
        { type: 'textarea', name: 'ta1', minRows: 4, maxRows: 9, maxLength: 20, minLength: 0 },
      ],
    })
    const m = manager()
    m.setActiveId(String((m.schema.body as SchemaObject[])[0].$$id || ''))
    await flush()
    const lenInput = fieldItems(el, 'length')[0].querySelector<HTMLInputElement>('input:not(.vamis-switch__input)')!
    expect(lenInput.value).toBe('10')

    m.setActiveId(String((m.schema.body as SchemaObject[])[1].$$id || ''))
    await flush()
    for (const [name, expectedText] of [['minRows', '4'], ['maxRows', '9'], ['maxLength', '20'], ['minLength', '0']] as const) {
      const inp = fieldItems(el, name)[0].querySelector<HTMLInputElement>('input:not(.vamis-switch__input)')!
      expect(inp.value, `${name} display`).toBe(expectedText)
    }

    await setInputValue(fieldItems(el, 'minLength')[0].querySelector('input')!, '6')
    const taSchema = (m.schema.body as SchemaObject[])[1] as SchemaObject
    expect(taSchema.minLength).toBe(6)
    expect(typeof taSchema.minLength).toBe('number')
    m.undo()
    await flush()
    expect(((m.schema.body as SchemaObject[])[1] as SchemaObject).minLength).toBe(0)
  }, 60000)
})
