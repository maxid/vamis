import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

function collectNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectNodes(tab?.body, out)
  }
  return out
}

const bag = ns as unknown as Record<string, any>

describe('B-FormB2 input-group pure contract', () => {
  it('exposes pure canonical contract/locales with G4 shell minus placeholder, body/controls/validationConfig custom props, host mouse only and empty styles', () => {
    const lookup = ns.getComponentContract('input-group')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-group')
    expect(lookup.contract).toBe(bag.INPUT_GROUP_CONTRACT)
    expect(lookup.contract.type).toBe('input-group')

    const loc = ns.getComponentContractLocales('input-group')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_GROUP_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(38)
    expect(names).not.toContain('placeholder')
    expect(names).not.toContain('value')
    for (const own of ['body', 'controls', 'validationConfig']) {
      const p = props.find((item) => item.name === own)!
      expect(p.labelKey).toBe(`InputGroup.property.${own}`)
      expect(p.edit).toBe('custom')
    }
    expect(props.find((p) => p.name === 'name')!.labelKey).toBe('FormItem.property.name')
    expect(props.find((p) => p.name === 'label')!.labelKey).toBe('FormItem.property.label')

    const nonProp = bag.INPUT_GROUP_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'placeholder', 'value', 'errorMode', 'delimiter', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(nonProp).toHaveProperty(key)
    }
  })
})

describe('B-FormB2 input-group dedicated contract panel', () => {
  it('builds dedicated ref/autoCollect panel with readonly complex fields and zero handwritten fields/diagnostics on both paths', () => {
    registerRenderer({ type: 'input-group', name: 'InputGroup', component: { name: 'InputGroupPanelStub' } })
    expect(hasDedicatedPanel('input-group')).toBe(true)
    const lookup = ns.getComponentContract('input-group')
    if (lookup.status !== 'found') return
    const propNames = lookup.contract.properties!.map((p) => p.name)

    const raw = buildPanelBody('input-group', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'validationConfig')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'body')).toHaveLength(0)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'controls')).toHaveLength(0)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const rawHandwritten = collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property' && n.panelCustomControl !== true,
    )
    expect(rawHandwritten).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('input-group')!)
    for (const name of propNames) expect(builtNodes.filter((n) => n.__editorContractField === name), name).toHaveLength(1)
    for (const complex of ['body', 'controls', 'validationConfig']) {
      expect(builtNodes.find((n) => n.__editorContractField === complex)?.type, complex).toBe('contract-property-readonly')
    }

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-group', name: 'g1', body: [{ type: 'input-text', name: 'c1' }] })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of propNames) expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    expect(manager.getPluginProperties('input-group')).toHaveLength(38)
    expect(manager.getPluginEvents('input-group')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(manager.getPluginStyles('input-group')).toEqual([])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'input-group', includeGeneric: true }).source).toBe('contract')
    expect(eventsForType('input-group').map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])

    for (const keys of [(legacyFieldsForPanel('input-group') || []).map((f) => f.key), (typeProps['input-group'] || []).map((f) => f.key), fieldsForType('input-group').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
