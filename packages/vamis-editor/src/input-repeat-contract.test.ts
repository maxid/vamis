import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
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

describe('B-FormB2 input-repeat pure contract', () => {
  it('exposes pure canonical contract/locales with G4 FormItem + value/options custom-audited props, change + 3 host events and empty styles', () => {
    const lookup = ns.getComponentContract('input-repeat')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-repeat')
    expect(lookup.contract).toBe(bag.INPUT_REPEAT_CONTRACT)
    expect(lookup.contract.type).toBe('input-repeat')

    const loc = ns.getComponentContractLocales('input-repeat')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_REPEAT_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(39)
    for (const own of ['value', 'options', 'resetValue']) {
      expect(names).toContain(own)
      const p = props.find((item) => item.name === own)!
      expect(p.labelKey).toBe(`InputRepeat.property.${own}`)
    }
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.options.edit).toBe('custom')
    expect(byName.value.edit).toBe('auto')
    expect(byName.placeholder.labelKey).toBe('FormItem.property.placeholder')

    const changeEv = lookup.contract.events!.find((e) => e.eventName === 'change')!
    const changeP = (changeEv.dataSchema?.[0] as { properties?: Record<string, any> }).properties || {}
    expect(changeP.data.properties.value).toBeTruthy()
    expect(changeP.context).toBeUndefined()

    const nonProp = bag.INPUT_REPEAT_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['type', 'frequency', 'count', 'themeCss', 'wrapperCustomStyle', 'onEvent']) expect(nonProp).toHaveProperty(key)
  })
})

describe('B-FormB2 input-repeat dedicated contract panel', () => {
  it('builds dedicated ref/autoCollect panel with non-stringifying options control, value:0 readonly fallback and zero diagnostics', () => {
    registerRenderer({ type: 'input-repeat', name: 'InputRepeat', component: { name: 'InputRepeatPanelStub' } })
    expect(hasDedicatedPanel('input-repeat')).toBe(true)
    const lookup = ns.getComponentContract('input-repeat')
    if (lookup.status !== 'found') return
    const propNames = lookup.contract.properties!.map((p) => p.name)

    const raw = buildPanelBody('input-repeat', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'value')).toHaveLength(1)
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'options')).toHaveLength(1)
    const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
    expect(collectNodes(rawPropsTab.body).filter(
      (n) => typeof n.name === 'string' && n.type !== 'tabs' && n.type !== 'collapse' && n.type !== 'contract-property' && n.panelCustomControl !== true,
    )).toEqual([])

    const builtNodes = collectNodes(buildPanelBody('input-repeat')!)
    for (const name of propNames) expect(builtNodes.filter((n) => n.__editorContractField === name), name).toHaveLength(1)
    const optNode = builtNodes.find((n) => n.__editorContractField === 'options')!
    expect(optNode.type).toBe('input-text')
    expect(optNode.__editorKeepEmptyString).toBe(true)

    const zeroBuilt = collectNodes(buildPanelBody('input-repeat', { schema: { type: 'input-repeat', value: 0 } })!)
    expect(zeroBuilt.find((n) => n.__editorContractField === 'value')?.type).toBe('contract-property-readonly')

    const manager = new EditorManager({ autoFocus: true }, { type: 'input-repeat', name: 'rep1', value: 'daily:2' })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectNodes(mBody)
    for (const name of propNames) expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    expect(manager.getPluginProperties('input-repeat')).toHaveLength(39)
    expect(manager.getPluginEvents('input-repeat')?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(resolveEditorEvents({ type: 'input-repeat', includeGeneric: true }).source).toBe('contract')
    expect(eventsForType('input-repeat').map((e) => e.name)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
  })
})
