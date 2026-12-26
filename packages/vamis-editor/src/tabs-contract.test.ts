import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'tabs', name: 'Tabs', component: { name: 'TabsContractStub' } })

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
  TABS_CONTRACT,
  TABS_LOCALES,
  TABS_PROPERTIES,
  TABS_STYLES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'

describe('B-L02 CCP-012 tabs canonical contract', () => {
  it('registers canonical tabs with initial tabsMode (9 runtime modes) and sidePosition, three top-level styles and valid locale packs', () => {
    const lookup = getComponentContract('tabs')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('tabs')
    expect(lookup.contract.type).toBe('tabs')
    expect(lookup.contract.protocol).toBe(1)
    expect(TABS_STYLES).toHaveLength(3)
    expect(TABS_CONTRACT.properties).toBe(TABS_PROPERTIES)

    const mode = TABS_PROPERTIES.find((p) => p.name === 'tabsMode')!
    expect(mode).toMatchObject({ valueType: 'string', edit: 'auto', labelKey: 'Tabs.property.tabsMode' })
    expect(mode.options?.map((o) => o.value)).toEqual([
      'line', 'card', 'radio', 'vertical', 'chrome', 'simple', 'strong', 'tiled', 'sidebar',
    ])
    expect(mode.defaultValue).toBeUndefined()
    const side = TABS_PROPERTIES.find((p) => p.name === 'sidePosition')!
    expect(side.options?.map((o) => o.value)).toEqual(['left', 'right'])

    const localeLookup = getComponentContractLocales('tabs')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(localeLookup.locales).toBe(TABS_LOCALES)
    expect(validateComponentContractLocales(lookup.contract, TABS_LOCALES)).toEqual([])
    expect('Tabs.close' in TABS_LOCALES['zh-CN']).toBe(false)
  })
})

describe('B-L02 tabs panel property layout T-R2', () => {
  it('replaces handwritten tabsMode/defaultKey/activeKey/source controls with contract refs, keeps one list-items-editor for tabs and readonly toolbar with zero diagnostics', () => {
    expect(TABS_PROPERTIES.map((p) => p.name)).toEqual(
      expect.arrayContaining(['tabs', 'source', 'defaultKey', 'activeKey', 'toolbar']),
    )
    expect(TABS_PROPERTIES.length).toBeGreaterThanOrEqual(7)

    const raw = buildPanelBody('tabs', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of ['tabsMode', 'sidePosition', 'defaultKey', 'activeKey', 'source', 'toolbar']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name)).toHaveLength(0)
    }
    expect(rawNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'tabs')).toHaveLength(1)
    expect(rawNodes.some((n) => n.type === 'contract-property' && n.name === 'tabs')).toBe(false)

    const built = buildPanelBody('tabs', { schema: { type: 'tabs', tabs: [{ title: 'A' }] } })!
    const bNodes = allNodes(built)
    expect(bNodes.filter((n) => n.name === 'tabs' || n.fieldName === 'tabs')).toHaveLength(1)
    expect(bNodes.find((n) => n.name === 'tabs')?.type).toBe('list-items-editor')
    expect(bNodes.find((n) => n.__editorContractField === 'tabs')).toBeUndefined()
    const dk = bNodes.find((n) => n.name === 'defaultKey')!
    expect(dk.type).toBe('input-text')
    expect((dk.pipeOut as (v: unknown) => unknown)('2')).toBe(2)
    expect((dk.pipeOut as (v: unknown) => unknown)('tab-a')).toBe('tab-a')
    const ak = bNodes.find((n) => n.name === 'activeKey')!
    expect((ak.pipeOut as (v: unknown, data?: unknown) => unknown)('', {})).toBe('')
    expect(bNodes.find((n) => n.__editorContractField === 'toolbar')?.type).toBe('contract-property-readonly')

    const arrSourceBuilt = buildPanelBody('tabs', { schema: { type: 'tabs', source: ['a'] } })!
    expect(allNodes(arrSourceBuilt).find((n) => n.__editorContractField === 'source')?.type).toBe('contract-property-readonly')

    const manager = new EditorManager({ autoFocus: true }, { type: 'tabs', label: '选项卡' })
    manager.buildPanels()
    manager.getPluginProperties('tabs')
    manager.getPluginStyles('tabs')
    manager.getPluginEvents('tabs')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(allNodes(mBody).filter((n) => n.name === 'tabs' || n.fieldName === 'tabs')).toHaveLength(1)
    for (const name of ['tabsMode', 'sidePosition', 'defaultKey', 'activeKey', 'source', 'toolbar']) {
      expect(allNodes(mBody).filter((n) => n.__editorContractField === name)).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    for (const keys of [
      (legacyFieldsForPanel('tabs') || []).map((f) => f.key),
      typeProps.tabs.map((f) => f.key),
      fieldsForType('tabs').map((f) => f.key),
    ]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
