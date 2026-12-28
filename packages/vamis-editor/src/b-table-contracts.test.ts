// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, buildTablePanel, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import { TableColumnPlugin } from './builtins'
import './builtins'

const HOST = ['click', 'mouseenter', 'mouseleave']

const TABLE_PROPERTIES = [
  'title', 'columns', 'source', 'showHeader', 'showFooter', 'showIndex', 'placeholder', 'selectable', 'multiple',
  'draggable', 'resizable', 'columnsTogglable', 'tableLayout', 'bordered', 'footable', 'autoFillHeight',
  'lazyRenderAfter', 'persistKey', 'checkOnItemClick', 'hideCheckToggler', 'itemCheckableOn', 'itemDraggableOn',
  'reUseRow', 'expandConfig', 'childrenColumnName', 'deferApi', 'combineNum', 'combineFromIndex', 'prefixRow',
  'prefixRowClassName', 'prefixRowClassNameExpr', 'affixRow', 'affixRowClassName', 'affixRowClassNameExpr',
  'affixHeader', 'affixFooter', 'rowClassName', 'rowClassNameExpr', 'itemBadge', 'itemActions', 'itemAction',
  'hideQuickSaveBtn', 'header', 'footer', 'headerToolbar', 'footerToolbar', 'actions', 'headingClassName',
  'tableClassName', 'headerClassName', 'footerClassName', 'toolbarClassName', 'headerToolbarClassName',
  'footerToolbarClassName', 'name', 'popOverContainerSelector',
]
const TABLE2_PROPERTIES = [
  'title', 'footer', 'source', 'columns', 'columnsTogglable', 'placeholder', 'showHeader', 'bordered', 'size',
  'loading', 'resizable', 'sticky', 'scroll', 'tableLayout', 'draggable', 'itemDraggableOn', 'rowSelection',
  'selectable', 'multiple', 'maxKeepItemSelectionLength', 'primaryField', 'keyField', 'childrenColumnName',
  'indentSize', 'expandable', 'rowClassName', 'rowClassNameExpr', 'headingClassName', 'itemBadge', 'showBadge',
  'itemActions', 'actions', 'lineHeight', 'perPage', 'headSummary', 'footSummary', 'quickSaveApi',
  'quickSaveItemApi', 'saveImmediately', 'hideQuickSaveBtn', 'reload', 'messages', 'name',
]
const TABLE_VIEW_PROPERTIES = ['width', 'padding', 'border', 'borderColor', 'caption', 'captionSide', 'trs', 'cols']
const TABLE_APPEARANCE_CLASS_FIELDS = [
  'headingClassName', 'tableClassName', 'headerClassName', 'footerClassName', 'toolbarClassName',
  'headerToolbarClassName', 'footerToolbarClassName',
]

const TABLE_EVENTS = [
  'selectedChange', 'columnSort', 'columnSearch', 'columnFilter', 'columnToggled', 'orderChange',
  'rowClick', 'rowDbClick', 'rowMouseEnter', 'rowMouseLeave', 'quickEdit', 'quickEditSubmit', ...HOST,
]
const TABLE2_EVENTS = [
  'selectedChange', 'columnSort', 'columnSearch', 'columnFilter', 'columnToggled', 'orderChange',
  'rowClick', 'rowDbClick', 'rowMouseEnter', 'rowMouseLeave', 'quickEdit', 'quickSaveSubmitted', ...HOST,
]
const TABLE_ACTIONS = [
  'select', 'selectAll', 'clearAll', 'initDrag', 'cancelDrag', 'submitQuickEdit', 'toggleExpanded',
  'setExpanded', 'setValue',
]
const TABLE2_ACTIONS = ['select', 'selectAll', 'clearAll', 'expand', 'initDrag', 'submitQuickEdit', 'setValue']

const UNITS = [
  {
    type: 'table',
    canonical: 'table',
    properties: TABLE_PROPERTIES,
    auto: 38,
    custom: 18,
    events: TABLE_EVENTS,
    actions: TABLE_ACTIONS,
    styles: [],
    autoCollected: ['lazyRenderAfter', 'combineFromIndex', 'popOverContainerSelector'],
    nonProperty: ns.TABLE_NON_PROPERTY_FIELDS,
  },
  {
    type: 'table2',
    canonical: 'table2',
    properties: TABLE2_PROPERTIES,
    auto: 26,
    custom: 17,
    events: TABLE2_EVENTS,
    actions: TABLE2_ACTIONS,
    styles: [],
    autoCollected: ['itemDraggableOn', 'indentSize', 'showBadge', 'perPage'],
    nonProperty: ns.TABLE2_NON_PROPERTY_FIELDS,
  },
  {
    type: 'table-view',
    canonical: 'table-view',
    properties: TABLE_VIEW_PROPERTIES,
    auto: 4,
    custom: 4,
    events: HOST,
    actions: [],
    styles: [],
    autoCollected: ['borderColor'],
    nonProperty: ns.TABLE_VIEW_NON_PROPERTY_FIELDS,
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

describe('B-TABLE table/table2/table-view contracts and editor panels', () => {
  it('registers three canonicals with exact properties, events, actions and explicit empty styles', () => {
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
        expect(prop.labelKey, `${unit.type}.${prop.name}`).toMatch(/^Table(View|2)?\.property\./)
      }
      expect(lookup.contract.events?.map((event) => event.eventName), unit.type).toEqual([...unit.events])
      for (const event of lookup.contract.events || []) {
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        if (HOST.includes(event.eventName)) {
          expect(schema.properties?.context?.properties?.nativeEvent, `${unit.type}.${event.eventName}`).toBeTruthy()
        } else {
          expect(schema.properties?.data, `${unit.type}.${event.eventName} data`).toBeTruthy()
          if (schema.properties?.context) {
            expect(schema.properties.context.properties?.nativeEvent, `${unit.type}.${event.eventName}`).toBeTruthy()
          }
        }
      }
      expect(lookup.contract.actions?.map((action) => action.actionType), unit.type).toEqual([...unit.actions])
      expect(lookup.contract.styles || [], unit.type).toEqual([])
      const names = new Set(props.map((prop) => prop.name))
      for (const [key, meta] of Object.entries(unit.nonProperty)) {
        expect(names.has(key), `${unit.type} non-property overlaps property ${key}`).toBe(false)
        expect(meta.owner, `${unit.type}.${key}.owner`).toBeTruthy()
        expect(meta.reason, `${unit.type}.${key}.reason`).toBeTruthy()
      }
      for (const required of [
        'type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn', 'data',
      ]) {
        expect(Object.prototype.hasOwnProperty.call(unit.nonProperty, required), `${unit.type} non-property ${required}`).toBe(true)
      }
    }
  })

  it('replaces legacy panel fields with contract refs, unique composed fields and zero diagnostics', () => {
    for (const unit of UNITS) {
      expect(hasDedicatedPanel(unit.type), unit.type).toBe(true)
      const raw = rawPropertyTab(unit.type)
      const handWritten = handwrittenNames(raw)
      const expectedHandwritten = unit.type === 'table-view' ? [] : ['columns']
      expect(handWritten.filter((name) => (unit.properties as readonly string[]).includes(name)), unit.type).toEqual(
        expectedHandwritten,
      )
      if (unit.type !== 'table-view') expect(raw.find((node) => node.name === 'columns')?.type).toBe('list-items-editor')
      const refs = raw.filter((node) => node.type === 'contract-property').map((node) => String(node.name))
      const autoCollected = unit.autoCollected as readonly string[]
      const appearanceOnly =
        unit.type === 'table' ? TABLE_APPEARANCE_CLASS_FIELDS : ([] as readonly string[])
      const expectedRefs = unit.properties.filter(
        (name) =>
          !autoCollected.includes(name) &&
          !appearanceOnly.includes(name) &&
          typeof name === 'string' &&
          name !== 'columns',
      )
      expect(new Set(refs), `${unit.type} refs`).toEqual(new Set(expectedRefs))
      expect(refs.length, `${unit.type} ref count`).toBe(expectedRefs.length)

      const resolved = resolvedPropertyTab(unit.type)
      const counts = countNames(resolved, unit.properties)
      for (const name of appearanceOnly) counts[name] = 0
      expect(counts, `${unit.type} resolved fields`).toEqual(
        Object.fromEntries(unit.properties.map((name) => [name, appearanceOnly.includes(name) ? 0 : 1])),
      )
      if (appearanceOnly.length) {
        const body = buildPanelBody(unit.type, { schema: { type: unit.type } })!
        const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
        const appearance = allNodes(tabs.find((tab) => tab.__editorId === 'appearance')!.body)
        expect(countNames(appearance, appearanceOnly), 'table appearance class fields').toEqual(
          Object.fromEntries(appearanceOnly.map((name) => [name, 1])),
        )
      }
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
      expect(manager.getPluginStyles(unit.type)?.map((style) => style.className), `${unit.type} manager styles`).toEqual([])
      expect(manager.getPropertyContractDiagnostics(), `${unit.type} prop diagnostics`).toEqual([])
      expect(manager.getStyleContractDiagnostics(), `${unit.type} style diagnostics`).toEqual([])
      expect(manager.getEventContractDiagnostics(), `${unit.type} event diagnostics`).toEqual([])
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: true }).source, unit.type).toBe('contract')
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: false }).source, unit.type).toBe('contract')
      expect(eventsForType(unit.type).map((event) => event.name), unit.type).toEqual([...unit.events])
      expect(BUILTIN_PLUGIN_EVENTS[unit.type], unit.type).toBeUndefined()
      const legacyKeys = (legacyFieldsForPanel(unit.type) || []).map((item) => item.key)
      expect(new Set(legacyKeys).size, `${unit.type} legacy keys`).toBe(legacyKeys.length)
      const typeKeys = (typeProps[unit.type] || []).map((item) => item.key)
      expect(new Set(typeKeys).size, `${unit.type} typeKeys`).toBe(typeKeys.length)
      const fieldKeys = fieldsForType(unit.type).map((item) => item.key)
      expect(new Set(fieldKeys).size, `${unit.type} fieldsForType`).toBe(fieldKeys.length)
    }
  })

  it('keeps explicit empty styles and never emits themeCss/wrapper selectors for the three table canonicals', () => {
    for (const type of ['table', 'table2', 'table-view']) {
      const body = buildPanelBody(type, { schema: { type } })!
      const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
      const appearance = tabs.find((tab) => tab.__editorId === 'appearance')!.body as SchemaObject[]
      const nodes = allNodes(appearance)
      expect(nodes.some((node) => node.type === 'theme-base-fields'), type).toBe(false)
      expect(nodes.some((node) => node.type === 'contract-style'), type).toBe(false)
      expect(nodes.some((node) => node.type === 'css-code-editor' && String(node.name || '').startsWith('wrapperCustomStyle')), type).toBe(false)
    }
    expect(buildTablePanel()).toBeTruthy()
  })

  it('resolves the static-table alias to the same table contract events and panel', () => {
    const alias = ns.getComponentContract('static-table')
    expect(alias.status).toBe('found')
    expect(alias.status === 'found' ? alias.canonicalType : '').toBe('table')
    expect(resolveEditorEvents({ type: 'static-table', includeGeneric: true }).source).toBe('contract')
    expect(eventsForType('static-table').map((event) => event.name)).toEqual(TABLE_EVENTS)
    expect(hasDedicatedPanel('static-table')).toBe(true)
    const refs = rawPropertyTab('static-table').filter((node) => node.type === 'contract-property')
    expect(refs.length).toBeGreaterThan(0)
  })

  it('keeps TableColumnPlugin responsible for __table-column nodes while columns is a shared custom property', () => {
    for (const unit of UNITS.filter((item) => item.type !== 'table-view')) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') continue
      const columns = lookup.contract.properties?.find((prop) => prop.name === 'columns')
      expect(columns?.valueType).toBe('array')
      expect(columns?.edit).toBe('custom')
    }
    const manager = new EditorManager(
      {},
      { type: 'table', columns: [{ name: 'id', label: 'ID' }, { name: 'name', label: '姓名' }] },
    )
    const colNode = manager.getNodeByPath('columns.0')
    expect(colNode?.info?.plugin).toBeInstanceOf(TableColumnPlugin)
    manager.setActiveId(colNode!.id)
    const panelFields = allNodes(manager.state.panels[0]?.body || []).map((node) => String(node.name || ''))
    expect(panelFields).toContain('label')
    expect(panelFields).toContain('fixed')
    expect(ns.TABLE_COLUMNS_EDITOR_FIELD_KEYS).toEqual(['label', 'name'])
    expect(ns.TABLE_COLUMN_FIELD_SPECS.map((spec) => spec.name)).toContain('quickEdit')
    expect(ns.TABLE_COLUMN_FIELD_SPECS.map((spec) => spec.name)).toContain('fixed')
    expect(ns.TABLE_VIEW_CAPACITY_SPECS.map((spec) => `${spec.scope}.${spec.name}`)).toEqual(
      expect.arrayContaining(['column.span', 'column.style', 'row.height', 'cell.colspan', 'cell.body']),
    )
    // 列列表编辑器字段共享同一片段并带 labelKey，供 ListItemsEditor 随语言切换。
    for (const prefix of ['Table', 'Table2']) {
      const fields = ns.tableColumnsEditorFields(prefix)
      expect(fields.map((field) => field.key)).toEqual(['label', 'name'])
      expect(fields.map((field) => field.labelKey)).toEqual([`${prefix}.column.label`, `${prefix}.column.name`])
    }
  })
})
