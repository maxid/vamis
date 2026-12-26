import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { hasDedicatedPanel, buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'collapse-group', name: 'CollapseGroup', component: { name: 'CollapseGroupContractStub' } })

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes) {
    if (!item || typeof item !== 'object') continue
    out.push(item as SchemaObject)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
    }
  }
  return out
}
import {
  COLLAPSE_GROUP_CONTRACT,
  COLLAPSE_GROUP_LOCALES,
  COLLAPSE_GROUP_NON_PROPERTY_FIELDS,
  COLLAPSE_GROUP_PROPERTIES,
  COLLAPSE_GROUP_STYLES,
  COLLAPSE_CONTRACT,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'

describe('B-L02 CCP-003 canonical collapse-group contract', () => {
  it('registers independent canonical collapse-group contract separate from collapse with initial properties and complete locale packs', () => {
    const lookup = getComponentContract('collapse-group')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('collapse-group')
    expect(lookup.contract.type).toBe('collapse-group')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract).not.toBe(COLLAPSE_CONTRACT)
    expect(lookup.contract).toBe(COLLAPSE_GROUP_CONTRACT)
    expect(COLLAPSE_GROUP_STYLES).toEqual([])
    expect(lookup.contract.styles).toEqual([])

    const accordion = COLLAPSE_GROUP_PROPERTIES.find((p) => p.name === 'accordion')!
    expect(accordion).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(accordion.defaultValue).toBeUndefined()
    const pos = COLLAPSE_GROUP_PROPERTIES.find((p) => p.name === 'expandIconPosition')!
    expect(pos.options?.map((o) => o.value)).toEqual(['left', 'right'])
    expect(COLLAPSE_GROUP_NON_PROPERTY_FIELDS).toBeTruthy()

    const localeLookup = getComponentContractLocales('collapse-group')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(localeLookup.locales).toBe(COLLAPSE_GROUP_LOCALES)
    expect(validateComponentContractLocales(lookup.contract, COLLAPSE_GROUP_LOCALES)).toEqual([])
    expect(Object.keys(COLLAPSE_GROUP_LOCALES['zh-CN'])).toEqual(Object.keys(COLLAPSE_GROUP_LOCALES['en-US']))
    expect(Object.keys(COLLAPSE_GROUP_LOCALES['zh-CN']).some((k) => k.includes('.runtime.'))).toBe(false)
    expect(getComponentContract('collapse').status).toBe('found')
    expect(COLLAPSE_CONTRACT.type).toBe('collapse')
  })
})

describe('B-L02 collapse-group dedicated panel G-R2', () => {
  it('replaces handwritten accordion/activeKey/expandIconPosition controls with 6 contract refs, readonly body/accordions/expandIcon and array activeKey without stringification and zero diagnostics', () => {
    expect(hasDedicatedPanel('collapse-group')).toBe(true)
    expect(COLLAPSE_GROUP_PROPERTIES.map((p) => p.name)).toEqual(
      expect.arrayContaining(['accordion', 'expandIconPosition', 'body', 'accordions', 'activeKey', 'expandIcon']),
    )
    expect(COLLAPSE_GROUP_PROPERTIES).toHaveLength(7)
    const byName = new Map(COLLAPSE_GROUP_PROPERTIES.map((p) => [p.name, p]))
    expect(byName.get('accordions')).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(byName.get('activeKey')).toMatchObject({ valueType: 'string', edit: 'custom' })
    expect(byName.get('expandIcon')).toMatchObject({ valueType: 'schema', edit: 'custom' })

    const raw = buildPanelBody('collapse-group', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of ['accordion', 'expandIconPosition', 'body', 'accordions', 'activeKey', 'expandIcon']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name)).toHaveLength(0)
    }
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('collapse-group', { schema: { type: 'collapse-group', activeKey: ['a', 'b'] } })!
    const bNodes = allNodes(built)
    for (const name of COLLAPSE_GROUP_PROPERTIES.map((p) => p.name)) {
      expect(bNodes.filter((n) => n.__editorContractField === name)).toHaveLength(1)
    }
    const akNode = bNodes.find((n) => n.__editorContractField === 'activeKey')!
    expect(akNode.type).toBe('contract-property-readonly')
    expect(akNode.fieldName).toBe('activeKey')
    expect(bNodes.find((n) => n.__editorContractField === 'body')?.type).toBe('contract-property-readonly')

    const scalarBuilt = buildPanelBody('collapse-group', { schema: { type: 'collapse-group', activeKey: 'a' } })!
    const scalarAk = allNodes(scalarBuilt).find((n) => n.__editorContractField === 'activeKey')!
    expect(scalarAk.type).toBe('input-text')
    expect((scalarAk.pipeOut as (v: unknown) => unknown)('2')).toBe(2)
    expect((scalarAk.pipeOut as (v: unknown) => unknown)('item-b')).toBe('item-b')

    const manager = new EditorManager({ autoFocus: true }, { type: 'collapse-group', label: '折叠分组' })
    manager.buildPanels()
    manager.getPluginProperties('collapse-group')
    manager.getPluginStyles('collapse-group')
    manager.getPluginEvents('collapse-group')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    for (const name of COLLAPSE_GROUP_PROPERTIES.map((p) => p.name)) {
      expect(allNodes(mBody).filter((n) => n.__editorContractField === name)).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginProperties('collapse-group')).toHaveLength(7)
    expect(manager.getPluginStyles('collapse-group')).toEqual([])
    for (const keys of [
      (legacyFieldsForPanel('collapse-group') || []).map((f) => f.key),
      typeProps['collapse-group'].map((f) => f.key),
      fieldsForType('collapse-group').map((f) => f.key),
    ]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
