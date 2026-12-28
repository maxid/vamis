// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import {
  buildPanelBody,
  hasDedicatedPanel,
  legacyFieldsForPanel,
} from './panel-metadata'
import { resolveEditorProperties } from './property-contract'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { RENDERER_DEFS } from '../../vamis/src/renderer-defs'
import './builtins'

const HOST = ['click', 'mouseenter', 'mouseleave']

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

function propertyTabNodes(type: string, composed: boolean): SchemaObject[] {
  const body = buildPanelBody(type, {
    composeContractProperties: composed,
    composeContractStyles: composed,
  })!
  const tabs = body.find((node) => node.type === 'tabs')?.tabs as SchemaObject[] | undefined
  const tab = tabs?.find((item) => item.__editorId === 'properties' || item.title === '属性')
  return collectNodes(tab?.body)
}

interface UnitSpec {
  type: string
  prefix: string
  canonical: string
  properties: number
  auto: number
  custom: number
  events: string[]
  propertyNames: readonly string[]
  nonProperty: Record<string, { owner?: string; reason?: string }>
  dedicated: boolean
}

const UNITS: readonly UnitSpec[] = [
  {
    type: 'audio',
    prefix: 'Audio',
    canonical: 'audio',
    properties: 7,
    auto: 4,
    custom: 3,
    events: HOST,
    propertyNames: ['src', 'autoPlay', 'loop', 'inline', 'rates', 'controls', 'progressInterval'],
    nonProperty: ns.AUDIO_NON_PROPERTY_FIELDS,
    dedicated: true,
  },
  {
    type: 'tasks',
    prefix: 'Tasks',
    canonical: 'tasks',
    properties: 23,
    auto: 17,
    custom: 6,
    events: HOST,
    propertyNames: [
      'items', 'name', 'checkApi', 'interval', 'submitApi', 'reSubmitApi',
      'taskNameLabel', 'operationLabel', 'statusLabel', 'remarkLabel', 'btnText', 'retryBtnText',
      'statusTextMap', 'statusLabelMap',
      'initialStatusCode', 'readyStatusCode', 'loadingStatusCode', 'errorStatusCode',
      'finishStatusCode', 'canRetryStatusCode',
      'tableClassName', 'btnClassName', 'retryBtnClassName',
    ],
    nonProperty: ns.TASKS_NON_PROPERTY_FIELDS,
    dedicated: true,
  },
  {
    type: 'web-component',
    prefix: 'WebComponent',
    canonical: 'web-component',
    properties: 4,
    auto: 2,
    custom: 2,
    events: [...HOST, 'change'],
    propertyNames: ['tag', 'props', 'body', 'name'],
    nonProperty: ns.WEB_COMPONENT_NON_PROPERTY_FIELDS,
    dedicated: true,
  },
  {
    type: 'vamis',
    prefix: 'VamisEmbed',
    canonical: 'vamis',
    properties: 6,
    auto: 1,
    custom: 5,
    events: HOST,
    propertyNames: ['value', 'name', 'defaultValue', 'schema', 'body', 'props'],
    nonProperty: ns.VAMIS_EMBED_NON_PROPERTY_FIELDS,
    dedicated: true,
  },
]

describe('B-Feed2 canonical contracts, panels and Manager paths', () => {
  it('registers all 4 canonicals with exact 40 properties, 13 events and explicit empty styles', () => {
    let totalProperties = 0
    let totalAuto = 0
    let totalCustom = 0
    let totalEvents = 0
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status, unit.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(unit.canonical)
      expect(lookup.contract.protocol).toBe(1)
      expect(lookup.contract.type).toBe(unit.canonical)
      const props = lookup.contract.properties || []
      const names = props.map((prop) => prop.name)
      expect(props, unit.type).toHaveLength(unit.properties)
      expect(new Set(names).size).toBe(unit.properties)
      expect(names).toEqual([...unit.propertyNames])
      expect(props.filter((prop) => prop.edit === 'auto')).toHaveLength(unit.auto)
      expect(props.filter((prop) => prop.edit === 'custom')).toHaveLength(unit.custom)
      expect(props.some((prop) => prop.edit === 'readonly')).toBe(false)
      for (const prop of props) {
        expect(prop.labelKey.startsWith(`${unit.prefix}.property.`), `${unit.type}.${prop.name}`).toBe(true)
      }
      expect((lookup.contract.styles || []).map((style) => style.className)).toEqual([])
      expect((lookup.contract.events || []).map((event) => event.eventName)).toEqual(unit.events)
      expect(lookup.contract.actions ?? []).toEqual([])
      for (const event of lookup.contract.events || []) {
        expect(event.eventLabel.startsWith(`${unit.prefix}.event.`)).toBe(true)
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(schema.properties?.context?.properties?.nativeEvent, `${unit.type}.${event.eventName}`).toBeTruthy()
        if (event.eventName === 'change') {
          expect(schema.properties?.data).toBeTruthy()
        }
      }
      const nonPropertyKeys = Object.keys(unit.nonProperty)
      expect(nonPropertyKeys.length).toBeGreaterThanOrEqual(10)
      for (const [key, meta] of Object.entries(unit.nonProperty)) {
        expect(names, `${unit.type} non-property ${key}`).not.toContain(key)
        expect(meta.owner, `${unit.type}.${key}.owner`).toBeTruthy()
        expect(meta.reason, `${unit.type}.${key}.reason`).toBeTruthy()
      }
      for (const shared of [
        'type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn',
      ]) {
        expect(nonPropertyKeys, `${unit.type} owner ${shared}`).toContain(shared)
      }
      totalProperties += props.length
      totalAuto += props.filter((prop) => prop.edit === 'auto').length
      totalCustom += props.filter((prop) => prop.edit === 'custom').length
      totalEvents += lookup.contract.events?.length || 0
    }
    expect([totalProperties, totalAuto, totalCustom, totalEvents]).toEqual([40, 24, 16, 13])
  })

  it('keeps every unit as a dedicated contract panel with contract-only events', () => {
    const paletteTypes = new Set<string>([])
    for (const unit of UNITS) {
      expect(hasDedicatedPanel(unit.type), unit.type).toBe(true)
      const raw = propertyTabNodes(unit.type, false)
      const rawNames = raw
        .filter(
          (node) =>
            typeof node.name === 'string' &&
            node.name &&
            !node.__editorContractField &&
            node.type !== 'contract-property' &&
            node.type !== 'contract-style' &&
            node.name !== 'onEvent',
        )
        .map((node) => node.name)
      expect(new Set(rawNames), `${unit.type} raw hand-written fields`).toEqual(new Set(['visible', 'visibleOn']))
      const resolved = propertyTabNodes(unit.type, true)
      const fieldCounts = new Map<string, number>()
      for (const node of resolved) {
        const field = node.__editorContractField
        if (typeof field === 'string' && field) fieldCounts.set(field, (fieldCounts.get(field) || 0) + 1)
      }
      const expectedLookup = ns.getComponentContract(unit.type)
      const expectedProps = expectedLookup.status === 'found' ? expectedLookup.contract.properties || [] : []
      for (const prop of expectedProps) {
        expect(fieldCounts.get(prop.name), `${unit.type}.${prop.name}`).toBe(1)
      }
      expect(fieldCounts.size).toBe(unit.properties)
      expect(paletteTypes.has(unit.type)).toBe(false)

      const manager = new EditorManager({ autoFocus: true }, { type: unit.type })
      expect(manager.getPluginProperties(unit.type)?.map((prop) => prop.name), unit.type).toEqual(
        expectedProps.map((prop) => prop.name),
      )
      expect(manager.getPluginEvents(unit.type)?.map((event) => event.eventName), `${unit.type} events`).toEqual(
        unit.events,
      )
      expect(manager.getPluginStyles(unit.type)?.map((style) => style.className), `${unit.type} styles`).toEqual([])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: true }).source).toBe('contract')
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: false }).source).toBe('contract')
      expect(eventsForType(unit.type).map((event) => event.name)).toEqual(unit.events)
      const legacy = legacyFieldsForPanel(unit.type) || []
      expect(new Set(legacy.map((field) => field.key)).size).toBe(legacy.length)
      expect(new Set((typeProps[unit.type] || []).map((field) => field.key)).size).toBe(
        (typeProps[unit.type] || []).length,
      )
      expect(new Set((fieldsForType(unit.type) || []).map((field) => field.key)).size).toBe(
        (fieldsForType(unit.type) || []).length,
      )
    }
    expect(hasDedicatedPanel('audio')).toBe(true)
    expect(hasDedicatedPanel('tasks')).toBe(true)
    expect(hasDedicatedPanel('web-component')).toBe(true)
    expect(hasDedicatedPanel('vamis')).toBe(true)
  })

  it('keeps contract.type vamis for the amis alias, resolves the same contract/locales/panel and inherits events', () => {
    const vamis = ns.getComponentContract('vamis')
    const alias = ns.getComponentContract('amis')
    expect(vamis.status).toBe('found')
    expect(alias.status).toBe('found')
    if (vamis.status !== 'found' || alias.status !== 'found') return
    expect(alias.canonicalType).toBe('vamis')
    expect(alias.contract.type).toBe('vamis')
    expect(alias.contract).toBe(vamis.contract)
    expect(alias.contract.scenarioTypes).toEqual(['amis'])
    expect((alias.contract.properties || []).map((prop) => prop.name)).toEqual(
      ['value', 'name', 'defaultValue', 'schema', 'body', 'props'],
    )
    const aliasLocales = ns.getComponentContractLocales('amis')
    const vamisLocales = ns.getComponentContractLocales('vamis')
    expect(aliasLocales.status).toBe('found')
    expect(vamisLocales.status).toBe('found')
    if (aliasLocales.status === 'found' && vamisLocales.status === 'found') {
      expect(aliasLocales.canonicalType).toBe('vamis')
      expect(aliasLocales.locales).toBe(vamisLocales.locales)
      expect(aliasLocales.locales).toBe(ns.VAMIS_EMBED_LOCALES)
    }
    const def = RENDERER_DEFS.find((item) => item.type === 'vamis')
    expect(def?.alias).toContain('amis')
    expect(hasDedicatedPanel('vamis')).toBe(true)
    expect(hasDedicatedPanel('amis')).toBe(true)
    expect(buildPanelBody('amis', { composeContractProperties: false })).toEqual(
      buildPanelBody('vamis', { composeContractProperties: false }),
    )
    const resolvedAlias = resolveEditorProperties({ type: 'amis' })
    expect(resolvedAlias.source).toBe('contract')
    expect(resolvedAlias.canonicalType).toBe('vamis')
    expect(resolvedAlias.properties.map((prop) => prop.name)).toEqual(
      ['value', 'name', 'defaultValue', 'schema', 'body', 'props'],
    )
    for (const type of ['vamis', 'amis']) {
      const events = resolveEditorEvents({ type, includeGeneric: true })
      expect(events.source, type).toBe('contract')
      expect(events.events?.map((event) => event.eventName), type).toEqual(HOST)
      expect(eventsForType(type).map((event) => event.name), type).toEqual(HOST)
    }
    const manager = new EditorManager({ autoFocus: true }, { type: 'vamis' })
    expect(manager.getPluginEvents('amis')?.map((event) => event.eventName)).toEqual(HOST)
    expect(manager.getPluginProperties('amis')?.map((prop) => prop.name)).toEqual(
      ['value', 'name', 'defaultValue', 'schema', 'body', 'props'],
    )
  })

  it('preserves submit/reset legacy fallbacks and other unmigrated types', () => {
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'condition-builder', includeGeneric: true }).source).toBe('generic')
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
    expect(ns.getComponentContract('crud2').status).toBe('absent')
  })
})
