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

const OWN_SIG_R1 = [
  'value',
  'width',
  'height',
  'color',
  'bgColor',
  'embed',
  'readOnly',
  'clearBtnLabel',
  'undoBtnLabel',
  'confirmBtnLabel',
  'embedConfirmLabel',
  'ebmedCancelLabel',
  'clearBtnIcon',
  'undoBtnIcon',
  'confirmBtnIcon',
  'embedConfirmIcon',
  'ebmedCancelIcon',
  'embedBtnIcon',
  'uploadApi',
]

describe('B-FormB2 input-signature pure contract', () => {
  it('exposes pure canonical contract/locales with G4 subset + 20 own props, confirm-only change + host events, runtime pack and empty styles', () => {
    const lookup = ns.getComponentContract('input-signature')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-signature')
    expect(lookup.contract).toBe(bag.INPUT_SIGNATURE_CONTRACT)

    const loc = ns.getComponentContractLocales('input-signature')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_SIGNATURE_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(55)
    for (const own of OWN_SIG_R1) expect(names).toContain(own)
    expect(names).toContain('embedBtnLabel')
    for (const absent of ['placeholder', 'backgroundColor', 'fullScreen']) expect(names).not.toContain(absent)
    for (const own of ['clearBtnIcon', 'undoBtnIcon', 'confirmBtnIcon', 'embedConfirmIcon', 'ebmedCancelIcon', 'embedBtnIcon', 'uploadApi']) expect(names).toContain(own)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.bgColor.valueType).toBe('string')
    expect(byName.embed.valueType).toBe('boolean')
    expect(byName.width.editorPrecision).toBe(0)
    expect(byName.height.editorPrecision).toBe(0)

    expect(loc.locales['en-US']['Signature.confirm']).toBeTruthy()
    expect(loc.locales['en-US']['FormulaEditor.btnLabel']).toBeUndefined()

    const ch = lookup.contract.events![0]
    const cp = (ch.dataSchema?.[0] as { properties?: Record<string, any> }).properties || {}
    expect(cp.data.properties.value).toBeTruthy()
    expect(cp.context).toBeUndefined()

    const nonProp = bag.INPUT_SIGNATURE_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'backgroundColor', 'fullScreen', 'themeCss', 'wrapperCustomStyle', 'onEvent']) expect(nonProp).toHaveProperty(key)
  })
})

describe('B-FormB2 input-signature dedicated contract panel', () => {
  it('builds dedicated ref/autoCollect panel with embed-mode visibleOn button labels, integer size precision and zero diagnostics', () => {
    registerRenderer({ type: 'input-signature', name: 'InputSignature', component: { name: 'InputSignaturePanelStub' } })
    expect(hasDedicatedPanel('input-signature')).toBe(true)
    const lookup = ns.getComponentContract('input-signature')
    if (lookup.status !== 'found') return
    const propNames = lookup.contract.properties!.map((p) => p.name)

    const raw = buildPanelBody('input-signature', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    for (const name of OWN_SIG_R1) expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ${name}`).toHaveLength(1)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    expect(collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property' && n.panelCustomControl !== true,
    )).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('input-signature')!)
    for (const name of propNames) expect(builtNodes.filter((n) => n.__editorContractField === name), `b ${name}`).toHaveLength(1)
    expect(builtNodes.find((n) => n.__editorContractField === 'confirmBtnLabel')?.visibleOn).toBe('this.embed !== true')
    expect(builtNodes.find((n) => n.__editorContractField === 'embedConfirmLabel')?.visibleOn).toBe('this.embed === true')
    expect(builtNodes.find((n) => n.__editorContractField === 'width')?.precision).toBe(0)

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-signature', name: 'sig1', width: 320, height: 160, embed: false })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of propNames) expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    expect(manager.getPluginProperties('input-signature')).toHaveLength(55)
    expect(manager.getPluginEvents('input-signature')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])

    for (const keys of [(legacyFieldsForPanel('input-signature') || []).map((f) => f.key), (typeProps['input-signature'] || []).map((f) => f.key), fieldsForType('input-signature').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
