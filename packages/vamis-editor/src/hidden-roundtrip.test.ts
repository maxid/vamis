// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { runBf01Roundtrip } from './bf01-roundtrip-harness-fixtures'
import { cleanNodeSourceValue } from './node-source'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () => (await import('./bl01-code-highlight-fixtures')).bl01CodeHighlightMock())

describe('B-FormB1 hidden A/B and B->A->B fidelity', () => {
  it('upgrades auto-collected clearValueOnHidden only in B and preserves typed JSON value/unknown keys through A rename and back to B', async () => {
    const initial: SchemaObject = {
      type: 'hidden',
      name: 'hiddenOrig',
      value: 0,
      unknownHiddenMeta: { flag: false, nil: null, list: [0, 'x'] },
      themeCss: { keepHiddenTheme: { color: 'red' } },
      wrapperCustomStyle: { '.keep-h': { display: 'none' } },
      onEvent: { keepCustomEvt: { actions: [{ actionType: 'toast', msg: 'KEEP-H' }] } },
    }
    const res = await runBf01Roundtrip({
      canonical: 'hidden',
      initial,
      filter: { excludeProps: ['clearValueOnHidden'] },
      bEventNames: [],
      skipEvents: true,
      bOnlyPropName: 'clearValueOnHidden',
      bWrite: { kind: 'switch', name: 'clearValueOnHidden', expectValue: true },
      aWrite: { kind: 'input', name: 'name', value: 'hiddenRenamedByA', expectValue: 'hiddenRenamedByA' },
    })
    expect(res.fullPropNames).toHaveLength(5)
    expect(res.aPropNames).toHaveLength(4)
    expect(res.managerB2.schema.value).toBe(0)

  }, 90000)
})
