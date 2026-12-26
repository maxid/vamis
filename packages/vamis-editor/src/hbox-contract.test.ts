import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import {
  HBOX_CONTRACT,
  HBOX_PROPERTIES,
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

registerRenderer({ type: 'hbox', name: 'HBox', component: { name: 'HBoxContractStub' } })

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

describe('B-L01 CCP-008 HBox canonical contract', () => {
  it('registers protocol 1 canonical hbox with initial gap/align options, explicit empty styles and complete locale packs', () => {
    const lookup = getComponentContract('hbox')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('hbox')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('hbox')
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const gap = props.find((p) => p.name === 'gap')!
    const align = props.find((p) => p.name === 'align')!
    expect(gap).toMatchObject({ labelKey: 'HBox.property.gap', valueType: 'string', edit: 'auto' })
    expect(gap.defaultValue).toBeUndefined()
    expect(gap.options?.map((o) => o.value)).toEqual(['xs', 'sm', 'base', 'none', 'md', 'lg'])
    expect(align).toMatchObject({ labelKey: 'HBox.property.align', valueType: 'string', edit: 'auto' })
    expect(align.defaultValue).toBeUndefined()
    expect(align.options?.map((o) => o.value)).toEqual(['left', 'right', 'center', 'between'])

    const localeLookup = getComponentContractLocales('hbox')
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

  it('creates dedicated contract-ref hbox panel replacing key-dependent fallback with unique gap/align selects, general appearance slots, empty styles and zero diagnostics', () => {
    expect(hasDedicatedPanel('hbox')).toBe(true)
    expect(panelBodyForType('hbox')).toBeTruthy()
    const raw = buildPanelBody('hbox', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of ['gap', 'align']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), name).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name)).toEqual([])
    }

    const propsRes = resolveEditorProperties({ type: 'hbox' })
    expect(propsRes.source).toBe('contract')
    const pComp = composePropertyContractPanel(raw, propsRes.properties, { type: 'hbox', autoCollect: true, enabled: true, strict: false })
    const styleRes = resolveEditorStyles({ type: 'hbox' })
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, { type: 'hbox', autoCollect: true, enabled: true, strict: false })
    expect(pComp.diagnostics).toEqual([])
    expect(sComp.diagnostics).toEqual([])
    expect(sComp.consumed).toEqual([])

    const built = buildPanelBody('hbox', { schema: { type: 'hbox' } })!
    const bNodes = allNodes(built)
    for (const prop of HBOX_PROPERTIES.filter((p) => p.name === 'gap' || p.name === 'align')) {
      const found = bNodes.filter((n) => n.name === prop.name)
      expect(found, prop.name).toHaveLength(1)
      expect(found[0].type).toBe('select')
      expect((found[0].options as Array<{ value: string }>).map((o) => o.value)).toEqual(prop.options?.map((o) => o.value))
      expect(found[0].value).toBeUndefined()
    }
    expect(bNodes.filter((n) => n.name === 'className')).toHaveLength(1)
    expect(bNodes.filter((n) => n.type === 'theme-base-fields')).toHaveLength(0)

    const root = built.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
    const propTab = (root.tabs as SchemaObject[]).find((t) => (t.__editorId ? t.__editorId === 'properties' : t.title === '属性'))!
    const stateGroup = (propTab.body as SchemaObject[]).find((g) => (g.__editorId === 'state' || g.title === '状态'))!
    expect(stateGroup).toBeTruthy()
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visible')?.label).toBe('可见')
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visibleOn')?.label).toBe('条件')
    expect(bNodes.some((n) => n.name === 'disabled')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'hbox', label: 'HBox', columns: [{ body: [{ type: 'tpl', tpl: 'A' }] }] })
    manager.buildPanels()
    manager.getPluginProperties('hbox')
    manager.getPluginStyles('hbox')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.name === 'gap')).toHaveLength(1)
    expect(allNodes(mBody).filter((n) => n.name === 'align')).toHaveLength(1)
    expect(manager.getPluginStyles('hbox')).toEqual([])
    expect(manager.getPluginProperties('hbox')).toHaveLength(HBOX_PROPERTIES.length)

    const legacyKeys = (legacyFieldsForPanel('hbox') || []).map((f) => f.key)
    expect(new Set(legacyKeys).size).toBe(legacyKeys.length)
    const tpKeys = typeProps.hbox.map((f) => f.key)
    expect(new Set(tpKeys).size).toBe(tpKeys.length)
    const ftKeys = fieldsForType('hbox').map((f) => f.key)
    expect(new Set(ftKeys).size).toBe(ftKeys.length)
    expect(HBOX_CONTRACT.properties).toBe(HBOX_PROPERTIES)
  })
})
