import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import {
  SWITCH_CONTAINER_CONTRACT,
  SWITCH_CONTAINER_PROPERTIES,
  SWITCH_CONTAINER_STYLES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, panelBodyForType, typeProps } from './panels'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'switch-container', name: 'SwitchContainer', component: { name: 'SwitchContainerContractStub' } })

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

describe('B-L01 CCP-015 SwitchContainer canonical contract', () => {
  it('registers protocol 1 canonical switch-container with items custom property, initial styles list and complete locale packs', () => {
    const lookup = getComponentContract('switch-container')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('switch-container')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('switch-container')

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(1)
    expect(props[0]).toMatchObject({ name: 'items', labelKey: 'SwitchContainer.property.items', valueType: 'array', edit: 'custom' })
    expect(props[0].defaultValue).toBeUndefined()
    expect(lookup.contract.styles).toBe(SWITCH_CONTAINER_STYLES)

    const localeLookup = getComponentContractLocales('switch-container')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    const zh = localeLookup.locales['zh-CN']
    const en = localeLookup.locales['en-US']
    expect(Object.keys(zh)).toEqual(Object.keys(en))
    for (const key of Object.keys(zh)) {
      expect(zh[key].trim().length).toBeGreaterThan(0)
      expect(en[key].trim().length).toBeGreaterThan(0)
    }
  })

  it('creates dedicated contract-ref switch-container panel with items readonly card ref, common state group and zero build/Manager diagnostics', () => {
    expect(hasDedicatedPanel('switch-container')).toBe(true)
    expect(panelBodyForType('switch-container')).toBeTruthy()
    const raw = buildPanelBody('switch-container', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'items')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === 'items')).toEqual([])

    const propsRes = resolveEditorProperties({ type: 'switch-container' })
    expect(propsRes.source).toBe('contract')
    const pComp = composePropertyContractPanel(raw, propsRes.properties, { type: 'switch-container', autoCollect: true, enabled: true, strict: false })
    const styleRes = resolveEditorStyles({ type: 'switch-container' })
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, { type: 'switch-container', autoCollect: true, enabled: true, strict: false })
    expect(pComp.diagnostics).toEqual([])
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual(styleRes.styles.map((s) => s.className))

    const built = buildPanelBody('switch-container', { schema: { type: 'switch-container' } })!
    const bNodes = allNodes(built)
    expect(bNodes.filter((n) => n.name === 'items')).toHaveLength(0)
    const roItems = bNodes.filter((n) => n.type === 'contract-property-readonly' && n.fieldName === 'items')
    expect(roItems).toHaveLength(1)
    expect(roItems[0].__editorContractField).toBe('items')

    const root = built.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
    const propTab = (root.tabs as SchemaObject[]).find((t) => (t.__editorId ? t.__editorId === 'properties' : t.title === '属性'))!
    const stateGroup = (propTab.body as SchemaObject[]).find((g) => (g.__editorId === 'state' || g.title === '状态'))!
    expect(stateGroup).toBeTruthy()
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visible')?.label).toBe('可见')
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visibleOn')?.label).toBe('条件')
    expect(bNodes.some((n) => n.name === 'disabled')).toBe(false)
    expect(bNodes.filter((n) => n.name === 'className')).toHaveLength(1)

    const items = [{ title: '状态一', visibleOn: 'x > 0', body: [{ type: 'tpl', tpl: '一' }] }]
    const manager = new EditorManager({ autoFocus: true }, { type: 'switch-container', label: '状态容器', items })
    manager.buildPanels()
    manager.getPluginProperties('switch-container')
    manager.getPluginStyles('switch-container')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.type === 'contract-property-readonly' && n.fieldName === 'items')).toHaveLength(1)
    expect(manager.getPluginProperties('switch-container')).toHaveLength(SWITCH_CONTAINER_PROPERTIES.length)

    const legacyKeys = (legacyFieldsForPanel('switch-container') || []).map((f) => f.key)
    expect(new Set(legacyKeys).size).toBe(legacyKeys.length)
    const tpKeys = typeProps['switch-container'].map((f) => f.key)
    expect(new Set(tpKeys).size).toBe(tpKeys.length)
    const ftKeys = fieldsForType('switch-container').map((f) => f.key)
    expect(new Set(ftKeys).size).toBe(ftKeys.length)
    expect(SWITCH_CONTAINER_CONTRACT.properties).toBe(SWITCH_CONTAINER_PROPERTIES)
  })
})
