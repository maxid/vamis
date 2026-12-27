import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import './builtins'

describe('B-Opt1 U2 checkboxes dedicated contract panel', () => {
  it('creates dedicated panel from real fallback, cleans raw fields, no duplicates/diagnostics and contract event source', () => {
    registerRenderer({ type: 'checkboxes', name: 'Checkboxes', component: { name: 'CheckboxesStub' } })
    const lookup = ns.getComponentContract('checkboxes')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('checkboxes')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('checkboxes', propNames)
    assertOptPanelHealthy('checkboxes', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const optType = collectAll(enBuilt).find((n) => n.__editorContractField === 'optionType' && n.type === 'select')
        expect(optType).toBeTruthy()
        expect((optType!.options as Array<{ value: string; label: string }>).map((o) => o.label)).toEqual(['Default checkbox', 'Button style'])
      },
    })
  })
})
