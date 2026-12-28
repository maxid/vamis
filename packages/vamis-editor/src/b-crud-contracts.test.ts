// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

const HOST = ['click', 'mouseenter', 'mouseleave']

const CRUD_PROPERTIES = [
  'title', 'name', 'mode', 'columns', 'filter', 'filterTogglable', 'filterDefaultVisible', 'selectable',
  'multiple', 'checkOnItemClick', 'checkAll', 'hideCheckToggler', 'itemClassName', 'syncLocation',
  'primaryField', 'keepItemSelectionOnPageChange', 'strictMode', 'maxTagCount', 'overflowTagPopover',
  'popOverContainerSelector', 'childrenColumnName', 'expandConfig', 'enlargeWithGallary', 'bulkActions',
  'itemAction', 'headerToolbar', 'footerToolbar', 'alwaysShowPagination', 'card', 'listItem', 'api', 'source',
  'quickSaveApi', 'quickSaveItemApi', 'saveImmediately', 'hideQuickSaveBtn', 'reload', 'messages',
  'loadingConfig', 'loadDataOnce', 'loadDataOnceFetchOnFilter', 'matchFunc', 'perPage', 'perPageAvailable',
  'loadMoreProps', 'dataAppendTo', 'columnsTogglable', 'headingClassName', 'tableClassName', 'headerClassName',
  'footerClassName', 'toolbarClassName', 'headerToolbarClassName', 'footerToolbarClassName', 'labelField',
  'valueField',
]

const CRUD_EVENTS = [
  'selectedChange', 'columnToggled', 'rowClick', 'quickSaveSucc', 'quickSaveFail', 'quickSaveItemSucc',
  'quickSaveItemFail', ...HOST,
]

const CRUD_ACTIONS = ['submitQuickEdit', 'discardQuickEdit', 'cancelQuickEdit']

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

function rawTabs(): SchemaObject[] {
  const body = buildPanelBody('crud', { composeContractProperties: false, composeContractStyles: false })!
  return (body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[])
}

function composedBody(): SchemaObject[] {
  return buildPanelBody('crud', { schema: { type: 'crud' } })!
}

function countNamed(nodes: SchemaObject[], name: string): number {
  return nodes.filter((node) => node.name === name).length
}

describe('B-CRUD contract, panel and CC-06 step 4 cleanup', () => {
  it('registers crud canonical with exact properties, events, actions and explicit empty styles', () => {
    const lookup = ns.getComponentContract('crud')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('crud')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('crud')
    const props = lookup.contract.properties || []
    expect(props.map((prop) => prop.name)).toEqual(CRUD_PROPERTIES)
    expect(new Set(props.map((prop) => prop.name)).size).toBe(props.length)
    expect(props.filter((prop) => prop.edit === 'auto')).toHaveLength(37)
    expect(props.filter((prop) => prop.edit === 'custom')).toHaveLength(19)
    expect(props.some((prop) => prop.edit === 'readonly')).toBe(false)
    for (const prop of props) {
      expect(prop.labelKey, prop.name).toBe(`CRUD.property.${prop.name}`)
    }
    const mode = props.find((prop) => prop.name === 'mode')
    expect(mode?.defaultValue).toBe('table')
    expect(mode?.options?.map((option) => option.value)).toEqual(['table', 'cards', 'list'])
    const appendTo = props.find((prop) => prop.name === 'dataAppendTo')
    expect(appendTo?.options?.map((option) => option.value)).toEqual(['top', 'bottom'])
    expect(props.find((prop) => prop.name === 'filterTogglable')?.accepts).toEqual([true, false])
    expect(props.find((prop) => prop.name === 'columnsTogglable')?.accepts).toEqual([true, false])

    expect(lookup.contract.events?.map((event) => event.eventName)).toEqual(CRUD_EVENTS)
    for (const event of lookup.contract.events || []) {
      const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
      if (HOST.includes(event.eventName)) {
        expect(schema.properties?.context?.properties?.nativeEvent, event.eventName).toBeTruthy()
      } else {
        expect(schema.properties?.data, `${event.eventName} data`).toBeTruthy()
        expect(schema.properties?.data?.properties, `${event.eventName} data fields`).toBeTruthy()
        if (event.eventName === 'rowClick') {
          expect(schema.properties?.context?.properties?.nativeEvent).toBeTruthy()
        } else {
          expect(schema.properties?.context, `${event.eventName} has no context`).toBeUndefined()
        }
      }
    }
    const selected = lookup.contract.events?.find((event) => event.eventName === 'selectedChange')
    const selectedData = (selected?.dataSchema?.[0] as { properties: { data: { properties: Record<string, any> } } })
      .properties.data.properties
    expect(Object.keys(selectedData)).toEqual(['selectedItems', 'selectedIndexes', 'unSelectedItems'])
    const quickSave = lookup.contract.events?.find((event) => event.eventName === 'quickSaveSucc')
    const quickData = (quickSave?.dataSchema?.[0] as { properties: { data: { properties: Record<string, any> } } })
      .properties.data.properties
    expect(Object.keys(quickData)).toEqual(
      expect.arrayContaining(['rows', 'rowsDiff', 'indexes', 'rowsOrigin', 'result']),
    )
    expect(lookup.contract.actions?.map((action) => action.actionType)).toEqual(CRUD_ACTIONS)
    expect(lookup.contract.styles || []).toEqual([])

    const names = new Set(props.map((prop) => prop.name))
    for (const [key, meta] of Object.entries(ns.CRUD_NON_PROPERTY_FIELDS)) {
      expect(names.has(key), `non-property overlaps property ${key}`).toBe(false)
      expect(meta.owner).toBeTruthy()
      expect(meta.reason).toBeTruthy()
    }
    for (const required of [
      'type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn',
      'data', 'value', 'pickerMode', '__pickerOnSelect',
    ]) {
      expect(Object.prototype.hasOwnProperty.call(ns.CRUD_NON_PROPERTY_FIELDS, required), required).toBe(true)
    }
  })

  it('validates zh-CN / en-US raw locale packs and keeps contract entry side-effect free', () => {
    const lookup = ns.getComponentContract('crud')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const localeLookup = ns.getComponentContractLocales('crud')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    const zh = Object.keys(localeLookup.locales['zh-CN'])
    const en = Object.keys(localeLookup.locales['en-US'])
    expect(zh).toEqual(en)
    expect(zh.length).toBe(126)
    expect(localeLookup.locales['zh-CN']['CRUD.property.title']).toBe('标题')
    expect(localeLookup.locales['en-US']['CRUD.property.title']).toBe('Title')
    expect(localeLookup.locales['zh-CN']['CRUD.event.data.selectedItems']).toBe('已选择行')
    expect(localeLookup.locales['en-US']['CRUD.event.data.selectedItems']).toBe('Selected rows')
    expect(localeLookup.locales['zh-CN']['CRUD.runtime.loadFailed']).toBe('加载失败')
    expect(localeLookup.locales['en-US']['CRUD.runtime.loadFailed']).toBe('Load failed')
  })

  it('replaces CRUD handwritten panel fields with contract refs, unique composed fields and zero diagnostics', () => {
    expect(hasDedicatedPanel('crud')).toBe(true)
    const raw = allNodes(rawTabs())
    const rawRefs = raw.filter((node) => node.type === 'contract-property').map((node) => String(node.name))
    const expectedRefs = CRUD_PROPERTIES.filter(
      (name) => name !== 'columns' && name !== 'enlargeWithGallary',
    )
    expect(new Set(rawRefs)).toEqual(new Set(expectedRefs))
    expect(rawRefs.length).toBe(expectedRefs.length)
    expect(raw.find((node) => node.name === 'columns')?.type).toBe('list-items-editor')
    expect(raw.find((node) => node.name === 'enlargeWithGallary')).toBeUndefined()
    const handWrittenContractNames = raw
      .filter(
        (node) =>
          typeof node.name === 'string' &&
          CRUD_PROPERTIES.includes(node.name) &&
          node.type !== 'contract-property' &&
          node.type !== 'collapse' &&
          node.type !== 'tabs' &&
          node.panelCustomControl !== true,
      )
      .map((node) => String(node.name))
    expect(handWrittenContractNames).toEqual([])
    expect(raw.some((node) => node.type === 'contract-property' && node.name === 'filter' && node.customField?.type === 'json')).toBe(true)
    expect(raw.some((node) => node.name === 'onEvent' && node.type === 'event-editor')).toBe(true)
    expect(raw.some((node) => String(node.name || '').startsWith('themeCss'))).toBe(false)

    const body = composedBody()
    const nodes = allNodes(body)
    for (const name of CRUD_PROPERTIES) {
      expect(countNamed(nodes, name), name).toBe(1)
    }
    expect(nodes.some((node) => node.type === 'contract-property')).toBe(false)
    expect(nodes.some((node) => node.type === 'contract-style')).toBe(false)
    expect(nodes.some((node) => node.name === 'onEvent' && node.type === 'event-editor')).toBe(true)
    const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
    expect(tabs.map((tab) => tab.title)).toEqual(['常规', '接口', '外观', '事件', '其他'])
    const appearance = allNodes(tabs.find((tab) => tab.__editorId === 'appearance')!.body)
    expect(appearance.some((node) => node.type === 'theme-base-fields')).toBe(false)
    expect(
      appearance.some((node) => String(node.name || '').startsWith('themeCss')),
    ).toBe(false)
    expect(
      appearance.some(
        (node) => node.type === 'css-code-editor' && String(node.name || '').startsWith('wrapperCustomStyle'),
      ),
    ).toBe(false)
    const general = allNodes(tabs.find((tab) => tab.__editorId === 'general')!.body)
    expect(general.find((node) => node.name === 'enlargeWithGallary')?.__editorContractAuto).toBe(true)

    const manager = new EditorManager({ autoFocus: true }, { type: 'crud' })
    manager.buildPanels()
    expect(manager.getPluginProperties('crud')?.map((prop) => prop.name)).toEqual(CRUD_PROPERTIES)
    expect(manager.getPluginEvents('crud')?.map((event) => event.eventName)).toEqual(CRUD_EVENTS)
    expect(manager.getPluginStyles('crud')).toEqual([])
    expect(manager.getPropertyContractDiagnostics()).toEqual([])
    expect(manager.getStyleContractDiagnostics()).toEqual([])
    expect(manager.getEventContractDiagnostics()).toEqual([])
    const legacyKeys = (legacyFieldsForPanel('crud') || []).map((item) => item.key)
    expect(new Set(legacyKeys).size).toBe(legacyKeys.length)
    const typeKeys = (typeProps.crud || []).map((item) => item.key)
    expect(new Set(typeKeys).size).toBe(typeKeys.length)
    const fieldKeys = fieldsForType('crud').map((item) => item.key)
    expect(new Set(fieldKeys).size).toBe(fieldKeys.length)
    expect(fieldKeys).toEqual(expect.arrayContaining(['title', 'filterTogglable', 'enlargeWithGallary']))
  })

  it('removes CRUD legacy events and the crud2 alias key while keeping crud2 rendering fallback generic', () => {
    expect('crud' in BUILTIN_PLUGIN_EVENTS).toBe(false)
    expect('crud2' in BUILTIN_PLUGIN_EVENTS).toBe(false)
    const resolved = resolveEditorEvents({ type: 'crud', includeGeneric: true })
    expect(resolved.source).toBe('contract')
    expect(resolved.events?.map((event) => event.eventName)).toEqual(CRUD_EVENTS)
    expect(eventsForType('crud').map((item) => item.name)).toEqual(CRUD_EVENTS)
    expect(new Set(eventsForType('crud').map((item) => item.name)).size).toBe(CRUD_EVENTS.length)
    expect(resolveEditorEvents({ type: 'crud', includeGeneric: false }).source).toBe('contract')

    const crud2Generic = resolveEditorEvents({ type: 'crud2', includeGeneric: true })
    expect(crud2Generic.source).toBe('generic')
    expect(crud2Generic.events?.map((event) => event.eventName)).toEqual(HOST)
    expect(eventsForType('crud2').map((item) => item.name)).toEqual(HOST)
    expect(resolveEditorEvents({ type: 'crud2', includeGeneric: false })).toMatchObject({ source: 'none' })
    expect(ns.getComponentContract('crud2').status).toBe('absent')

    const manager = new EditorManager({ autoFocus: true }, { type: 'crud2' })
    expect(() => manager.buildPanels()).not.toThrow()
    expect(manager.getPluginEvents('crud2', { type: 'crud2' })).toBeUndefined()

    const crudManager = new EditorManager({ autoFocus: true }, { type: 'crud' })
    expect(crudManager.plugins.find((plugin) => plugin.rendererName === 'crud' && plugin.events !== undefined)).toBeUndefined()

    // submit legacy fallback stays intact.
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).events?.map((e) => e.eventName)).toEqual(HOST)

    const en = makeTranslator('en-US')
    expect(eventsForType('crud', en).slice(0, 3).map((item) => item.label)).toEqual([
      'Selection changed',
      'Column toggled',
      'Row click',
    ])
  })
})
