import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt2 U2 input-city dedicated contract panel', () => {
  it('replaces handwritten builder with dedicated contract panel and 0 diagnostics', () => {
    registerRenderer({ type: 'input-city', name: 'InputCity', component: { name: 'InputCityStub' } })
    const lookup = ns.getComponentContract('input-city')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('input-city')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('input-city', propNames)
    assertOptPanelHealthy('input-city', {
      expectedProps: propNames,
      expectedEvents: evNames,
      listFields: [],
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'allowStreet')
        expect(node?.label).toBe('Allow street input')
      },
    })
    expect(resolveEditorEvents({ type: 'input-city', includeGeneric: false }).source).toBe('contract')
  })
})
