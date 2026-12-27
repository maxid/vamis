import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const OWN_SWITCH = [
  'option',
  'optionAtLeft',
  'onText',
  'offText',
  'trueValue',
  'falseValue',
  'value',
  'resetValue',
  'size',
  'readOnly',
  'readOnlyOn',
  'loading',
  'loadingOn',
]

describe('B-FormB1 switch contract', () => {
  it('exposes pure canonical contract/locales with 34 G4 FormItem props (minus placeholder/size) and 13 own props without size overlap', () => {
    const lookup = ns.getComponentContract('switch')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('switch')
    expect(lookup.contract).toBe(bag.SWITCH_CONTRACT)
    expect(lookup.contract.type).toBe('switch')
    const loc = ns.getComponentContractLocales('switch')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.SWITCH_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(47)
    for (const own of OWN_SWITCH) expect(names).toContain(own)
    expect(names).not.toContain('placeholder')
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(names.filter((n) => n === 'size')).toHaveLength(1)
    expect(byName.size.labelKey).toBe('Switch.property.size')
    expect(byName.size.options?.map((o) => o.value)).toEqual(['md', 'sm'])
    expect(byName.name.labelKey).toBe('FormItem.property.name')
    expect(byName.label.labelKey).toBe('FormItem.property.label')
    for (const own of OWN_SWITCH) expect(byName[own].labelKey.startsWith('Switch.property.')).toBe(true)
    expect(byName.onText.edit).toBe('auto')
    expect(byName.offText.edit).toBe('auto')
    expect(byName.trueValue.edit).toBe('custom')
    expect(byName.trueValue.accepts).toBeUndefined()
    expect(byName.loading.valueType).toBe('boolean')
    expect(byName.loading.defaultValue).toBeUndefined()

    const nonProp = bag.SWITCH_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const k of ['type', 'placeholder', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'className', 'style']) {
      expect(nonProp).toHaveProperty(k)
    }
  })
})

import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import './builtins'

describe('B-FormB1 switch events and panel cleanup', () => {
  it('declares change with value payload and no context schema plus 3 host mouse events from contract source', () => {
    registerRenderer({ type: 'switch', name: 'Switch', component: { name: 'SwitchEventStub' } })
    const lookup = ns.getComponentContract('switch')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const change = lookup.contract.events![0]
    const changeProps = (change.dataSchema?.[0] as { properties?: Record<string, any> })?.properties || {}
    expect(changeProps.data?.properties?.value).toBeTruthy()
    expect(changeProps.context).toBeUndefined()
    const loc = ns.getComponentContractLocales('switch')
    if (loc.status === 'found') expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    const resolved = resolveEditorEvents({ type: 'switch', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('switch').map((e) => e.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const m = new EditorManager({ autoFocus: true }, { type: 'switch' })
    expect(m.getPluginEvents('switch')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'switch', getHostEvents: () => [] }).events).toEqual([])
  })
})

function collectSwNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectSwNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectSwNodes(tab?.body, out)
  }
  return out
}

describe('B-FormB1 switch dedicated contract panel cleanup', () => {
  it('replaces handwritten switch fields with contract refs and auto-collected optionAtLeft with zero duplicates/diagnostics', () => {
    const explicitNames = ['option', 'onText', 'offText', 'trueValue', 'falseValue', 'value', 'resetValue', 'size', 'readOnly', 'readOnlyOn', 'loading', 'loadingOn']
    const raw = buildPanelBody('switch', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectSwNodes(raw)
    for (const name of explicitNames) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'optionAtLeft')).toHaveLength(0)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const rawHandwritten = collectSwNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property',
    )
    expect(rawHandwritten).toEqual([])
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('switch')!
    const bNodes = collectSwNodes(built)
    expect(bNodes.filter((n) => n.__editorContractField === 'size' && n.name === 'size')).toHaveLength(1)
    expect(bNodes.filter((n) => n.__editorContractField === 'optionAtLeft' && n.__editorContractAuto === true)).toHaveLength(1)
    for (const name of explicitNames) {
      expect(bNodes.filter((n) => n.__editorContractField === name), `built ${name}`).toHaveLength(1)
    }

    const manager = new EditorManager({ autoFocus: true }, { type: 'switch', name: 'sw1' })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectSwNodes(mBody)
    for (const name of ['size', 'optionAtLeft', 'trueValue', 'onText', 'visible', 'required']) {
      expect(mNodes.filter((n) => n.__editorContractField === name && n.name === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('switch')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])

    for (const keys of [(legacyFieldsForPanel('switch') || []).map((f) => f.key), (typeProps.switch || []).map((f) => f.key), fieldsForType('switch').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
