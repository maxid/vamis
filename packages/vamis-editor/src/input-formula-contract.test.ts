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

const OWN_IF_R1 = [
  'value',
  'evalMode',
  'mixedMode',
  'inputMode',
  'allowInput',
  'variables',
  'functions',
  'btnLabel',
  'level',
]

describe('B-FormB2 input-formula pure contract', () => {
  it('exposes pure canonical input-formula contract/locales distinct from formula, with 36 G4 + 17 own props, change + host events and FormulaEditor runtime pack', () => {
    const lookup = ns.getComponentContract('input-formula')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-formula')
    expect(lookup.contract).toBe(bag.INPUT_FORMULA_CONTRACT)
    expect(lookup.contract.type).toBe('input-formula')

    const fml = ns.getComponentContract('formula')
    expect(fml.status).toBe('found')
    if (fml.status === 'found') expect(lookup.contract).not.toBe(fml.contract)

    const loc = ns.getComponentContractLocales('input-formula')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_FORMULA_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(53)
    for (const own of OWN_IF_R1) expect(names).toContain(own)
    expect(names).toContain('title')
    for (const added of ['header', 'variableMode', 'icon', 'btnSize', 'borderMode', 'variableClassName', 'functionClassName']) expect(names).toContain(added)
    for (const absent of ['inputSettings', 'formula', 'condition', 'initSet', 'autoSet']) {
      expect(names).not.toContain(absent)
    }
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.inputMode.options?.map((o) => o.value)).toEqual(['button', 'input-button', 'input-group'])
    expect(byName.level.options?.map((o) => o.value)).toEqual(['info', 'success', 'warning', 'danger', 'link', 'primary', 'dark', 'light'])
    expect(byName.variables.valueType).toBe('array')
    expect(byName.variables.edit).toBe('custom')
    expect(byName.functions.edit).toBe('custom')
    expect(byName.value.edit).toBe('custom')
    expect(byName.placeholder.labelKey).toBe('FormItem.property.placeholder')

    expect(loc.locales['zh-CN']['FormulaEditor.btnLabel']).toBe('公式编辑')
    expect(loc.locales['en-US']['FormulaEditor.btnLabel']).toBe('Formula Edit')
    expect(loc.locales['en-US']['Condition.formula_placeholder']).toBe('Please enter a formula')
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])

    const nonProp = bag.INPUT_FORMULA_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'inputSettings', 'themeCss', 'wrapperCustomStyle', 'onEvent']) expect(nonProp).toHaveProperty(key)
  })
})

describe('B-FormB2 input-formula dedicated contract panel', () => {
  it('builds dedicated ref/autoCollect panel with verbatim formula input, readonly variables/functions and zero diagnostics on both paths', () => {
    registerRenderer({ type: 'input-formula', name: 'InputFormula', component: { name: 'InputFormulaPanelStub' } })
    expect(hasDedicatedPanel('input-formula')).toBe(true)
    const lookup = ns.getComponentContract('input-formula')
    if (lookup.status !== 'found') return
    const propNames = lookup.contract.properties!.map((p) => p.name)

    const raw = buildPanelBody('input-formula', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    for (const name of OWN_IF_R1) expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ${name}`).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'title')).toHaveLength(0)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    expect(collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property' && n.panelCustomControl !== true,
    )).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('input-formula')!)
    for (const name of propNames) expect(builtNodes.filter((n) => n.__editorContractField === name), `b ${name}`).toHaveLength(1)
    for (const complex of ['variables', 'functions']) {
      expect(builtNodes.find((n) => n.__editorContractField === complex)?.type, complex).toBe('contract-property-readonly')
    }
    const valueNode = builtNodes.find((n) => n.__editorContractField === 'value')!
    expect(valueNode.type).toBe('input-text')
    expect(valueNode.trimContents).toBe(false)
    expect(valueNode.__editorKeepEmptyString).toBe(true)
    expect(builtNodes.find((n) => n.__editorContractField === 'level')?.options).toHaveLength(8)
    expect(builtNodes.find((n) => n.__editorContractField === 'inputMode')?.options).toHaveLength(3)
    expect(builtNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.'))).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-formula', name: 'if1', value: 'a + 1', variables: [{ label: 'A', value: 'a' }] })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of propNames) expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    expect(manager.getPluginProperties('input-formula')).toHaveLength(53)
    expect(manager.getPluginEvents('input-formula')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])

    for (const keys of [(legacyFieldsForPanel('input-formula') || []).map((f) => f.key), (typeProps['input-formula'] || []).map((f) => f.key), fieldsForType('input-formula').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
