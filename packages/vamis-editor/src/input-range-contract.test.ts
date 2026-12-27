import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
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

const OWN_RANGE_R1 = [
  'value',
  'min',
  'max',
  'step',
  'multiple',
  'joinValues',
  'delimiter',
  'extraName',
  'showInput',
  'clearable',
  'unit',
  'showSteps',
  'parts',
  'marks',
  'tooltipVisible',
  'tooltipPlacement',
  'readOnly',
  'resetValue',
]

describe('B-FormB2 input-range pure contract', () => {
  it('exposes pure canonical contract/locales with G4 subset + 18 own props, change/focus/blur + 3 host events and empty styles', () => {
    const lookup = ns.getComponentContract('input-range')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-range')
    expect(lookup.contract).toBe(bag.INPUT_RANGE_CONTRACT)

    const loc = ns.getComponentContractLocales('input-range')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_RANGE_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(54)
    for (const own of OWN_RANGE_R1) expect(names).toContain(own)
    expect(names).not.toContain('placeholder')
    expect(names).not.toContain('precision')
    expect(names).toContain('showInputUnit')
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const n of ['min', 'max', 'step']) {
      expect(byName[n].valueType).toBe('number')
      expect(byName[n].edit).toBe('custom')
    }
    expect(byName.marks.valueType).toBe('object')
    expect(byName.marks.edit).toBe('custom')
    expect(byName.parts.edit).toBe('custom')
    expect(byName.joinValues.defaultValue).toBe(true)
    expect(byName.tooltipPlacement.options?.map((o) => o.value)).toEqual(['auto', 'top', 'right', 'bottom', 'left'])

    for (const name of ['change', 'focus', 'blur']) {
      const ev = lookup.contract.events!.find((e) => e.eventName === name)!
      const p = (ev.dataSchema?.[0] as { properties?: Record<string, any> }).properties || {}
      expect(p.data.properties.value, name).toBeTruthy()
      expect(p.context, name).toBeUndefined()
    }

    const nonProp = bag.INPUT_RANGE_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'precision', 'tipFormatter', 'placeholder', 'themeCss', 'wrapperCustomStyle', 'onEvent']) expect(nonProp).toHaveProperty(key)
  })
})

describe('B-FormB2 input-range dedicated contract panel', () => {
  it('builds dedicated panel with numeric union pipes, readonly marks/array parts and zero diagnostics on both paths', () => {
    registerRenderer({ type: 'input-range', name: 'InputRange', component: { name: 'InputRangePanelStub' } })
    expect(hasDedicatedPanel('input-range')).toBe(true)
    const lookup = ns.getComponentContract('input-range')
    if (lookup.status !== 'found') return
    const propNames = lookup.contract.properties!.map((p) => p.name)

    const raw = buildPanelBody('input-range', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    for (const name of OWN_RANGE_R1) expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ${name}`).toHaveLength(1)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    expect(collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property' && n.panelCustomControl !== true,
    )).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('input-range')!)
    for (const name of propNames) expect(builtNodes.filter((n) => n.__editorContractField === name), `b ${name}`).toHaveLength(1)
    expect(builtNodes.find((n) => n.__editorContractField === 'marks')?.type).toBe('contract-property-readonly')
    expect(builtNodes.find((n) => n.__editorContractField === 'value')?.type).toBe('input-number')
    expect(builtNodes.find((n) => n.__editorContractField === 'min')?.type).toBe('input-text')

    const arrParts = collectNodes(buildPanelBody('input-range', { schema: { type: 'input-range', parts: [10, 30], value: '10,90' } })!)
    expect(arrParts.find((n) => n.__editorContractField === 'parts')?.type).toBe('contract-property-readonly')
    expect(arrParts.find((n) => n.__editorContractField === 'value')?.type).toBe('contract-property-readonly')

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-range', name: 'rg1', min: 0, max: 100, value: 0 })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of propNames) expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    expect(manager.getPluginProperties('input-range')).toHaveLength(54)
    expect(manager.getPluginEvents('input-range')?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])

    for (const keys of [(legacyFieldsForPanel('input-range') || []).map((f) => f.key), (typeProps['input-range'] || []).map((f) => f.key), fieldsForType('input-range').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
