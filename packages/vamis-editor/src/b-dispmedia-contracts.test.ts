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
    type: 'iframe',
    prefix: 'Iframe',
    canonical: 'iframe',
    properties: 8,
    auto: 5,
    custom: 3,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.IFRAME_NON_PROPERTY_FIELDS,
    propertyNames: ['src', 'width', 'height', 'name', 'allow', 'sandbox', 'referrerpolicy', 'frameBorder'],
  },
  {
    type: 'image',
    prefix: 'Image',
    canonical: 'image',
    properties: 35,
    auto: 22,
    custom: 13,
    events: HOST,
    styles: [],
    actions: ['preview', 'zoom'],
    nonProperty: ns.IMAGE_NON_PROPERTY_FIELDS,
    propertyNames: [
      'src', 'url', 'value', 'name', 'title', 'imageCaption', 'caption', 'alt', 'href', 'originalSrc',
      'enlargeAble', 'enlargeTitle', 'enlargeCaption', 'enlargeWithGallary', 'thumbMode', 'thumbRatio',
      'imageMode', 'width', 'height', 'defaultImage', 'placeholder', 'showToolbar', 'toolbarActions',
      'clickAction', 'maxScale', 'minScale', 'innerClassName', 'imageClassName', 'thumbClassName',
      'imageGallaryClassName', 'htmlTarget', 'blank', 'hoverMode', 'maskColor', 'fontStyle',
    ],
  },
  {
    type: 'images',
    prefix: 'Images',
    canonical: 'images',
    properties: 25,
    auto: 18,
    custom: 7,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.IMAGES_NON_PROPERTY_FIELDS,
    propertyNames: [
      'source', 'options', 'value', 'name', 'delimiter', 'src', 'originalSrc', 'defaultImage', 'placeholder',
      'displayMode', 'fullThumbMode', 'thumbMode', 'thumbRatio', 'sortType', 'width', 'height', 'hoverMode',
      'maskColor', 'fontStyle', 'listClassName', 'enlargeAble', 'enlargeWithGallary', 'showToolbar',
      'toolbarActions', 'imageGallaryClassName',
    ],
  },
  {
    type: 'log',
    prefix: 'Log',
    canonical: 'log',
    properties: 10,
    auto: 8,
    custom: 2,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.LOG_NON_PROPERTY_FIELDS,
    propertyNames: [
      'source', 'placeholder', 'encoding', 'credentials', 'height', 'rowHeight', 'autoScroll', 'maxLength',
      'disableColor', 'operation',
    ],
  },
  {
    type: 'office-viewer',
    prefix: 'OfficeViewer',
    canonical: 'office-viewer',
    properties: 9,
    auto: 5,
    custom: 4,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.OFFICE_VIEWER_NON_PROPERTY_FIELDS,
    propertyNames: ['src', 'url', 'name', 'display', 'loading', 'enableVar', 'trackExpression', 'wordOptions', 'excelOptions'],
  },
  {
    type: 'pdf-viewer',
    prefix: 'PdfViewer',
    canonical: 'pdf-viewer',
    properties: 6,
    auto: 4,
    custom: 2,
    events: HOST,
    styles: [],
    actions: [],
    nonProperty: ns.PDF_VIEWER_NON_PROPERTY_FIELDS,
    propertyNames: ['src', 'url', 'name', 'width', 'height', 'background'],
  },
  {
    type: 'video',
    prefix: 'Video',
    canonical: 'video',
    properties: 19,
    auto: 14,
    custom: 5,
    events: ['play', 'pause', 'ended', ...HOST],
    styles: [],
    actions: [],
    nonProperty: ns.VIDEO_NON_PROPERTY_FIELDS,
    propertyNames: [
      'src', 'poster', 'videoType', 'isLive', 'aspectRatio', 'minVideoDuration', 'jumpFrame', 'frames',
      'columnsCount', 'jumpBufferDuration', 'stopOnNextFrame', 'framesClassName', 'playerClassName', 'rates',
      'minPosterDimension', 'splitPoster', 'autoPlay', 'muted', 'loop',
    ],
  },
]

describe('B-DispMedia canonical contracts, panels and Manager paths', () => {
  it('registers all 7 canonicals with exact 112 properties, 24 events, 2 actions and truthful empty styles', () => {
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
      112, 76, 36, 24, 2, 0,
    ])
  })

  it('shares one office-viewer canonical for Word/Excel rows and keeps pdf-viewer independent', () => {
    const office = ns.getComponentContract('office-viewer')
    expect(office.status).toBe('found')
    if (office.status === 'found') {
      expect(office.canonicalType).toBe('office-viewer')
      expect(office.contract.type).toBe('office-viewer')
      expect(office.contract.properties?.map((prop) => prop.name)).toEqual(['src', 'url', 'name', 'display', 'loading', 'enableVar', 'trackExpression', 'wordOptions', 'excelOptions'])
      expect(ns.OFFICE_VIEWER_CONTRACT.type).toBe('office-viewer')
    }
    expect(ns.getComponentContract('office-viewer-excel').status).toBe('absent')
    const pdf = ns.getComponentContract('pdf-viewer')
    expect(pdf.status).toBe('found')
    if (pdf.status === 'found') {
      expect(pdf.contract.type).toBe('pdf-viewer')
      expect(pdf.contract.properties?.map((prop) => prop.name)).toEqual(['src', 'url', 'name', 'width', 'height', 'background'])
    }
    expect(ns.OFFICE_VIEWER_CONTRACT).not.toBe(ns.PDF_VIEWER_CONTRACT)
    expect((ns as unknown as Record<string, unknown>).OFFICE_VIEWER_CONTRACT).toBe(ns.OFFICE_VIEWER_CONTRACT)
    expect((ns as unknown as Record<string, unknown>).OFFICE_VIEWER_EXCEL_CONTRACT).toBeUndefined()
  })

  it('declares truthful event payload schemas and Image preview/zoom actions', () => {
    for (const type of ['iframe', 'images', 'log', 'office-viewer', 'pdf-viewer']) {
      const lookup = ns.getComponentContract(type)
      if (lookup.status !== 'found') continue
      expect(lookup.contract.actions ?? [], type).toEqual([])
      for (const event of lookup.contract.events || []) {
        expect(HOST).toContain(event.eventName)
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(schema.properties?.context?.properties?.nativeEvent, `${type}.${event.eventName}`).toBeTruthy()
        expect(schema.properties?.data).toBeUndefined()
      }
    }
    const image = ns.getComponentContract('image')
    if (image.status === 'found') {
      expect(image.contract.events?.map((event) => event.eventName)).toEqual(HOST)
      expect(image.contract.actions?.map((action) => action.actionType)).toEqual(['preview', 'zoom'])
      const click = image.contract.events?.find((event) => event.eventName === 'click')
      const schema = click?.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(schema.properties?.context?.properties?.nativeEvent).toBeTruthy()
    }
    const video = ns.getComponentContract('video')
    if (video.status === 'found') {
      const byName = new Map((video.contract.events || []).map((event) => [event.eventName, event]))
      const play = byName.get('play')!.dataSchema?.[0] as { properties?: Record<string, any> }
      for (const key of ['currentTime', 'duration', 'src']) {
        expect(play.properties?.data?.properties?.[key], `video.play.${key}`).toBeTruthy()
      }
      expect(play.properties?.context).toBeUndefined()
      const pause = byName.get('pause')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(pause.properties?.data?.properties?.currentTime).toBeTruthy()
      expect(pause.properties?.data?.properties?.duration).toBeTruthy()
      expect(pause.properties?.data?.properties?.src).toBeTruthy()
      const ended = byName.get('ended')!.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(ended.properties?.data?.properties?.duration).toBeTruthy()
      expect(ended.properties?.data?.properties?.currentTime).toBeUndefined()
      for (const name of HOST) {
        const hostEvent = byName.get(name)!.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(hostEvent.properties?.context?.properties?.nativeEvent, `video.${name}`).toBeTruthy()
      }
    }
  })

  it('declares explicit empty styles for all 7 canonicals (no fake useCustomStyle regions)', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status === 'found') expect(lookup.contract.styles, unit.type).toEqual([])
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
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((event) => event.eventName)).toEqual(HOST)
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).events?.map((event) => event.eventName)).toEqual(HOST)
    expect(resolveEditorEvents({ type: 'cascader-select', includeGeneric: true }).source).toBe('generic')
    expect(ns.getComponentContract('cascader-select').status).toBe('absent')
    expect(ns.getComponentContract('crud2').status).toBe('absent')
    expect(ns.getComponentContract('office-viewer-excel').status).toBe('absent')
    for (const unit of UNITS) {
      expect(eventsForType(unit.type).map((event) => event.name), unit.type).toEqual(unit.events)
    }
  })
})
