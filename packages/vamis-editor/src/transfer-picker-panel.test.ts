import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt3 U2 transfer-picker dedicated contract panel', () => {
  it('creates new dedicated contract panel with 0 duplicates/diagnostics and keeps options list-items-editor', () => {
    registerRenderer({ type: 'transfer-picker', name: 'TransferPicker', component: { name: 'TransferPickerStub' } })
    const lookup = ns.getComponentContract('transfer-picker')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('transfer-picker')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('transfer-picker', propNames)
    assertOptPanelHealthy('transfer-picker', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'borderMode')
        expect(node?.label).toBe('Border mode')
      },
    })
    expect(resolveEditorEvents({ type: 'transfer-picker', includeGeneric: false }).source).toBe('contract')
    expect(buildPanelBody('transfer-picker')).toBeTruthy()
  })
})
