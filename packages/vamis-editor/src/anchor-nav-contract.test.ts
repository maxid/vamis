import { describe, expect, it } from 'vitest'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'

registerRenderer({ type: 'anchor-nav', name: 'AnchorNav', component: { name: 'AnchorNavContractStub' } })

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
import { getComponentContract, getComponentContractLocales, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { ANCHOR_NAV_NON_PROPERTY_FIELDS } from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import './builtins'

describe('B-F01 anchor-nav contract', () => {
  it('registers core anchor-nav links/direction/active contract with custom complex links and empty styles and 3 host mouse events', () => {
    const lookup = getComponentContract('anchor-nav')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    expect(contract.type).toBe('anchor-nav')
    const props = contract.properties || []
    expect(props.map((p) => p.name)).toEqual(expect.arrayContaining(['links', 'direction', 'active']))
    expect(props.length).toBeGreaterThanOrEqual(3)
    expect(props[0]).toMatchObject({ name: 'links', valueType: 'array', edit: 'custom' })
    expect(props[1]).toMatchObject({ name: 'direction', valueType: 'string', edit: 'auto' })
    expect(props[1].options?.map((o) => o.value)).toEqual(['vertical', 'horizontal'])
    expect(props[2]).toMatchObject({ name: 'active', valueType: 'string', edit: 'custom' })
    expect(props.every((p) => p.defaultValue === undefined)).toBe(true)
    expect(contract.styles).toEqual([])
    expect(contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const locales = getComponentContractLocales('anchor-nav')
    expect(locales.status).toBe('found')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
      expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    }
  })

  it('adds linkClassName and sectionClassName and explicit NON_PROPERTY owners with no overlap', () => {
    const lookup = getComponentContract('anchor-nav')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const props = lookup.contract.properties || []
    expect(props.map((p) => p.name)).toEqual(['links', 'direction', 'active', 'linkClassName', 'sectionClassName'])
    for (const name of ['linkClassName', 'sectionClassName']) {
      expect(props.find((p) => p.name === name)).toMatchObject({ valueType: 'string', edit: 'auto' })
    }
    expect(ANCHOR_NAV_NON_PROPERTY_FIELDS.body?.owner).toContain('links')
    for (const key of ['body', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn']) {
      expect(ANCHOR_NAV_NON_PROPERTY_FIELDS[key]?.owner, key).toBeTruthy()
    }
    expect(Object.keys(ANCHOR_NAV_NON_PROPERTY_FIELDS).filter((k) => props.some((p) => p.name === k))).toEqual([])
    const locales = getComponentContractLocales('anchor-nav')
    if (locales.status === 'found') expect(validateComponentContractLocales(lookup.contract, locales.locales)).toEqual([])
  })

  it('builds dedicated contract panel replacing fallback, with numericStringOut active ref and auto-collected direction', () => {
    expect(hasDedicatedPanel('anchor-nav')).toBe(true)
    const raw = buildPanelBody('anchor-nav', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    for (const name of ['links', 'active', 'linkClassName', 'sectionClassName']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), name).toHaveLength(1)
    }
    expect(rawNodes.some((n) => n.type === 'contract-property' && n.name === 'direction')).toBe(false)
    expect(rawNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const activeRef = rawNodes.find((n) => n.type === 'contract-property' && n.name === 'active')!
    const cf = activeRef.customField as SchemaObject
    expect(cf.type).toBe('input-text')
    expect((cf.pipeOut as (v: unknown) => unknown)('0')).toBe(0)
    expect((cf.pipeOut as (v: unknown) => unknown)('sec-a')).toBe('sec-a')

    const built = buildPanelBody('anchor-nav', { schema: { type: 'anchor-nav', active: 0 } })!
    const bNodes = allNodes(built)
    for (const name of ['links', 'direction', 'active', 'linkClassName', 'sectionClassName']) {
      expect(bNodes.filter((n) => n.__editorContractField === name), name).toHaveLength(1)
    }
    expect(bNodes.find((n) => n.__editorContractField === 'links')?.type).toBe('contract-property-readonly')

    const manager = new EditorManager({ autoFocus: true }, { type: 'anchor-nav', links: [{ title: '甲', href: 'a' }], active: 'a' })
    manager.buildPanels()
    manager.getPluginProperties('anchor-nav')
    manager.getPluginStyles('anchor-nav')
    manager.getPluginEvents('anchor-nav')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    for (const name of ['links', 'direction', 'active', 'linkClassName', 'sectionClassName']) {
    expect(allNodes(mBody).filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginEvents('anchor-nav')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const legacyKeys = (legacyFieldsForPanel('anchor-nav') || []).map((f) => f.key)
    expect(new Set(legacyKeys).size).toBe(legacyKeys.length)
  })
})
