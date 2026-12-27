import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt2 U4 tree-select dedicated contract panel', () => {
  it('replaces handwritten builder with full tree-select contract panel and 0 diagnostics', () => {
    registerRenderer({ type: 'tree-select', name: 'TreeSelect', component: { name: 'TreeSelectStub' } })
    const lookup = ns.getComponentContract('tree-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('tree-select')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('tree-select', propNames)
    assertOptPanelHealthy('tree-select', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'optionsPlaceholder')
        expect(node?.label).toBe('Empty tree placeholder')
      },
    })
    expect(resolveEditorEvents({ type: 'tree-select', includeGeneric: false }).source).toBe('contract')
  })
})
