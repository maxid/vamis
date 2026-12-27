import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const OWN_STATIC = [
  'value',
  'tpl',
  'text',
  'borderMode',
  'quickEdit',
  'quickSaveItemApi',
  'popOver',
  'copyable',
]

describe('B-FormB1 static contract', () => {
  it('exposes pure canonical contract/locales with G4 subset (minus static/static* overrides) and 8 real own fields, empty styles', () => {
    const lookup = ns.getComponentContract('static')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('static')
    expect(lookup.contract).toBe(bag.STATIC_CONTRACT)
    expect(lookup.contract.type).toBe('static')
    const loc = ns.getComponentContractLocales('static')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.STATIC_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(lookup.contract.styles).toEqual([])

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toHaveLength(37)
    for (const own of OWN_STATIC) expect(names).toContain(own)
    for (const forcedOff of ['static', 'staticOn', 'staticSchema', 'staticPlaceholder', 'staticClassName']) {
      expect(names).not.toContain(forcedOff)
    }
    for (const kept of ['name', 'label', 'placeholder', 'description', 'disabled', 'visible', 'required']) expect(names).toContain(kept)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.placeholder.labelKey).toBe('FormItem.property.placeholder')
    expect(byName.name.labelKey).toBe('FormItem.property.name')
    for (const own of OWN_STATIC) expect(byName[own].labelKey.startsWith('Static.property.')).toBe(true)
    for (const complexObj of ['quickEdit', 'popOver', 'copyable']) expect(byName[complexObj].edit).toBe('custom')
    expect(byName.borderMode.options?.map((o) => o.value)).toEqual(['full', 'half', 'none'])

    const nonProp = bag.STATIC_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const k of ['type', 'static', 'staticOn', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'className', 'style']) {
      expect(nonProp).toHaveProperty(k)
    }
    expect(loc.locales['zh-CN']['Static.property.quickEdit']).toBeTruthy()
  })
})

import { registerRenderer } from '@maxid-open/vamis-core'
import { EditorManager } from './manager'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorProperties } from './property-contract'
import './builtins'

describe('B-FormB1 static events and alias scenario boundary', () => {
  it('gives canonical static 3 host mouse events from contract without proprietary change and keeps static-tpl/static-image alias event fallback un-inherited', () => {
    for (const t of ['static', 'static-tpl', 'static-image']) {
      if (!registerRenderer) throw new Error('unreachable')
      registerRenderer({ type: t, name: t, component: { name: `StaticStub_${t}` } })
    }
    const lookup = ns.getComponentContract('static')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(lookup.contract.events?.some((e) => e.eventName === 'change')).toBe(false)
    expect(ns.selectContractEvents(lookup.contract, 'static').map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const resolved = resolveEditorEvents({ type: 'static', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(eventsForType('static').map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const m = new EditorManager({ autoFocus: true }, { type: 'static' })
    expect(m.getPluginEvents('static')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    expect(m.getEventContractDiagnostics()).toEqual([])

    for (const alias of ['static-tpl', 'static-image']) {
      const aLookup = ns.getComponentContract(alias)
      expect(aLookup.status).toBe('found')
      if (aLookup.status === 'found') {
        expect(aLookup.canonicalType).toBe('static')
        expect(aLookup.requestedType).toBe(alias)
      }
      expect(resolveEditorProperties({ type: alias }).source).toBe('contract')
      expect(resolveEditorProperties({ type: alias }).properties).toHaveLength(37)
      expect(resolveEditorEvents({ type: alias, includeGeneric: true }).source).toBe('generic')
      expect(resolveEditorEvents({ type: alias, includeGeneric: false }).source).toBe('none')
      expect(eventsForType(alias).map((e) => e.name)).toEqual(['click', 'mouseenter', 'mouseleave'])
    }

    expect(resolveEditorEvents({ type: 'static', getHostEvents: () => [] }).events).toEqual([])
    expect(resolveEditorEvents({ type: 'static', getHostEvents: () => [{ eventName: 'hOnly', eventLabel: 'H' }] }).events?.map((e) => e.eventName)).toEqual(['hOnly'])
  })
})

import { type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { fieldsForType, typeProps } from './panels'
import { sentinelPipeIn, sentinelPipeOut } from './property-contract'

function collectStaticNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    collectStaticNodes(item.body, out)
    if (Array.isArray(item.tabs)) for (const tab of item.tabs as SchemaObject[]) collectStaticNodes(tab?.body, out)
  }
  return out
}

describe('B-FormB1 static dedicated contract panel', () => {
  it('creates dedicated panel with value sentinel pipe, api-config quickSaveItemApi and complex readonly cards; static aliases stay non-dedicated', () => {
    expect(hasDedicatedPanel('static')).toBe(true)
    expect(hasDedicatedPanel('static-tpl')).toBe(false)
    expect(hasDedicatedPanel('static-image')).toBe(false)
    expect(sentinelPipeOut(sentinelPipeIn({ nested: [1, '2'] }))).toEqual({ nested: [1, '2'] })
    expect(sentinelPipeOut('[0,"x"]')).toEqual([0, 'x'])
    expect(sentinelPipeOut('普通文本')).toBe('普通文本')
    expect(sentinelPipeOut('0')).toBe(0)

    const raw = buildPanelBody('static', { composeContractProperties: false, composeContractStyles: false })!
    const rawNodes = collectStaticNodes(raw)
    for (const name of ['value', 'tpl', 'borderMode', 'quickEdit', 'quickSaveItemApi', 'popOver', 'copyable', 'placeholder', 'visible', 'disabled']) {
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ref ${name}`).toHaveLength(1)
    }
    expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'text')).toHaveLength(0)
    expect(rawNodes.some((n) => n.name === 'static' || n.name === 'staticSchema')).toBe(false)

    const built = buildPanelBody('static')!
    const bNodes = collectStaticNodes(built)
    expect(bNodes.filter((n) => n.__editorContractField === 'value' && n.type === 'input-text')).toHaveLength(1)
    expect(bNodes.filter((n) => n.__editorContractField === 'quickSaveItemApi' && n.type === 'api-config-control')).toHaveLength(1)
    for (const name of ['quickEdit', 'popOver', 'copyable']) {
      expect(bNodes.filter((n) => n.__editorContractField === name && n.type === 'contract-property-readonly'), `readonly ${name}`).toHaveLength(1)
    }
    expect(bNodes.filter((n) => n.__editorContractField === 'text' && n.__editorContractAuto === true)).toHaveLength(1)
    expect(bNodes.some((n) => n.type === 'theme-base-fields')).toBe(false)

    const manager = new EditorManager({ autoFocus: true }, { type: 'static', name: 's1', label: '静态' })
    manager.buildPanels()
    const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
    const mNodes = collectStaticNodes(mBody)
    expect(mNodes.filter((n) => n.__editorContractField === 'value' && n.type === 'input-text')).toHaveLength(1)
    expect(mNodes.filter((n) => n.__editorContractField === 'text')).toHaveLength(1)
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    expect(manager.getPluginStyles('static')).toEqual([])
    expect(manager.getPluginEvents('static')?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    for (const keys of [(legacyFieldsForPanel('static') || []).map((f) => f.key), (typeProps.static || []).map((f) => f.key), fieldsForType('static').map((f) => f.key)]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
