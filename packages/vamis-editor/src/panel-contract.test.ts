import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import {
  PANEL_CONTRACT,
  PANEL_PROPERTIES,
  PANEL_STYLES,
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

registerRenderer({ type: 'panel', name: 'Panel', component: { name: 'PanelContractStub' } })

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

function propertyTabNodes(body: SchemaObject[]): SchemaObject[] {
  const root = body.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
  const tab = (root.tabs as SchemaObject[]).find((t) => (t.__editorId ? t.__editorId === 'properties' : t.title === '属性'))!
  return allNodes(tab.body)
}

describe('B-L01 CCP-011 Panel canonical contract', () => {
  it('registers protocol 1 canonical panel with initial behavior properties, dynamic defaults unset and complete locale packs excluding core Panel.collapse', () => {
    const lookup = getComponentContract('panel')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('panel')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('panel')

    const props = lookup.contract.properties || []
    for (const name of ['collapsible', 'affixFooter', 'subFormMode']) {
      const p = props.find((item) => item.name === name)!
      expect(p, name).toBeTruthy()
      expect(p.defaultValue).toBeUndefined()
      expect(p.labelKey.startsWith('Panel.property.')).toBe(true)
    }
    expect(props.find((p) => p.name === 'collapsible')).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(props.find((p) => p.name === 'affixFooter')).toMatchObject({ valueType: 'boolean', edit: 'auto', accepts: ['always'] })
    expect(props.find((p) => p.name === 'subFormMode')?.options?.map((o) => o.value)).toEqual(['', 'normal', 'inline', 'horizontal'])
    expect(lookup.contract.styles).toBe(PANEL_STYLES)

    const localeLookup = getComponentContractLocales('panel')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    const zh = localeLookup.locales['zh-CN']
    const en = localeLookup.locales['en-US']
    expect('Panel.collapse' in zh).toBe(false)
    expect('Panel.collapse' in en).toBe(false)
    expect(Object.keys(zh)).toEqual(Object.keys(en))
    for (const key of Object.keys(zh)) {
      expect(zh[key].trim().length).toBeGreaterThan(0)
      expect(en[key].trim().length).toBeGreaterThan(0)
    }
  })

  it('replaces handwritten initial behavior controls with contract-property refs and has unique selects/switches, state group and zero build/Manager diagnostics', () => {
    const raw = buildPanelBody('panel', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of ['collapsible', 'affixFooter', 'subFormMode']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), name).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name), `raw ${name}`).toEqual([])
    }

    const propsRes = resolveEditorProperties({ type: 'panel' })
    expect(propsRes.source).toBe('contract')
    const pComp = composePropertyContractPanel(raw, propsRes.properties, { type: 'panel', autoCollect: true, enabled: true, strict: false })
    const styleRes = resolveEditorStyles({ type: 'panel' })
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, { type: 'panel', autoCollect: true, enabled: true, strict: false })
    expect(pComp.diagnostics).toEqual([])
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual(styleRes.styles.map((s) => s.className))

    const built = buildPanelBody('panel', { schema: { type: 'panel' } })!
    const bNodes = allNodes(built)
    const collapsibleNodes = bNodes.filter((n) => n.name === 'collapsible')
    const affixNodes = bNodes.filter((n) => n.name === 'affixFooter')
    const modeNodes = bNodes.filter((n) => n.name === 'subFormMode')
    expect(collapsibleNodes).toHaveLength(1)
    expect(collapsibleNodes[0].type).toBe('switch')
    expect(collapsibleNodes[0].value).toBeUndefined()
    expect(affixNodes).toHaveLength(1)
    expect(affixNodes[0].type).toBe('switch')
    expect(affixNodes[0].value).toBeUndefined()
    expect(modeNodes).toHaveLength(1)
    expect(modeNodes[0].type).toBe('select')
    expect(modeNodes[0].value).toBeUndefined()
    expect((modeNodes[0].options as Array<{ value: string }>).map((o) => o.value)).toEqual(['', 'normal', 'inline', 'horizontal'])

    const propTab = propertyTabNodes(built)
    const stateGroup = (built.find((n) => n.type === 'tabs')!.tabs as SchemaObject[])
      .map((t) => (t.body as SchemaObject[]) || [])
      .flat()
      .find((g) => (g.__editorId === 'state' || g.title === '状态'))!
    expect(propTab.some((n) => n.name === 'visible')).toBe(true)
    expect(stateGroup).toBeTruthy()
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visible')?.label).toBe('可见')
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visibleOn')?.label).toBe('条件')
    expect(bNodes.some((n) => n.name === 'disabled')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'panel', label: '面板', title: '标题', body: [] })
    manager.buildPanels()
    manager.getPluginProperties('panel')
    manager.getPluginStyles('panel')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.name === 'collapsible')).toHaveLength(1)
    expect(manager.getPluginProperties('panel')?.map((p) => p.name)).toEqual(PANEL_PROPERTIES.map((p) => p.name))

    const legacyKeys = (legacyFieldsForPanel('panel') || []).map((f) => f.key)
    expect(new Set(legacyKeys).size).toBe(legacyKeys.length)
    const tpKeys = typeProps.panel.map((f) => f.key)
    expect(new Set(tpKeys).size).toBe(tpKeys.length)
    const ftKeys = fieldsForType('panel').map((f) => f.key)
    expect(new Set(ftKeys).size).toBe(ftKeys.length)
    expect(PANEL_CONTRACT.properties).toBe(PANEL_PROPERTIES)
    expect(panelBodyForType('panel')).toBeTruthy()
  })
})
