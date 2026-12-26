import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { registerRenderer } from '@maxid-open/vamis-core'
import { hasDedicatedPanel, buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, panelBodyForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'
import {
  PAGINATION_CONTRACT,
  PAGINATION_LOCALES,
  PAGINATION_PROPERTIES,
  PAGINATION_STYLES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'

describe('B-L02 CCP-009 pagination canonical contract', () => {
  it('registers canonical pagination with initial mode/size/perPage properties and complete locale packs without polluting pager events', () => {
    const lookup = getComponentContract('pagination')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('pagination')
    expect(lookup.contract.type).toBe('pagination')
    expect(lookup.contract.protocol).toBe(1)
    expect(PAGINATION_STYLES).toEqual([])
    expect(lookup.contract.styles).toEqual([])

    const mode = PAGINATION_PROPERTIES.find((p) => p.name === 'mode')
    expect(mode).toMatchObject({ valueType: 'string', edit: 'auto', labelKey: 'Pagination.property.mode' })
    expect(mode?.options?.map((o) => o.value)).toEqual(['normal', 'simple'])
    expect(mode?.defaultValue).toBeUndefined()
    const size = PAGINATION_PROPERTIES.find((p) => p.name === 'size')
    expect(size?.options?.map((o) => o.value)).toEqual(['sm', 'md'])
    const perPage = PAGINATION_PROPERTIES.find((p) => p.name === 'perPage')
    expect(perPage).toMatchObject({ valueType: 'number', edit: 'auto' })
    expect(perPage?.defaultValue).toBeUndefined()
    expect(PAGINATION_CONTRACT.properties).toBe(PAGINATION_PROPERTIES)

    expect(getComponentContract('pager')).toMatchObject({ status: 'found', canonicalType: 'pagination' })

    const localeLookup = getComponentContractLocales('pagination')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(localeLookup.locales).toBe(PAGINATION_LOCALES)
    expect(validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(PAGINATION_STYLES).toHaveLength(0)
  })
})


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

describe('B-L02 pagination dedicated panel slice R2', () => {
  it('creates a dedicated contract-ref panel for mode/size/perPage and 7 page/widget properties with zero diagnostics', () => {
    registerRenderer({ type: 'pagination', name: 'Pagination', component: { name: 'PaginationContractStub' } })
    expect(hasDedicatedPanel('pagination')).toBe(true)
    const expected10 = ['mode', 'size', 'perPage', 'total', 'lastPage', 'activePage', 'value', 'showPerPage', 'showPageInput', 'hasNext']
    expect(PAGINATION_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(expected10))

    const raw = buildPanelBody('pagination', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of expected10) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name)).toHaveLength(0)
    }
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('pagination', { schema: { type: 'pagination' } })!
    const builtNodes = allNodes(built)
    for (const name of expected10) {
      expect(builtNodes.filter((n) => n.name === name)).toHaveLength(1)
    }
    const edge = buildPanelBody('pagination', { schema: { type: 'pagination', activePage: null, mode: 'legacy-mode', perPage: 0 } })!
    const eNodes = allNodes(edge)
    expect(eNodes.find((n) => n.__editorContractField === 'activePage')?.type).toBe('contract-property-readonly')
    expect(eNodes.find((n) => n.__editorContractField === 'perPage')?.type).toBe('input-number')
    expect(eNodes.find((n) => n.name === 'mode')?.type).toBe('select')
    expect(builtNodes.find((n) => n.name === 'mode')?.clearable).toBe(true)
    expect(builtNodes.find((n) => n.name === 'size')?.clearable).toBe(true)
    expect(builtNodes.filter((n) => n.name === 'disabled')).toHaveLength(1)

    const manager = new EditorManager({ autoFocus: true }, { type: 'pagination', label: '分页' })
    manager.buildPanels()
    manager.getPluginProperties('pagination')
    manager.getPluginStyles('pagination')
    manager.getPluginEvents('pagination')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = allNodes(mBody)
    for (const name of expected10) expect(mNodes.filter((n) => n.name === name)).toHaveLength(1)
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginProperties('pagination')?.map((p) => p.name)).toEqual(expect.arrayContaining(expected10))
    expect(manager.getPluginStyles('pagination')).toEqual([])
    expect(panelBodyForType('pagination')).toBeTruthy()
    for (const keys of [
      (legacyFieldsForPanel('pagination') || []).map((f) => f.key),
      typeProps.pagination.map((f) => f.key),
      fieldsForType('pagination').map((f) => f.key),
    ]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
