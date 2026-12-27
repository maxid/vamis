import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import './builtins'

function collectNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectNodes(tab?.body, out)
  }
  return out
}

const bag = ns as unknown as Record<string, any>

const OWN_SUB_R1 = [
  'form',
  'value',
  'multiple',
  'addable',
  'removable',
  'minLength',
  'maxLength',
  'labelField',
  'btnLabel',
  'addButtonText',
  'draggable',
  'readOnly',
  'resetValue',
  'addButtonClassName',
  'itemClassName',
  'itemsClassName',
]

describe('B-FormB2 input-sub-form pure contract', () => {
  it('exposes pure canonical contract/locales with 36 G4 props + 16 own props, host mouse only (no proprietary events) and empty styles', () => {
    const lookup = ns.getComponentContract('input-sub-form')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-sub-form')
    expect(lookup.contract).toBe(bag.INPUT_SUB_FORM_CONTRACT)

    const loc = ns.getComponentContractLocales('input-sub-form')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_SUB_FORM_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(53)
    for (const own of OWN_SUB_R1) expect(names).toContain(own)
    expect(names).toContain('draggableTip')
    for (const absent of ['lazyLoad', 'scaffold', 'body', 'controls', 'readonly']) expect(names).not.toContain(absent)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const own of OWN_SUB_R1) expect(byName[own].labelKey.startsWith('InputSubForm.property.')).toBe(true)
    for (const c of ['form', 'value', 'resetValue']) {
      expect(byName[c].edit, c).toBe('custom')
    }
    expect(byName.form.valueType).toBe('schema')
    expect(byName.placeholder.labelKey).toBe('FormItem.property.placeholder')
    expect(byName.minLength.editorPrecision).toBe(0)
    expect(byName.maxLength.editorPrecision).toBe(0)

    const nonProp = bag.INPUT_SUB_FORM_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'lazyLoad', 'scaffold', 'body', 'controls', 'themeCss', 'wrapperCustomStyle', 'onEvent']) expect(nonProp).toHaveProperty(key)
  })
})

describe('B-FormB2 input-sub-form dedicated contract panel', () => {
  it('builds dedicated panel with non-stringifying readonly form/value/resetValue refs and zero handwritten fields/diagnostics on both paths', () => {
    registerRenderer({ type: 'input-sub-form', name: 'InputSubForm', component: { name: 'InputSubFormPanelStub' } })
    expect(hasDedicatedPanel('input-sub-form')).toBe(true)
    const lookup = ns.getComponentContract('input-sub-form')
    if (lookup.status !== 'found') return
    const propNames = lookup.contract.properties!.map((p) => p.name)

    const raw = buildPanelBody('input-sub-form', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    for (const name of OWN_SUB_R1) expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ${name}`).toHaveLength(1)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    expect(collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property' && n.panelCustomControl !== true,
    )).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('input-sub-form')!)
    for (const name of propNames) expect(builtNodes.filter((n) => n.__editorContractField === name), `b ${name}`).toHaveLength(1)
    for (const complex of ['form', 'value', 'resetValue']) {
      expect(builtNodes.find((n) => n.__editorContractField === complex)?.type, complex).toBe('contract-property-readonly')
    }
    expect(builtNodes.find((n) => n.__editorContractField === 'minLength')?.precision).toBe(0)
    expect(builtNodes.find((n) => n.__editorContractField === 'minLength')?.visibleOn).toBe('this.multiple')
    expect(builtNodes.some((n) => typeof n.name === 'string' && n.name.startsWith('themeCss.'))).toBe(false)

    const formObj = { title: '业务弹窗标题', body: [{ type: 'input-text', name: 't', label: '业务字段' }] }
    const manager = new EditorManager({ autoFocus: true }, { type: 'input-sub-form', name: 'sub1', multiple: true, form: formObj, minLength: 0 })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of propNames) expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    expect(manager.getPluginProperties('input-sub-form')).toHaveLength(53)
    expect(manager.getPluginEvents('input-sub-form')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(manager.getPluginStyles('input-sub-form')).toEqual([])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])

    for (const keys of [(legacyFieldsForPanel('input-sub-form') || []).map((f) => f.key), (typeProps['input-sub-form'] || []).map((f) => f.key), fieldsForType('input-sub-form').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
