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

const FORM_ITEM_BASE = FORM_ITEM_NAMES.filter((name) => name !== 'placeholder')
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

const BASIC_REFS = ['name', 'label', 'labelRemark', 'remark', 'description']
const STATE_REFS = ['visible', 'visibleOn', 'disabled', 'disabledOn', 'static', 'staticOn']
const VALIDATION_REFS = [
  'required',
  'requiredOn',
  'validateApi',
  'validateOnChange',
  'validations',
  'validationErrors',
  'autoFill',
  'submitOnChange',
  'clearValueOnHidden',
]

const CONDITION_BUILDER_OWN = [
  'value',
  'fields',
  'formula',
  'showNot',
  'addBtnVisibleOn',
  'addGroupBtnVisibleOn',
  'resetValue',
]
const JSON_SCHEMA_OWN = ['value', 'schema', 'formula']
const JSON_SCHEMA_EDITOR_OWN = [
  'value',
  'definitions',
  'rootTypeMutable',
  'showRootInfo',
  'disabledTypes',
  'mini',
  'enableAdvancedSetting',
  'advancedSettings',
  'placeholder',
]

interface UnitSpec {
  canonical: string
  prefix: string
  properties: string[]
  own: string[]
  auto: number
  custom: number
  falseDefaults: string[]
  actions: string[]
  groups: string[]
  localeKeys: number
  nonProperty: Record<string, { owner?: string; reason?: string }>
  requiredNonProperty: string[]
}

const UNITS: readonly UnitSpec[] = [
  {
    canonical: 'condition-builder',
    prefix: 'ConditionBuilder',
    properties: [...FORM_ITEM_BASE, ...CONDITION_BUILDER_OWN],
    own: CONDITION_BUILDER_OWN,
    auto: 29,
    custom: 13,
    falseDefaults: ['showNot'],
    actions: ['clear', 'reset', 'setValue'],
    groups: ['basic', 'fields', 'behavior', 'state', 'validation'],
    localeKeys: 89,
    nonProperty: ns.CONDITION_BUILDER_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'placeholder',
      'source',
      'builderMode',
      'embed',
      'draggable',
      'searchable',
      'selectMode',
      'showIf',
      'formulaForIf',
      'uniqueFields',
    ],
  },
  {
    canonical: 'json-schema',
    prefix: 'JsonSchema',
    properties: [...FORM_ITEM_BASE, ...JSON_SCHEMA_OWN],
    own: JSON_SCHEMA_OWN,
    auto: 26,
    custom: 12,
    falseDefaults: [],
    actions: [],
    groups: ['basic', 'schema', 'state', 'validation'],
    localeKeys: 82,
    nonProperty: ns.JSON_SCHEMA_NON_PROPERTY_FIELDS,
    requiredNonProperty: ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'placeholder', 'jsonSchema'],
  },
  {
    canonical: 'json-schema-editor',
    prefix: 'JsonSchemaEditor',
    properties: [...FORM_ITEM_BASE, ...JSON_SCHEMA_EDITOR_OWN],
    own: JSON_SCHEMA_EDITOR_OWN,
    auto: 30,
    custom: 14,
    falseDefaults: ['rootTypeMutable', 'showRootInfo', 'mini', 'enableAdvancedSetting'],
    actions: [],
    groups: ['basic', 'schema', 'type', 'state', 'validation'],
    localeKeys: 110,
    nonProperty: ns.JSON_SCHEMA_EDITOR_NON_PROPERTY_FIELDS,
    requiredNonProperty: ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent'],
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

describe('B-Builder canonical contracts, panels and cleanup', () => {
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
          FORM_ITEM_BASE.includes(prop.name)
            ? `FormItem.property.${prop.name}`
            : `${unit.prefix}.property.${prop.name}`,
        )
      }
      const falseDefaults = props.filter((prop) => prop.defaultValue === false).map((prop) => prop.name)
      expect(falseDefaults).toEqual(unit.falseDefaults)
      const byName = Object.fromEntries(props.map((prop) => [prop.name, prop]))
      expect(byName.value).toMatchObject({ valueType: 'object', edit: 'custom' })
      if (unit.canonical === 'condition-builder') {
        expect(byName.fields).toMatchObject({ valueType: 'array', edit: 'custom' })
        expect(byName.formula).toMatchObject({ valueType: 'object', edit: 'custom' })
        expect(byName.resetValue).toMatchObject({ valueType: 'object', edit: 'custom' })
        expect(byName.showNot).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: false })
        expect(byName.addBtnVisibleOn).toMatchObject({ valueType: 'string', edit: 'auto' })
        expect(byName.addGroupBtnVisibleOn).toMatchObject({ valueType: 'string', edit: 'auto' })
      } else if (unit.canonical === 'json-schema') {
        expect(byName.schema).toMatchObject({ valueType: 'object', edit: 'custom', accepts: ['string'] })
      } else {
        expect(byName.definitions).toMatchObject({ valueType: 'object', edit: 'custom' })
        expect(byName.disabledTypes).toMatchObject({ valueType: 'array', edit: 'custom' })
        expect(byName.rootTypeMutable).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: false })
        expect(byName.showRootInfo).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: false })
      }

      expect(lookup.contract.events?.map((event) => event.eventName)).toEqual(HOST)
      for (const event of lookup.contract.events || []) {
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(schema.properties?.context?.properties?.nativeEvent, event.eventName).toBeTruthy()
        expect(event.eventLabel).toBe(`${unit.prefix}.event.${event.eventName}`)
        expect(event.description).toBe(`${unit.prefix}.event.${event.eventName}.description`)
      }
      expect((lookup.contract.actions || []).map((action) => action.actionType)).toEqual(unit.actions)
      for (const action of lookup.contract.actions || []) {
        expect(action.actionLabel).toBe(`${unit.prefix}.action.${action.actionType}`)
        expect(action.description).toBe(`${unit.prefix}.action.${action.actionType}.description`)
      }
      if (unit.canonical === 'condition-builder') {
        expect(lookup.contract.actions).toHaveLength(3)
      } else {
        expect(lookup.contract.actions).toBeUndefined()
      }
      expect(lookup.contract.styles || []).toEqual([])

      const names = new Set(props.map((prop) => prop.name))
      for (const key of Object.keys(unit.nonProperty)) {
        expect(names.has(key), `non-property overlaps property ${key}`).toBe(false)
        const meta = unit.nonProperty[key]
        expect(meta, key).toBeTruthy()
        expect(meta.owner, key).toBeTruthy()
        expect(meta.reason, key).toBeTruthy()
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
      for (const suffix of unit.groups) {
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
      const jsonFields: Array<[string, string[]]> = [
        ['condition-builder', ['value', 'fields', 'formula', 'resetValue']],
        ['json-schema', ['value', 'schema', 'formula']],
        ['json-schema-editor', ['value', 'definitions', 'disabledTypes', 'advancedSettings', 'placeholder']],
      ]
      const expectedJson = jsonFields.find(([type]) => type === unit.canonical)![1]
      for (const name of expectedJson) {
        expect(nodes.find((node) => node.__editorContractField === name)?.type, `${unit.canonical}.${name}`).toBe('json')
      }

      const manager = new EditorManager({ autoFocus: true }, { type: unit.canonical })
      manager.buildPanels()
      expect(manager.getPluginProperties(unit.canonical)?.map((prop) => prop.name)).toEqual([...unit.properties])
      expect(manager.getPluginEvents(unit.canonical)?.map((event) => event.eventName)).toEqual(HOST)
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
      expect(resolved.events?.map((event) => event.eventName)).toEqual(HOST)
      expect(resolveEditorEvents({ type: unit.canonical, includeGeneric: false }).source).toBe('contract')
      const options = eventsForType(unit.canonical, makeTranslator('zh-CN'))
      expect(options.map((item) => item.name)).toEqual(HOST)
      expect(new Set(options.map((item) => item.name)).size).toBe(HOST.length)
      expect(options.every((item) => item.label && !/^[A-Za-z]+\./.test(item.label))).toBe(true)
    })
  }

  it('shares the JSON Schema value spec between json-schema and json-schema-editor without mutations', () => {
    expect(ns.JSON_SCHEMA_SHARED_SPECS.map((spec) => spec.name)).toEqual(['value'])
    expect(ns.JSON_SCHEMA_OWN_SPECS.map((spec) => spec.name)).toEqual(['value', 'schema', 'formula'])
    expect(ns.JSON_SCHEMA_EDITOR_OWN_SPECS.map((spec) => spec.name)).toEqual([
      'value',
      'definitions',
      'rootTypeMutable',
      'showRootInfo',
      'disabledTypes',
      'mini',
      'enableAdvancedSetting',
      'advancedSettings',
      'placeholder',
    ])
    expect(ns.JSON_SCHEMA_SHARED_SPECS[0]).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(new Set(ns.JSON_SCHEMA_OWN_SPECS.map((spec) => spec.name)).size).toBe(ns.JSON_SCHEMA_OWN_SPECS.length)
    expect(new Set(ns.JSON_SCHEMA_EDITOR_OWN_SPECS.map((spec) => spec.name)).size).toBe(
      ns.JSON_SCHEMA_EDITOR_OWN_SPECS.length,
    )
  })

  it('honors host explicit properties/events/styles arrays including [] for all three types', () => {
    for (const unit of UNITS) {
      const hostProps = [
        { name: 'hostBuilderOnly', labelKey: 'Host.builderProp', valueType: 'string', edit: 'auto' },
      ] as const
      const hostEvents = [{ eventName: 'hostBuilderEvt', eventLabel: 'Host builder event' }]
      const hostStyles = [{ className: 'hostBuilderStyle', labelKey: 'Host builder style' }]
      expect(resolveEditorProperties({ type: unit.canonical, getHostProperties: () => [] })).toMatchObject({
        source: 'host',
        properties: [],
      })
      expect(
        resolveEditorProperties({ type: unit.canonical, getHostProperties: () => hostProps }).properties.map(
          (prop) => prop.name,
        ),
      ).toEqual(['hostBuilderOnly'])
      expect(
        resolveEditorEvents({ type: unit.canonical, getHostEvents: () => [], includeGeneric: true }),
      ).toMatchObject({ source: 'host', events: [] })
      expect(
        resolveEditorEvents({ type: unit.canonical, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map(
          (event) => event.eventName,
        ),
      ).toEqual(['hostBuilderEvt'])
      expect(resolveEditorStyles({ type: unit.canonical, getHostStyles: () => [] })).toMatchObject({
        source: 'host',
        styles: [],
      })
      expect(
        resolveEditorStyles({ type: unit.canonical, getHostStyles: () => hostStyles }).styles.map(
          (style) => style.className,
        ),
      ).toEqual(['hostBuilderStyle'])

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
      expect(manager.getPluginProperties(unit.canonical)?.map((prop) => prop.name)).toEqual(['hostBuilderOnly'])
      expect(manager.getPluginEvents(unit.canonical)?.map((event) => event.eventName)).toEqual(['hostBuilderEvt'])
      expect(manager.getPluginStyles(unit.canonical)?.map((style) => style.className)).toEqual(['hostBuilderStyle'])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
    }
  })
})
