import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { hasDedicatedPanel, buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'portlet', name: 'Portlet', component: { name: 'PortletContractStub' } })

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
  PORTLET_CONTRACT,
  PORTLET_LOCALES,
  PORTLET_PROPERTIES,
  PORTLET_STYLES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'

describe('B-L02 CCP-014 portlet canonical contract', () => {
  it('registers canonical portlet with initial tabsMode (9 runtime modes) and description properties, empty styles and valid locale packs', () => {
    const lookup = getComponentContract('portlet')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('portlet')
    expect(lookup.contract.type).toBe('portlet')
    expect(lookup.contract.protocol).toBe(1)
    expect(PORTLET_STYLES).toEqual([])
    expect(lookup.contract.styles).toEqual([])
    expect(PORTLET_CONTRACT.properties).toBe(PORTLET_PROPERTIES)

    const mode = PORTLET_PROPERTIES.find((p) => p.name === 'tabsMode')!
    expect(mode).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(mode.options?.map((o) => o.value)).toEqual([
      'line', 'card', 'radio', 'vertical', 'chrome', 'simple', 'strong', 'tiled', 'sidebar',
    ])
    expect(mode.defaultValue).toBeUndefined()
    const desc = PORTLET_PROPERTIES.find((p) => p.name === 'description')!
    expect(desc).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(desc.defaultValue).toBeUndefined()

    const localeLookup = getComponentContractLocales('portlet')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(localeLookup.locales).toBe(PORTLET_LOCALES)
    expect(validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
  })
})

describe('B-L02 portlet dedicated panel P-R2', () => {
  it('replaces non-dedicated fallback with a dedicated contract-ref panel for 7 properties with readonly arrays and zero diagnostics on build and Manager paths', () => {
    expect(hasDedicatedPanel('portlet')).toBe(true)
    expect(PORTLET_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(['hideHeader', 'divider', 'mountOnEnter', 'tabs', 'toolbar']))
    expect(PORTLET_PROPERTIES).toHaveLength(12)
    const byName = new Map(PORTLET_PROPERTIES.map((p) => [p.name, p]))
    expect(byName.get('divider')).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: true })
    expect(byName.get('hideHeader')?.defaultValue).toBeUndefined()
    expect(byName.get('mountOnEnter')?.defaultValue).toBeUndefined()
    expect(byName.get('tabs')).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(byName.get('toolbar')).toMatchObject({ valueType: 'array', edit: 'custom' })

    const refs = ['tabsMode', 'description', 'hideHeader', 'divider', 'mountOnEnter', 'tabs', 'toolbar']
    const raw = buildPanelBody('portlet', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of refs) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name)).toHaveLength(0)
    }
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('portlet', { schema: { type: 'portlet', tabs: [{ title: 't1' }] } })!
    for (const name of refs) expect(allNodes(built).filter((n) => n.__editorContractField === name)).toHaveLength(1)
    expect(allNodes(built).find((n) => n.__editorContractField === 'tabs')?.type).toBe('contract-property-readonly')
    expect(allNodes(built).find((n) => n.__editorContractField === 'toolbar')?.type).toBe('contract-property-readonly')
    expect(allNodes(built).find((n) => n.name === 'className')).toBeTruthy()

    const manager = new EditorManager({ autoFocus: true }, { type: 'portlet', label: '门户栏目' })
    manager.buildPanels()
    manager.getPluginProperties('portlet')
    manager.getPluginStyles('portlet')
    manager.getPluginEvents('portlet')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    for (const name of refs) expect(allNodes(mBody).filter((n) => n.__editorContractField === name)).toHaveLength(1)
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginProperties('portlet')).toHaveLength(12)
    expect(manager.getPluginStyles('portlet')).toEqual([])
    for (const keys of [
      (legacyFieldsForPanel('portlet') || []).map((f) => f.key),
      typeProps.portlet.map((f) => f.key),
      fieldsForType('portlet').map((f) => f.key),
    ]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
