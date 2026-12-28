// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, buildPagePanel, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

const HOST = ['click', 'mouseenter', 'mouseleave']
const PAGE_PROPERTIES = [
  'title', 'subTitle', 'remark', 'remarkPlacement', 'toolbar', 'aside', 'body', 'data', 'regions',
  'asideResizor', 'asideMinWidth', 'asideMaxWidth', 'asideSticky', 'asidePosition', 'mobileUI', 'useMobileUI',
  'initApi', 'initFetch', 'initFetchOn', 'interval', 'silentPolling', 'stopAutoRefreshWhen', 'pullRefresh',
  'loadingConfig', 'css', 'cssVars', 'headerClassName', 'toolbarClassName', 'bodyClassName', 'asideClassName', 'name',
]
const APP_PROPERTIES = [
  'brandName', 'logo', 'pages', 'api', 'data', 'layout', 'viewport', 'sidebarWidth', 'headerHeight',
  'collapsibleSidebar', 'sidebarFolded', 'brandPlacement', 'breadcrumbPlacement', 'asideDark',
  'showBreadcrumb', 'showFullBreadcrumbPath', 'showBreadcrumbHomePath', 'appearance', 'header',
  'asideHeader', 'asideBefore', 'asideAfter', 'asideFooter', 'footer', 'name',
]
const SERVICE_PROPERTIES = [
  'api', 'schemaApi', 'ws', 'initFetch', 'initFetchSchema', 'interval', 'silentPolling',
  'stopAutoRefreshWhen', 'dataProvider', 'messages', 'showErrorMsg', 'loadingConfig', 'data', 'body', 'name',
]
const PAGE_STYLES = [
  'baseControlClassName', 'bodyControlClassName', 'headerControlClassName',
  'titleControlClassName', 'toolbarControlClassName', 'asideControlClassName',
]

const UNITS = [
  {
    type: 'page',
    canonical: 'page',
    properties: PAGE_PROPERTIES,
    auto: 18,
    custom: 13,
    events: ['init', 'inited', 'pullRefresh', ...HOST],
    actions: ['reload', 'setValue'],
    styles: PAGE_STYLES,
    dedicated: true,
    nonProperty: ns.PAGE_NON_PROPERTY_FIELDS,
  },
  {
    type: 'app',
    canonical: 'app',
    properties: APP_PROPERTIES,
    auto: 15,
    custom: 10,
    events: ['init', ...HOST],
    actions: ['reload', 'refreshSchema', 'reloadSchema', 'setValue'],
    styles: [],
    dedicated: true,
    nonProperty: ns.APP_NON_PROPERTY_FIELDS,
  },
  {
    type: 'service',
    canonical: 'service',
    properties: SERVICE_PROPERTIES,
    auto: 7,
    custom: 8,
    events: ['init', 'fetchInited', 'fetchSchemaInited', ...HOST],
    actions: ['reload', 'rebuild', 'setValue'],
    styles: [],
    dedicated: true,
    nonProperty: ns.SERVICE_NON_PROPERTY_FIELDS,
  },
] as const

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

function rawPropertyTab(type: string): SchemaObject[] {
  const body = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!
  const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
  return allNodes(tabs.find((tab) => tab.__editorId === 'properties')!.body)
}

function resolvedPropertyTab(type: string, schema: SchemaObject = { type }): SchemaObject[] {
  const body = buildPanelBody(type, { schema })!
  const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
  return allNodes(tabs.find((tab) => tab.__editorId === 'properties')!.body)
}

function countNames(nodes: SchemaObject[], names: readonly string[]): Record<string, number> {
  const wanted = new Set(names)
  const out: Record<string, number> = Object.fromEntries(names.map((name) => [name, 0]))
  for (const node of nodes) {
    if (typeof node.name === 'string' && wanted.has(node.name)) out[node.name] += 1
  }
  return out
}

function handwrittenNames(nodes: SchemaObject[]): string[] {
  const layoutTypes = new Set(['collapse', 'collapse-group', 'tabs', 'event-editor', 'contract-property'])
  return nodes
    .filter((node) => typeof node.name === 'string' && node.name && !layoutTypes.has(String(node.type || '')))
    .map((node) => String(node.name))
}

describe('B-PageSvc page/app/service contracts and editor panels', () => {
  it('registers three canonicals with exact properties, events, actions and style regions', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status, unit.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType, unit.type).toBe(unit.canonical)
      expect(lookup.contract.protocol, unit.type).toBe(1)
      expect(lookup.contract.type, unit.type).toBe(unit.canonical)
      const props = lookup.contract.properties || []
      expect(props.map((prop) => prop.name), unit.type).toEqual([...unit.properties])
      expect(new Set(props.map((prop) => prop.name)).size, unit.type).toBe(props.length)
      expect(props.filter((prop) => prop.edit === 'auto'), `${unit.type} auto`).toHaveLength(unit.auto)
      expect(props.filter((prop) => prop.edit === 'custom'), `${unit.type} custom`).toHaveLength(unit.custom)
      expect(props.some((prop) => prop.edit === 'readonly'), unit.type).toBe(false)
      for (const prop of props) {
        expect(prop.labelKey, `${unit.type}.${prop.name}`).toMatch(new RegExp(`^(Page|App|Service)\\.property\\.`))
      }
      expect(lookup.contract.events?.map((event) => event.eventName), unit.type).toEqual([...unit.events])
      for (const event of lookup.contract.events || []) {
        if (HOST.includes(event.eventName)) {
          const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
          expect(schema.properties?.context?.properties?.nativeEvent, `${unit.type}.${event.eventName}`).toBeTruthy()
        } else {
          const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
          expect(schema.properties?.data, `${unit.type}.${event.eventName} data`).toBeTruthy()
          expect(schema.properties?.context, `${unit.type}.${event.eventName} context`).toBeUndefined()
        }
      }
      expect(lookup.contract.actions?.map((action) => action.actionType), unit.type).toEqual([...unit.actions])
      expect(lookup.contract.styles?.map((style) => style.className), unit.type).toEqual([...unit.styles])
      if (unit.type === 'page') {
        const base = lookup.contract.styles?.find((style) => style.className === 'baseControlClassName')!
        expect(base.states).toEqual(['default', 'hover', 'active', 'focused', 'disabled'])
        expect(base.selectors?.map((selector) => selector.selector)).toEqual([
          'root', '.vamis-page__body', '.vamis-page__header', '.vamis-page__title',
          '.vamis-page__toolbar', '.vamis-page__aside',
        ])
        for (const style of lookup.contract.styles || []) {
          expect(style.states, style.className).toEqual(['default', 'hover', 'active', 'focused', 'disabled'])
        }
      }
      const names = new Set(props.map((prop) => prop.name))
      for (const [key, meta] of Object.entries(unit.nonProperty)) {
        expect(names.has(key), `${unit.type} non-property overlaps property ${key}`).toBe(false)
        expect(meta.owner, `${unit.type}.${key}.owner`).toBeTruthy()
        expect(meta.reason, `${unit.type}.${key}.reason`).toBeTruthy()
      }
    }
  })

  it('replaces legacy panel fields with contract refs, unique composed fields and zero diagnostics', () => {
    for (const unit of UNITS) {
      expect(hasDedicatedPanel(unit.type), unit.type).toBe(true)
      const raw = rawPropertyTab(unit.type)
      const handWrittenNames = handwrittenNames(raw)
      for (const name of unit.properties) {
        const handwritten = handWrittenNames.filter((item) => item === name).length
        if (unit.type === 'page' && name === 'regions') {
          expect(handwritten, 'page regions checkbox').toBe(1)
        } else {
          expect(handwritten, `${unit.type}.${name} handwritten`).toBe(0)
        }
      }
      const refs = raw.filter((node) => node.type === 'contract-property').map((node) => String(node.name))
      const autoCollected = unit.type === 'page' ? ['regions', 'initFetchOn'] : unit.type === 'app' ? ['showFullBreadcrumbPath'] : ['silentPolling']
      const expectedRefs = unit.properties.filter((name) => !autoCollected.includes(name))
      expect(new Set(refs), `${unit.type} refs`).toEqual(new Set(expectedRefs))
      expect(refs.length, `${unit.type} ref count`).toBe(expectedRefs.length)

      const resolved = resolvedPropertyTab(unit.type)
      const counts = countNames(resolved, unit.properties)
      expect(counts, `${unit.type} resolved fields`).toEqual(Object.fromEntries(unit.properties.map((name) => [name, 1])))
      const stateFields = countNames(resolved, ['visible', 'visibleOn'])
      expect(stateFields, `${unit.type} state fields`).toEqual({ visible: 1, visibleOn: 1 })

      const manager = new EditorManager({ autoFocus: true }, { type: unit.type })
      manager.buildPanels()
      expect(manager.getPluginProperties(unit.type)?.map((prop) => prop.name), `${unit.type} manager props`).toEqual([
        ...unit.properties,
      ])
      expect(manager.getPluginEvents(unit.type)?.map((event) => event.eventName), `${unit.type} manager events`).toEqual([
        ...unit.events,
      ])
      expect(manager.getPluginStyles(unit.type)?.map((style) => style.className), `${unit.type} manager styles`).toEqual([
        ...unit.styles,
      ])
      expect(manager.getPropertyContractDiagnostics(), `${unit.type} prop diagnostics`).toEqual([])
      expect(manager.getStyleContractDiagnostics(), `${unit.type} style diagnostics`).toEqual([])
      expect(manager.getEventContractDiagnostics(), `${unit.type} event diagnostics`).toEqual([])
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: true }).source, unit.type).toBe('contract')
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: false }).source, unit.type).toBe('contract')
      expect(eventsForType(unit.type).map((event) => event.name), unit.type).toEqual([...unit.events])
      expect(legacyFieldsForPanel(unit.type)?.some((item) => item.key === 'pullRefresh.disabled')).toBe(false)
      const legacyKeys = (legacyFieldsForPanel(unit.type) || []).map((item) => item.key)
      expect(new Set(legacyKeys).size, `${unit.type} legacy keys`).toBe(legacyKeys.length)
      const typeKeys = (typeProps[unit.type] || []).map((item) => item.key)
      expect(new Set(typeKeys).size, `${unit.type} typeKeys`).toBe(typeKeys.length)
      const fieldKeys = fieldsForType(unit.type).map((item) => item.key)
      expect(new Set(fieldKeys).size, `${unit.type} fieldsForType`).toBe(fieldKeys.length)
    }
  })

  it('keeps Page composed appearance groups on the six real style regions and explicit empty styles for App/Service', () => {
    const body = buildPanelBody('page', { schema: { type: 'page', id: 'page-style-panel' } })!
    const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
    const appearance = tabs.find((tab) => tab.__editorId === 'appearance')!.body as SchemaObject[]
    const appearanceNodes = allNodes(appearance)
    expect(appearanceNodes.filter((node) => node.type === 'theme-base-fields').map((node) => node.classname)).toEqual(
      PAGE_STYLES,
    )
    expect(appearanceNodes.filter((node) => node.type === 'theme-base-fields')).toHaveLength(6)
    expect(appearanceNodes.some((node) => node.type === 'css-code-editor' && node.name === 'wrapperCustomStyle[root]')).toBe(true)
    expect(appearanceNodes.some((node) => node.type === 'css-code-editor' && node.name === 'wrapperCustomStyle[.vamis-page__body]')).toBe(true)
    expect(appearanceNodes.some((node) => node.type === 'css-code-editor' && node.name === 'wrapperCustomStyle[.vamis-page__title]')).toBe(true)

    for (const type of ['app', 'service']) {
      const panel = buildPanelBody(type)!
      const appearanceTab = (panel.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]).find(
        (tab) => tab.__editorId === 'appearance',
      )!
      const nodes = allNodes(appearanceTab.body)
      expect(nodes.some((node) => node.type === 'theme-base-fields'), type).toBe(false)
      expect(nodes.some((node) => node.type === 'contract-style'), type).toBe(false)
    }
    expect(buildPagePanel()).toBeTruthy()
    expect('page' in BUILTIN_PLUGIN_EVENTS).toBe(false)
  })
})
