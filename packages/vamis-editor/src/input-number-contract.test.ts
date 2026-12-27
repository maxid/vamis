import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const OWN_NUMBER = [
  'value',
  'big',
  'min',
  'max',
  'step',
  'precision',
  'unitOptions',
  'keyboard',
  'kilobitSeparator',
  'showAsPercent',
  'displayMode',
  'borderMode',
  'prefix',
  'suffix',
  'showSteps',
  'resetValue',
  'clearValueOnEmpty',
  'readOnly',
]

describe('B-FormB1 input-number contract', () => {
  it('exposes pure canonical contract/locales with 36 G4 FormItem props + 18 audited own props, no top-level unit and empty styles', () => {
    const lookup = ns.getComponentContract('input-number')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-number')
    expect(lookup.contract).toBe(bag.INPUT_NUMBER_CONTRACT)
    expect(lookup.contract.type).toBe('input-number')
    const loc = ns.getComponentContractLocales('input-number')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_NUMBER_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(54)
    for (const own of OWN_NUMBER) expect(names).toContain(own)
    expect(names).not.toContain('unit')
    for (const g4 of ['name', 'label', 'placeholder', 'size', 'required', 'validateApi']) expect(names).toContain(g4)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.name.labelKey).toBe('FormItem.property.name')
    expect(byName.placeholder.labelKey).toBe('FormItem.property.placeholder')
    for (const own of OWN_NUMBER) expect(byName[own].labelKey.startsWith('InputNumber.property.')).toBe(true)
    for (const n of ['min', 'max', 'step', 'precision']) {
      expect(byName[n].valueType).toBe('number')
      expect(byName[n].defaultValue).toBeUndefined()
    }
    expect(byName.keyboard.defaultValue).toBe(true)
    expect(byName.showSteps.defaultValue).toBe(true)
    expect(byName.kilobitSeparator.defaultValue).toBeUndefined()
    expect(byName.displayMode.options?.map((o) => o.value)).toEqual(['base', 'enhance'])
    expect(byName.borderMode.options?.map((o) => o.value)).toEqual(['full', 'half', 'none'])
    expect(byName.unitOptions.edit).toBe('custom')
    expect(byName.unitOptions.valueType).toBe('array')

    const nonProp = bag.INPUT_NUMBER_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const k of ['type', 'unit', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'className', 'style']) {
      expect(nonProp).toHaveProperty(k)
    }
  })
})

import { registerRenderer } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-FormB1 input-number events', () => {
  it('declares change/focus/blur with data.value-only schema (no context.nativeEvent) plus 3 host mouse events from contract source', () => {
    registerRenderer({ type: 'input-number', name: 'InputNumber', component: { name: 'InputNumberEventStub' } })
    const lookup = ns.getComponentContract('input-number')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const events = lookup.contract.events || []
    expect(events.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    for (const name of ['change', 'focus', 'blur']) {
      const ev = events.find((e) => e.eventName === name)!
      const p = (ev.dataSchema?.[0] as { properties?: Record<string, any> })?.properties || {}
      expect(p.data?.properties?.value, name).toBeTruthy()
      expect(p.data.properties.value.type).toBeUndefined()
      expect(p.context).toBeUndefined()
    }
    const clickP = (events[3].dataSchema?.[0] as { properties?: Record<string, any> })?.properties || {}
    expect(clickP.context?.properties?.nativeEvent).toBeTruthy()
    const loc = ns.getComponentContractLocales('input-number')
    if (loc.status === 'found') expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])

    const resolved = resolveEditorEvents({ type: 'input-number', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('input-number').map((e) => e.name)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    const m = new EditorManager({ autoFocus: true }, { type: 'input-number' })
    expect(m.getPluginEvents('input-number')?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    expect(m.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'input-number', getHostEvents: () => [] }).events).toEqual([])
  })
})

import { type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'

function collectInNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectInNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectInNodes(tab?.body, out)
  }
  return out
}

describe('B-FormB1 input-number dedicated contract panel cleanup', () => {
  it('replaces handwritten number fields with contract refs/numeric pipes and auto kilobitSeparator with zero duplicates/diagnostics', () => {
    const numericRefs = ['min', 'max', 'step', 'precision', 'value', 'resetValue']
    const raw = buildPanelBody('input-number', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectInNodes(raw)
    for (const name of numericRefs) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'kilobitSeparator')).toHaveLength(0)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const rawHandwritten = collectInNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property',
    )
    expect(rawHandwritten).toEqual([])
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('input-number')!
    const bNodes = collectInNodes(built)
    for (const name of numericRefs) {
      expect(bNodes.filter((n) => n.__editorContractField === name && n.type === 'input-text'), `numeric pipe ${name}`).toHaveLength(1)
    }
    expect(bNodes.filter((n) => n.__editorContractField === 'kilobitSeparator' && n.__editorContractAuto === true)).toHaveLength(1)
    expect(bNodes.filter((n) => n.__editorContractField === 'unitOptions')).toHaveLength(1)
    expect(bNodes.some((n) => n.name === 'unit')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-number', name: 'n1', min: 0, precision: 0 })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectInNodes(mBody)
    for (const name of ['min', 'max', 'step', 'precision', 'kilobitSeparator', 'displayMode', 'visible']) {
      expect(mNodes.filter((n) => n.__editorContractField === name && n.name === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('input-number')?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])

    for (const keys of [(legacyFieldsForPanel('input-number') || []).map((f) => f.key), (typeProps['input-number'] || []).map((f) => f.key), fieldsForType('input-number').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
