import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import './builtins'

describe('B-Opt1 U8 matrix-checkboxes dedicated contract panel', () => {
  it('creates dedicated panel with rows/columns list-items editors, source api-config and 0 duplicates/diagnostics', () => {
    registerRenderer({ type: 'matrix-checkboxes', name: 'MatrixCheckboxes', component: { name: 'MatrixStub' } })
    const lookup = ns.getComponentContract('matrix-checkboxes')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('matrix-checkboxes')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('matrix-checkboxes', propNames)
    assertOptPanelHealthy('matrix-checkboxes', {
      expectedProps: propNames,
      expectedEvents: evNames,
      listFields: [
        { name: 'columns', labelKey: 'MatrixCheckboxes.property.columns' },
        { name: 'rows', labelKey: 'MatrixCheckboxes.property.rows' },
      ],
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'singleSelectMode' && n.type === 'select')
        expect(node).toBeTruthy()
        expect((node!.options as Array<{ value: string; label: string }>).map((o) => o.value)).toEqual(['cell', 'row', 'column'])
        const lists = collectAll(enBuilt).filter((n) => n.type === 'list-items-editor')
        expect(lists.map((n) => n.name)).toEqual(['columns', 'rows'])
      },
    })
  })
})
