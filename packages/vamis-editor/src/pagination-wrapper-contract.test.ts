import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { registerRenderer } from '@maxid-open/vamis-core'
import { hasDedicatedPanel, buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, panelBodyForType, typeProps } from './panels'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { composeStyleContractPanel, resolveEditorStyles } from './style-contract'
import { EditorManager } from './manager'
import './builtins'
import {
  PAGINATION_WRAPPER_CONTRACT,
  PAGINATION_WRAPPER_LOCALES,
  PAGINATION_WRAPPER_PROPERTIES,
  PAGINATION_WRAPPER_STYLES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'

registerRenderer({ type: 'pagination-wrapper', name: 'PaginationWrapper', component: { name: 'PaginationWrapperContractStub' } })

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

function fieldOccurrences(nodes: SchemaObject[], key: string): SchemaObject[] {
  return allNodes(nodes).filter((n) => n.name === key || (n.panelCustomControl === true && n.fieldName === key))
}

const NINE_NAMES = [
  'body',
  'perPage',
  'position',
  'inputName',
  'outputName',
  'showPageInput',
  'maxButtons',
  'mode',
  'ellipsisPageGap',
]

describe('B-L02 CCP-010 pagination-wrapper canonical contract', () => {
  it('registers canonical pagination-wrapper with initial audited properties and complete locale packs', () => {
    const lookup = getComponentContract('pagination-wrapper')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('pagination-wrapper')
    expect(lookup.contract.type).toBe('pagination-wrapper')
    expect(lookup.contract.protocol).toBe(1)

    expect(PAGINATION_WRAPPER_STYLES).toEqual([])
    expect(lookup.contract.styles).toEqual([])
    const props = lookup.contract.properties || []
    const perPage = props.find((p) => p.name === 'perPage')!
    expect(perPage).toMatchObject({ valueType: 'number', edit: 'auto', labelKey: 'PaginationWrapper.property.perPage' })
    expect(perPage.defaultValue).toBeUndefined()
    const position = props.find((p) => p.name === 'position')!
    expect(position).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(position.options?.map((o) => o.value)).toEqual(['top', 'bottom', 'none'])
    expect(position.defaultValue).toBeUndefined()
    expect(props.map((p) => p.name)).toEqual(NINE_NAMES)
    expect(PAGINATION_WRAPPER_CONTRACT.properties).toBe(PAGINATION_WRAPPER_PROPERTIES)

    const localeLookup = getComponentContractLocales('pagination-wrapper')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(localeLookup.locales).toBe(PAGINATION_WRAPPER_LOCALES)
    expect(validateComponentContractLocales(lookup.contract, PAGINATION_WRAPPER_LOCALES)).toEqual([])
    const zh = PAGINATION_WRAPPER_LOCALES['zh-CN']
    const en = PAGINATION_WRAPPER_LOCALES['en-US']
    expect(Object.keys(zh)).toEqual(Object.keys(en))
    for (const key of Object.keys(zh)) {
      expect(zh[key].trim().length).toBeGreaterThan(0)
      expect(en[key].trim().length).toBeGreaterThan(0)
    }
  })

  it('replaces non-dedicated fallback with a dedicated contract-ref panel with zero diagnostics on build and Manager paths', () => {
    expect(hasDedicatedPanel('pagination-wrapper')).toBe(true)
    const byName = new Map(PAGINATION_WRAPPER_PROPERTIES.map((p) => [p.name, p]))
    expect(byName.get('body')).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(byName.get('mode')?.options?.map((o) => o.value)).toEqual(['normal', 'simple'])
    expect(byName.get('mode')?.defaultValue).toBeUndefined()
    expect(byName.get('maxButtons')?.defaultValue).toBeUndefined()
    expect(byName.get('showPageInput')).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(byName.get('inputName')).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(byName.get('outputName')).toMatchObject({ valueType: 'string', edit: 'auto' })

    const refNames = ['body', 'perPage', 'position', 'inputName', 'outputName', 'showPageInput', 'maxButtons', 'mode']
    const raw = buildPanelBody('pagination-wrapper', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of refNames) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)).toHaveLength(1)
    }
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)
    expect(rawNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.'))).toBe(false)

    const propsRes = resolveEditorProperties({ type: 'pagination-wrapper' })
    expect(propsRes.source).toBe('contract')
    expect(propsRes.canonicalType).toBe('pagination-wrapper')
    const pComp = composePropertyContractPanel(raw, propsRes.properties, { type: 'pagination-wrapper', autoCollect: true, enabled: true, strict: false })
    expect(pComp.diagnostics).toEqual([])
    const styleRes = resolveEditorStyles({ type: 'pagination-wrapper' })
    expect(styleRes.source).toBe('contract')
    expect(styleRes.styles).toEqual([])
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, { type: 'pagination-wrapper', autoCollect: true, enabled: true, strict: false })
    expect(sComp.diagnostics).toEqual([])

    const built = buildPanelBody('pagination-wrapper', { schema: { type: 'pagination-wrapper' } })!
    for (const name of NINE_NAMES) {
      expect(fieldOccurrences(built, name)).toHaveLength(1)
    }
    expect(fieldOccurrences(built, 'ellipsisPageGap')[0]).toMatchObject({ type: 'input-number', __editorContractAuto: true })
    expect(fieldOccurrences(built, 'body')[0].type).toBe('contract-property-readonly')

    const manager = new EditorManager({ autoFocus: true }, { type: 'pagination-wrapper', label: '分页容器' })
    manager.buildPanels()
    manager.getPluginProperties('pagination-wrapper')
    manager.getPluginStyles('pagination-wrapper')
    manager.getPluginEvents('pagination-wrapper')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    for (const name of NINE_NAMES) {
      expect(fieldOccurrences(mBody, name)).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginProperties('pagination-wrapper')?.map((p) => p.name)).toEqual(NINE_NAMES)
    expect(manager.getPluginStyles('pagination-wrapper')).toEqual([])
    expect(panelBodyForType('pagination-wrapper')).toBeTruthy()

    for (const keys of [
      (legacyFieldsForPanel('pagination-wrapper') || []).map((f) => f.key),
      typeProps['pagination-wrapper'].map((f) => f.key),
      fieldsForType('pagination-wrapper').map((f) => f.key),
    ]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
