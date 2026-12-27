import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import './builtins'

describe('B-Opt1 U4 button-group-select dedicated panel cleanup', () => {
  it('replaces handwritten controls with contract refs and shared options list-items with 0 duplicates/diagnostics', () => {
    registerRenderer({ type: 'button-group-select', name: 'ButtonGroupSelect', component: { name: 'BgsStub' } })
    const lookup = ns.getComponentContract('button-group-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('button-group-select')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('button-group-select', propNames)
    assertOptPanelHealthy('button-group-select', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const btnLevel = collectAll(enBuilt).find((n) => n.__editorContractField === 'btnLevel' && n.type === 'select')
        expect(btnLevel).toBeTruthy()
        expect((btnLevel!.options as Array<{ value: string; label: string }>).some((o) => o.label === 'Primary')).toBe(true)
      },
    })
  })
})
