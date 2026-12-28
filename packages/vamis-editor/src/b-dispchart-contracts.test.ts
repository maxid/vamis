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
    type: 'calendar',
    prefix: 'Calendar',
    canonical: 'calendar',
    properties: 9,
    auto: 4,
    custom: 5,
    events: ['change', 'click', 'mouseenter', 'mouseleave'],
    styles: [],
    actions: ['clear', 'reset', 'setValue'],
    nonProperty: ns.CALENDAR_NON_PROPERTY_FIELDS,
    propertyNames: [
      'value', 'name', 'format', 'valueFormat', 'schedules', 'scheduleClassNames',
      'scheduleAction', 'largeMode', 'todayActiveStyle',
    ],
  },
  {
    type: 'chart',
    prefix: 'Chart',
    canonical: 'chart',
    properties: 19,
    auto: 11,
    custom: 8,
    events: ['init', 'click', 'mouseover', 'legendselectchanged', 'finished'],
    styles: ['baseControlClassName'],
    actions: ['reload', 'setValue'],
    nonProperty: ns.CHART_NON_PROPERTY_FIELDS,
    propertyNames: [
      'api', 'config', 'chart', 'source', 'dataFilter', 'disableDataMapping',
      'height', 'width', 'initFetch', 'replaceChartOption', 'name', 'interval',
      'trackExpression', 'mapURL', 'mapName', 'chartTheme', 'data', 'unMountOnHidden',
      'clickAction',
    ],
  },
  {
    type: 'steps',
    prefix: 'Steps',
    canonical: 'steps',
    properties: 15,
    auto: 10,
    custom: 5,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.STEPS_NON_PROPERTY_FIELDS,
    propertyNames: [
      'steps', 'options', 'source', 'name', 'value', 'status', 'mode', 'labelPlacement',
      'progressDot', 'iconPosition', 'mobileUI', 'iconClassName', 'titleClassName',
      'subTitleClassName', 'descriptionClassName',
    ],
  },
  {
    type: 'property',
    prefix: 'Property',
    canonical: 'property',
    properties: 9,
    auto: 3,
    custom: 6,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.PROPERTY_NON_PROPERTY_FIELDS,
    propertyNames: [
      'title', 'column', 'mode', 'separator', 'items', 'source', 'labelStyle',
      'contentStyle', 'titleStyle',
    ],
  },
  {
    type: 'sparkline',
    prefix: 'Sparkline',
    canonical: 'sparkline',
    properties: 7,
    auto: 5,
    custom: 2,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.SPARKLINE_NON_PROPERTY_FIELDS,
    propertyNames: ['value', 'name', 'source', 'width', 'height', 'placeholder', 'clickAction'],
  },
  {
    type: 'timeline',
    prefix: 'Timeline',
    canonical: 'timeline',
    properties: 15,
    auto: 11,
    custom: 4,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.TIMELINE_NON_PROPERTY_FIELDS,
    propertyNames: [
      'items', 'source', 'reverse', 'direction', 'mode', 'itemKeyName', 'indexKeyName', 'name',
      'itemTitleSchema', 'cardSchema', 'itemClassName', 'timeClassName', 'titleClassName',
      'detailClassName', 'iconClassName',
    ],
  },
  {
    type: 'shape',
    prefix: 'Shape',
    canonical: 'shape',
    properties: 9,
    auto: 7,
    custom: 2,
    events: ['click'],
    styles: [],
    actions: [],
    nonProperty: ns.SHAPE_NON_PROPERTY_FIELDS,
    propertyNames: [
      'shapeType', 'paths', 'radius', 'width', 'height', 'color', 'stroke',
      'strokeWidth', 'strokeType',
    ],
  },
  {
    type: 'slider',
    prefix: 'Slider',
    canonical: 'slider',
    properties: 6,
    auto: 3,
    custom: 3,
    events: ['leftShow', 'leftHide', 'rightShow', 'rightHide', ...HOST],
    styles: [],
    actions: [],
    nonProperty: ns.SLIDER_NON_PROPERTY_FIELDS,
    propertyNames: ['body', 'left', 'right', 'bodyWidth', 'canSwitch', 'mobileUI'],
  },
]

describe('B-DispChart canonical contracts, panels and Manager paths', () => {
  it('registers all 8 canonicals with exact 89 properties, 29 events and truthful styles', () => {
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
    }
    expect([totalProperties, totalAuto, totalCustom, totalEvents]).toEqual([89, 54, 35, 29])
  })

  it('declares truthful event payload schemas for chart/calendar/shape/slider', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status !== 'found') continue
      for (const event of lookup.contract.events || []) {
        if (HOST.includes(event.eventName) && ['steps', 'property', 'sparkline', 'timeline'].includes(unit.type)) {
          const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
          expect(schema.properties?.context?.properties?.nativeEvent, `${unit.type}.${event.eventName}`).toBeTruthy()
        }
      }
    }

    const chart = ns.getComponentContract('chart')
    if (chart.status === 'found') {
      const byName = new Map((chart.contract.events || []).map((event) => [event.eventName, event]))
      for (const name of ['click', 'mouseover']) {
        const root = byName.get(name)!.dataSchema?.[0] as { properties?: Record<string, any> }
        const data = root.properties?.data?.properties || {}
        for (const key of [
          'componentType', 'seriesType', 'seriesIndex', 'seriesName', 'name', 'dataIndex',
          'data', 'dataType', 'value', 'color',
        ]) {
          expect(data[key], `chart.${name}.${key}`).toBeTruthy()
        }
        expect(root.properties?.context).toBeUndefined()
      }
      const legend = byName.get('legendselectchanged')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(legend.properties?.data?.properties?.name).toBeTruthy()
      expect(legend.properties?.data?.properties?.selected).toBeTruthy()
      const finished = byName.get('finished')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(finished.properties?.data?.properties?.echarts).toBeTruthy()
      const init = byName.get('init')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(init.properties?.data?.title).toBe('Chart.event.data.data')
      expect((ns as unknown as Record<string, unknown>).CHART_RUNTIME_LOCALES).toBeTruthy()
    }

    const calendar = ns.getComponentContract('calendar')
    if (calendar.status === 'found') {
      const byName = new Map((calendar.contract.events || []).map((event) => [event.eventName, event]))
      const change = byName.get('change')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(change.properties?.data?.properties?.value).toBeTruthy()
      expect(change.properties?.context).toBeUndefined()
      for (const name of ['click', 'mouseenter', 'mouseleave']) {
        const root = byName.get(name)!.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(root.properties?.data?.properties?.value).toBeTruthy()
        expect(root.properties?.context?.properties?.nativeEvent).toBeTruthy()
      }
    }

    const shape = ns.getComponentContract('shape')
    if (shape.status === 'found') {
      const click = shape.contract.events![0]
      const root = click.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(root.properties?.data?.title).toBe('Shape.event.data.data')
      expect(root.properties?.context?.properties?.nativeEvent).toBeTruthy()
    }

    const slider = ns.getComponentContract('slider')
    if (slider.status === 'found') {
      for (const event of slider.contract.events || []) {
        const root = event.dataSchema?.[0] as { properties?: Record<string, any> }
        if (HOST.includes(event.eventName)) {
          expect(root.properties?.context?.properties?.nativeEvent, `slider.${event.eventName}`).toBeTruthy()
        } else {
          expect(root.properties?.data?.title, `slider.${event.eventName}`).toBe('Slider.event.data.data')
        }
      }
    }
  })

  it('declares chart baseControlClassName style region bound to real useCustomStyle key', () => {
    const lookup = ns.getComponentContract('chart')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const styles = lookup.contract.styles || []
    expect(styles).toHaveLength(1)
    expect(styles[0].className).toBe('baseControlClassName')
    expect(styles[0].labelKey).toBe('Chart.style.baseControlClassName')
    expect(styles[0].states).toEqual(['default', 'hover', 'active'])
    expect(styles[0].selectors?.map((selector) => selector.selector)).toEqual(['root', '.vamis-node'])
    expect(styles[0].selectors?.[0].isRoot).toBe(true)
    for (const style of styles) {
      expect(style.selectors?.length).toBeGreaterThan(0)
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
