// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { BUILTIN_PLUGIN_EVENTS, eventsForType, resolveEditorEvents } from './event-actions'
import { resolveEditorProperties } from './property-contract'
import { resolveEditorStyles } from './style-contract'
import './builtins'

vi.mock('../../vamis/src/renderers/display/code-highlight', async () =>
  (await import('./b-editor-code-highlight-fixtures')).bEditorCodeHighlightMock(),
)

const HOST = ['click', 'mouseenter', 'mouseleave']
const KV_EVENTS = ['add', 'delete', 'dragEnd', ...HOST]

const FORM_ITEM_NAMES = [
  'name',
  'label',
  'placeholder',
  'description',
  'labelRemark',
  'remark',
  'required',
  'requiredOn',
  'validations',
  'validationErrors',
  'autoFill',
  'validateApi',
  'validateOnChange',
  'submitOnChange',
  'clearValueOnHidden',
  'disabled',
  'disabledOn',
  'visible',
  'visibleOn',
  'static',
  'staticOn',
  'staticSchema',
  'staticPlaceholder',
  'staticClassName',
  'staticLabelClassName',
  'staticInputClassName',
  'mode',
  'size',
  'labelAlign',
  'labelWidth',
  'inline',
  'horizontal',
  'labelOverflow',
  'labelClassName',
  'inputClassName',
  'descriptionClassName',
]

const AUTO_COLLECTED_FORM_ITEM = [
  'mode',
  'size',
  'labelAlign',
  'labelWidth',
  'inline',
  'horizontal',
  'labelOverflow',
  'labelClassName',
  'inputClassName',
  'descriptionClassName',
  'staticSchema',
  'staticPlaceholder',
  'staticClassName',
  'staticLabelClassName',
  'staticInputClassName',
]

const KEY_VALUE_SHARED = [
  'value',
  'scaffold',
  'addable',
  'removable',
  'draggable',
  'minLength',
  'maxLength',
  'deleteApi',
  'deleteConfirmText',
  'addButtonText',
  'addButtonClassName',
  'draggableTip',
  'itemClassName',
  'itemsWrapperClassName',
]

const INPUT_KV_OWN = [
  'valueType',
  'keyPlaceholder',
  'valuePlaceholder',
  'keySchema',
  'valueSchema',
  'defaultValue',
  'autoParseJSON',
]

const INPUT_KVS_OWN = ['keyItem', 'valueItems', 'valueIsArray', 'multiLine']

const UNITS = [
  {
    canonical: 'input-kv',
    prefix: 'InputKV',
    properties: [...FORM_ITEM_NAMES, ...KEY_VALUE_SHARED, ...INPUT_KV_OWN],
    auto: 40,
    custom: 17,
    trueDefaults: ['addable', 'removable', 'draggable', 'autoParseJSON'],
    localeKeys: 126,
    nonProperty: {
      type: 'SchemaRenderer / RENDERER_DEFS input-kv',
      id: 'SchemaRenderer id',
      className: '.vamis-node className',
      style: '.vamis-node style',
      themeCss: '无组件级 useCustomStyle',
      wrapperCustomStyle: 'FormItem wrapperCustomStyle',
      onEvent: 'INPUT_KV_EVENTS',
      desc: 'description 别名',
      addBtnText: 'addButtonText 别名',
      items: 'inputKvComboSchema 固定生成',
      columns: 'KV 固定双项',
      multiple: 'hard-coded multiple true',
      flat: 'KV 固定双项 flat 不生效',
      joinValues: 'flat 不生效',
      delimiter: 'flat 不生效',
      valueComponent: 'Vamis 未消费',
      keyItem: 'input-kvs 专属',
      valueItems: 'input-kvs 专属',
      valueIsArray: 'input-kvs 专属',
      multiLine: 'Combo 布局透传',
      resetValue: 'Combo reset 回退',
    },
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'valueComponent',
      'items',
      'multiple',
    ],
  },
  {
    canonical: 'input-kvs',
    prefix: 'InputKVS',
    properties: [...FORM_ITEM_NAMES, ...KEY_VALUE_SHARED, ...INPUT_KVS_OWN],
    auto: 38,
    custom: 16,
    trueDefaults: ['addable', 'removable', 'draggable', 'multiLine'],
    localeKeys: 120,
    nonProperty: {
      type: 'SchemaRenderer / RENDERER_DEFS input-kvs',
      id: 'SchemaRenderer id',
      className: '.vamis-node className',
      style: '.vamis-node style',
      themeCss: '无组件级 useCustomStyle',
      wrapperCustomStyle: 'FormItem wrapperCustomStyle',
      onEvent: 'INPUT_KVS_EVENTS',
      desc: 'description 别名',
      addBtnText: 'addButtonText 别名',
      items: 'inputKvsComboSchema 固定生成',
      columns: 'inputKvsComboSchema 固定生成 items',
      multiple: 'hard-coded multiple true',
      flat: 'valueItems 单 _value 的 flatValue 模式',
      joinValues: 'flat 不生效',
      delimiter: 'flat 不生效',
      valueComponent: 'Vamis 未消费',
      valueType: 'input-kv 专属',
      keyPlaceholder: 'input-kv 专属',
      valuePlaceholder: 'input-kv 专属',
      keySchema: 'input-kv 专属',
      valueSchema: 'input-kv 专属',
      defaultValue: 'input-kv 专属',
      autoParseJSON: 'input-kv 专属',
      resetValue: 'Combo reset 回退',
    },
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'valueComponent',
      'items',
      'multiple',
    ],
  },
] as const

function allNodes(nodes: unknown, out: SchemaObject[] = []): SchemaObject[] {
  if (!Array.isArray(nodes)) return out
  for (const item of nodes as SchemaObject[]) {
    if (!item || typeof item !== 'object') continue
    out.push(item)
    allNodes(item.body, out)
    if (Array.isArray(item.tabs)) {
      for (const tab of item.tabs as SchemaObject[]) allNodes(tab?.body, out)
    }
  }
  return out
}

function rawPropertyNodes(type: string): SchemaObject[] {
  const body = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!
  const tabs = (body[0].tabs as SchemaObject[]) || []
  return allNodes(tabs.find((tab) => tab.__editorId === 'properties')?.body)
}

function composedNodes(type: string): SchemaObject[] {
  const body = buildPanelBody(type, { schema: { type } })!
  return allNodes(body)
}

function countContractField(nodes: SchemaObject[], name: string): number {
  return nodes.filter((node) => node.__editorContractField === name).length
}

describe('B-KV canonical contracts, panels and cleanup', () => {
  for (const unit of UNITS) {
    it(`${unit.canonical}: exact properties/events/actions/styles, bilingual locales and non-property boundaries`, () => {
      const lookup = ns.getComponentContract(unit.canonical)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') return
      expect(lookup.canonicalType).toBe(unit.canonical)
      expect(lookup.contract.protocol).toBe(1)
      expect(lookup.contract.type).toBe(unit.canonical)
      expect(lookup.contract.scenarioTypes).toBeUndefined()
      const props = lookup.contract.properties || []
      expect(props.map((prop) => prop.name)).toEqual([...unit.properties])
      expect(new Set(props.map((prop) => prop.name)).size).toBe(props.length)
      expect(props.filter((prop) => prop.edit === 'auto')).toHaveLength(unit.auto)
      expect(props.filter((prop) => prop.edit === 'custom')).toHaveLength(unit.custom)
      expect(props.some((prop) => prop.edit === 'readonly')).toBe(false)
      for (const prop of props) {
        expect(prop.labelKey, prop.name).toBe(
          FORM_ITEM_NAMES.includes(prop.name)
            ? `FormItem.property.${prop.name}`
            : `${unit.prefix}.property.${prop.name}`,
        )
      }
      const trueDefaults = props.filter((prop) => prop.defaultValue === true).map((prop) => prop.name)
      expect(trueDefaults).toEqual(unit.trueDefaults)
      const byName = Object.fromEntries(props.map((prop) => [prop.name, prop]))
      expect(byName.value.valueType).toBe('object')
      expect(byName.value.edit).toBe('custom')
      expect(byName.scaffold.edit).toBe('custom')
      expect(byName.minLength).toMatchObject({ valueType: 'number', edit: 'custom', accepts: ['string'], editorPrecision: 0 })
      expect(byName.maxLength).toMatchObject({ valueType: 'number', edit: 'custom', accepts: ['string'], editorPrecision: 0 })
      expect(byName.deleteApi.accepts).toEqual(['string'])
      expect(byName.deleteApi.edit).toBe('custom')
      if (unit.canonical === 'input-kv') {
        expect(byName.valueType).toMatchObject({ valueType: 'string', edit: 'auto', defaultValue: 'input-text' })
        expect(byName.keySchema.valueType).toBe('schema')
        expect(byName.valueSchema.valueType).toBe('schema')
        expect(byName.defaultValue.edit).toBe('custom')
        expect(byName.defaultValue.accepts).toEqual(['number', 'boolean'])
      } else {
        expect(byName.keyItem.valueType).toBe('schema')
        expect(byName.keyItem.edit).toBe('custom')
        expect(byName.valueItems).toMatchObject({ valueType: 'array', edit: 'custom' })
        expect(byName.valueIsArray.edit).toBe('auto')
        expect(byName.multiLine.defaultValue).toBe(true)
      }

      expect(lookup.contract.events?.map((event) => event.eventName)).toEqual(KV_EVENTS)
      for (const event of lookup.contract.events || []) {
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        if (HOST.includes(event.eventName)) {
          expect(schema.properties?.context?.properties?.nativeEvent, event.eventName).toBeTruthy()
        } else {
          expect(schema.properties?.data, `${event.eventName} data`).toBeTruthy()
          expect(schema.properties?.data?.title, `${event.eventName} data title`).toBe(
            `${unit.prefix}.event.data.data`,
          )
        }
      }
      const eventFields = (name: string) =>
        Object.keys(
          (lookup.contract.events?.find((event) => event.eventName === name)?.dataSchema?.[0] as {
            properties: { data: { properties: Record<string, any> } }
          }).properties.data.properties,
        )
      expect(eventFields('add')).toEqual(['value'])
      expect(eventFields('delete')).toEqual(['key', 'index', 'item', 'value'])
      expect(eventFields('dragEnd')).toEqual(['index', 'oldIndex', 'item', 'value', 'oldValue'])
      expect((lookup.contract.actions || []).map((action) => action.actionType)).toEqual(['clear', 'reset', 'setValue'])
      for (const action of lookup.contract.actions || []) {
        expect(action.actionLabel).toBe(`${unit.prefix}.action.${action.actionType}`)
        expect(action.description).toBe(`${unit.prefix}.action.${action.actionType}.description`)
      }
      expect(lookup.contract.styles || []).toEqual([])

      const names = new Set(props.map((prop) => prop.name))
      for (const key of Object.keys(unit.nonProperty)) {
        expect(names.has(key), `non-property overlaps property ${key}`).toBe(false)
        const meta = (unit.canonical === 'input-kv'
          ? ns.INPUT_KV_NON_PROPERTY_FIELDS[key]
          : ns.INPUT_KVS_NON_PROPERTY_FIELDS[key]) as { owner: string; reason: string } | undefined
        expect(meta, key).toBeTruthy()
        expect(meta!.owner, key).toBeTruthy()
        expect(meta!.reason, key).toBeTruthy()
      }
      for (const required of unit.requiredNonProperty) {
        expect(Object.prototype.hasOwnProperty.call(unit.nonProperty, required), required).toBe(true)
      }

      const localeLookup = ns.getComponentContractLocales(unit.canonical)
      expect(localeLookup.status).toBe('found')
      if (localeLookup.status !== 'found') return
      expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
      const zh = localeLookup.locales['zh-CN']
      const en = localeLookup.locales['en-US']
      expect(Object.keys(zh)).toEqual(Object.keys(en))
      expect(Object.keys(zh)).toHaveLength(unit.localeKeys)
      for (const prop of props) {
        expect(zh[prop.labelKey], prop.name).toBeTruthy()
        expect(en[prop.labelKey], prop.name).toBeTruthy()
        if (prop.descriptionKey) {
          expect(zh[prop.descriptionKey], prop.descriptionKey).toBeTruthy()
          expect(en[prop.descriptionKey], prop.descriptionKey).toBeTruthy()
        }
      }
      for (const event of lookup.contract.events || []) {
        expect(zh[event.eventLabel], event.eventName).toBeTruthy()
        expect(en[event.eventLabel], event.eventName).toBeTruthy()
        expect(zh[event.description!], event.eventName).toBeTruthy()
        expect(en[event.description!], event.eventName).toBeTruthy()
      }
      for (const action of lookup.contract.actions || []) {
        expect(zh[action.actionLabel], action.actionType).toBeTruthy()
        expect(en[action.actionLabel], action.actionType).toBeTruthy()
        expect(zh[action.description!], action.actionType).toBeTruthy()
        expect(en[action.description!], action.actionType).toBeTruthy()
      }
      for (const suffix of ['basic', 'value', 'row', 'state', 'validation']) {
        expect(zh[`${unit.prefix}.group.${suffix}`], suffix).toBeTruthy()
        expect(en[`${unit.prefix}.group.${suffix}`], suffix).toBeTruthy()
      }
    })

    it(`${unit.canonical}: panel is contract-driven, unique, diagnostic free and events are contract-owned`, () => {
      expect(hasDedicatedPanel(unit.canonical)).toBe(true)
      const raw = rawPropertyNodes(unit.canonical)
      const rawRefs = raw.filter((node) => node.type === 'contract-property').map((node) => String(node.name))
      const expectedRefs = unit.properties.filter((name) => !AUTO_COLLECTED_FORM_ITEM.includes(name))
      expect(new Set(rawRefs)).toEqual(new Set(expectedRefs))
      expect(rawRefs.length).toBe(expectedRefs.length)
      const handWrittenContractNames = raw
        .filter(
          (node) =>
            typeof node.name === 'string' &&
            (unit.properties as readonly string[]).includes(node.name) &&
            node.type !== 'contract-property' &&
            node.type !== 'collapse' &&
            node.type !== 'tabs' &&
            node.panelCustomControl !== true,
        )
        .map((node) => String(node.name))
      expect(handWrittenContractNames).toEqual([])
      const rawAll = allNodes(
        buildPanelBody(unit.canonical, { composeContractProperties: false, composeContractStyles: false }),
      )
      expect(rawAll.some((node) => node.name === 'onEvent' && node.type === 'event-editor')).toBe(true)
      expect(raw.some((node) => String(node.name || '').startsWith('themeCss'))).toBe(false)
      expect(raw.some((node) => node.type === 'theme-base-fields')).toBe(false)

      const nodes = composedNodes(unit.canonical)
      for (const name of unit.properties) {
        expect(countContractField(nodes, name), name).toBe(1)
      }
      expect(nodes.some((node) => node.type === 'contract-property')).toBe(false)
      expect(nodes.some((node) => node.type === 'contract-style')).toBe(false)
      const body = buildPanelBody(unit.canonical, { schema: { type: unit.canonical } })!
      const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
      expect(tabs.map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])
      const appearance = allNodes(tabs.find((tab) => tab.title === '外观')!.body)
      expect(appearance.some((node) => node.type === 'theme-base-fields')).toBe(false)
      expect(appearance.some((node) => String(node.name || '').startsWith('themeCss'))).toBe(false)
      for (const auto of AUTO_COLLECTED_FORM_ITEM) {
        expect(nodes.find((node) => node.__editorContractField === auto)?.__editorContractAuto, auto).toBe(true)
      }

      const manager = new EditorManager({ autoFocus: true }, { type: unit.canonical })
      manager.buildPanels()
      expect(manager.getPluginProperties(unit.canonical)?.map((prop) => prop.name)).toEqual([...unit.properties])
      expect(manager.getPluginEvents(unit.canonical)?.map((event) => event.eventName)).toEqual(KV_EVENTS)
      expect(manager.getPluginStyles(unit.canonical)).toEqual([])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
      const legacyKeys = (legacyFieldsForPanel(unit.canonical) || []).map((item) => item.key)
      expect(new Set(legacyKeys).size).toBe(legacyKeys.length)
      const typeKeys = (typeProps[unit.canonical] || []).map((item) => item.key)
      expect(new Set(typeKeys).size).toBe(typeKeys.length)
      const fieldKeys = fieldsForType(unit.canonical).map((item) => item.key)
      expect(new Set(fieldKeys).size).toBe(fieldKeys.length)
      expect(fieldKeys).toEqual(expect.arrayContaining(['name', unit.properties[unit.properties.length - 1]]))

      expect(unit.canonical in BUILTIN_PLUGIN_EVENTS).toBe(false)
      const resolved = resolveEditorEvents({ type: unit.canonical, includeGeneric: true })
      expect(resolved.source).toBe('contract')
      expect(resolved.events?.map((event) => event.eventName)).toEqual(KV_EVENTS)
      expect(resolveEditorEvents({ type: unit.canonical, includeGeneric: false }).source).toBe('contract')
      const options = eventsForType(unit.canonical, makeTranslator('zh-CN'))
      expect(options.map((item) => item.name)).toEqual(KV_EVENTS)
      expect(new Set(options.map((item) => item.name)).size).toBe(KV_EVENTS.length)
      expect(options.every((item) => !/^[A-Za-z]+\./.test(item.label))).toBe(true)
    })
  }

  it('honors host explicit properties/events/styles arrays including [] for both KV types', () => {
    for (const unit of UNITS) {
      const hostProps = [
        { name: 'hostKvOnly', labelKey: 'Host.kvProp', valueType: 'string', edit: 'auto' },
      ] as const
      const hostEvents = [{ eventName: 'hostKvEvt', eventLabel: 'Host kv event' }]
      const hostStyles = [{ className: 'hostKvStyle', labelKey: 'Host kv style' }]
      expect(resolveEditorProperties({ type: unit.canonical, getHostProperties: () => [] })).toMatchObject({
        source: 'host',
        properties: [],
      })
      expect(
        resolveEditorProperties({ type: unit.canonical, getHostProperties: () => hostProps }).properties.map(
          (prop) => prop.name,
        ),
      ).toEqual(['hostKvOnly'])
      expect(
        resolveEditorEvents({ type: unit.canonical, getHostEvents: () => [], includeGeneric: true }),
      ).toMatchObject({ source: 'host', events: [] })
      expect(
        resolveEditorEvents({ type: unit.canonical, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map(
          (event) => event.eventName,
        ),
      ).toEqual(['hostKvEvt'])
      expect(resolveEditorStyles({ type: unit.canonical, getHostStyles: () => [] })).toMatchObject({
        source: 'host',
        styles: [],
      })
      expect(
        resolveEditorStyles({ type: unit.canonical, getHostStyles: () => hostStyles }).styles.map(
          (style) => style.className,
        ),
      ).toEqual(['hostKvStyle'])

      const manager = new EditorManager({ autoFocus: true }, { type: unit.canonical })
      manager.pluginProperties[unit.canonical] = []
      manager.pluginEvents[unit.canonical] = []
      manager.pluginStyles[unit.canonical] = []
      expect(manager.getPluginProperties(unit.canonical)).toEqual([])
      expect(manager.getPluginEvents(unit.canonical)).toEqual([])
      expect(manager.getPluginStyles(unit.canonical)).toEqual([])
      manager.pluginProperties[unit.canonical] = hostProps as never
      manager.pluginEvents[unit.canonical] = hostEvents as never
      manager.pluginStyles[unit.canonical] = hostStyles as never
      expect(manager.getPluginProperties(unit.canonical)?.map((prop) => prop.name)).toEqual(['hostKvOnly'])
      expect(manager.getPluginEvents(unit.canonical)?.map((event) => event.eventName)).toEqual(['hostKvEvt'])
      expect(manager.getPluginStyles(unit.canonical)?.map((style) => style.className)).toEqual(['hostKvStyle'])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
    }
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'crud2', includeGeneric: true }).source).toBe('generic')
    expect(buildPanelBody('cascader-select')).toBeUndefined()
  })
})
