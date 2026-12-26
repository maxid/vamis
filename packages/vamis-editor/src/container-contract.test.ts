import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { CONTAINER_CONTRACT, CONTAINER_PROPERTIES, getComponentContract, getComponentContractLocales, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { panelBodyForType, fieldsForType, typeProps } from './panels'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'container', name: 'Container', component: { name: 'ContainerContractStub' } })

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

function propertyTabBody(body: SchemaObject[]): SchemaObject[] {
  const root = body.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
  const tab = (root.tabs as SchemaObject[]).find((t) => (t.__editorId ? t.__editorId === 'properties' : t.title === '属性'))!
  return tab.body as SchemaObject[]
}

function uniqueKeys(values: string[]) {
  expect(new Set(values).size).toBe(values.length)
}

describe('B-L01 CCP-002 Container canonical contract', () => {
  it('registers protocol 1 canonical container with initial properties and complete locale packs', () => {
    const lookup = getComponentContract('container')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('container')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('container')

    const props = lookup.contract.properties || []
    const wc = props.find((p) => p.name === 'wrapperComponent')!
    expect(wc).toBeTruthy()
    expect(wc).toMatchObject({ labelKey: 'Container.property.wrapperComponent', valueType: 'string', edit: 'auto' })
    expect(wc.defaultValue).toBeUndefined()
    expect(wc.options).toBeUndefined()

    const localeLookup = getComponentContractLocales('container')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    const zh = localeLookup.locales['zh-CN']
    const en = localeLookup.locales['en-US']
    expect(validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(Object.keys(zh)).toEqual(Object.keys(en))
    for (const key of Object.keys(zh)) {
      expect(zh[key].trim().length).toBeGreaterThan(0)
      expect(en[key].trim().length).toBeGreaterThan(0)
      expect(zh[key]).not.toBe(en[key])
    }
  })

  it('replaces handwritten property controls with contract refs, keeps state group, and has zero diagnostics on build and Manager paths', () => {
    expect(hasDedicatedPanel('container')).toBe(true)
    expect(panelBodyForType('container')).toBeTruthy()
    const raw = buildPanelBody('container', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'wrapperComponent')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === 'wrapperComponent')).toEqual([])

    const propsRes = resolveEditorProperties({ type: 'container' })
    expect(propsRes.source).toBe('contract')
    const pComp = composePropertyContractPanel(raw, propsRes.properties, { type: 'container', autoCollect: true, enabled: true, strict: false })
    const styleRes = resolveEditorStyles({ type: 'container' })
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, { type: 'container', autoCollect: true, enabled: true, strict: false })
    expect(pComp.diagnostics).toEqual([])
    expect(sComp.diagnostics).toEqual([])

    const built = buildPanelBody('container', { schema: { type: 'container' } })!
    const builtNodes = allNodes(built)
    const wcFields = builtNodes.filter((n) => n.name === 'wrapperComponent')
    expect(wcFields).toHaveLength(1)
    expect(wcFields[0]).toMatchObject({ type: 'input-text', __editorContractField: 'wrapperComponent' })
    expect(wcFields[0].value).toBeUndefined()

    const propTab = propertyTabBody(built)
    const stateGroup = propTab.find((g) => (g.__editorId === 'state' || g.title === '状态'))!
    expect(stateGroup).toBeTruthy()
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visible')?.label).toBe('可见')
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visibleOn')?.label).toBe('条件')
    expect(builtNodes.some((n) => n.name === 'disabled')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'container', label: '容器' })
    manager.buildPanels()
    manager.getPluginProperties('container')
    manager.getPluginStyles('container')
    manager.getPluginEvents('container')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.name === 'wrapperComponent')).toHaveLength(1)
    expect(manager.getPluginProperties('container')?.map((p) => p.name)).toEqual(CONTAINER_PROPERTIES.map((p) => p.name))

    const legacyKeys = (legacyFieldsForPanel('container') || []).map((f) => f.key)
    uniqueKeys(legacyKeys)
    uniqueKeys(typeProps.container.map((f) => f.key))
    uniqueKeys(fieldsForType('container').map((f) => f.key))
    expect(CONTAINER_CONTRACT.properties).toBe(CONTAINER_PROPERTIES)
  })
})
