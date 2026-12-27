import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

describe('B-FormB1 hidden minimal contract', () => {
  it('exposes pure canonical contract/locales with Form field-owner subset, empty events/styles and NON_PROPERTY disjointness', () => {
    const lookup = ns.getComponentContract('hidden')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('hidden')
    expect(lookup.contract).toBe(bag.HIDDEN_CONTRACT)
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('hidden')

    const loc = ns.getComponentContractLocales('hidden')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.HIDDEN_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.events).toEqual([])
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(names).toEqual(['name', 'value', 'clearValueOnHidden', 'visible', 'visibleOn'])
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.name.labelKey).toBe('FormItem.property.name')
    expect(byName.visible.labelKey).toBe('FormItem.property.visible')
    expect(byName.visibleOn.labelKey).toBe('FormItem.property.visibleOn')
    expect(byName.clearValueOnHidden.labelKey).toBe('FormItem.property.clearValueOnHidden')
    expect(byName.value.labelKey).toBe('Hidden.property.value')
    expect(byName.value.edit).toBe('custom')
    for (const shellOnly of ['label', 'description', 'placeholder', 'mode', 'horizontal', 'required', 'validations', 'labelWidth']) {
      expect(names).not.toContain(shellOnly)
    }
    const nonProp = bag.HIDDEN_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const k of ['type', 'label', 'description', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(nonProp).toHaveProperty(k)
    }
    expect(loc.locales['zh-CN']['Hidden.property.value']).toBe('默认值')
    expect(loc.locales['en-US']['Hidden.property.value']).toBe('Default value')
  })
})

import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { EditorManager } from './manager'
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

describe('B-FormB1 hidden dedicated panel and empty events', () => {
  it('builds dedicated ref panel via buildPanelBody and Manager with zero diagnostics and zero events everywhere', () => {
    if (!ns.getComponentContract) throw new Error('unreachable')
    registerRenderer({ type: 'hidden', name: 'Hidden', component: { name: 'HiddenPanelStub' } })
    expect(hasDedicatedPanel('hidden')).toBe(true)
    const props = ['name', 'value', 'clearValueOnHidden', 'visible', 'visibleOn']
    const raw = buildPanelBody('hidden', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    for (const name of ['name', 'value', 'visible', 'visibleOn']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)).toHaveLength(1)
    }
    const built = buildPanelBody('hidden')!
    const builtNodes = collectNodes(built)
    for (const name of props) {
      expect(builtNodes.filter((n) => n.__editorContractField === name), `built ${name}`).toHaveLength(1)
    }
    expect(builtNodes.some((n) => n.name === 'label')).toBe(false)
    expect(builtNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'hidden', name: 'hid1', value: 0 })
    manager.buildPanels()
    manager.getPluginProperties('hidden')
    manager.getPluginStyles('hidden')
    manager.getPluginEvents('hidden')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of props) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('hidden')).toEqual([])

    expect(resolveEditorEvents({ type: 'hidden', includeGeneric: true }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'hidden', includeGeneric: true }).events).toEqual([])
    expect(eventsForType('hidden')).toEqual([])
    expect(resolveEditorEvents({ type: 'hidden', getHostEvents: () => [] }).events).toEqual([])
    expect(resolveEditorEvents({ type: 'hidden', getHostEvents: () => [{ eventName: 'hostEvt', eventLabel: 'Host' }] }).events?.map((e) => e.eventName)).toEqual(['hostEvt'])
  })
})
