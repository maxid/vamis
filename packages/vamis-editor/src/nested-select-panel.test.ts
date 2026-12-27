import { describe, expect, it } from 'vitest'
import { registerRenderer } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { assertOptPanelHealthy, assertRawClean, collectAll } from './b-opt1-panel-test-fixtures'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-Opt2 U5 nested-select dedicated contract panel & cascader-select boundary', () => {
  it('replaces handwritten builder with contract panel and keeps cascader-select generic/absent', () => {
    registerRenderer({ type: 'nested-select', name: 'NestedSelect', component: { name: 'NestedSelectStub' } })
    const lookup = ns.getComponentContract('nested-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(hasDedicatedPanel('nested-select')).toBe(true)
    const propNames = lookup.contract.properties!.map((p) => p.name)
    const evNames = lookup.contract.events!.map((e) => e.eventName)
    assertRawClean('nested-select', propNames)
    assertOptPanelHealthy('nested-select', {
      expectedProps: propNames,
      expectedEvents: evNames,
      checkBuiltLabels: (enBuilt) => {
        const node = collectAll(enBuilt).find((n) => n.__editorContractField === 'checkAllLabel')
        expect(node?.label).toBe('Check all label')
      },
    })

    expect(hasDedicatedPanel('cascader-select')).toBe(false)
    expect(buildPanelBody('cascader-select')).toBeUndefined()
    expect(resolveEditorEvents({ type: 'cascader-select', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'cascader-select', includeGeneric: false }).source).toBe('none')
    expect(eventsForType('cascader-select').map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(ns.getComponentContract('cascader-select').status).toBe('absent')
  })
})
