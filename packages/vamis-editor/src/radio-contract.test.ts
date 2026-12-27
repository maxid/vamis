import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const OWN_RADIO = [
  'option',
  'trueValue',
  'falseValue',
  'value',
  'resetValue',
  'optionType',
  'partial',
  'checked',
  'readOnly',
  'readOnlyOn',
  'badge',
]

describe('B-FormB1 radio contract', () => {
  it('exposes pure canonical contract/locales with G4 FormItem subset (minus placeholder) and 11 audited own props without Options list keys', () => {
    const lookup = ns.getComponentContract('radio')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('radio')
    expect(lookup.contract).toBe(bag.RADIO_CONTRACT)
    expect(lookup.contract.type).toBe('radio')
    const loc = ns.getComponentContractLocales('radio')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.RADIO_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(46)
    for (const own of OWN_RADIO) expect(names).toContain(own)
    expect(names).not.toContain('placeholder')
    for (const multiOnly of ['options', 'source', 'multiple', 'joinValues', 'extractValue', 'delimiter']) {
      expect(names).not.toContain(multiOnly)
    }
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.name.labelKey).toBe('FormItem.property.name')
    expect(byName.label.labelKey).toBe('FormItem.property.label')
    expect(byName.required.labelKey).toBe('FormItem.property.required')
    for (const own of OWN_RADIO) expect(byName[own].labelKey.startsWith('Radio.property.')).toBe(true)
    expect(byName.trueValue.edit).toBe('custom')
    expect(byName.falseValue.edit).toBe('custom')
    expect(byName.trueValue.accepts).toBeUndefined()
    expect(byName.optionType.options?.map((o) => o.value)).toEqual(['default', 'button'])
    expect(byName.readOnly.valueType).toBe('boolean')
    expect(byName.partial.valueType).toBe('boolean')

    const nonProp = bag.RADIO_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const k of ['type', 'placeholder', 'options', 'multiple', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'className', 'style']) {
      expect(nonProp).toHaveProperty(k)
    }
  })
})

import { registerRenderer } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-FormB1 radio events', () => {
  it('declares change with data.value-only payload (no nativeEvent) plus 3 host mouse events with nativeEvent, resolved from contract once', () => {
    registerRenderer({ type: 'radio', name: 'Radio', component: { name: 'RadioEventStub' } })
    const lookup = ns.getComponentContract('radio')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const events = lookup.contract.events || []
    expect(events.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const change = events[0]
    const dataSchema0 = (change.dataSchema?.[0] || {}) as { properties?: Record<string, any> }
    expect(dataSchema0.properties?.data?.properties?.value).toBeTruthy()
    expect(dataSchema0.properties?.context).toBeUndefined()
    const clickEv = events[1]
    const hostDs = (clickEv.dataSchema?.[0] || {}) as { properties?: Record<string, any> }
    expect(hostDs.properties?.context?.properties?.nativeEvent).toBeTruthy()
    expect(hostDs.properties?.data).toBeUndefined()

    const loc = ns.getComponentContractLocales('radio')
    if (loc.status === 'found') expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])

    const resolved = resolveEditorEvents({ type: 'radio', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('radio').map((e) => e.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const m = new EditorManager({ autoFocus: true }, { type: 'radio', name: 'r' })
    expect(m.getPluginEvents('radio')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'radio', getHostEvents: () => [] }).events).toEqual([])
  })
})

import { type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'

function collectRadioNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectRadioNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectRadioNodes(tab?.body, out)
  }
  return out
}

describe('B-FormB1 radio dedicated contract panel', () => {
  it('builds dedicated contract panel with typed sentinel JSON refs, auto-collected partial and zero diagnostics on both paths', () => {
    expect(hasDedicatedPanel('radio')).toBe(true)
    const lookup = ns.getComponentContract('radio')
    const allProps = lookup.status === 'found' ? (lookup.contract.properties || []) : []
    const autoNames = allProps.filter((p) => p.edit === 'auto').map((p) => p.name)

    const raw = buildPanelBody('radio', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectRadioNodes(raw)
    expect(rawNodes.some((n) => n.type === 'select' && n.name === 'optionType')).toBe(false)
    for (const name of ['trueValue', 'falseValue', 'value', 'resetValue', 'optionType', 'option', 'readOnly', 'badge']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'partial')).toHaveLength(0)

    const built = buildPanelBody('radio')!
    const bNodes = collectRadioNodes(built)
    for (const name of autoNames) {
      expect(bNodes.filter((n) => n.__editorContractField === name && n.name === name), `built auto ${name}`).toHaveLength(1)
    }
    for (const name of ['trueValue', 'falseValue']) {
      expect(bNodes.filter((n) => n.__editorContractField === name && n.type === 'input-text'), `sentinel input editor ${name}`).toHaveLength(1)
    }
    expect(bNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)
    const propsTab = (built[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const propNames = collectRadioNodes(propsTab.body).map((n) => n.name).filter(Boolean) as string[]
    expect(new Set(propNames).size).toBe(propNames.length)

    const manager = new EditorManager({ autoFocus: true }, { type: 'radio', name: 'r', trueValue: 'YES', falseValue: 'NO' })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectRadioNodes(mBody)
    for (const name of autoNames) {
      expect(mNodes.filter((n) => n.__editorContractField === name && n.name === name), `manager auto ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginStyles('radio')).toEqual([])
    expect(manager.getPluginEvents('radio')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])

    for (const keys of [(legacyFieldsForPanel('radio') || []).map((f) => f.key), (typeProps.radio || []).map((f) => f.key), fieldsForType('radio').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
