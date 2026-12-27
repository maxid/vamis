import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

describe('B-FormB1 uuid minimal contract', () => {
  it('exposes pure canonical contract/locales with field-owner name/length/state subset, empty events/styles', () => {
    const lookup = ns.getComponentContract('uuid')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('uuid')
    expect(lookup.contract).toBe(bag.UUID_CONTRACT)
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('uuid')
    const loc = ns.getComponentContractLocales('uuid')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.UUID_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.events).toEqual([])
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(names).toEqual(['name', 'length', 'visible', 'visibleOn'])
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.name.labelKey).toBe('FormItem.property.name')
    expect(byName.visible.labelKey).toBe('FormItem.property.visible')
    expect(byName.visibleOn.labelKey).toBe('FormItem.property.visibleOn')
    expect(byName.length.labelKey).toBe('Uuid.property.length')
    expect(byName.length.valueType).toBe('number')
    expect(byName.length.edit).toBe('auto')
    expect(byName.length.defaultValue).toBeUndefined()
    for (const shellOnly of ['label', 'description', 'placeholder', 'mode', 'horizontal', 'required', 'readOnly', 'disabled', 'value']) {
      expect(names).not.toContain(shellOnly)
    }
    const nonProp = bag.UUID_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const k of ['type', 'value', 'label', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(nonProp).toHaveProperty(k)
    }
    expect(loc.locales['zh-CN']['Uuid.property.length']).toBeTruthy()
  })
})

import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

function collectUuidNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectUuidNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectUuidNodes(tab?.body, out)
  }
  return out
}

describe('B-FormB1 uuid converged contract panel', () => {
  it('converges buildUuidPanel to contract refs with no hand-written fields and zero events on Manager/menu', () => {
    registerRenderer({ type: 'uuid', name: 'UUID', component: { name: 'UuidPanelStub' } })
    expect(hasDedicatedPanel('uuid')).toBe(true)
    const props = ['name', 'length', 'visible', 'visibleOn']
    const raw = buildPanelBody('uuid', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectUuidNodes(raw)
    for (const name of ['name', 'visible', 'visibleOn']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)).toHaveLength(1)
    }
    const built = buildPanelBody('uuid')!
    const builtNodes = collectUuidNodes(built)
    for (const name of props) {
      expect(builtNodes.filter((n) => n.__editorContractField === name), `built ${name}`).toHaveLength(1)
    }
    const propsTab = (built[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const handwrittenPropFields = collectUuidNodes(propsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && !n.__editorContractField && n.type !== 'contract-property',
    )
    expect(handwrittenPropFields).toEqual([])
    expect(builtNodes.some((n) => n.name === 'label' || n.name === 'disabled')).toBe(false)
    expect(builtNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'uuid', name: 'u1', length: 8 })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectUuidNodes(mBody)
    for (const name of props) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('uuid')).toEqual([])
    expect(resolveEditorEvents({ type: 'uuid', includeGeneric: true }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'uuid', includeGeneric: true }).events).toEqual([])
    expect(eventsForType('uuid')).toEqual([])

    for (const keys of [legacyFieldsForPanel('uuid')?.map((f) => f.key) || [], (typeProps.uuid || []).map((f) => f.key), fieldsForType('uuid').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
