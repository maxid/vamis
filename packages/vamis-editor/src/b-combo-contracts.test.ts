// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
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

const COMBO_OWN = [
  'items',
  'columns',
  'conditions',
  'scaffold',
  'addable',
  'removable',
  'draggable',
  'minLength',
  'maxLength',
  'deleteApi',
  'deleteConfirmText',
  'multiple',
  'flat',
  'joinValues',
  'delimiter',
  'draggableTip',
  'addButtonText',
  'addButtonClassName',
  'addattop',
  'nullable',
  'tabsMode',
  'tabsStyle',
  'tabsLabelTpl',
  'lazyLoad',
  'multiLine',
  'noBorder',
  'perPage',
  'typeSwitchable',
  'canAccessSuperData',
  'strictMode',
  'syncFields',
  'syncDefaultValue',
  'subFormMode',
  'subFormHorizontal',
  'itemClassName',
  'itemsWrapperClassName',
  'formClassName',
  'mobileUI',
  'deleteBtn',
  'addBtn',
]

const INPUT_TABLE_OWN = [
  'columns',
  'items',
  'scaffold',
  'addable',
  'removable',
  'draggable',
  'minLength',
  'maxLength',
  'deleteApi',
  'deleteConfirmText',
  'editable',
  'needConfirm',
  'copyable',
  'copyData',
  'copyBtnLabel',
  'copyBtnIcon',
  'showCopyBtn',
  'addBtnLabel',
  'addBtnIcon',
  'editBtnLabel',
  'editBtnIcon',
  'updateBtnLabel',
  'updateBtnIcon',
  'deleteBtnLabel',
  'deleteBtnIcon',
  'confirmBtnLabel',
  'confirmBtnIcon',
  'cancelBtnLabel',
  'cancelBtnIcon',
  'showIndex',
  'resizable',
  'showTableAddBtn',
  'showFooterAddBtn',
  'footerAddBtn',
  'childrenAddable',
  'childrenColumnName',
  'subAddBtnLabel',
  'subAddBtnIcon',
  'addApi',
  'updateApi',
  'perPage',
  'deferApi',
  'itemDraggableOn',
  'matchFunc',
  'tableLayout',
  'toolbarClassName',
  'rowClassName',
  'rowClassNameExpr',
  'valueField',
  'resetValue',
  'strictMode',
  'canAccessSuperData',
]

const WIZARD_OWN = [
  'steps',
  'mode',
  'startStep',
  'initApi',
  'initFetch',
  'initFetchOn',
  'api',
  'target',
  'redirect',
  'reload',
  'name',
  'wrapWithPanel',
  'actionPrevLabel',
  'actionNextLabel',
  'actionNextSaveLabel',
  'actionFinishLabel',
  'actionClassName',
  'stepsClassName',
  'stepClassName',
  'bodyClassName',
  'footerClassName',
]

interface UnitSpec {
  canonical: 'combo' | 'input-table' | 'wizard'
  prefix: 'Combo' | 'InputTable' | 'Wizard'
  properties: string[]
  auto: number
  custom: number
  events: string[]
  actions: string[]
  nonProperty: Record<string, { owner?: string; reason?: string }>
  requiredNonProperty: string[]
  autoCollected: string[]
  trueDefaults: string[]
}

const UNITS: readonly UnitSpec[] = [
  {
    canonical: 'combo',
    prefix: 'Combo',
    properties: [...FORM_ITEM_NAMES, ...COMBO_OWN],
    auto: 55,
    custom: 21,
    events: ['add', 'delete', 'dragEnd', 'tabsChange', ...HOST],
    actions: ['addItem', 'clear', 'reset', 'setValue'],
    nonProperty: ns.COMBO_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'value',
      'defaultValue',
      'addBtnText',
    ],
    autoCollected: AUTO_COLLECTED_FORM_ITEM,
    trueDefaults: ['addable', 'removable', 'typeSwitchable', 'strictMode', 'syncDefaultValue'],
  },
  {
    canonical: 'input-table',
    prefix: 'InputTable',
    properties: [...FORM_ITEM_NAMES, ...INPUT_TABLE_OWN],
    auto: 66,
    custom: 22,
    events: [
      'add',
      'addConfirm',
      'addSuccess',
      'addFail',
      'edit',
      'editConfirm',
      'editSuccess',
      'editFail',
      'delete',
      'deleteSuccess',
      'deleteFail',
      'change',
      'orderChange',
      'rowClick',
      'rowDbClick',
      'rowMouseEnter',
      'rowMouseLeave',
      ...HOST,
    ],
    actions: ['add', 'addItem', 'deleteItem', 'remove', 'delete', 'clear', 'reset', 'initDrag', 'cancelDrag', 'setValue'],
    nonProperty: ns.INPUT_TABLE_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'value',
      'defaultValue',
      'unique',
      'quickEdit',
      'showFooter',
    ],
    autoCollected: AUTO_COLLECTED_FORM_ITEM,
    trueDefaults: ['needConfirm', 'showCopyBtn', 'resizable', 'showTableAddBtn', 'showFooterAddBtn', 'strictMode'],
  },
  {
    canonical: 'wizard',
    prefix: 'Wizard',
    properties: WIZARD_OWN,
    auto: 17,
    custom: 4,
    events: [
      'inited',
      'stepChange',
      'change',
      'stepSubmitSucc',
      'stepSubmitFail',
      'finished',
      'submitSucc',
      'submitFail',
      ...HOST,
    ],
    actions: ['next', 'prev', 'goto-step', 'step-submit', 'submit', 'reset', 'reload', 'setValue'],
    nonProperty: ns.WIZARD_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'value',
      'defaultValue',
      'actions',
    ],
    autoCollected: ['initFetch'],
    trueDefaults: ['wrapWithPanel'],
  },
]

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

function rawTabs(type: string): SchemaObject[] {
  const body = buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!
  return body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
}

function composedBody(type: string): SchemaObject[] {
  return buildPanelBody(type, { schema: { type } })!
}

function countContractField(nodes: SchemaObject[], name: string): number {
  return nodes.filter((node) => node.__editorContractField === name).length
}

describe('B-Combo canonical contracts, panels and cleanup', () => {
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
      expect(props.map((prop) => prop.name)).toEqual(unit.properties)
      expect(new Set(props.map((prop) => prop.name)).size).toBe(props.length)
      expect(props.filter((prop) => prop.edit === 'auto')).toHaveLength(unit.auto)
      expect(props.filter((prop) => prop.edit === 'custom')).toHaveLength(unit.custom)
      expect(props.some((prop) => prop.edit === 'readonly')).toBe(false)
      const formItemOwned = unit.canonical !== 'wizard'
      for (const prop of props) {
        expect(prop.labelKey, prop.name).toBe(
          formItemOwned && FORM_ITEM_NAMES.includes(prop.name)
            ? `FormItem.property.${prop.name}`
            : `${unit.prefix}.property.${prop.name}`,
        )
      }
      const trueDefaults = props.filter((prop) => prop.defaultValue === true).map((prop) => prop.name)
      expect(trueDefaults).toEqual(unit.trueDefaults)
      if (unit.canonical === 'combo') {
        expect(props.find((prop) => prop.name === 'tabsStyle')?.options?.map((o) => o.value)).toEqual(['line', 'card'])
        expect(props.find((prop) => prop.name === 'perPage')?.accepts).toEqual(['string'])
        expect(props.find((prop) => prop.name === 'minLength')?.valueType).toBe('number')
      }
      if (unit.canonical === 'input-table') {
        expect(props.find((prop) => prop.name === 'childrenColumnName')?.defaultValue).toBe('children')
        expect(props.find((prop) => prop.name === 'tableLayout')?.defaultValue).toBe('auto')
        expect(props.find((prop) => prop.name === 'columns')?.valueType).toBe('array')
        expect(props.find((prop) => prop.name === 'perPage')?.accepts).toEqual(['string'])
      }
      if (unit.canonical === 'wizard') {
        expect(props.find((prop) => prop.name === 'mode')?.options?.map((o) => o.value)).toEqual(['horizontal', 'vertical'])
        expect(props.find((prop) => prop.name === 'steps')?.valueType).toBe('array')
      }

      expect(lookup.contract.events?.map((event) => event.eventName)).toEqual(unit.events)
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
      if (unit.canonical === 'combo') {
        const fields = (name: string) =>
          Object.keys(
            (lookup.contract.events?.find((event) => event.eventName === name)?.dataSchema?.[0] as {
              properties: { data: { properties: Record<string, any> } }
            }).properties.data.properties,
          )
        expect(fields('add')).toEqual(['value'])
        expect(fields('delete')).toEqual(['key', 'index', 'item', 'value'])
        expect(fields('dragEnd')).toEqual(['index', 'oldIndex', 'item', 'value', 'oldValue'])
        expect(fields('tabsChange')).toEqual(['key', 'index', 'item', 'value'])
      }
      if (unit.canonical === 'input-table') {
        const fieldMap = Object.fromEntries(
          (lookup.contract.events || []).map((event) => [
            event.eventName,
            (event.dataSchema?.[0] as { properties?: { data?: { properties?: Record<string, any> } } })
              ?.properties?.data?.properties,
          ]),
        )
        expect(Object.keys(fieldMap.add || {})).toEqual(['value', 'index', 'indexPath', 'item'])
        expect(Object.keys(fieldMap.addFail || {})).toEqual(['value', 'index', 'indexPath', 'item', 'error'])
        expect(Object.keys(fieldMap.orderChange || {})).toEqual(['movedItems', 'value'])
        expect(Object.keys(fieldMap.rowClick || {})).toEqual(['rowItem', 'item', 'index', 'indexPath'])
        expect(Object.keys(fieldMap.rowDbClick || {})).toEqual(['item', 'index', 'indexPath'])
      }
      if (unit.canonical === 'wizard') {
        const fieldMap = Object.fromEntries(
          (lookup.contract.events || []).map((event) => [
            event.eventName,
            (event.dataSchema?.[0] as { properties?: { data?: { properties?: Record<string, any> } } })
              ?.properties?.data?.properties,
          ]),
        )
        expect(Object.keys(fieldMap.inited || {})).toEqual(['responseData', 'responseStatus', 'responseMsg'])
        expect(Object.keys(fieldMap.stepChange || {})).toEqual(['step'])
        expect(Object.keys(fieldMap.stepSubmitFail || {})).toEqual(['error'])
        expect(Object.keys(fieldMap.submitSucc || {})).toEqual(['result'])
      }
      expect((lookup.contract.actions || []).map((action) => action.actionType)).toEqual(unit.actions)
      for (const action of lookup.contract.actions || []) {
        expect(action.actionLabel).toBe(`${unit.prefix}.action.${action.actionType}`)
        expect(action.description).toBe(`${unit.prefix}.action.${action.actionType}.description`)
      }
      expect(lookup.contract.styles || []).toEqual([])

      const names = new Set(props.map((prop) => prop.name))
      for (const [key, meta] of Object.entries(unit.nonProperty)) {
        expect(names.has(key), `non-property overlaps property ${key}`).toBe(false)
        expect(meta.owner).toBeTruthy()
        expect(meta.reason).toBeTruthy()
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
      expect(Object.keys(zh).length).toBeGreaterThan(60)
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
      if (unit.canonical === 'wizard') {
        expect(zh['Wizard.runtime.next'], 'Wizard.runtime.next').toBeTruthy()
        expect(en['Wizard.runtime.next'], 'Wizard.runtime.next').toBeTruthy()
      }
      if (unit.canonical === 'input-table') {
        expect(zh['InputTable.runtime.index'], 'InputTable.runtime.index').toBeTruthy()
        expect(en['InputTable.runtime.index'], 'InputTable.runtime.index').toBeTruthy()
      }
    })

    it(`${unit.canonical}: panel is contract-driven, unique, diagnostic free and legacy events are contract-owned`, () => {
      expect(hasDedicatedPanel(unit.canonical)).toBe(true)
      const raw = allNodes(rawTabs(unit.canonical))
      const rawRefs = raw.filter((node) => node.type === 'contract-property').map((node) => String(node.name))
      const expectedRefs = unit.properties.filter(
        (name) => !unit.autoCollected.includes(name) && !(unit.canonical === 'input-table' && name === 'columns'),
      )
      expect(new Set(rawRefs)).toEqual(new Set(expectedRefs))
      expect(rawRefs.length).toBe(expectedRefs.length)
      if (unit.canonical === 'input-table') {
        expect(raw.find((node) => node.name === 'columns')?.type).toBe('list-items-editor')
      }
      const handWrittenContractNames = raw
        .filter(
          (node) =>
            typeof node.name === 'string' &&
            unit.properties.includes(node.name) &&
            node.type !== 'contract-property' &&
            node.type !== 'collapse' &&
            node.type !== 'tabs' &&
            node.panelCustomControl !== true,
        )
        .map((node) => String(node.name))
      expect(handWrittenContractNames).toEqual([])
      expect(raw.some((node) => node.name === 'onEvent' && node.type === 'event-editor')).toBe(true)
      expect(raw.some((node) => String(node.name || '').startsWith('themeCss'))).toBe(false)
      expect(raw.some((node) => node.type === 'theme-base-fields')).toBe(false)

      const body = composedBody(unit.canonical)
      const nodes = allNodes(body)
      for (const name of unit.properties) {
        const count =
          countContractField(nodes, name) +
          (unit.canonical === 'input-table' && name === 'columns'
            ? nodes.filter((node) => node.name === 'columns' && node.type === 'list-items-editor').length
            : 0)
        expect(count, name).toBe(1)
      }
      expect(nodes.some((node) => node.type === 'contract-property')).toBe(false)
      expect(nodes.some((node) => node.type === 'contract-style')).toBe(false)
      const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
      expect(tabs.map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])
      const appearance = allNodes(tabs.find((tab) => tab.title === '外观')!.body)
      expect(appearance.some((node) => node.type === 'theme-base-fields')).toBe(false)
      expect(appearance.some((node) => String(node.name || '').startsWith('themeCss'))).toBe(false)
      for (const auto of unit.autoCollected) {
        expect(nodes.find((node) => node.__editorContractField === auto)?.__editorContractAuto, auto).toBe(true)
      }

      const manager = new EditorManager({ autoFocus: true }, { type: unit.canonical })
      manager.buildPanels()
      expect(manager.getPluginProperties(unit.canonical)?.map((prop) => prop.name)).toEqual(unit.properties)
      expect(manager.getPluginEvents(unit.canonical)?.map((event) => event.eventName)).toEqual(unit.events)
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
      expect(fieldKeys).toEqual(expect.arrayContaining(['name', ...unit.properties.slice(-1)]))

      expect(unit.canonical in BUILTIN_PLUGIN_EVENTS).toBe(false)
      const resolved = resolveEditorEvents({ type: unit.canonical, includeGeneric: true })
      expect(resolved.source).toBe('contract')
      expect(resolved.events?.map((event) => event.eventName)).toEqual(unit.events)
      expect(resolveEditorEvents({ type: unit.canonical, includeGeneric: false }).source).toBe('contract')
      const options = eventsForType(unit.canonical, makeTranslator('zh-CN'))
      expect(options.map((item) => item.name)).toEqual(unit.events)
      expect(new Set(options.map((item) => item.name)).size).toBe(unit.events.length)
      expect(options.every((item) => !/^[A-Za-z]+\./.test(item.label))).toBe(true)
    })
  }

  it('honors host explicit properties/events/styles arrays including [] for all three types', () => {
    for (const unit of UNITS) {
      const hostProps = [
        { name: 'hostComboOnly', labelKey: 'Host.comboProp', valueType: 'string', edit: 'auto' },
      ] as const
      const hostEvents = [{ eventName: 'hostComboEvt', eventLabel: 'Host combo event' }]
      const hostStyles = [{ className: 'hostComboStyle', labelKey: 'Host combo style' }]
      expect(resolveEditorProperties({ type: unit.canonical, getHostProperties: () => [] })).toMatchObject({
        source: 'host',
        properties: [],
      })
      expect(
        resolveEditorProperties({ type: unit.canonical, getHostProperties: () => hostProps }).properties.map(
          (prop) => prop.name,
        ),
      ).toEqual(['hostComboOnly'])
      expect(
        resolveEditorEvents({ type: unit.canonical, getHostEvents: () => [], includeGeneric: true }),
      ).toMatchObject({ source: 'host', events: [] })
      expect(
        resolveEditorEvents({ type: unit.canonical, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map(
          (event) => event.eventName,
        ),
      ).toEqual(['hostComboEvt'])
      expect(resolveEditorStyles({ type: unit.canonical, getHostStyles: () => [] })).toMatchObject({
        source: 'host',
        styles: [],
      })
      expect(
        resolveEditorStyles({ type: unit.canonical, getHostStyles: () => hostStyles }).styles.map(
          (style) => style.className,
        ),
      ).toEqual(['hostComboStyle'])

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
      expect(manager.getPluginProperties(unit.canonical)?.map((prop) => prop.name)).toEqual(['hostComboOnly'])
      expect(manager.getPluginEvents(unit.canonical)?.map((event) => event.eventName)).toEqual(['hostComboEvt'])
      expect(manager.getPluginStyles(unit.canonical)?.map((style) => style.className)).toEqual(['hostComboStyle'])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
    }
    // Kept legacy fallbacks stay intact.
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(resolveEditorEvents({ type: 'reset', includeGeneric: true }).source).toBe('generic')
    expect(resolveEditorEvents({ type: 'crud2', includeGeneric: true }).source).toBe('generic')
    expect(buildPanelBody('cascader-select')).toBeUndefined()
  })
})
