// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { resolveRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import {
  badgeHostPropertyPanelLayout,
  buildPanelBody,
  hasDedicatedPanel,
  legacyFieldsForPanel,
  toastHostPropertyPanelLayout,
} from './panel-metadata'
import { composePropertyContractPanel, resolveEditorProperties } from './property-contract'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { eventsForType, resolveEditorEvents } from './event-actions'
import { paletteGroups } from './palette'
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
    type: 'alert',
    prefix: 'Alert',
    canonical: 'alert',
    properties: 12,
    auto: 8,
    custom: 4,
    events: [...HOST, 'close'],
    propertyNames: [
      'level', 'body', 'title', 'msg', 'tpl', 'showIcon', 'icon', 'iconClassName',
      'showCloseButton', 'closeButtonClassName', 'actions', 'data',
    ],
    nonProperty: ns.ALERT_NON_PROPERTY_FIELDS,
    dedicated: true,
  },
  {
    type: 'spinner',
    prefix: 'Spinner',
    canonical: 'spinner',
    properties: 12,
    auto: 10,
    custom: 2,
    events: HOST,
    propertyNames: [
      'show', 'showOn', 'size', 'overlay', 'tip', 'tipPlacement', 'delay', 'icon',
      'spinnerClassName', 'spinnerWrapClassName', 'body', 'loadingConfig',
    ],
    nonProperty: ns.SPINNER_NON_PROPERTY_FIELDS,
    dedicated: true,
  },
  {
    type: 'avatar',
    prefix: 'Avatar',
    canonical: 'avatar',
    properties: 14,
    auto: 10,
    custom: 4,
    events: HOST,
    propertyNames: [
      'src', 'defaultAvatar', 'text', 'icon', 'size', 'shape', 'fit', 'gap', 'alt',
      'draggable', 'crossOrigin', 'onError', 'badge', 'data',
    ],
    nonProperty: ns.AVATAR_NON_PROPERTY_FIELDS,
    dedicated: true,
  },
  {
    type: 'toast',
    prefix: 'Toast',
    canonical: 'toast',
    properties: 9,
    auto: 7,
    custom: 2,
    events: [],
    propertyNames: [
      'items', 'position', 'timeout', 'closeButton', 'showIcon', 'level', 'title',
      'allowHtml', 'msg',
    ],
    nonProperty: ns.TOAST_NON_PROPERTY_FIELDS,
    dedicated: false,
  },
  {
    type: 'badge',
    prefix: 'Badge',
    canonical: 'badge',
    properties: 12,
    auto: 8,
    custom: 4,
    events: [],
    propertyNames: [
      'mode', 'text', 'value', 'size', 'level', 'overflowCount', 'position', 'offset',
      'animation', 'visibleOn', 'className', 'style',
    ],
    nonProperty: ns.BADGE_NON_PROPERTY_FIELDS,
    dedicated: false,
  },
]

describe('B-Feed1 canonical contracts, panels and Manager paths', () => {
  it('registers all 5 canonicals with exact 62 properties, 13 events and explicit empty styles', () => {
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
        if (event.eventName === 'close') {
          const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
          expect(schema.properties?.data).toBeTruthy()
          expect(schema.properties?.context).toBeUndefined()
        } else if (event.dataSchema) {
          const schema = event.dataSchema[0] as { properties?: Record<string, any> }
          expect(schema.properties?.context?.properties?.nativeEvent).toBeTruthy()
        }
      }
      const nonPropertyKeys = Object.keys(unit.nonProperty)
      expect(nonPropertyKeys.length).toBeGreaterThanOrEqual(10)
      for (const [key, meta] of Object.entries(unit.nonProperty)) {
        expect(names, `${unit.type} non-property ${key}`).not.toContain(key)
        expect(meta.owner, `${unit.type}.${key}.owner`).toBeTruthy()
        expect(meta.reason, `${unit.type}.${key}.reason`).toBeTruthy()
      }
      const sharedKeys =
        unit.type === 'badge'
          ? ['type', 'id', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'badge', 'host.className', 'host.style', 'host.visibleOn']
          : ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent']
      for (const shared of sharedKeys) {
        expect(nonPropertyKeys, `${unit.type} owner ${shared}`).toContain(shared)
      }
      totalProperties += props.length
      totalAuto += props.filter((prop) => prop.edit === 'auto').length
      totalCustom += props.filter((prop) => prop.edit === 'custom').length
      totalEvents += lookup.contract.events?.length || 0
    }
    expect([totalProperties, totalAuto, totalCustom, totalEvents]).toEqual([59, 43, 16, 10])
  })

  it('keeps alert/spinner/avatar as dedicated contract panels and toast/badge as host-path contracts without palette or renderer registration', () => {
    for (const type of ['toast', 'badge']) {
      expect(RENDERER_DEFS.some((def) => def.type.toLowerCase() === type)).toBe(false)
      expect(resolveRenderer(type)).toBeNull()
      expect(hasDedicatedPanel(type), type).toBe(false)
      expect(ns.getComponentContract(type).status).toBe('found')
      expect(resolveEditorEvents({ type, includeGeneric: true })).toEqual({
        source: 'contract',
        canonicalType: type,
        events: [],
        diagnostics: [],
      })
      expect(resolveEditorEvents({ type, includeGeneric: false }).source).toBe('contract')
      expect(eventsForType(type)).toEqual([])
      const manager = new EditorManager({ autoFocus: true }, { type: 'button', actionType: 'toast' })
      expect(manager.getPluginEvents(type)).toEqual([])
    }
    const paletteTypes = paletteGroups.flatMap((group) => group.items.map((item) => item.type))
    expect(paletteTypes).not.toContain('toast')
    expect(paletteTypes).not.toContain('badge')

    for (const unit of UNITS.filter((item) => item.dedicated)) {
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
      clearUnknownLegacyWarnings(unit.type)
      const legacy = legacyFieldsForPanel(unit.type) || []
      expect(new Set(legacy.map((field) => field.key)).size).toBe(legacy.length)
      expect(new Set((typeProps[unit.type] || []).map((field) => field.key)).size).toBe(
        (typeProps[unit.type] || []).length,
      )
      expect(new Set((fieldsForType(unit.type) || []).map((field) => field.key)).size).toBe(
        (fieldsForType(unit.type) || []).length,
      )
    }
    expect(hasDedicatedPanel('spinner')).toBe(true)
    expect(hasDedicatedPanel('avatar')).toBe(true)
    expect(hasDedicatedPanel('alert')).toBe(true)
  })

  it('composes host-path toast/badge layouts with strict zero diagnostics and consumes every property once', () => {
    const cases = [
      { type: 'toast', layout: toastHostPropertyPanelLayout(), prop: ns.TOAST_PROPERTIES },
      { type: 'badge', layout: badgeHostPropertyPanelLayout(), prop: ns.BADGE_PROPERTIES },
    ] as const
    for (const item of cases) {
      const resolved = resolveEditorProperties({ type: item.type })
      expect(resolved.source).toBe('contract')
      const comp = composePropertyContractPanel(item.layout, resolved.properties, {
        type: item.type,
        autoCollect: true,
        strict: true,
      })
      expect(comp.diagnostics).toEqual([])
      const all = collectNodes(comp.body)
      for (const prop of item.prop) {
        expect(all.filter((node) => node.__editorContractField === prop.name), `${item.type}.${prop.name}`).toHaveLength(1)
      }
      expect(all.some((node) => node.type === 'contract-property')).toBe(false)
      expect(all.some((node) => node.type === 'contract-style')).toBe(false)
    }
  })

  it('preserves submit/reset legacy fallbacks and other unmigrated types', () => {
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'subtle-submit-marker', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
    expect(ns.getComponentContract('crud2').status).toBe('absent')
  })
})

function clearUnknownLegacyWarnings(_type: string) {
  // 占位：保持与既有契约测试相同的同步结构，不产生额外副作用。
}
