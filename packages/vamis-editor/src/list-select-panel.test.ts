import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import './builtins'

describe('B-Opt1 U5 list-select dedicated panel cleanup', () => {
  it('replaces handwritten list-select controls with contract refs and options list-items with 0 diagnostics', () => {
    registerRenderer({ type: 'list-select', name: 'ListSelect', component: { name: 'ListSelectStub' } })
    const lookup = ns.getComponentContract('list-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('list-select')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('list-select', propNames)
    assertOptPanelHealthy('list-select', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'submitOnDBClick')
        expect(node?.label).toBe('Submit on double click')
      },
    })
  })
})
