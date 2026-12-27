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

const OWN_RATING_R1 = [
  'value',
  'count',
  'half',
  'allowClear',
  'readOnly',
  'char',
  'texts',
  'colors',
  'inactiveColor',
  'textPosition',
  'charClassName',
  'resetValue',
]

describe('B-FormB2 input-rating pure contract', () => {
  it('exposes pure canonical contract/locales with 35 G4 props + 12 audited own props, change + host mouse events and empty styles', () => {
    const lookup = ns.getComponentContract('input-rating')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-rating')
    expect(lookup.contract).toBe(bag.INPUT_RATING_CONTRACT)
    expect(lookup.contract.type).toBe('input-rating')

    const loc = ns.getComponentContractLocales('input-rating')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_RATING_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(48)
    for (const own of OWN_RATING_R1) expect(names).toContain(own)
    expect(names).toContain('textClassName')
    expect(names).not.toContain('placeholder')
    expect(names).not.toContain('readonly')
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const own of OWN_RATING_R1) expect(byName[own].labelKey.startsWith('InputRating.property.')).toBe(true)
    expect(byName.texts.valueType).toBe('object')
    expect(byName.texts.edit).toBe('custom')
    expect(byName.count.editorPrecision).toBe(0)
    expect(byName.half.valueType).toBe('boolean')
    expect(byName.textPosition.options?.map((o) => o.value)).toEqual(['left', 'right'])

    const changeEv = lookup.contract.events![0]
    const p = (changeEv.dataSchema?.[0] as { properties?: Record<string, any> }).properties || {}
    expect(p.data.properties.value).toBeTruthy()
    expect(p.context).toBeUndefined()
    const clickP = (lookup.contract.events![1].dataSchema?.[0] as { properties?: Record<string, any> }).properties || {}
    expect(clickP.context.properties.nativeEvent).toBeTruthy()

    const nonProp = bag.INPUT_RATING_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'placeholder', 'readonly', 'themeCss', 'wrapperCustomStyle', 'onEvent']) expect(nonProp).toHaveProperty(key)
  })
})

describe('B-FormB2 input-rating cleaned dedicated contract panel', () => {
  it('replaces handwritten buildInputRatingPanel with contract refs, readonly texts map, no duplicate options/props and zero diagnostics', () => {
    registerRenderer({ type: 'input-rating', name: 'InputRating', component: { name: 'InputRatingPanelStub' } })
    expect(hasDedicatedPanel('input-rating')).toBe(true)
    const lookup = ns.getComponentContract('input-rating')
    if (lookup.status !== 'found') return
    const propNames = lookup.contract.properties!.map((p) => p.name)

    const raw = buildPanelBody('input-rating', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    for (const name of OWN_RATING_R1) expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ${name}`).toHaveLength(1)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    expect(collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property' && n.panelCustomControl !== true,
    )).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('input-rating')!)
    for (const name of propNames) expect(builtNodes.filter((n) => n.__editorContractField === name), `b ${name}`).toHaveLength(1)
    expect(builtNodes.find((n) => n.__editorContractField === 'texts')?.type).toBe('contract-property-readonly')
    expect(builtNodes.find((n) => n.__editorContractField === 'textPosition')?.type).toBe('select')
    expect(builtNodes.filter((n) => n.name === 'placeholder')).toHaveLength(0)
    expect(builtNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.'))).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-rating', name: 'rate1', count: 5, value: 0, texts: { '1': '差', '5': '好' } })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of propNames) expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    expect(manager.getPluginProperties('input-rating')).toHaveLength(48)
    expect(manager.getPluginEvents('input-rating')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])

    for (const keys of [(legacyFieldsForPanel('input-rating') || []).map((f) => f.key), (typeProps['input-rating'] || []).map((f) => f.key), fieldsForType('input-rating').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
