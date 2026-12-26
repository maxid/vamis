import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import {
  FLEX_CONTRACT,
  FLEX_PROPERTIES,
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

registerRenderer({ type: 'flex', name: 'Flex', component: { name: 'FlexContractStub' } })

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

describe('B-L01 CCP-005 Flex canonical contract', () => {
  it('registers protocol 1 canonical flex with initial layout properties, no static dynamic defaults and complete locale packs', () => {
    const lookup = getComponentContract('flex')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('flex')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('flex')

    const props = lookup.contract.properties || []
    const direction = props.find((p) => p.name === 'direction')!
    const justify = props.find((p) => p.name === 'justify')!
    expect(direction).toMatchObject({ labelKey: 'Flex.property.direction', valueType: 'string', edit: 'auto' })
    expect(direction.defaultValue).toBeUndefined()
    expect(direction.options?.map((o) => o.value)).toEqual(['row', 'column', 'row-reverse', 'column-reverse'])
    expect(justify).toMatchObject({ labelKey: 'Flex.property.justify', valueType: 'string', edit: 'auto' })
    expect(justify.defaultValue).toBeUndefined()
    expect(justify.options?.map((o) => o.value)).toEqual([
      'start',
      'flex-start',
      'center',
      'end',
      'flex-end',
      'space-around',
      'space-between',
      'space-evenly',
    ])

    const localeLookup = getComponentContractLocales('flex')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    const zh = localeLookup.locales['zh-CN']
    const en = localeLookup.locales['en-US']
    expect(validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(Object.keys(zh)).toEqual(Object.keys(en))
    for (const key of Object.keys(zh)) {
      expect(zh[key].trim().length).toBeGreaterThan(0)
      expect(en[key].trim().length).toBeGreaterThan(0)
    }
  })

  it('adds alignItems and rewrites flex layout panel to contract-property refs with unique select options, state group and zero build/Manager diagnostics', () => {
    const names = FLEX_PROPERTIES.map((p) => p.name)
    expect(names).toEqual(expect.arrayContaining(['direction', 'justify', 'alignItems']))
    expect(FLEX_PROPERTIES.find((p) => p.name === 'alignItems')).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(FLEX_PROPERTIES.find((p) => p.name === 'alignItems')?.defaultValue).toBeUndefined()
    expect(FLEX_PROPERTIES.find((p) => p.name === 'alignItems')?.options?.map((o) => o.value)).toEqual([
      'stretch',
      'start',
      'flex-start',
      'flex-end',
      'end',
      'center',
      'baseline',
    ])

    const raw = buildPanelBody('flex', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const field of ['direction', 'justify', 'alignItems']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === field), field).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === field), `raw ${field}`).toEqual([])
    }

    const propsRes = resolveEditorProperties({ type: 'flex' })
    expect(propsRes.source).toBe('contract')
    const pComp = composePropertyContractPanel(raw, propsRes.properties, { type: 'flex', autoCollect: true, enabled: true, strict: false })
    const styleRes = resolveEditorStyles({ type: 'flex' })
    const sComp = composeStyleContractPanel(pComp.body, styleRes.styles, { type: 'flex', autoCollect: true, enabled: true, strict: false })
    expect(pComp.diagnostics).toEqual([])
    expect(sComp.diagnostics).toEqual([])

    const built = buildPanelBody('flex', { schema: { type: 'flex' } })!
    const bNodes = allNodes(built)
    for (const prop of FLEX_PROPERTIES.filter((p) => p.edit === 'auto' && p.name !== 'alignContent')) {
      const matches = bNodes.filter((n) => n.name === prop.name)
      expect(matches, prop.name).toHaveLength(1)
      if (prop.options) {
        expect(matches[0].type).toBe('select')
        expect((matches[0].options as Array<{ value: string }>).map((o) => o.value)).toEqual(prop.options.map((o) => o.value))
        expect(matches[0].value).toBeUndefined()
      }
    }

    const root = built.find((n) => n.type === 'tabs' && Array.isArray(n.tabs))!
    const propTab = (root.tabs as SchemaObject[]).find((t) => (t.__editorId ? t.__editorId === 'properties' : t.title === '属性'))!
    const stateGroup = (propTab.body as SchemaObject[]).find((g) => (g.__editorId === 'state' || g.title === '状态'))!
    expect(stateGroup).toBeTruthy()
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visible')?.label).toBe('可见')
    expect((stateGroup.body as SchemaObject[]).find((n) => n.name === 'visibleOn')?.label).toBe('条件')
    expect(bNodes.some((n) => n.name === 'disabled')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'flex', label: 'Flex' })
    manager.buildPanels()
    manager.getPluginProperties('flex')
    manager.getPluginStyles('flex')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(allNodes(mBody).filter((n) => n.name === 'direction')).toHaveLength(1)
    expect(manager.getPluginProperties('flex')).toHaveLength(FLEX_PROPERTIES.length)
    expect(manager.getPluginProperties('flex')?.map((p) => p.name)).toEqual(FLEX_PROPERTIES.map((p) => p.name))
    expect(panelBodyForType('flex')).toBeTruthy()

    const legacyKeys = (legacyFieldsForPanel('flex') || []).map((f) => f.key)
    expect(new Set(legacyKeys).size).toBe(legacyKeys.length)
    const tpKeys = typeProps.flex.map((f) => f.key)
    expect(new Set(tpKeys).size).toBe(tpKeys.length)
    const ftKeys = fieldsForType('flex').map((f) => f.key)
    expect(new Set(ftKeys).size).toBe(ftKeys.length)
    expect(FLEX_CONTRACT.properties).toBe(FLEX_PROPERTIES)
  })
})
