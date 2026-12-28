import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { resolveEditorEvents } from './event-actions'
import { LAYOUT_TYPES, assertOptPanelHealthy, collectAll, propertiesTab } from './b-opt1-panel-test-fixtures'
import './builtins'

describe('B-Opt1 U1 select dedicated panel and event resolution', () => {
  it('replaces handwritten select panel with contract refs, zero duplicates/diagnostics on both paths, contract events for select and multi-select', () => {
    registerRenderer({ type: 'select', name: 'Select', component: { name: 'SelectStub' } })
    registerRenderer({ type: 'multi-select', name: 'MultiSelect', component: { name: 'MultiSelectStub' } })
    const contract = ns.getComponentContract('select')
    expect(contract.status).toBe('found')
    if (contract.status !== 'found') return
    const propNames = contract.contract.properties!.map((p) => p.name)
    const evNames = contract.contract.events!.map((e) => e.eventName)

    expect(hasDedicatedPanel('select')).toBe(true)
    expect(hasDedicatedPanel('multi-select')).toBe(true)

    for (const type of ['select', 'multi-select']) {
      const raw = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!
      const rawProps = propertiesTab(raw)
      const rawNodes = collectAll(rawProps.body)
      const refs = rawNodes.filter((n) => n.type === 'contract-property').map((n) => String(n.name))
      expect(new Set(refs).size).toBe(refs.length)
      for (const r of refs) expect(propNames).toContain(r)
      const handwritten = rawNodes.filter(
        (n) =>
          typeof n.name === 'string' &&
          n.name.length > 0 &&
          !LAYOUT_TYPES.has(String(n.type || '')) &&
          n.type !== 'contract-property' &&
          n.panelCustomControl !== true,
      )
      expect(handwritten.map((n) => `${String(n.type)}:${String(n.name)}`)).toEqual([])
      const themeCssFields = collectAll(raw).filter((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.'))
      expect(themeCssFields).toEqual([])
      assertOptPanelHealthy(type, { expectedProps: propNames, expectedEvents: evNames, checkBuiltLabels: (enBuilt) => {
        const selModeEn = collectAll(enBuilt).find((n) => n.__editorContractField === 'selectMode' && n.type === 'select')
        expect(selModeEn).toBeTruthy()
        expect((selModeEn!.options as SchemaObject[]).find((o) => o.value === 'group')?.label).toBe('Group')
      } })
    }

    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'crud', includeGeneric: true }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'tree-select', includeGeneric: true }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'cascader-select', includeGeneric: true }).source).toBe('generic')
  })
})
