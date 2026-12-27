import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt2 U6 chained-select dedicated contract panel', () => {
  it('creates new dedicated contract panel with 0 duplicates/diagnostics', () => {
    registerRenderer({ type: 'chained-select', name: 'ChainedSelect', component: { name: 'ChainedSelectStub' } })
    const lookup = ns.getComponentContract('chained-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('chained-select')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('chained-select', propNames)
    assertOptPanelHealthy('chained-select', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'searchPlaceholder')
        expect(node?.label).toBe('Search placeholder')
      },
    })
    expect(resolveEditorEvents({ type: 'chained-select', includeGeneric: false }).source).toBe('contract')
    expect(buildPanelBody('chained-select')).toBeTruthy()
  })
})
