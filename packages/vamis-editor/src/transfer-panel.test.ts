import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt3 U1 transfer dedicated contract panel', () => {
  it('replaces handwritten transfer builder with contract refs and keeps options list-items-editor', () => {
    registerRenderer({ type: 'transfer', name: 'Transfer', component: { name: 'TransferStub' } })
    const lookup = ns.getComponentContract('transfer')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('transfer')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('transfer', propNames)
    assertOptPanelHealthy('transfer', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'resultListModeFollowSelect')
        expect(node?.label).toBe('Result pane mode follows select mode')
      },
    })
    expect(resolveEditorEvents({ type: 'transfer', includeGeneric: false }).source).toBe('contract')
  })
})
