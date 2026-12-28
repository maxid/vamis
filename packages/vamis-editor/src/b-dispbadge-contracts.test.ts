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
  nonProperty: Record<string, { owner?: string; reason?: string }>
  propertyNames: readonly string[]
}

const HOST = ['click', 'mouseenter', 'mouseleave']

const UNITS: readonly UnitSpec[] = [
  {
    type: 'color',
    prefix: 'Color',
    canonical: 'color',
    properties: 4,
    auto: 3,
    custom: 1,
    events: HOST,
    nonProperty: ns.COLOR_NON_PROPERTY_FIELDS,
    propertyNames: ['value', 'name', 'defaultColor', 'showValue'],
  },
  {
    type: 'number',
    prefix: 'Number',
    canonical: 'number',
    properties: 9,
    auto: 6,
    custom: 3,
    events: HOST,
    nonProperty: ns.NUMBER_NON_PROPERTY_FIELDS,
    propertyNames: [
      'value', 'name', 'precision', 'prefix', 'suffix', 'affix',
      'percent', 'kilobitSeparator', 'unitOptions',
    ],
  },
  {
    type: 'icon',
    prefix: 'Icon',
    canonical: 'icon',
    properties: 4,
    auto: 3,
    custom: 1,
    events: HOST,
    nonProperty: ns.ICON_NON_PROPERTY_FIELDS,
    propertyNames: ['icon', 'vendor', 'iconContent', 'badge'],
  },
  {
    type: 'progress',
    prefix: 'Progress',
    canonical: 'progress',
    properties: 15,
    auto: 12,
    custom: 3,
    events: HOST,
    nonProperty: ns.PROGRESS_NON_PROPERTY_FIELDS,
    propertyNames: [
      'value', 'name', 'source', 'mode', 'showLabel', 'valueTpl', 'strokeWidth',
      'stripe', 'animate', 'gapDegree', 'gapPosition', 'map', 'threshold',
      'showThresholdText', 'progressClassName',
    ],
  },
  {
    type: 'qrcode',
    prefix: 'QRCode',
    canonical: 'qrcode',
    properties: 18,
    auto: 16,
    custom: 2,
    events: HOST,
    nonProperty: ns.QRCODE_NON_PROPERTY_FIELDS,
    propertyNames: [
      'value', 'name', 'source', 'placeholder', 'qrcodeClassName', 'codeSize',
      'backgroundColor', 'foregroundColor', 'level', 'mode', 'imageSettings',
      'eyeType', 'eyeBorderColor', 'eyeBorderSize', 'eyeInnerColor', 'pointType',
      'pointSize', 'pointSizeRandom',
    ],
  },
  {
    type: 'barcode',
    prefix: 'BarCode',
    canonical: 'barcode',
    properties: 4,
    auto: 2,
    custom: 2,
    events: HOST,
    nonProperty: ns.BARCODE_NON_PROPERTY_FIELDS,
    propertyNames: ['value', 'name', 'source', 'options'],
  },
  {
    type: 'status',
    prefix: 'Status',
    canonical: 'status',
    properties: 7,
    auto: 2,
    custom: 5,
    events: HOST,
    nonProperty: ns.STATUS_NON_PROPERTY_FIELDS,
    propertyNames: ['value', 'name', 'data', 'placeholder', 'source', 'map', 'labelMap'],
  },
  {
    type: 'tag',
    prefix: 'Tag',
    canonical: 'tag',
    properties: 11,
    auto: 9,
    custom: 2,
    events: ['click', 'mouseenter', 'mouseleave', 'close'],
    nonProperty: ns.TAG_NON_PROPERTY_FIELDS,
    propertyNames: [
      'label', 'value', 'name', 'displayMode', 'color', 'icon', 'closeIcon',
      'closable', 'checkable', 'checked', 'disabled',
    ],
  },
]

describe('B-DispBadge canonical contracts, panels and Manager paths', () => {
  it('registers all 8 canonicals with exact 72 properties, 25 events and explicit empty styles', () => {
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
    expect([totalProperties, totalAuto, totalCustom, totalEvents]).toEqual([72, 53, 19, 25])
  })

  it('handles qr-code as a scenario alias and declares truthful event payload schemas', () => {
    const qrcode = ns.getComponentContract('qrcode')
    const alias = ns.getComponentContract('qr-code')
    expect(qrcode.status).toBe('found')
    expect(alias.status).toBe('found')
    if (qrcode.status !== 'found' || alias.status !== 'found') return
    expect(alias.canonicalType).toBe('qrcode')
    expect(alias.contract).toBe(qrcode.contract)
    expect(qrcode.contract.scenarioTypes).toEqual(['qr-code'])
    expect((ns as unknown as Record<string, unknown>).QR_CODE_CONTRACT).toBeUndefined()
    expect(resolveEditorEvents({ type: 'qr-code', includeGeneric: true }).source).toBe('contract')
    expect(resolveEditorEvents({ type: 'qr-code', includeGeneric: true }).events?.map((event) => event.eventName)).toEqual(HOST)
    expect(eventsForType('qr-code').map((event) => event.name)).toEqual(HOST)

    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status !== 'found') continue
      for (const name of HOST) {
        const event = lookup.contract.events!.find((item) => item.eventName === name)!
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(schema.properties?.context?.properties?.nativeEvent, `${unit.type}.${name}`).toBeTruthy()
      }
    }
    const tag = ns.getComponentContract('tag')
    if (tag.status === 'found') {
      for (const event of tag.contract.events!) {
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(schema.properties?.data?.properties?.label, `tag.${event.eventName}.data.label`).toBeTruthy()
        expect(schema.properties?.context?.properties?.nativeEvent, `tag.${event.eventName}.context`).toBeTruthy()
      }
    }
  })

  it('builds dedicated contract-based panels, consumes every property once and passes Manager drift diagnostics', () => {
    for (const unit of UNITS) {
      expect(hasDedicatedPanel(unit.type), unit.type).toBe(true)
      if (unit.type === 'qrcode') expect(hasDedicatedPanel('qr-code')).toBe(true)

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

    const rawAlias = propertyTabNodes('qr-code', false)
    expect(rawAlias.filter((node) => node.type === 'contract-property').map((node) => node.name)).toContain('value')
    const resolvedAlias = propertyTabNodes('qr-code', true)
    expect(
      new Set(
        resolvedAlias
          .map((node) => node.__editorContractField)
          .filter((name): name is string => typeof name === 'string' && !!name),
      ).size,
    ).toBe(18)
  })

  it('preserves submit/reset legacy fallbacks and other unmigrated types', () => {
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'condition-builder', includeGeneric: true }).source).toBe('generic')
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
    expect(ns.getComponentContract('crud2').status).toBe('absent')
  })
})
