import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt3 U4 tabs-transfer-picker dedicated contract panel', () => {
  it('creates new dedicated contract panel with 0 duplicates/diagnostics and options list-items-editor', () => {
    registerRenderer({ type: 'tabs-transfer-picker', name: 'TabsTransferPicker', component: { name: 'TabsTransferPickerStub' } })
    const lookup = ns.getComponentContract('tabs-transfer-picker')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('tabs-transfer-picker')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('tabs-transfer-picker', propNames)
    assertOptPanelHealthy('tabs-transfer-picker', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'pickerSize')
        expect(node?.label).toBe('Dialog size')
      },
    })
    expect(resolveEditorEvents({ type: 'tabs-transfer-picker', includeGeneric: false }).source).toBe('contract')
    expect(buildPanelBody('tabs-transfer-picker')).toBeTruthy()
  })
})
