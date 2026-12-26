import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { getComponentContract, getComponentContractLocales, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { resolveEditorEvents, eventsForType } from './event-actions'
import { resolveEditorProperties } from './property-contract'
import { NAV_NON_PROPERTY_FIELDS } from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { EditorManager } from './manager'
import './builtins'

registerRenderer({ type: 'nav', name: 'Nav', component: { name: 'NavContractStub' } })

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
  }
  return out
}

describe('B-F01 nav contract', () => {
  it('registers canonical nav with first 13 audited tree/mode/expand properties and empty styles', () => {
    const lookup = getComponentContract('nav')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    expect(contract.type).toBe('nav')
    const props = contract.properties || []
    expect(props.map((p) => p.name)).toEqual(expect.arrayContaining([
      'links', 'body', 'source', 'mode', 'stacked', 'collapsed', 'indentSize',
      'valueField', 'level', 'defaultOpenLevel', 'accordion', 'expandPosition', 'expandIcon',
    ]))
    expect(props.length).toBeGreaterThanOrEqual(13)
    expect(contract.styles).toEqual([])
    expect(Array.isArray(contract.events)).toBe(true)
    expect(props.every((p) => p.defaultValue === undefined)).toBe(true)
    const locales = getComponentContractLocales('nav')
    if (locales.status === 'found') expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
  })

  it('completes 25 top-level properties, 7 real events and NON_PROPERTY link-level owners while navigation alias keeps generic mouse events', () => {
    const lookup = getComponentContract('nav')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    const props = contract.properties || []
    expect(props.map((p) => p.name)).toEqual([
      'links', 'body', 'source', 'mode', 'stacked', 'collapsed', 'indentSize',
      'valueField', 'level', 'defaultOpenLevel', 'accordion', 'expandPosition', 'expandIcon',
      'itemBadge', 'itemActions', 'popupClassName', 'draggable', 'dragOnSameLevel',
      'searchable', 'searchConfig', 'showKey', 'overflow', 'deferApi', 'saveOrderApi', 'name',
    ])
    expect(contract.styles).toEqual([])

    const nonProp = NAV_NON_PROPERTY_FIELDS
    expect(nonProp.defer.owner).toContain('links[i].defer')
    expect(nonProp.badge.owner).toContain('itemBadge')
    expect(nonProp.disabledTip.owner).toContain('links[i].disabledTip')
    for (const key of ['activeKey', 'onSelect', 'onOrderChange', 'type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn']) {
      expect(nonProp[key]?.owner, key).toBeTruthy()
    }
    expect(Object.keys(nonProp).filter((k) => props.some((p) => p.name === k))).toEqual([])

    const seven = ['click', 'change', 'toggled', 'collapsed', 'loaded', 'mouseenter', 'mouseleave']
    expect(contract.events?.map((e) => e.eventName)).toEqual(seven)
    const evBy = Object.fromEntries((contract.events || []).map((e) => [e.eventName, e]))
    const dataProps = (name: string) => (evBy[name].dataSchema?.[0] as { properties: Record<string, any> }).properties.data.properties
    expect(dataProps('click').item.type).toBe('object')
    expect(dataProps('change').value.type).toBe('array')
    expect(dataProps('toggled').open.type).toBe('boolean')
    expect(dataProps('toggled').item.type).toBe('object')
    expect(dataProps('collapsed').collapsed.type).toBe('boolean')
    expect(dataProps('loaded').items.type).toBe('array')
    expect(dataProps('loaded').item.type).toBe('object')
    const hostEnter = (evBy.mouseenter.dataSchema?.[0] as { properties: Record<string, unknown> }).properties
    expect(hostEnter.context).toBeTruthy()

    const canonicalEv = resolveEditorEvents({ type: 'nav', includeGeneric: true })
    expect(canonicalEv.source).toBe('contract')
    expect(canonicalEv.events?.map((e) => e.eventName)).toEqual(seven)
    expect(eventsForType('nav').map((e) => e.name)).toEqual(seven)
    const pm = new EditorManager({ autoFocus: true }, { type: 'nav', links: [{ label: '甲' }] })
    expect(pm.getPluginEvents('nav')?.map((e) => e.eventName)).toEqual(seven)

    const aliasLookup = getComponentContract('navigation')
    expect(aliasLookup.status).toBe('found')
    if (aliasLookup.status === 'found') expect(aliasLookup.canonicalType).toBe('nav')
    const aliasEv = resolveEditorEvents({ type: 'navigation', includeGeneric: true })
    expect(aliasEv.source).toBe('generic')
    expect(aliasEv.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(resolveEditorEvents({ type: 'navigation', includeGeneric: false }).source).toBe('none')
    expect(resolveEditorProperties({ type: 'navigation' }).properties.map((p) => p.name)).toEqual(props.map((p) => p.name))

    const locales = getComponentContractLocales('nav')
    expect(locales.status).toBe('found')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
      expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    }
  })

  it('replaces handwritten nav json/select/switch list with 24 contract refs and auto-collected collapsed, 0 diagnostics', () => {
    const names = (getComponentContract('nav') as unknown as { contract: { properties: { name: string }[] } }).contract.properties.map((p) => p.name)
    expect(names).toHaveLength(25)
    const raw = buildPanelBody('nav', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-property')).toHaveLength(24)
    expect(rawNodes.some((n) => n.type === 'json' || n.type === 'theme-base-fields')).toBe(false)
    expect(rawNodes.some((n) => n.type !== 'contract-property' && n.name === 'links')).toBe(false)
    expect(rawNodes.some((n) => n.type !== 'contract-property' && n.name === 'mode')).toBe(false)
    expect(rawNodes.some((n) => n.name === 'collapsed')).toBe(false)

    const built = buildPanelBody('nav', { schema: { type: 'nav', links: [{ label: '首页' }] } })!
    const bNodes = allNodes(built)
    for (const name of names) {
      expect(bNodes.filter((n) => n.__editorContractField === name), `b ${name}`).toHaveLength(1)
    }
    expect(bNodes.find((n) => n.__editorContractField === 'links')?.type).toBe('contract-property-readonly')
    expect(bNodes.find((n) => n.__editorContractField === 'source')?.type).toBe('input-text')
    expect(bNodes.find((n) => n.__editorContractField === 'collapsed')?.type).toBe('switch')

    const manager = new EditorManager({ autoFocus: true }, { type: 'nav', links: [{ label: '首页' }] })
    manager.buildPanels()
    manager.getPluginProperties('nav')
    manager.getPluginStyles('nav')
    manager.getPluginEvents('nav')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = allNodes(mBody)
    for (const name of names) {
      expect(mNodes.filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('nav')?.map((e) => e.eventName)).toEqual(['click', 'change', 'toggled', 'collapsed', 'loaded', 'mouseenter', 'mouseleave'])
  })
})
