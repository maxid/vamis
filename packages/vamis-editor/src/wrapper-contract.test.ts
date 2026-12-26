import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import {
  WRAPPER_CONTRACT,
  WRAPPER_PROPERTIES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, panelBodyForType, typeProps } from './panels'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'wrapper', name: 'Wrapper', component: { name: 'WrapperContractStub' } })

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

describe('B-L01 CCP-013 Wrapper canonical contract', () => {
  it('registers protocol 1 canonical wrapper with size options, explicit empty styles and complete locale packs', () => {
    const lookup = getComponentContract('wrapper')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('wrapper')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('wrapper')
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const size = props.find((p) => p.name === 'size')!
    expect(size).toMatchObject({ labelKey: 'Wrapper.property.size', valueType: 'string', edit: 'auto' })
    expect(size.defaultValue).toBeUndefined()
    expect(size.options?.map((o) => o.value)).toEqual(['xs', 'sm', 'md', 'lg', 'xl', 'none'])

    const localeLookup = getComponentContractLocales('wrapper')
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

  it('replaces handwritten wrapper panel fields with contract-property size ref, keeps general class/style slots, empty styles and zero build/Manager diagnostics', () => {
    const raw = buildPanelBody('wrapper', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'size')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === 'size')).toEqual([])

    const propsRes = resolveEditorProperties({ type: 'wrapper' })
    expect(propsRes.source).toBe('contract')
    const pComp = composePropertyContractPanel(raw, propsRes.properties, { type: 'wrapper', autoCollect: true, enabled: true, strict: false })
    const styleRes = resolveEditorStyles({ type: 'wrapper' })
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, { type: 'wrapper', autoCollect: true, enabled: true, strict: false })
    expect(pComp.diagnostics).toEqual([])
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual([])

    const built = buildPanelBody('wrapper', { schema: { type: 'wrapper' } })!
    const bNodes = allNodes(built)
    const sizeNodes = bNodes.filter((n) => n.name === 'size')
    expect(sizeNodes).toHaveLength(1)
    expect(sizeNodes[0].type).toBe('select')
    expect(sizeNodes[0].value).toBeUndefined()
    expect((sizeNodes[0].options as Array<{ value: string }>).map((o) => o.value)).toEqual(['xs', 'sm', 'md', 'lg', 'xl', 'none'])
    expect(bNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)

    const root = built.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
    const propTab = (root.tabs as SchemaObject[]).find((t) => (t.__editorId ? t.__editorId === 'properties' : t.title === '属性'))!
    const stateGroup = (propTab.body as SchemaObject[]).find((g) => (g.__editorId === 'state' || g.title === '状态'))!
    expect(stateGroup).toBeTruthy()
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visible')?.label).toBe('可见')
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visibleOn')?.label).toBe('条件')
    expect(bNodes.some((n) => n.name === 'disabled')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'wrapper', label: '包裹' })
    manager.buildPanels()
    manager.getPluginProperties('wrapper')
    manager.getPluginStyles('wrapper')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.name === 'size')).toHaveLength(1)
    expect(manager.getPluginStyles('wrapper')).toEqual([])
    expect(manager.getPluginProperties('wrapper')).toHaveLength(WRAPPER_PROPERTIES.length)

    const legacyKeys = (legacyFieldsForPanel('wrapper') || []).map((f) => f.key)
    expect(new Set(legacyKeys).size).toBe(legacyKeys.length)
    const tpKeys = typeProps.wrapper.map((f) => f.key)
    expect(new Set(tpKeys).size).toBe(tpKeys.length)
    const ftKeys = fieldsForType('wrapper').map((f) => f.key)
    expect(new Set(ftKeys).size).toBe(ftKeys.length)
    expect(WRAPPER_CONTRACT.properties).toBe(WRAPPER_PROPERTIES)
    expect(panelBodyForType('wrapper')).toBeTruthy()
  })
})
