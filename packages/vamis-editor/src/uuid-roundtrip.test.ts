// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 uuid A/B and B->A->B fidelity', () => {
  it('upgrades auto-collected length only in B and preserves unknown fields/themeCss/wrapperCustomStyle/onEvent through A rename', async () => {
    const initial: SchemaObject = {
      type: 'uuid',
      name: 'uuidOrig',
      length: 8,
      unknownUuidField: { arr: [0, false], empty: '' },
      themeCss: { unknownUuidTheme: { fontSize: '12px' } },
      wrapperCustomStyle: { '.keep-u': { color: 'blue' } },
      onEvent: { customUuidEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-U' }] } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'uuid',
      initial,
      filter: { excludeProps: ['length'] },
      bEventNames: [],
      skipEvents: true,
      bOnlyPropName: 'length',
      bWrite: { kind: 'input', name: 'length', value: '16', expectValue: 16 },
      aWrite: { kind: 'input', name: 'name', value: 'uuidRenamedByA', expectValue: 'uuidRenamedByA' },
    })
    expect(res.fullPropNames).toHaveLength(4)
    expect(res.aPropNames).toHaveLength(3)
    expect(res.managerB2.schema.length).toBe(8)
    expect(cleanNodeSourceValue(res.managerB2.schema.unknownUuidField)).toEqual({ arr: [0, false], empty: '' })
  }, 90000)
})
