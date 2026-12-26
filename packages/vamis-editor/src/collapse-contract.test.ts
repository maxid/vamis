import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { registerRenderer } from '@maxid-open/vamis-core'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'collapse', name: 'Collapse', component: { name: 'CollapseContractStub' } })
import { makeTranslator } from '@maxid-open/vamis-core'
import {
  COLLAPSE_CONTRACT,
  COLLAPSE_LOCALES,
  COLLAPSE_NON_PROPERTY_FIELDS,
  COLLAPSE_PROPERTIES,
  COLLAPSE_STYLES,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'

describe('B-L02 CCP-003 canonical collapse contract', () => {
  it('registers canonical collapse separately from collapse-group with initial boolean properties, empty styles and core Panel.collapse key reuse', () => {
    const lookup = getComponentContract('collapse')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('collapse')
    expect(lookup.contract.type).toBe('collapse')
    expect(lookup.contract.protocol).toBe(1)
    expect(COLLAPSE_STYLES).toEqual([])
    expect(lookup.contract.styles).toEqual([])
    expect(COLLAPSE_CONTRACT.properties).toBe(COLLAPSE_PROPERTIES)

    const collapsed = COLLAPSE_PROPERTIES.find((p) => p.name === 'collapsed')!
    expect(collapsed).toMatchObject({ valueType: 'boolean', edit: 'auto', labelKey: 'Collapse.property.collapsed' })
    expect(collapsed.defaultValue).toBeUndefined()
    const collapsable = COLLAPSE_PROPERTIES.find((p) => p.name === 'collapsable')!
    expect(collapsable).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: true })
    const showArrow = COLLAPSE_PROPERTIES.find((p) => p.name === 'showArrow')!
    expect(showArrow).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: true })

    expect(COLLAPSE_NON_PROPERTY_FIELDS.disabled).toBeTruthy()
    expect(COLLAPSE_NON_PROPERTY_FIELDS.disabled.owner).toContain('状态')
    expect(COLLAPSE_NON_PROPERTY_FIELDS.disabled.owner).toContain('DISABLED_PANEL_TYPES')
    expect(COLLAPSE_PROPERTIES.some((p) => p.name === 'disabled')).toBe(false)
    expect(lookup.contract.type).not.toBe('collapse-group')

    const localeLookup = getComponentContractLocales('collapse')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(localeLookup.locales).toBe(COLLAPSE_LOCALES)
    expect(validateComponentContractLocales(lookup.contract, COLLAPSE_LOCALES)).toEqual([])
    expect('Panel.collapse' in COLLAPSE_LOCALES['zh-CN']).toBe(false)
    expect(Object.keys(COLLAPSE_LOCALES['zh-CN']).some((k) => k.includes('.runtime.'))).toBe(false)
    expect(makeTranslator('zh-CN')('Panel.collapse')).toBe('折叠')
    expect(makeTranslator('en-US')('Panel.collapse')).toBe('Collapse')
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

describe('B-L02 collapse dedicated panel R2', () => {
  it('replaces handwritten controls with contract-property refs for 10 properties, keeps disabled only in state group and zero diagnostics', () => {
    const ten = ['collapsed', 'collapsable', 'showArrow', 'title', 'header', 'label', 'key', 'body', 'expandIcon', 'expandIconPosition']
    expect(COLLAPSE_PROPERTIES.map((p) => p.name)).toEqual(expect.arrayContaining(ten))
    const byName = new Map(COLLAPSE_PROPERTIES.map((p) => [p.name, p]))
    for (const k of ['title', 'header', 'label', 'key']) expect(byName.get(k)?.edit).toBe('custom')
    for (const k of ['body', 'expandIcon']) expect(byName.get(k)).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(byName.get('expandIconPosition')?.options?.map((o) => o.value)).toEqual(['left', 'right'])

    const raw = buildPanelBody('collapse', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of ten) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name)).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name)).toHaveLength(0)
    }
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('collapse', { schema: { type: 'collapse' } })!
    const bNodes = allNodes(built)
    for (const name of COLLAPSE_PROPERTIES.map((p) => p.name)) {
      expect(bNodes.filter((n) => n.__editorContractField === name)).toHaveLength(1)
    }
    expect(new Set(bNodes.map((n) => n.__editorContractField).filter(Boolean)).size).toBe(COLLAPSE_PROPERTIES.length)
    expect(bNodes.filter((n) => n.name === 'disabled')).toHaveLength(1)
    expect(bNodes.find((n) => n.name === 'disabled')?.__editorContractField).toBeUndefined()

    const withObj = buildPanelBody('collapse', { schema: { type: 'collapse', title: { type: 'tpl', tpl: '对象标题' }, header: '字符串头' } })!
    expect(allNodes(withObj).find((n) => n.__editorContractField === 'title')?.type).toBe('contract-property-readonly')
    const strHeader = allNodes(withObj).find((n) => n.__editorContractField === 'header')
    expect(strHeader?.type).toBe('input-text')
    expect(strHeader?.__editorKeepEmptyString).toBe(true)

    const withKey = buildPanelBody('collapse', { schema: { type: 'collapse', key: 0 } })!
    const keyNode = allNodes(withKey).find((n) => n.__editorContractField === 'key')!
    expect(keyNode.type).toBe('input-text')
    expect((keyNode.pipeOut as (v: unknown) => unknown)('0')).toBe(0)
    expect((keyNode.pipeOut as (v: unknown) => unknown)('sec-a')).toBe('sec-a')

    const manager = new EditorManager({ autoFocus: true }, { type: 'collapse', label: '折叠器' })
    manager.buildPanels()
    manager.getPluginProperties('collapse')
    manager.getPluginStyles('collapse')
    manager.getPluginEvents('collapse')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    for (const name of COLLAPSE_PROPERTIES.map((p) => p.name)) {
      expect(allNodes(mBody).filter((n) => n.__editorContractField === name), `missing ${name} in manager`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    for (const keys of [
      (legacyFieldsForPanel('collapse') || []).map((f) => f.key),
      typeProps.collapse.map((f) => f.key),
      fieldsForType('collapse').map((f) => f.key),
    ]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
