import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import './builtins'

describe('B-Opt1 U6 chart-radios dedicated contract panel', () => {
  it('replaces real scalar fallback with full dedicated contract panel and 0 duplicates/diagnostics', () => {
    registerRenderer({ type: 'chart-radios', name: 'ChartRadios', component: { name: 'ChartRadiosStub' } })
    const lookup = ns.getComponentContract('chart-radios')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('chart-radios')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('chart-radios', propNames)
    assertOptPanelHealthy('chart-radios', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'chartValueField')
        expect(node?.label).toBe('Chart value field')
      },
    })
  })
})
