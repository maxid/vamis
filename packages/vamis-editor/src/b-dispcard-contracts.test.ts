// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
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
  styles: string[]
  actions: string[]
  nonProperty: Record<string, { owner?: string; reason?: string }>
  propertyNames: readonly string[]
}

const HOST = ['click', 'mouseenter', 'mouseleave']

const UNITS: readonly UnitSpec[] = [
  {
    type: 'card',
    prefix: 'Card',
    canonical: 'card',
    properties: 33,
    auto: 21,
    custom: 12,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.CARD_NON_PROPERTY_FIELDS,
    propertyNames: [
      'header', 'title', 'subTitle', 'description', 'desc', 'avatar', 'avatarText', 'highlight',
      'href', 'blank', 'body', 'media', 'mediaPosition', 'actions', 'actionsCount', 'toolbar',
      'itemAction', 'secondary', 'bodyClassName', 'footerClassName', 'secondaryClassName',
      'headerClassName', 'titleClassName', 'subTitleClassName', 'descriptionClassName',
      'imageClassName', 'dragging', 'selectable', 'checkable', 'selected', 'hideCheckToggler',
      'useCardLabel', 'checkOnItemClick',
    ],
  },
  {
    type: 'cards',
    prefix: 'Cards',
    canonical: 'cards',
    properties: 17,
    auto: 10,
    custom: 7,
    events: ['selected', 'selectedChange', 'rowClick', 'orderChange', 'quickEditSubmit', ...HOST],
    styles: ['baseControlClassName'],
    actions: ['select', 'selectAll', 'clearAll', 'initDrag', 'cancelDrag', 'setValue', 'submitQuickEdit'],
    nonProperty: ns.CARDS_NON_PROPERTY_FIELDS,
    propertyNames: [
      'card', 'source', 'placeholder', 'title', 'header', 'footer', 'headerClassName',
      'footerClassName', 'itemClassName', 'columnsCount', 'masonryLayout', 'selectable',
      'multiple', 'checkOnItemClick', 'hideCheckToggler', 'checkAll', 'hideQuickSaveBtn',
    ],
  },
  {
    type: 'carousel',
    prefix: 'Carousel',
    canonical: 'carousel',
    properties: 20,
    auto: 10,
    custom: 10,
    events: ['change', ...HOST],
    styles: [],
    actions: ['next', 'prev', 'goto-image'],
    nonProperty: ns.CAROUSEL_NON_PROPERTY_FIELDS,
    propertyNames: [
      'options', 'value', 'name', 'itemSchema', 'auto', 'interval', 'duration', 'width',
      'height', 'controls', 'controlsTheme', 'animation', 'thumbMode', 'alwaysShowArrow',
      'mouseEvent', 'loop', 'direction', 'icons', 'multiple', 'placeholder',
    ],
  },
  {
    type: 'each',
    prefix: 'Each',
    canonical: 'each',
    properties: 9,
    auto: 4,
    custom: 5,
    events: HOST,
    styles: ['baseControlClassName'],
    actions: [],
    nonProperty: ns.EACH_NON_PROPERTY_FIELDS,
    propertyNames: [
      'value', 'source', 'name', 'items', 'body', 'placeholder', 'itemKeyName', 'indexKeyName',
      'maxLength',
    ],
  },
  {
    type: 'grid-nav',
    prefix: 'GridNav',
    canonical: 'grid-nav',
    properties: 14,
    auto: 9,
    custom: 5,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.GRID_NAV_NON_PROPERTY_FIELDS,
    propertyNames: [
      'options', 'value', 'name', 'source', 'columnNum', 'square', 'center', 'border',
      'reverse', 'direction', 'gutter', 'iconRatio', 'itemClassName', 'contentClassName',
    ],
  },
  {
    type: 'list',
    prefix: 'List',
    canonical: 'list',
    properties: 20,
    auto: 12,
    custom: 8,
    events: ['itemClick', ...HOST],
    styles: [],
    actions: ['select', 'selectAll', 'clearAll', 'initDrag', 'cancelDrag', 'setValue', 'submitQuickEdit'],
    nonProperty: ns.LIST_NON_PROPERTY_FIELDS,
    propertyNames: [
      'title', 'source', 'value', 'name', 'maxLength', 'listItem', 'placeholder', 'header',
      'footer', 'headerClassName', 'footerClassName', 'itemClassName', 'innerClassName',
      'itemAction', 'showIndexBar', 'indexField', 'indexBarOffset', 'selectable', 'multiple',
      'checkOnItemClick',
    ],
  },
]

describe('B-DispCard canonical contracts, panels and Manager paths', () => {
  it('registers all 6 canonicals with exact 113 properties, 25 events, 17 actions and truthful styles', () => {
    let totalProperties = 0
    let totalAuto = 0
    let totalCustom = 0
    let totalEvents = 0
    let totalActions = 0
    let totalStyles = 0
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
        expect(prop.labelKey, `${unit.type}.${prop.name}`).toBe(`${unit.prefix}.property.${prop.name}`)
      }
      expect((lookup.contract.styles || []).map((style) => style.className)).toEqual(unit.styles)
      expect((lookup.contract.events || []).map((event) => event.eventName)).toEqual(unit.events)
      expect((lookup.contract.actions || []).map((action) => action.actionType)).toEqual(unit.actions)
      for (const event of lookup.contract.events || []) {
        expect(event.eventLabel.startsWith(`${unit.prefix}.event.`)).toBe(true)
        expect(event.description?.startsWith(`${unit.prefix}.event.`)).toBe(true)
      }
      for (const action of lookup.contract.actions || []) {
        expect(action.actionLabel.startsWith(`${unit.prefix}.action.`)).toBe(true)
        expect(action.description?.startsWith(`${unit.prefix}.action.`)).toBe(true)
      }
      const nonPropertyKeys = Object.keys(unit.nonProperty)
      expect(nonPropertyKeys.length).toBeGreaterThan(8)
      for (const [key, meta] of Object.entries(unit.nonProperty)) {
        expect(names, `${unit.type} non-property ${key}`).not.toContain(key)
        expect(meta.owner, `${unit.type}.${key}.owner`).toBeTruthy()
        expect(meta.reason, `${unit.type}.${key}.reason`).toBeTruthy()
      }
      for (const shared of ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
        expect(nonPropertyKeys, `${unit.type} owner ${shared}`).toContain(shared)
      }
      totalProperties += props.length
      totalAuto += props.filter((prop) => prop.edit === 'auto').length
      totalCustom += props.filter((prop) => prop.edit === 'custom').length
      totalEvents += lookup.contract.events?.length || 0
      totalActions += lookup.contract.actions?.length || 0
      totalStyles += lookup.contract.styles?.length || 0
    }
    expect([totalProperties, totalAuto, totalCustom, totalEvents, totalActions, totalStyles]).toEqual([
      113, 66, 47, 25, 17, 2,
    ])
  })

  it('declares truthful event payload schemas and component actions', () => {
    for (const type of ['card', 'each', 'grid-nav']) {
      const lookup = ns.getComponentContract(type)
      if (lookup.status !== 'found') continue
      expect(lookup.contract.actions ?? []).toEqual([])
      for (const event of lookup.contract.events || []) {
        expect(HOST).toContain(event.eventName)
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(schema.properties?.context?.properties?.nativeEvent, `${type}.${event.eventName}`).toBeTruthy()
        expect(schema.properties?.data).toBeUndefined()
      }
    }

    const cards = ns.getComponentContract('cards')
    if (cards.status === 'found') {
      const byName = new Map((cards.contract.events || []).map((event) => [event.eventName, event]))
      const selected = byName.get('selected')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(selected.properties?.data?.properties?.selectItems).toBeTruthy()
      expect(selected.properties?.data?.properties?.unSelectItems).toBeTruthy()
      expect(selected.properties?.context).toBeUndefined()
      const selectedChange = byName.get('selectedChange')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(selectedChange.properties?.data?.properties?.item).toBeTruthy()
      const rowClick = byName.get('rowClick')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(rowClick.properties?.data?.properties?.item).toBeTruthy()
      expect(rowClick.properties?.data?.properties?.index).toBeTruthy()
      expect(rowClick.properties?.context?.properties?.nativeEvent).toBeTruthy()
      const orderChange = byName.get('orderChange')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(orderChange.properties?.data?.properties?.movedItems).toBeTruthy()
      const quick = byName.get('quickEditSubmit')!.dataSchema?.[0] as { properties?: Record<string, any> }
      for (const key of ['rows', 'rowsDiff', 'rowsOrigin', 'indexes', 'unModifiedItems']) {
        expect(quick.properties?.data?.properties?.[key], `cards.quickEditSubmit.${key}`).toBeTruthy()
      }
      expect(cards.contract.actions?.map((action) => action.actionType)).toEqual([
        'select', 'selectAll', 'clearAll', 'initDrag', 'cancelDrag', 'setValue', 'submitQuickEdit',
      ])
    }

    const carousel = ns.getComponentContract('carousel')
    if (carousel.status === 'found') {
      const byName = new Map((carousel.contract.events || []).map((event) => [event.eventName, event]))
      const change = byName.get('change')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(change.properties?.data?.properties?.activeIndex).toBeTruthy()
      expect(change.properties?.data?.properties?.prevIndex).toBeTruthy()
      expect(change.properties?.context).toBeUndefined()
      expect(carousel.contract.actions?.map((action) => action.actionType)).toEqual(['next', 'prev', 'goto-image'])
    }

    const list = ns.getComponentContract('list')
    if (list.status === 'found') {
      const byName = new Map((list.contract.events || []).map((event) => [event.eventName, event]))
      const itemClick = byName.get('itemClick')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(itemClick.properties?.data?.properties?.item?.properties?.data).toBeTruthy()
      expect(itemClick.properties?.data?.properties?.item?.properties?.index).toBeTruthy()
      expect(itemClick.properties?.data?.properties?.index).toBeTruthy()
      expect(itemClick.properties?.context?.properties?.nativeEvent).toBeTruthy()
      expect(list.contract.actions?.map((action) => action.actionType)).toEqual([
        'select', 'selectAll', 'clearAll', 'initDrag', 'cancelDrag', 'setValue', 'submitQuickEdit',
      ])
    }
  })

  it('declares only real useCustomStyle regions: Cards and Each baseControlClassName', () => {
    const cards = ns.getComponentContract('cards')
    expect(cards.status).toBe('found')
    if (cards.status === 'found') {
      expect(cards.contract.styles).toEqual([
        {
          className: 'baseControlClassName',
          labelKey: 'Cards.style.baseControlClassName',
          states: ['default', 'hover', 'active'],
          capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
          selectors: [
            { labelKey: 'Cards.style.selector.root', selector: 'root', isRoot: true },
            { labelKey: 'Cards.style.selector.child', selector: '.vamis-node' },
          ],
        },
      ])
    }
    const each = ns.getComponentContract('each')
    expect(each.status).toBe('found')
    if (each.status === 'found') {
      expect(each.contract.styles).toEqual([
        {
          className: 'baseControlClassName',
          labelKey: 'Each.style.baseControlClassName',
          states: ['default', 'hover', 'active'],
          capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
          selectors: [],
        },
      ])
    }
    for (const type of ['card', 'carousel', 'grid-nav', 'list']) {
      const lookup = ns.getComponentContract(type)
      if (lookup.status === 'found') expect(lookup.contract.styles, type).toEqual([])
    }
  })

  it('builds dedicated contract-based panels, consumes every property once and passes Manager drift diagnostics', () => {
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
      const allowedRaw = new Set(['visible', 'visibleOn'])
      expect(new Set(rawNames), `${unit.type} raw hand-written fields`).toEqual(allowedRaw)

      const resolved = propertyTabNodes(unit.type, true)
      const fieldCounts = new Map<string, number>()
      for (const node of resolved) {
        const field = node.__editorContractField
        if (typeof field === 'string' && field) {
          fieldCounts.set(field, (fieldCounts.get(field) || 0) + 1)
        }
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
      expect(manager.getPluginEvents(unit.type)?.map((event) => event.eventName), `${unit.type} manager events`).toEqual(
        unit.events,
      )
      expect(manager.getPluginStyles(unit.type)?.map((style) => style.className), `${unit.type} manager styles`).toEqual(
        unit.styles,
      )
      expect(manager.getPropertyContractDiagnostics(), `${unit.type} property diagnostics`).toEqual([])
      expect(manager.getStyleContractDiagnostics(), `${unit.type} style diagnostics`).toEqual([])
      expect(manager.getEventContractDiagnostics(), `${unit.type} event diagnostics`).toEqual([])
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: true }).source).toBe('contract')
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: false }).source).toBe('contract')

      const legacy = legacyFieldsForPanel(unit.type) || []
      expect(new Set(legacy.map((field) => field.key)).size).toBe(legacy.length)
      expect(new Set((typeProps[unit.type] || []).map((field) => field.key)).size).toBe(
        (typeProps[unit.type] || []).length,
      )
      expect(new Set((fieldsForType(unit.type) || []).map((field) => field.key)).size).toBe(
        (fieldsForType(unit.type) || []).length,
      )
    }
  })

  it('preserves submit/reset legacy fallbacks and other unmigrated types', () => {
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'condition-builder', includeGeneric: true }).source).toBe('generic')
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
    expect(ns.getComponentContract('crud2').status).toBe('absent')
    for (const unit of UNITS) {
      expect(eventsForType(unit.type).map((event) => event.name), unit.type).toEqual(unit.events)
    }
  })
})
