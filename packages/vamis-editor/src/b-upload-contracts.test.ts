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

const FORM_ITEM_NO_PLACEHOLDER = FORM_ITEM_NAMES.filter((name) => name !== 'placeholder')

const SHARED_UPLOAD_PROPERTIES = [
  'value',
  'resetValue',
  'accept',
  'capture',
  'multiple',
  'maxLength',
  'maxSize',
  'asBase64',
  'asBlob',
  'autoUpload',
  'hideUploadButton',
  'receiver',
  'initAutoFill',
  'invalidTypeMessage',
  'invalidSizeMessage',
  'extractValue',
  'joinValues',
  'delimiter',
  'fileField',
  'nameField',
  'valueField',
  'urlField',
  'useChunk',
  'chunkSize',
  'concurrency',
  'startChunkApi',
  'chunkApi',
  'finishChunkApi',
]

const FILE_ONLY_PROPERTIES = [
  'btnLabel',
  'drag',
  'btnClassName',
  'btnUploadClassName',
  'downloadUrl',
  'templateUrl',
  'documentation',
  'documentLink',
]

const IMAGE_ONLY_PROPERTIES = [
  'uploadBtnText',
  'limit',
  'frameImage',
  'fixedSize',
  'fixedSizeClassName',
  'draggable',
  'draggableTip',
  'imageClassName',
  'crop',
  'dropCrop',
  'initCrop',
  'cropFormat',
  'cropQuality',
  'reCropable',
]

const FILE_PROPERTIES = [...FORM_ITEM_NO_PLACEHOLDER, ...SHARED_UPLOAD_PROPERTIES, ...FILE_ONLY_PROPERTIES]
const IMAGE_PROPERTIES = [...FORM_ITEM_NO_PLACEHOLDER, ...SHARED_UPLOAD_PROPERTIES, ...IMAGE_ONLY_PROPERTIES]
const EXCEL_PROPERTIES = [
  ...FORM_ITEM_NAMES,
  'value',
  'resetValue',
  'allSheets',
  'parseMode',
  'includeEmpty',
  'plainText',
  'parseImage',
  'imageDataURI',
  'maxLength',
  'multiple',
]

const UPLOAD_AUTO = [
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

interface UnitSpec {
  canonical: 'input-file' | 'input-image' | 'input-excel'
  prefix: 'InputFile' | 'InputImage' | 'InputExcel'
  properties: string[]
  auto: number
  custom: number
  events: string[]
  actions: string[]
  nonProperty: Record<string, { owner?: string; reason?: string }>
  requiredNonProperty: string[]
  autoCollected: string[]
}

const UNITS: readonly UnitSpec[] = [
  {
    canonical: 'input-file',
    prefix: 'InputFile',
    properties: FILE_PROPERTIES,
    auto: 56,
    custom: 15,
    events: ['change', 'remove', 'success', 'fail', ...HOST],
    actions: ['clear'],
    nonProperty: ns.INPUT_FILE_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'placeholder',
      'stateTextMap',
    ],
    autoCollected: UPLOAD_AUTO,
  },
  {
    canonical: 'input-image',
    prefix: 'InputImage',
    properties: IMAGE_PROPERTIES,
    auto: 60,
    custom: 17,
    events: ['change', 'remove', 'success', 'fail', ...HOST],
    actions: ['clear'],
    nonProperty: ns.INPUT_IMAGE_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'placeholder',
      'stateTextMap',
      'btnClassName',
      'btnUploadClassName',
      'src',
      'allowInput',
      'compress',
      'compressOptions',
      'showCompressOptions',
      'thumbMode',
      'thumbRatio',
      'showErrorModal',
    ],
    autoCollected: UPLOAD_AUTO,
  },
  {
    canonical: 'input-excel',
    prefix: 'InputExcel',
    properties: EXCEL_PROPERTIES,
    auto: 37,
    custom: 9,
    events: ['change', ...HOST],
    actions: ['clear', 'reset', 'setValue'],
    nonProperty: ns.INPUT_EXCEL_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'accept',
      'fileField',
    ],
    autoCollected: UPLOAD_AUTO,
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

describe('B-Upload canonical contracts, panels and cleanup', () => {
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
      for (const prop of props) {
        const formItemOwned = FORM_ITEM_NAMES.includes(prop.name)
        expect(prop.labelKey, prop.name).toBe(
          formItemOwned ? `FormItem.property.${prop.name}` : `${unit.prefix}.property.${prop.name}`,
        )
      }

      const booleanDefaults = props.filter((prop) => prop.defaultValue === true).map((prop) => prop.name)
      if (unit.canonical === 'input-excel') {
        expect(booleanDefaults).toEqual(['includeEmpty', 'plainText', 'imageDataURI'])
      } else if (unit.canonical === 'input-file') {
        expect(booleanDefaults).toEqual(['autoUpload', 'initAutoFill', 'joinValues'])
      } else {
        expect(booleanDefaults).toEqual(['autoUpload', 'initAutoFill', 'joinValues', 'dropCrop', 'reCropable'])
      }
      const typeMap = Object.fromEntries(props.map((prop) => [prop.name, prop.valueType]))
      expect(typeMap).toMatchObject({
        maxLength: 'number',
        multiple: 'boolean',
      })
      if (unit.canonical === 'input-excel') {
        expect(typeMap).toMatchObject({ parseMode: 'string', parseImage: 'boolean' })
        expect(props.find((prop) => prop.name === 'parseMode')?.options?.map((option) => option.value)).toEqual([
          'object',
          'array',
        ])
      }
      if (unit.canonical === 'input-image') {
        expect(props.find((prop) => prop.name === 'crop')?.accepts).toEqual(['boolean'])
        expect(props.find((prop) => prop.name === 'limit')?.valueType).toBe('object')
        expect(props.find((prop) => prop.name === 'uploadBtnText')?.valueType).toBe('schema')
      }
      if (unit.canonical !== 'input-excel') {
        expect(typeMap).toMatchObject({ receiver: 'object' })
        expect(props.find((prop) => prop.name === 'useChunk')?.accepts).toEqual([true, false])
        expect(props.find((prop) => prop.name === 'receiver')?.accepts).toEqual(['string'])
      }

      expect(lookup.contract.events?.map((event) => event.eventName)).toEqual(unit.events)
      for (const event of lookup.contract.events || []) {
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        if (HOST.includes(event.eventName)) {
          expect(schema.properties?.context?.properties?.nativeEvent, event.eventName).toBeTruthy()
        } else {
          expect(schema.properties?.data, `${event.eventName} data`).toBeTruthy()
          expect(schema.properties?.data?.properties?.value, `${event.eventName} value`).toBeTruthy()
        }
      }
      if (unit.canonical !== 'input-excel') {
        const successFields = (
          lookup.contract.events?.find((event) => event.eventName === 'success')?.dataSchema?.[0] as {
            properties: { data: { properties: Record<string, any> } }
          }
        ).properties.data.properties
        expect(Object.keys(successFields)).toEqual(['value', 'item', 'result', 'path', 'file'])
        const failFields = (
          lookup.contract.events?.find((event) => event.eventName === 'fail')?.dataSchema?.[0] as {
            properties: { data: { properties: Record<string, any> } }
          }
        ).properties.data.properties
        expect(Object.keys(failFields)).toEqual(['value', 'item', 'error', 'path', 'file'])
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
      expect(Object.keys(zh).length).toBeGreaterThan(80)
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
      if (unit.canonical === 'input-excel') {
        expect(zh['InputExcel.runtime.placeholder']).toBeTruthy()
        expect(en['InputExcel.runtime.placeholder']).toBeTruthy()
      } else {
        expect(zh[`${unit.prefix}.runtime.upload`]).toBeTruthy()
        expect(en[`${unit.prefix}.runtime.upload`]).toBeTruthy()
        expect(zh['Upload.runtime.uploadFailed']).toBeTruthy()
        expect(en['Upload.runtime.uploadFailed']).toBeTruthy()
      }
    })

    it(`${unit.canonical}: panel is contract-driven, unique, diagnostic free and legacy events are contract-owned`, () => {
      expect(hasDedicatedPanel(unit.canonical)).toBe(true)
      const raw = allNodes(rawTabs(unit.canonical))
      const rawRefs = raw.filter((node) => node.type === 'contract-property').map((node) => String(node.name))
      const expectedRefs = unit.properties.filter((name) => !unit.autoCollected.includes(name))
      expect(new Set(rawRefs)).toEqual(new Set(expectedRefs))
      expect(rawRefs.length).toBe(expectedRefs.length)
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
      if (unit.canonical !== 'input-excel') {
        expect(raw.some((node) => node.name === 'useChunk' && typeof node.pipeOut === 'function')).toBe(true)
        expect(raw.some((node) => node.name === 'receiver' && node.customField?.type === 'api-config-control')).toBe(true)
      } else {
        expect(raw.some((node) => node.name === 'placeholder' && node.type === 'contract-property')).toBe(true)
      }
      if (unit.canonical === 'input-image') {
        for (const name of ['crop', 'limit', 'uploadBtnText']) {
          expect(raw.some((node) => node.name === name && node.customField?.type === 'json'), name).toBe(true)
        }
      }

      const body = composedBody(unit.canonical)
      const nodes = allNodes(body)
      for (const name of unit.properties) expect(countContractField(nodes, name), name).toBe(1)
      expect(nodes.some((node) => node.type === 'contract-property')).toBe(false)
      expect(nodes.some((node) => node.type === 'contract-style')).toBe(false)
      const tabs = body.find((node) => node.type === 'tabs')!.tabs as SchemaObject[]
      expect(tabs.map((tab) => tab.title)).toEqual(['属性', '外观', '事件'])
      const appearance = allNodes(tabs.find((tab) => tab.title === '外观')!.body)
      expect(appearance.some((node) => node.type === 'theme-base-fields')).toBe(false)
      expect(appearance.some((node) => String(node.name || '').startsWith('themeCss'))).toBe(false)
      expect(
        appearance.some(
          (node) => node.type === 'css-code-editor' && String(node.name || '').startsWith('wrapperCustomStyle'),
        ),
      ).toBe(false)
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
      expect(fieldKeys).toEqual(expect.arrayContaining(['name', 'label', ...unit.properties.slice(-1)]))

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
        { name: 'hostUploadOnly', labelKey: 'Host.uploadProp', valueType: 'string', edit: 'auto' },
      ] as const
      const hostEvents = [{ eventName: 'hostUploadEvt', eventLabel: 'Host upload event' }]
      const hostStyles = [{ className: 'hostUploadStyle', labelKey: 'Host upload style' }]
      expect(resolveEditorProperties({ type: unit.canonical, getHostProperties: () => [] })).toMatchObject({
        source: 'host',
        properties: [],
      })
      expect(
        resolveEditorProperties({ type: unit.canonical, getHostProperties: () => hostProps }).properties.map(
          (prop) => prop.name,
        ),
      ).toEqual(['hostUploadOnly'])
      expect(
        resolveEditorEvents({ type: unit.canonical, getHostEvents: () => [], includeGeneric: true }),
      ).toMatchObject({ source: 'host', events: [] })
      expect(
        resolveEditorEvents({ type: unit.canonical, getHostEvents: () => hostEvents, includeGeneric: true }).events?.map(
          (event) => event.eventName,
        ),
      ).toEqual(['hostUploadEvt'])
      expect(resolveEditorStyles({ type: unit.canonical, getHostStyles: () => [] })).toMatchObject({
        source: 'host',
        styles: [],
      })
      expect(
        resolveEditorStyles({ type: unit.canonical, getHostStyles: () => hostStyles }).styles.map(
          (style) => style.className,
        ),
      ).toEqual(['hostUploadStyle'])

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
      expect(manager.getPluginProperties(unit.canonical)?.map((prop) => prop.name)).toEqual(['hostUploadOnly'])
      expect(manager.getPluginEvents(unit.canonical)?.map((event) => event.eventName)).toEqual(['hostUploadEvt'])
      expect(manager.getPluginStyles(unit.canonical)?.map((style) => style.className)).toEqual(['hostUploadStyle'])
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
