// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { resolveEditorEvents } from './event-actions'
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
  nonProperty: Record<string, { owner?: string; reason?: string }>
  propertyNames?: readonly string[]
}

const HOST = ['click', 'mouseenter', 'mouseleave']

const UNITS: readonly UnitSpec[] = [
  {
    type: 'code',
    prefix: 'Code',
    canonical: 'code',
    properties: 11,
    auto: 8,
    custom: 3,
    events: HOST,
    nonProperty: ns.CODE_NON_PROPERTY_FIELDS,
    propertyNames: [
      'value', 'name', 'source', 'language', 'editorTheme', 'tabSize',
      'wordWrap', 'lineNumbers', 'folding', 'customLang', 'maxHeight',
    ],
  },
  ...(['date', 'datetime', 'time', 'month'] as const).map((type) => {
    const prefix = { date: 'Date', datetime: 'Datetime', time: 'Time', month: 'Month' }[type]
    const nonProperty = {
      date: ns.DATE_DISPLAY_NON_PROPERTY_FIELDS,
      datetime: ns.DATETIME_DISPLAY_NON_PROPERTY_FIELDS,
      time: ns.TIME_DISPLAY_NON_PROPERTY_FIELDS,
      month: ns.MONTH_DISPLAY_NON_PROPERTY_FIELDS,
    }[type]
    return {
      type,
      prefix,
      canonical: type,
      properties: 9,
      auto: 8,
      custom: 1,
      events: HOST,
      nonProperty,
      propertyNames: [
        'value', 'name', 'format', 'displayFormat', 'valueFormat',
        'fromNow', 'updateFrequency', 'placeholder', 'displayTimeZone',
      ],
    }
  }),
  {
    type: 'tpl',
    prefix: 'Tpl',
    canonical: 'tpl',
    properties: 17,
    auto: 10,
    custom: 7,
    events: HOST,
    nonProperty: ns.TPL_NON_PROPERTY_FIELDS,
    propertyNames: [
      'value', 'name', 'source', 'tpl', 'html', 'text', 'raw', 'inline',
      'wrapperComponent', 'showNativeTitle', 'maxLine', 'badge', 'popOver',
      'popOverEnable', 'popOverEnabled', 'popOverEnableOn', 'textOverflow',
    ],
  },
  {
    type: 'json',
    prefix: 'Json',
    canonical: 'json',
    properties: 15,
    auto: 12,
    custom: 3,
    events: HOST,
    nonProperty: ns.JSON_NON_PROPERTY_FIELDS,
    propertyNames: [
      'value', 'name', 'source', 'placeholder', 'levelExpand', 'mutable',
      'displayDataTypes', 'sortKeys', 'quotesOnKeys', 'ellipsisThreshold',
      'enableClipboard', 'enablePathCopy', 'searchable', 'searchPlaceholder', 'virtualThreshold',
    ],
  },
  {
    type: 'link',
    prefix: 'Link',
    canonical: 'link',
    properties: 10,
    auto: 8,
    custom: 2,
    events: HOST,
    nonProperty: ns.LINK_NON_PROPERTY_FIELDS,
    propertyNames: [
      'href', 'name', 'body', 'blank', 'htmlTarget', 'title', 'disabled',
      'icon', 'rightIcon', 'badge',
    ],
  },
  {
    type: 'mapping',
    prefix: 'Mapping',
    canonical: 'mapping',
    properties: 10,
    auto: 5,
    custom: 5,
    events: HOST,
    nonProperty: ns.MAPPING_NON_PROPERTY_FIELDS,
    propertyNames: [
      'name', 'value', 'map', 'source', 'placeholder', 'defaultValue',
      'valueField', 'labelField', 'itemSchema', 'data',
    ],
  },
  {
    type: 'markdown',
    prefix: 'Markdown',
    canonical: 'markdown',
    properties: 5,
    auto: 2,
    custom: 3,
    events: HOST,
    nonProperty: ns.MARKDOWN_NON_PROPERTY_FIELDS,
    propertyNames: ['value', 'name', 'source', 'src', 'options'],
  },
  {
    type: 'remark',
    prefix: 'Remark',
    canonical: 'remark',
    properties: 23,
    auto: 16,
    custom: 7,
    events: HOST,
    nonProperty: ns.REMARK_NON_PROPERTY_FIELDS,
    propertyNames: [
      'content', 'title', 'body', 'label', 'icon', 'shape', 'placement', 'trigger',
      'rootClose', 'delay', 'mouseEnterDelay', 'mouseLeaveDelay', 'mobileUI',
      'popOverContainerSelector', 'tooltip', 'tooltipClassName', 'tooltipStyle',
      'tooltipTheme', 'offset', 'showArrow', 'enterable', 'tooltipArrowClassName',
      'tooltipBodyClassName',
    ],
  },
  {
    type: 'search-box',
    prefix: 'SearchBox',
    canonical: 'search-box',
    properties: 13,
    auto: 11,
    custom: 2,
    events: ['search', 'change', 'focus', 'blur', ...HOST],
    nonProperty: ns.SEARCH_BOX_NON_PROPERTY_FIELDS,
    propertyNames: [
      'name', 'placeholder', 'target', 'value', 'mini', 'enhance', 'clearable',
      'searchImediately', 'clearAndSubmit', 'loading', 'loadingOn', 'mobileUI', 'history',
    ],
  },
]

describe('B-DispText canonical contracts, panels and Manager paths', () => {
  it('registers all 12 canonicals with exact 140 properties, 43 events and explicit empty styles', () => {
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
      if (unit.propertyNames) expect(names).toEqual([...unit.propertyNames])
      expect(props.filter((prop) => prop.edit === 'auto')).toHaveLength(unit.auto)
      expect(props.filter((prop) => prop.edit === 'custom')).toHaveLength(unit.custom)
      expect(props.some((prop) => prop.edit === 'readonly')).toBe(false)
      for (const prop of props) {
        expect(prop.labelKey, `${unit.type}.${prop.name}`).toBe(`${unit.prefix}.property.${prop.name}`)
      }
      expect(lookup.contract.styles).toEqual([])
      expect(lookup.contract.actions ?? []).toEqual([])
      expect(lookup.contract.events?.map((event) => event.eventName)).toEqual(unit.events)
      for (const event of lookup.contract.events || []) {
        expect(event.eventLabel.startsWith(`${unit.prefix}.event.`)).toBe(true)
        expect(event.description?.startsWith(`${unit.prefix}.event.`)).toBe(true)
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
    }
    expect([totalProperties, totalAuto, totalCustom, totalEvents]).toEqual([140, 104, 36, 40])
  })

  it('handles tpl/html alias without a separate html contract and keeps date types as independent canonicals', () => {
    const tpl = ns.getComponentContract('tpl')
    const html = ns.getComponentContract('html')
    expect(tpl.status).toBe('found')
    expect(html.status).toBe('found')
    if (tpl.status !== 'found' || html.status !== 'found') return
    expect(html.canonicalType).toBe('tpl')
    expect(html.contract).toBe(tpl.contract)
    expect(tpl.contract.scenarioTypes).toEqual(['html'])
    expect(ns.getComponentContract('html').status).toBe('found')
    expect((ns as unknown as Record<string, unknown>).HTML_CONTRACT).toBeUndefined()

    const dateContracts = ['date', 'datetime', 'time', 'month'].map((type) => {
      const lookup = ns.getComponentContract(type)
      if (lookup.status !== 'found') throw new Error(`missing ${type}`)
      expect(lookup.canonicalType).toBe(type)
      return lookup.contract
    })
    expect(new Set(dateContracts).size).toBe(4)
    for (const type of ['date', 'datetime', 'time', 'month']) {
      expect(resolveEditorEvents({ type, includeGeneric: true }).source).toBe('contract')
    }
  })

  it('truthfully declares SearchBox payload schemas and host mouse data schemas', () => {
    const searchBox = ns.getComponentContract('search-box')
    expect(searchBox.status).toBe('found')
    if (searchBox.status !== 'found') return
    const byName = new Map(searchBox.contract.events!.map((event) => [event.eventName, event]))
    const search = byName.get('search')!
    const searchSchema = search.dataSchema?.[0] as { properties?: Record<string, any> }
    expect(searchSchema.properties?.data).toBeTruthy()
    expect(searchSchema.properties?.value).toBeUndefined()
    expect(searchSchema.properties?.context).toBeUndefined()
    for (const name of ['change', 'focus', 'blur']) {
      const schema = byName.get(name)!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(schema.properties?.data?.properties?.value, name).toBeTruthy()
      expect(schema.properties?.context?.properties?.nativeEvent, name).toBeTruthy()
    }
    for (const name of HOST) {
      const schema = byName.get(name)!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(schema.properties?.context?.properties?.nativeEvent, name).toBeTruthy()
      expect(schema.properties?.data).toBeUndefined()
    }
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status !== 'found') continue
      for (const name of HOST) {
        const event = lookup.contract.events!.find((item) => item.eventName === name)!
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(schema.properties?.context?.properties?.nativeEvent, `${unit.type}.${name}`).toBeTruthy()
      }
    }
  })

  it('builds dedicated contract-based panels, consumes every property once and passes Manager drift diagnostics', () => {
    for (const unit of UNITS) {
      expect(hasDedicatedPanel(unit.type), unit.type).toBe(true)
      expect(hasDedicatedPanel(unit.type === 'tpl' ? 'html' : unit.type)).toBe(true)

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
      const allowedRaw = new Set(['visible', 'visibleOn', ...(unit.type === 'search-box' ? ['disabled'] : [])])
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

      const htmlEquiv = unit.type === 'tpl' ? propertyTabNodes('html', true) : null
      if (htmlEquiv) {
        const htmlFields = htmlEquiv
          .map((node) => node.__editorContractField)
          .filter((name): name is string => typeof name === 'string' && !!name)
        expect(new Set(htmlFields).size).toBe(unit.properties)
      }

      const manager = new EditorManager({ autoFocus: true }, { type: unit.type })
      const fullLookup = ns.getComponentContract(unit.type)
      expect(fullLookup.status).toBe('found')
      if (fullLookup.status !== 'found') continue
      expect(manager.getPluginProperties(unit.type)?.map((prop) => prop.name), unit.type).toEqual(
        fullLookup.contract.properties!.map((prop) => prop.name),
      )
      expect(manager.getPluginEvents(unit.type)?.map((event) => event.eventName), `${unit.type} manager events`).toEqual(
        unit.events,
      )
      expect(manager.getPluginStyles(unit.type), `${unit.type} manager styles`).toEqual([])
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
  })
})
