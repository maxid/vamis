// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract } from '@maxid-open/vamis/contracts'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB2 formula A/B and B->A->B fidelity', () => {
  it('introduces condition only in B, edits formula via real input in A and roundtrips complex/unknown/style/onEvent payloads exactly', async () => {
    const lookup = getComponentContract('formula')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.properties?.map((p) => p.name)).toContain('condition')

    const initial: SchemaObject = {
      type: 'formula',
      name: 'outVal',
      id: 'formulaOrig',
      value: 'origVal',
      formula: 'base + 1',
      condition: 'base > 1',
      initSet: false,
      autoSet: false,
      unknownFml: { zero: 0, empty: '', flag: false, nil: null, expr: 'SUM(${a}, 1)' },
      themeCss: { unknownFmlTheme: { color: 'navy' } },
      wrapperCustomStyle: { '.keep-fml': { letterSpacing: '1px' } },
      onEvent: { customEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-FML' }] } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'formula',
      initial,
      skipEvents: true,
      filter: { excludeProps: ['condition'] },
      bEventNames: [],
      bOnlyPropName: 'condition',
      bWrite: { kind: 'input', name: 'condition', value: 'base >= 2 && flag', expectValue: 'base >= 2 && flag' },
      aWrite: { kind: 'input', name: 'formula', value: 'a * 3 + 0.5', expectValue: 'a * 3 + 0.5' },
    })
    expect(res.fullPropNames).toHaveLength(11)
    expect(res.aPropNames).toHaveLength(10)
    expect(res.b1StyleNames).toEqual([])
    expect(res.managerB2.schema.condition).toBe('base > 1')
    expect(res.managerB2.schema.formula).toBe('a * 3 + 0.5')
    expect(res.managerB2.schema.initSet).toBe(false)
    expect(res.managerB2.schema.value).toBe('origVal')
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownFml)).toEqual(initial.unknownFml)
    expect(cleanNodeSourceValue(res.managerB2.schema.themeCss)).toEqual(initial.themeCss)
    expect(cleanNodeSourceValue(res.managerB2.schema.wrapperCustomStyle)).toEqual(initial.wrapperCustomStyle)
    expect(cleanNodeSourceValue(res.managerB2.schema.onEvent)).toEqual(initial.onEvent)
  }, 120000)
})
