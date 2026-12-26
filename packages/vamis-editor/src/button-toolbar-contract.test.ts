import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import {
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'
import { FORM_ITEM_LOCALES } from '../../vamis/src/renderers/FormItem.locale'
import { FORM_ITEM_PROPERTIES } from '../../vamis/src/renderers/FormItem.meta'
import * as contractsNs from '@maxid-open/vamis/contracts'
import { buildPanelBody, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'button-toolbar', name: 'ButtonToolbar', component: { name: 'ButtonToolbarContractStub' } })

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

describe('B-F01 button-toolbar contract', () => {
  it('reuses G4 FormItem fragments (excluding placeholder/visible/visibleOn) plus shared buttons/body, empty styles and 3 host events', () => {
    const lookup = getComponentContract('button-toolbar')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    expect(contract.type).toBe('button-toolbar')
    const props = contract.properties || []
    const expectedFormItemNames = FORM_ITEM_PROPERTIES
      .map((p) => p.name)
      .filter((name) => !['placeholder', 'visible', 'visibleOn'].includes(name))
    expect(expectedFormItemNames).toHaveLength(33)
    expect(props.map((p) => p.name)).toEqual(['buttons', 'body', ...expectedFormItemNames])
    expect(new Set(props.map((p) => p.name)).size).toBe(35)

    for (const item of props.slice(2)) {
      const g4 = FORM_ITEM_PROPERTIES.find((p) => p.name === item.name)!
      expect(item, item.name).toEqual(g4)
      expect(item).not.toBe(g4)
      if (item.options && g4.options) expect(item.options).not.toBe(g4.options)
    }
    expect(props.every((p) => p.defaultValue === undefined)).toBe(true)
    expect(contract.styles).toEqual([])
    expect(contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const nonProp = (contractsNs as unknown as Record<string, any>).BUTTON_TOOLBAR_NON_PROPERTY_FIELDS as Record<string, { owner: string; reason: string }>
    expect(nonProp).toBeTruthy()
    for (const key of ['placeholder', 'visible', 'visibleOn', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(nonProp[key]?.owner, key).toBeTruthy()
      expect(nonProp[key]?.reason, key).toBeTruthy()
    }
    expect(Object.keys(nonProp).filter((key) => props.some((p) => p.name === key))).toEqual([])

    const locales = getComponentContractLocales('button-toolbar')
    expect(locales.status).toBe('found')
    if (locales.status !== 'found') return
    expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
    expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    for (const key of Object.keys(FORM_ITEM_LOCALES['zh-CN'])) {
      expect(locales.locales['zh-CN'][key]).toBe(FORM_ITEM_LOCALES['zh-CN'][key])
      expect(locales.locales['en-US'][key]).toBe(FORM_ITEM_LOCALES['en-US'][key])
    }
  })

  it('replaces handwritten panel with G4 contract refs, one buttons list-items and zero theme-base-fields and diagnostics', () => {
    const raw = buildPanelBody('button-toolbar', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of ['name', 'label', 'description', 'required', 'validateOnChange']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), name).toHaveLength(1)
      expect(rawNodes.filter((n) => n.type !== 'contract-property' && n.name === name), name).toHaveLength(0)
    }
    expect(rawNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'buttons')).toHaveLength(1)
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const built = buildPanelBody('button-toolbar', { schema: { type: 'button-toolbar', label: '工具条' } })!
    const bNodes = allNodes(built)
    expect(bNodes.some((n) => n.type === 'contract-property' || n.type === 'theme-base-fields')).toBe(false)
    expect(bNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'buttons')).toHaveLength(1)
    for (const p of getComponentContract('button-toolbar')!.status === 'found' ? (getComponentContract('button-toolbar') as unknown as { contract: { properties: { name: string }[] } }).contract.properties : []) {
      if (p.name === 'buttons') continue
      expect(bNodes.filter((n) => n.__editorContractField === p.name), `build ${p.name}`).toHaveLength(1)
    }

    const manager = new EditorManager({ autoFocus: true }, { type: 'button-toolbar', label: '按钮工具栏', buttons: [{ type: 'button', label: '甲' }] })
    manager.buildPanels()
    manager.getPluginProperties('button-toolbar')
    manager.getPluginStyles('button-toolbar')
    manager.getPluginEvents('button-toolbar')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = allNodes(mBody)
    expect(mNodes.filter((n) => n.type === 'list-items-editor' && n.name === 'buttons')).toHaveLength(1)
    for (const name of ['label', 'name', 'required', 'disabled', 'mode', 'labelWidth']) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `manager ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('button-toolbar')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    for (const keys of [legacyFieldsForPanel('button-toolbar')?.map((f) => f.key), (typeProps['button-toolbar'] || []).map((f) => f.key), fieldsForType('button-toolbar').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe((keys || []).length)
    }
  })
})
