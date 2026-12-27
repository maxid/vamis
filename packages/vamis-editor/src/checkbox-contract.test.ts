import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const OWN_CHECKBOX = [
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

describe('B-FormB1 checkbox contract', () => {
  it('exposes pure canonical contract/locales with G4 subset (minus placeholder) and 11 own props, empty styles and zero overlap', () => {
    const lookup = ns.getComponentContract('checkbox')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('checkbox')
    expect(lookup.contract).toBe(bag.CHECKBOX_CONTRACT)
    expect(lookup.contract.type).toBe('checkbox')
    const loc = ns.getComponentContractLocales('checkbox')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.CHECKBOX_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(46)
    for (const own of OWN_CHECKBOX) expect(names).toContain(own)
    expect(names).not.toContain('placeholder')
    for (const multiOnly of ['options', 'source', 'multiple', 'joinValues', 'delimiter']) expect(names).not.toContain(multiOnly)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.name.labelKey).toBe('FormItem.property.name')
    expect(byName.label.labelKey).toBe('FormItem.property.label')
    expect(byName.required.labelKey).toBe('FormItem.property.required')
    expect(byName.labelClassName.labelKey).toBe('FormItem.property.labelClassName')
    for (const own of OWN_CHECKBOX) expect(byName[own].labelKey.startsWith('Checkbox.property.')).toBe(true)
    for (const s of ['trueValue', 'falseValue', 'value', 'resetValue']) expect(byName[s].edit).toBe('custom')
    expect(byName.trueValue.accepts).toBeUndefined()
    expect(byName.optionType.options?.map((o) => o.value)).toEqual(['default', 'button'])
    expect(byName.readOnly.valueType).toBe('boolean')
    expect(byName.partial.valueType).toBe('boolean')

    const nonProp = bag.CHECKBOX_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const k of ['type', 'placeholder', 'options', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'className', 'style']) {
      expect(nonProp).toHaveProperty(k)
    }
  })
})

import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-FormB1 checkbox events', () => {
  it('declares change (data.value payload, no nativeEvent in context schema) plus 3 host mouse events from contract source', () => {
    registerRenderer({ type: 'checkbox', name: 'Checkbox', component: { name: 'CheckboxEventStub' } })
    const lookup = ns.getComponentContract('checkbox')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const change = lookup.contract.events![0]
    const changeProps = (change.dataSchema?.[0] as { properties?: Record<string, any> })?.properties || {}
    expect(changeProps.data?.properties?.value).toBeTruthy()
    expect(changeProps.context).toBeUndefined()
    const loc = ns.getComponentContractLocales('checkbox')
    if (loc.status === 'found') expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])

    const resolved = resolveEditorEvents({ type: 'checkbox', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('checkbox').map((e) => e.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const m = new EditorManager({ autoFocus: true }, { type: 'checkbox' })
    expect(m.getPluginEvents('checkbox')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'checkbox', getHostEvents: () => [] }).events).toEqual([])
  })
})

import { buildPanelBody } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { legacyFieldsForPanel } from './panel-metadata'

function collectCbNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectCbNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectCbNodes(tab?.body, out)
  }
  return out
}

describe('B-FormB1 checkbox dedicated contract panel cleanup', () => {
  it('replaces handwritten checkbox controls with contract refs and sentinel editors, zero duplicates and zero diagnostics on both paths', () => {
    const props = ['option', 'trueValue', 'falseValue', 'value', 'resetValue', 'optionType', 'checked', 'readOnly', 'readOnlyOn', 'badge', 'name', 'label', 'placeholder']
    const raw = buildPanelBody('checkbox', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectCbNodes(raw)
    for (const name of props.filter((n) => n !== 'placeholder')) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const rawHandwritten = collectCbNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property',
    )
    expect(rawHandwritten).toEqual([])
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('checkbox')!
    const bNodes = collectCbNodes(built)
    for (const name of ['trueValue', 'falseValue', 'value', 'resetValue']) {
      expect(bNodes.filter((n) => n.__editorContractField === name && n.type === 'input-text'), `built sentinel ${name}`).toHaveLength(1)
    }
    expect(bNodes.filter((n) => n.__editorContractField === 'partial')).toHaveLength(1)
    expect(bNodes.some((n) => n.__editorContractField === 'partial' && n.__editorContractAuto === true)).toBe(true)

    const manager = new EditorManager({ autoFocus: true }, { type: 'checkbox', name: 'cb', option: '勾选' })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectCbNodes(mBody)
    for (const name of ['option', 'trueValue', 'falseValue', 'partial', 'visible', 'required']) {
      expect(mNodes.filter((n) => n.__editorContractField === name && n.name === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('checkbox')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])

    for (const keys of [(legacyFieldsForPanel('checkbox') || []).map((f) => f.key), (typeProps.checkbox || []).map((f) => f.key), fieldsForType('checkbox').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
