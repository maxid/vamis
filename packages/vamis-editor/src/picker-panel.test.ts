import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt2 U1 picker dedicated contract panel', () => {
  it('provides dedicated picker contract panel with 0 duplicates/diagnostics', () => {
    registerRenderer({ type: 'picker', name: 'Picker', component: { name: 'PickerStub' } })
    const lookup = ns.getComponentContract('picker')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('picker')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('picker', propNames)
    assertOptPanelHealthy('picker', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'modalTitle')
        expect(node?.label).toBe('Modal title')
      },
    })
    expect(resolveEditorEvents({ type: 'picker', includeGeneric: false }).source).toBe('contract')
  })
})
