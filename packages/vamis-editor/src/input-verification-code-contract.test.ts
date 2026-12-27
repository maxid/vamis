import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { EditorManager } from './manager'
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

describe('B-FormB2 input-verification-code pure contract', () => {
  it('exposes pure canonical contract/locales with 35 G4 props + 5 own props, change/finish + 3 host events (no focus/blur) and empty styles', () => {
    const lookup = ns.getComponentContract('input-verification-code')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-verification-code')
    expect(lookup.contract).toBe(bag.INPUT_VERIFICATION_CODE_CONTRACT)

    const loc = ns.getComponentContractLocales('input-verification-code')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_VERIFICATION_CODE_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'finish', 'click', 'mouseenter', 'mouseleave'])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(41)
    for (const own of ['value', 'length', 'masked', 'readOnly', 'separator', 'resetValue']) expect(names).toContain(own)
    for (const absent of ['placeholder', 'gap', 'readonly', 'maxLength']) expect(names).not.toContain(absent)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.length.valueType).toBe('number')
    expect(byName.length.editorPrecision).toBe(0)
    expect(byName.value.edit).toBe('auto')
    expect(byName.separator.edit).toBe('custom')

    const nonProp = bag.INPUT_VERIFICATION_CODE_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'gap', 'readonly', 'themeCss', 'wrapperCustomStyle', 'onEvent']) expect(nonProp).toHaveProperty(key)
  })
})

describe('B-FormB2 input-verification-code dedicated contract panel', () => {
  it('builds dedicated ref panel with template-preserving separator input and integer length precision, zero diagnostics on both paths', () => {
    registerRenderer({ type: 'input-verification-code', name: 'InputVerificationCode', component: { name: 'InputVerificationCodePanelStub' } })
    expect(hasDedicatedPanel('input-verification-code')).toBe(true)
    const lookup = ns.getComponentContract('input-verification-code')
    if (lookup.status !== 'found') return
    const propNames = lookup.contract.properties!.map((p) => p.name)

    const raw = buildPanelBody('input-verification-code', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    for (const name of ['value', 'length', 'masked', 'readOnly', 'separator']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ${name}`).toHaveLength(1)
    }
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    expect(collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property' && n.panelCustomControl !== true,
    )).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('input-verification-code')!)
    for (const name of propNames) expect(builtNodes.filter((n) => n.__editorContractField === name), `b ${name}`).toHaveLength(1)
    const sep = builtNodes.find((n) => n.__editorContractField === 'separator')!
    expect(sep.type).toBe('input-text')
    expect(sep.trimContents).toBe(false)
    expect(sep.__editorKeepEmptyString).toBe(true)
    expect(builtNodes.find((n) => n.__editorContractField === 'length')?.precision).toBe(0)

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-verification-code', name: 'vc1', length: 6, value: '01' })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of propNames) expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    expect(manager.getPluginProperties('input-verification-code')).toHaveLength(41)
    expect(manager.getPluginEvents('input-verification-code')?.map((e) => e.eventName)).toEqual(['change', 'finish', 'click', 'mouseenter', 'mouseleave'])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
  })
})
