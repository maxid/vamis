import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const OWN_8 = [
  'format',
  'allowCustomColor',
  'clearable',
  'presetColors',
  'value',
  'resetValue',
  'mobileUI',
  'popOverContainerSelector',
]

describe('B-FormB1 input-color contract', () => {
  it('exposes pure canonical contract/locales with 36 G4 FormItem props + 8 audited own props, empty styles and zero G4/own overlap', () => {
    const lookup = ns.getComponentContract('input-color')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-color')
    expect(lookup.contract).toBe(bag.INPUT_COLOR_CONTRACT)
    expect(lookup.contract.type).toBe('input-color')
    const loc = ns.getComponentContractLocales('input-color')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_COLOR_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(44)
    for (const key of OWN_8) expect(names).toContain(key)
    for (const key of ['name', 'label', 'placeholder', 'description', 'disabled', 'staticSchema']) expect(names).toContain(key)
    for (const key of OWN_8) {
      const prop = props.find((p) => p.name === key)!
      expect(prop.labelKey.startsWith('InputColor.property.')).toBe(true)
    }
    for (const g4Key of ['name', 'placeholder', 'disabled', 'clearable' as string].slice(0, 3)) {
      expect(props.find((p) => p.name === g4Key)!.labelKey.startsWith('FormItem.property.')).toBe(true)
    }
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.format.options?.map((o) => o.value)).toEqual(['hex', 'hexa', 'rgb', 'rgba', 'hsl'])
    expect(byName.format.defaultValue).toBeUndefined()
    expect(byName.allowCustomColor.defaultValue).toBe(true)
    expect(byName.clearable.defaultValue).toBe(true)
    expect(byName.presetColors.edit).toBe('custom')
    expect(byName.presetColors.valueType).toBe('array')
    expect(byName.mobileUI.valueType).toBe('boolean')

    const nonProp = bag.INPUT_COLOR_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const k of ['type', 'closeOnSelect', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'className', 'style']) {
      expect(nonProp).toHaveProperty(k)
    }
  })
})

import { registerRenderer } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

describe('B-FormB1 input-color events source and host events', () => {
  it('declares exactly 3 real host mouse events (no proprietary change) with contract source and host events/[] priority', () => {
    registerRenderer({ type: 'input-color', name: 'InputColor', component: { name: 'InputColorEventStub' } })
    const lookup = ns.getComponentContract('input-color')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const changeEv = lookup.contract.events?.find((e) => e.eventName === 'change')
    expect(changeEv).toBeUndefined()
    expect(ns.selectContractEvents(lookup.contract, 'input-color').map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const resolved = resolveEditorEvents({ type: 'input-color', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('input-color').map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-color', name: 'c1' })
    expect(manager.getPluginEvents('input-color')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(manager.getEventContractDiagnostics()).toEqual([])

    expect(resolveEditorEvents({ type: 'input-color', getHostEvents: () => [] }).events).toEqual([])
    expect(resolveEditorEvents({ type: 'input-color', getHostEvents: () => [{ eventName: 'customHost', eventLabel: 'H' }] }).events?.map((e) => e.eventName)).toEqual(['customHost'])
    const m2 = new EditorManager({ autoFocus: true }, { type: 'input-color' })
    m2.pluginEvents['input-color'] = []
    expect(m2.getPluginEvents('input-color')).toEqual([])
  })
})

import { type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'

function collectIcNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectIcNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectIcNodes(tab?.body, out)
  }
  return out
}

describe('B-FormB1 input-color dedicated contract panel', () => {
  it('builds dedicated contract panel with refs/auto-collect and zero hand-written duplicates on both buildPanelBody and Manager paths', () => {
    expect(hasDedicatedPanel('input-color')).toBe(true)
    const allProps = (ns.getComponentContract('input-color') as { contract?: { properties?: Array<{ name: string }> } }).contract?.properties || []
    const autoNames = (allProps as Array<{ name: string; edit: string }>).filter((p) => p.edit === 'auto').map((p) => p.name)
    const raw = buildPanelBody('input-color', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectIcNodes(raw)
    expect(rawNodes.some((n) => n.name === 'format' && n.type === 'select')).toBe(false)
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)
    for (const name of ['format', 'allowCustomColor', 'clearable', 'presetColors', 'mobileUI', 'value']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }

    const built = buildPanelBody('input-color')!
    const bNodes = collectIcNodes(built)
    for (const name of autoNames) {
      expect(bNodes.filter((n) => n.__editorContractField === name && n.name === name), `built auto ${name}`).toHaveLength(1)
    }
    const propsTab = (built[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const propNames = collectIcNodes(propsTab.body).map((n) => n.name).filter(Boolean) as string[]
    expect(new Set(propNames).size).toBe(propNames.length)

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-color', name: 'c1', format: 'rgba' })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectIcNodes(mBody)
    for (const name of autoNames) {
      expect(mNodes.filter((n) => n.__editorContractField === name && n.name === name), `manager auto ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginStyles('input-color')).toEqual([])

    for (const keys of [(legacyFieldsForPanel('input-color') || []).map((f) => f.key), (typeProps['input-color'] || []).map((f) => f.key), fieldsForType('input-color').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
