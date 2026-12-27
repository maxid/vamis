import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const OWN_TA = [
  'minRows',
  'maxRows',
  'maxLength',
  'minLength',
  'showCounter',
  'trimContents',
  'clearable',
  'resetValue',
  'readOnly',
  'value',
  'borderMode',
]

describe('B-FormB1 textarea contract', () => {
  it('exposes pure canonical contract/locales with full 36 G4 FormItem props + 11 own props and empty styles', () => {
    const lookup = ns.getComponentContract('textarea')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('textarea')
    expect(lookup.contract).toBe(bag.TEXTAREA_CONTRACT)
    expect(lookup.contract.type).toBe('textarea')
    const loc = ns.getComponentContractLocales('textarea')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.TEXTAREA_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(47)
    for (const own of OWN_TA) expect(names).toContain(own)
    for (const g4 of ['name', 'label', 'placeholder', 'description', 'staticSchema', 'staticPlaceholder', 'required', 'validateApi']) {
      expect(names).toContain(g4)
    }
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.name.labelKey).toBe('FormItem.property.name')
    expect(byName.placeholder.labelKey).toBe('FormItem.property.placeholder')
    for (const own of OWN_TA) expect(byName[own].labelKey.startsWith('Textarea.property.')).toBe(true)
    expect(byName.minRows.defaultValue).toBeUndefined()
    expect(byName.maxRows.defaultValue).toBeUndefined()
    expect(byName.trimContents.defaultValue).toBe(true)
    expect(byName.borderMode.options?.map((o) => o.value)).toEqual(['full', 'half', 'none'])
    expect(byName.value.valueType).toBe('string')
    expect(byName.minLength.valueType).toBe('number')

    const nonProp = bag.TEXTAREA_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const k of ['type', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'className', 'style']) {
      expect(nonProp).toHaveProperty(k)
    }
  })
})

import { registerRenderer } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-FormB1 textarea events', () => {
  it('declares change/focus/blur with data.value + context.nativeEvent schema and 3 host mouse events from contract source once', () => {
    registerRenderer({ type: 'textarea', name: 'Textarea', component: { name: 'TextareaEventStub' } })
    const lookup = ns.getComponentContract('textarea')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const events = lookup.contract.events || []
    expect(events.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    for (const name of ['change', 'focus', 'blur']) {
      const ev = events.find((e) => e.eventName === name)!
      const p = (ev.dataSchema?.[0] as { properties?: Record<string, any> })?.properties || {}
      expect(p.data?.properties?.value, name).toBeTruthy()
      expect(p.context?.properties?.nativeEvent, `${name} nativeEvent`).toBeTruthy()
    }
    const clickP = (events[3].dataSchema?.[0] as { properties?: Record<string, any> })?.properties || {}
    expect(clickP.context?.properties?.nativeEvent).toBeTruthy()
    expect(clickP.data).toBeUndefined()
    const loc = ns.getComponentContractLocales('textarea')
    if (loc.status === 'found') expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])

    const resolved = resolveEditorEvents({ type: 'textarea', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('textarea').map((e) => e.name)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    const m = new EditorManager({ autoFocus: true }, { type: 'textarea' })
    expect(m.getPluginEvents('textarea')?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'textarea', getHostEvents: () => [] }).events).toEqual([])
  })
})

import { type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'

function collectTaNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectTaNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectTaNodes(tab?.body, out)
  }
  return out
}

describe('B-FormB1 textarea dedicated contract panel cleanup', () => {
  it('replaces handwritten textarea controls with contract refs and auto minRows with zero duplicates/diagnostics on both paths', () => {
    const explicitNames = ['value', 'readOnly', 'trimContents', 'clearable', 'resetValue', 'showCounter', 'maxLength', 'minLength', 'borderMode', 'placeholder', 'name']
    const raw = buildPanelBody('textarea', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectTaNodes(raw)
    for (const name of explicitNames) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'minRows')).toHaveLength(0)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const rawHandwritten = collectTaNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property',
    )
    expect(rawHandwritten).toEqual([])
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('textarea')!
    const bNodes = collectTaNodes(built)
    expect(bNodes.filter((n) => n.__editorContractField === 'minRows' && n.__editorContractAuto === true)).toHaveLength(1)
    for (const name of explicitNames) {
      expect(bNodes.filter((n) => n.__editorContractField === name && n.name === name), `built ${name}`).toHaveLength(1)
    }

    const manager = new EditorManager({ autoFocus: true }, { type: 'textarea', name: 'ta1' })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectTaNodes(mBody)
    for (const name of ['minRows', 'value', 'borderMode', 'name', 'validateApi', 'visible']) {
      expect(mNodes.filter((n) => n.__editorContractField === name && n.name === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('textarea')?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])

    for (const keys of [(legacyFieldsForPanel('textarea') || []).map((f) => f.key), (typeProps.textarea || []).map((f) => f.key), fieldsForType('textarea').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
