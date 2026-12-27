import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import './builtins'

describe('B-Opt1 U7 input-tag dedicated contract panel', () => {
  it('replaces className fallback with full dedicated contract panel and 0 duplicates/diagnostics', () => {
    registerRenderer({ type: 'input-tag', name: 'InputTag', component: { name: 'InputTagStub' } })
    const lookup = ns.getComponentContract('input-tag')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('input-tag')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('input-tag', propNames)
    assertOptPanelHealthy('input-tag', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'optionsTip')
        expect(node?.label).toBe('Static suggestion tip (false hides)')
      },
    })
  })
})
