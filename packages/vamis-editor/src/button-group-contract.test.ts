import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import {
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import * as contractsNs from '@maxid-open/vamis/contracts'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'button-group', name: 'ButtonGroup', component: { name: 'ButtonGroupContractStub' } })

const ns = contractsNs as unknown as Record<string, any>

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
    }
  }
  return out
}

describe('B-F01 button-group contract', () => {
  it('registers audited canonical properties, empty styles, 3 host mouse events, non-property owners and bilingual locales', () => {
    const lookup = getComponentContract('button-group')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    expect(contract.type).toBe('button-group')
    const props = contract.properties || []
    expect(props.map((p) => p.name)).toEqual([
      'buttons',
      'body',
      'vertical',
      'tiled',
      'btnLevel',
      'size',
      'disabled',
    ])
    expect(props.every((p) => p.defaultValue === undefined)).toBe(true)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.buttons).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(byName.body).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(byName.vertical).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(byName.tiled).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(byName.disabled).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(byName.btnLevel.options?.map((o) => o.value)).toEqual([
      'default', 'link', 'primary', 'light', 'dark', 'info', 'success', 'warning', 'danger', 'secondary', 'enhance',
    ])
    expect(byName.size.options?.map((o) => o.value)).toEqual(['xs', 'sm', 'md', 'lg'])
    expect(contract.styles).toEqual([])
    expect(contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const nonProp = ns.BUTTON_GROUP_NON_PROPERTY_FIELDS as Record<string, { owner: string; reason: string }>
    expect(nonProp).toBeTruthy()
    for (const key of ['btnActiveLevel', 'btnActiveClassName', 'btnClassName', 'options', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn']) {
      expect(nonProp[key]?.owner, key).toBeTruthy()
      expect(nonProp[key]?.reason, key).toBeTruthy()
    }
    expect(Object.keys(nonProp).filter((key) => props.some((p) => p.name === key))).toEqual([])

    const locales = getComponentContractLocales('button-group')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
    expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    expect(ns.BUTTON_GROUP_CONTRACT).toBe(contract)
  })

  it('replaces handwritten button-group panel fields and options with contract refs and single hand-written buttons list-items', () => {
    const raw = buildPanelBody('button-group', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of ['btnLevel', 'size', 'vertical', 'tiled']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), name).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name), name).toHaveLength(0)
    }
    expect(rawNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'buttons')).toHaveLength(1)
    expect(rawNodes.some((n) => n.type === 'json' || n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('button-group', { schema: { type: 'button-group' } })!
    const bNodes = allNodes(built)
    expect(bNodes.some((n) => n.type === 'contract-property' || n.type === 'theme-base-fields')).toBe(false)
    expect(bNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'buttons')).toHaveLength(1)
    for (const name of ['body', 'vertical', 'tiled', 'btnLevel', 'size', 'disabled']) {
      expect(bNodes.filter((n) => n.__editorContractField === name), name).toHaveLength(1)
    }

    const manager = new EditorManager({ autoFocus: true }, { type: 'button-group', buttons: [{ type: 'button', label: '甲' }] })
    manager.buildPanels()
    manager.getPluginProperties('button-group')
    manager.getPluginStyles('button-group')
    manager.getPluginEvents('button-group')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = allNodes(mBody)
    expect(mNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'buttons')).toHaveLength(1)
    for (const name of ['body', 'vertical', 'tiled', 'btnLevel', 'size', 'disabled']) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])

    expect(manager.getPluginEvents('button-group')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    for (const keys of [legacyFieldsForPanel('button-group')?.map((f) => f.key), (typeProps['button-group'] || []).map((f) => f.key), fieldsForType('button-group').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe((keys || []).length)
    }
  })
})
