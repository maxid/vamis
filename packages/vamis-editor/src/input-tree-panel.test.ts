import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt2 U3 input-tree dedicated contract panel', () => {
  it('replaces handwritten builder with full tree contract panel and 0 diagnostics', () => {
    registerRenderer({ type: 'input-tree', name: 'InputTree', component: { name: 'InputTreeStub' } })
    const lookup = ns.getComponentContract('input-tree')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('input-tree')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('input-tree', propNames)
    assertOptPanelHealthy('input-tree', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'enableNodePath')
        expect(node?.label).toBe('Enable node path value')
      },
    })
    expect(resolveEditorEvents({ type: 'input-tree', includeGeneric: false }).source).toBe('contract')
  })
})
