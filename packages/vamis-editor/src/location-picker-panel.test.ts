import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt2 U7 location-picker dedicated contract panel', () => {
  it('creates new dedicated contract panel with 0 duplicates/diagnostics', () => {
    registerRenderer({ type: 'location-picker', name: 'LocationPicker', component: { name: 'LocationPickerStub' } })
    const lookup = ns.getComponentContract('location-picker')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('location-picker')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('location-picker', propNames)
    assertOptPanelHealthy('location-picker', {
      expectedProps: propNames,
      expectedEvents: evNames,
      listFields: [],
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'getLocationPlaceholder')
        expect(node?.label).toBe('Get-location placeholder text')
      },
    })
    expect(resolveEditorEvents({ type: 'location-picker', includeGeneric: false }).source).toBe('contract')
  })
})
