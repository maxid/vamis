import { describe, expect, it } from 'vitest'
import { getComponentContract, getComponentContractLocales, validateComponentContractLocales } from '@maxid-open/vamis/contracts'
import { resolveEditorEvents, eventsForType } from './event-actions'
import { TOOLTIP_WRAPPER_NON_PROPERTY_FIELDS } from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel } from './panel-metadata'
import { EditorManager } from './manager'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { registerRenderer } from '@maxid-open/vamis-core'
import './builtins'

registerRenderer({ type: 'tooltip-wrapper', name: 'TooltipWrapper', component: { name: 'TooltipWrapperContractStub' } })
registerRenderer({ type: 'tooltip', name: 'TooltipAlias', component: { name: 'TooltipAliasContractStub' } })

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

describe('B-F01 tooltip-wrapper contract', () => {
  it('registers canonical core 6 properties and resolves tooltip alias without polluting scenario events', () => {
    const lookup = getComponentContract('tooltip-wrapper')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const contract = lookup.contract
    expect(contract.type).toBe('tooltip-wrapper')
    const props = contract.properties || []
    expect(props.map((p) => p.name)).toEqual(expect.arrayContaining(['body', 'content', 'tooltip', 'title', 'placement', 'trigger']))
    expect(props.length).toBeGreaterThanOrEqual(6)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.body).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(byName.title).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(byName.content).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(byName.trigger).toMatchObject({ edit: 'custom' })
    expect(props.every((p) => p.defaultValue === undefined)).toBe(true)
    expect(contract.styles).toEqual([])
    expect(contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const aliasLookup = getComponentContract('tooltip')
    expect(aliasLookup.status).toBe('found')
    if (aliasLookup.status === 'found') expect(aliasLookup.canonicalType).toBe('tooltip-wrapper')
    const aliasEv = resolveEditorEvents({ type: 'tooltip', includeGeneric: true })
    expect(aliasEv.source).toBe('generic')
    expect(aliasEv.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const canonicalEv = resolveEditorEvents({ type: 'tooltip-wrapper', includeGeneric: true })
    expect(canonicalEv.source).toBe('contract')
    expect(eventsForType('tooltip-wrapper').map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const locales = getComponentContractLocales('tooltip-wrapper')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(contract, locales.locales)).toEqual([])
    }
  })

  it('adds remaining 15 runtime-consumed tooltip/boolean/offset/style/container fields and NON_PROPERTY owners', () => {
    const lookup = getComponentContract('tooltip-wrapper')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const props = lookup.contract.properties || []
    expect(props.map((p) => p.name)).toEqual([
      'body', 'content', 'tooltip', 'title', 'placement', 'trigger',
      'inline', 'wrapperComponent', 'tooltipTheme', 'tooltipStyle', 'offset',
      'showArrow', 'mouseEnterDelay', 'mouseLeaveDelay', 'enterable', 'rootClose',
      'disabled', 'popOverContainerSelector',
      'tooltipClassName', 'tooltipArrowClassName', 'tooltipBodyClassName',
    ])
    expect(props.every((p) => p.defaultValue === undefined)).toBe(true)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.tooltipTheme.options?.map((o) => o.value)).toEqual(['light', 'dark'])
    expect(byName.tooltipStyle).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(byName.offset).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(byName.popOverContainerSelector).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(TOOLTIP_WRAPPER_NON_PROPERTY_FIELDS.themeCss?.reason).toBeTruthy()
    for (const key of ['className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn', 'type', 'id']) {
      expect(TOOLTIP_WRAPPER_NON_PROPERTY_FIELDS[key]?.owner, key).toBeTruthy()
    }
    expect(Object.keys(TOOLTIP_WRAPPER_NON_PROPERTY_FIELDS).filter((k) => props.some((p) => p.name === k))).toEqual([])
    const locales = getComponentContractLocales('tooltip-wrapper')
    expect(locales.status).toBe('found')
    if (locales.status === 'found') {
      expect(validateComponentContractLocales(lookup.contract, locales.locales)).toEqual([])
      expect(Object.keys(locales.locales['zh-CN'])).toEqual(Object.keys(locales.locales['en-US']))
    }
  })

  it('creates dedicated contract panel keeping Schema/union title/trigger unstringified and 0 diagnostics on both paths', () => {
    expect(hasDedicatedPanel('tooltip-wrapper')).toBe(true)
    const names = (getComponentContract('tooltip-wrapper') as unknown as { contract: { properties: { name: string }[] } }).contract.properties.map((p) => p.name)
    expect(names).toHaveLength(21)
    const raw = buildPanelBody('tooltip-wrapper', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = allNodes(raw)
    expect(rawNodes.filter((n) => n.type === 'contract-property')).toHaveLength(19)
    expect(rawNodes.some((n) => n.type === 'theme-base-fields' || n.type === 'json')).toBe(false)
    expect(rawNodes.some((n) => n.type !== 'contract-property' && n.name === 'mouseLeaveDelay')).toBe(false)

    const built = buildPanelBody('tooltip-wrapper', {
      schema: { type: 'tooltip-wrapper', title: { type: 'tpl', tpl: '对象标题' }, trigger: ['hover', 'click'] },
    })!
    const bNodes = allNodes(built)
    for (const name of names) {
      expect(bNodes.filter((n) => n.__editorContractField === name), name).toHaveLength(1)
    }
    expect(bNodes.find((n) => n.__editorContractField === 'title')?.type).toBe('contract-property-readonly')
    expect(bNodes.find((n) => n.__editorContractField === 'trigger')?.type).toBe('contract-property-readonly')
    expect(bNodes.find((n) => n.__editorContractField === 'content')?.type).toBe('input-text')
    expect(bNodes.find((n) => n.__editorContractField === 'mouseLeaveDelay')?.type).toBe('input-number')
    expect(bNodes.find((n) => n.name === 'disabled')?.type).toBe('switch')

    const strTrigger = allNodes(buildPanelBody('tooltip-wrapper', { schema: { type: 'tooltip-wrapper', trigger: 'hover' } })!)
      .find((n) => n.__editorContractField === 'trigger')
    expect(strTrigger?.type).toBe('contract-property-readonly')

    const manager = new EditorManager({ autoFocus: true }, { type: 'tooltip-wrapper', content: '提示', trigger: 'click' })
    manager.buildPanels()
    manager.getPluginProperties('tooltip-wrapper')
    manager.getPluginStyles('tooltip-wrapper')
    manager.getPluginEvents('tooltip-wrapper')
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    for (const name of names) {
      expect(allNodes(mBody).filter((n) => n.__editorContractField === name), `m ${name}`).toHaveLength(1)
    }
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
  })
})
