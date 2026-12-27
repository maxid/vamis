import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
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

const bag = ns as unknown as Record<string, any>

describe('B-FormB2 formula pure contract', () => {
  it('exposes canonical formula contract/locales with field-owner G4 subset, own compute props, empty events/styles and no FormItem shell props', () => {
    const lookup = ns.getComponentContract('formula')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('formula')
    expect(lookup.contract).toBe(bag.FORMULA_CONTRACT)
    expect(lookup.contract.type).toBe('formula')

    const loc = ns.getComponentContractLocales('formula')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.FORMULA_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    expect(lookup.contract.events).toEqual([])
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toEqual(['name', 'disabled', 'disabledOn', 'visible', 'visibleOn', 'id', 'formula', 'value', 'condition', 'initSet', 'autoSet'])
    for (const shellOnly of ['label', 'placeholder', 'description', 'remark', 'labelRemark', 'mode', 'size', 'required', 'validations', 'static', 'options']) {
      expect(names).not.toContain(shellOnly)
    }
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const g4 of ['name', 'disabled', 'disabledOn', 'visible', 'visibleOn']) {
      expect(byName[g4].labelKey, g4).toBe(`FormItem.property.${g4}`)
    }
    for (const own of ['id', 'formula', 'value', 'condition', 'initSet', 'autoSet']) {
      expect(byName[own].labelKey, own).toBe(`Formula.property.${own}`)
    }
    expect(byName.formula.edit).toBe('custom')
    expect(byName.formula.valueType).toBe('string')
    expect(byName.initSet.defaultValue).toBe(true)
    expect(byName.autoSet.defaultValue).toBe(true)

    const nonProp = bag.FORMULA_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'label', 'placeholder', 'themeCss', 'wrapperCustomStyle', 'className', 'style', 'onEvent']) {
      expect(nonProp).toHaveProperty(key)
    }
  })
})

describe('B-FormB2 formula dedicated contract panel', () => {
  it('builds ref-based panel on buildPanelBody and Manager paths with one field per prop, zero handwritten props/diagnostics and contract empty events', () => {
    registerRenderer({ type: 'formula', name: 'Formula', component: { name: 'FormulaPanelStub' }, wrap: false })
    expect(hasDedicatedPanel('formula')).toBe(true)
    const names = ['name', 'id', 'formula', 'value', 'condition', 'initSet', 'autoSet', 'visible', 'visibleOn', 'disabled', 'disabledOn']
    const raw = buildPanelBody('formula', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    for (const name of names.filter((n) => n !== 'condition')) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'condition')).toHaveLength(0)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    const rawHandwritten = collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property',
    )
    expect(rawHandwritten).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('formula')!)
    for (const name of names) {
      expect(builtNodes.filter((n) => n.__editorContractField === name), `built ${name}`).toHaveLength(1)
    }
    expect(builtNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)
    expect(builtNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.'))).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'formula', name: 'f1', formula: 'a + 1', initSet: false })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of names) {
      expect(mNodes.filter((n) => n.__editorContractField === name && n.name === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPluginProperties('formula')).toHaveLength(11)
    expect(manager.getPluginStyles('formula')).toEqual([])
    expect(manager.getPluginEvents('formula')).toEqual([])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'formula', includeGeneric: true })).toMatchObject({ source: 'contract', events: [] })
    expect(eventsForType('formula')).toEqual([])
  })
})
