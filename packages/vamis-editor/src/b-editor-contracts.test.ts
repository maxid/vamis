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

function without(...names: string[]): string[] {
  const excluded = new Set(names)
  return FORM_ITEM_NAMES.filter((name) => !excluded.has(name))
}

const BASIC_REFS_WITH_PLACEHOLDER = ['name', 'label', 'labelRemark', 'remark', 'placeholder', 'description']
const BASIC_REFS_NO_PLACEHOLDER = ['name', 'label', 'labelRemark', 'remark', 'description']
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

interface UnitSpec {
  type: string
  canonical: string
  prefix: string
  properties: string[]
  auto: number
  custom: number
  events: string[]
  refs: string[]
  nonProperty: Record<string, { owner?: string; reason?: string }>
  requiredNonProperty: string[]
}

const UNITS: readonly UnitSpec[] = [
  {
    type: 'editor',
    canonical: 'editor',
    prefix: 'Editor',
    properties: [
      ...without('size'),
      'language',
      'size',
      'options',
      'editorTheme',
      'allowFullscreen',
      'hideButtons',
      'intellisense',
      'editorDidMount',
      'value',
      'resetValue',
    ],
    auto: 33,
    custom: 12,
    events: ['change', 'focus', 'blur', ...HOST],
    refs: [
      ...BASIC_REFS_WITH_PLACEHOLDER,
      'language',
      'value',
      'editorTheme',
      'size',
      'allowFullscreen',
      'hideButtons',
      'intellisense',
      'editorDidMount',
      'resetValue',
      'options',
      ...STATE_REFS,
      ...VALIDATION_REFS,
    ],
    nonProperty: ns.EDITOR_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'readOnly',
      'theme',
    ],
  },
  {
    type: 'diff-editor',
    canonical: 'diff-editor',
    prefix: 'DiffEditor',
    properties: [
      ...without('size', 'placeholder'),
      'diffValue',
      'language',
      'options',
      'editorTheme',
      'size',
      'value',
      'resetValue',
    ],
    auto: 31,
    custom: 10,
    events: ['change', 'focus', 'blur', ...HOST],
    refs: [
      ...BASIC_REFS_NO_PLACEHOLDER,
      'diffValue',
      'language',
      'value',
      'editorTheme',
      'size',
      'resetValue',
      'options',
      ...STATE_REFS,
      ...VALIDATION_REFS,
    ],
    nonProperty: ns.DIFF_EDITOR_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'placeholder',
      'editorDidMount',
      'intellisense',
      'allowFullscreen',
      'hideButtons',
      'readOnly',
      'theme',
    ],
  },
  {
    type: 'input-rich-text',
    canonical: 'input-rich-text',
    prefix: 'InputRichText',
    properties: [
      ...FORM_ITEM_NAMES,
      'value',
      'vendor',
      'receiver',
      'videoReceiver',
      'fileReceiver',
      'fileField',
      'borderMode',
      'options',
      'buttons',
      'readOnly',
    ],
    auto: 32,
    custom: 14,
    events: ['change', ...HOST],
    refs: [
      ...BASIC_REFS_WITH_PLACEHOLDER,
      'value',
      'readOnly',
      'vendor',
      'borderMode',
      'fileField',
      'options',
      'buttons',
      'receiver',
      'videoReceiver',
      'fileReceiver',
      ...STATE_REFS,
      ...VALIDATION_REFS,
    ],
    nonProperty: ns.INPUT_RICH_TEXT_NON_PROPERTY_FIELDS,
    requiredNonProperty: [
      'type',
      'id',
      'className',
      'style',
      'themeCss',
      'wrapperCustomStyle',
      'onEvent',
      'saveAsUbb',
    ],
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

function rawNodes(type: string): SchemaObject[] {
  return allNodes(buildPanelBody(type, { composeContractProperties: false, composeContractStyles: false })!)
}

function composedNodes(type: string): SchemaObject[] {
  return allNodes(buildPanelBody(type, { schema: { type } })!)
}

function countContractField(nodes: SchemaObject[], name: string): number {
  return nodes.filter((node) => node.__editorContractField === name).length
}

describe('B-Editor contracts, panels and event resolution', () => {
  it('registers the three canonical contracts with exact properties, events and explicit empty styles', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status, unit.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(unit.canonical)
      expect(lookup.contract.protocol).toBe(1)
      expect(lookup.contract.type).toBe(unit.canonical)
      const props = lookup.contract.properties || []
      expect(props.map((prop) => prop.name), unit.type).toEqual(unit.properties)
      expect(new Set(props.map((prop) => prop.name)).size, unit.type).toBe(props.length)
      expect(props.filter((prop) => prop.edit === 'auto'), unit.type).toHaveLength(unit.auto)
      expect(props.filter((prop) => prop.edit === 'custom'), unit.type).toHaveLength(unit.custom)
      expect(props.filter((prop) => prop.edit === 'readonly'), unit.type).toHaveLength(0)
      for (const prop of props) {
        if (prop.labelKey.startsWith('FormItem.')) {
          expect(prop.labelKey, `${unit.type}.${prop.name}`).toBe(`FormItem.property.${prop.name}`)
        } else {
          expect(prop.labelKey, `${unit.type}.${prop.name}`).toBe(`${unit.prefix}.property.${prop.name}`)
        }
      }

      const names = new Set(props.map((prop) => prop.name))
      for (const [key, meta] of Object.entries(unit.nonProperty)) {
        expect(names.has(key), `${unit.type} non-property overlaps ${key}`).toBe(false)
        expect(meta.owner, `${unit.type}.${key}.owner`).toBeTruthy()
        expect(meta.reason, `${unit.type}.${key}.reason`).toBeTruthy()
      }
      for (const required of unit.requiredNonProperty) {
        expect(Object.prototype.hasOwnProperty.call(unit.nonProperty, required), `${unit.type}.${required}`).toBe(true)
      }

      expect(lookup.contract.events?.map((event) => event.eventName), unit.type).toEqual(unit.events)
      for (const event of lookup.contract.events || []) {
        const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
        if (HOST.includes(event.eventName)) {
          expect(schema.properties?.context?.properties?.nativeEvent, `${unit.type}.${event.eventName}`).toBeTruthy()
          expect(schema.properties?.data, `${unit.type}.${event.eventName} host data`).toBeUndefined()
        } else {
          expect(schema.properties?.data?.properties?.value, `${unit.type}.${event.eventName}.value`).toBeTruthy()
          expect(schema.properties?.context, `${unit.type}.${event.eventName}.context`).toBeUndefined()
          expect(event.description, `${unit.type}.${event.eventName}.description`).toBeTruthy()
        }
      }
      expect(lookup.contract.styles || [], unit.type).toEqual([])
      expect(lookup.contract.actions, unit.type).toBeUndefined()
    }

    const editor = ns.getComponentContract('editor')
    if (editor.status === 'found') {
      const props = editor.contract.properties || []
      expect(props.find((prop) => prop.name === 'size')?.options?.map((option) => option.value)).toEqual([
        'sm',
        'md',
        'lg',
        'xl',
        'xxl',
        'full',
      ])
      expect(props.find((prop) => prop.name === 'editorTheme')?.options?.map((option) => option.value)).toEqual([
        'vs',
        'vs-dark',
        'hc-black',
      ])
      expect(props.find((prop) => prop.name === 'intellisense')).toMatchObject({
        valueType: 'boolean',
        accepts: ['schema'],
        edit: 'custom',
      })
      expect(props.find((prop) => prop.name === 'options')).toMatchObject({ valueType: 'object', edit: 'custom' })
      expect(props.find((prop) => prop.name === 'editorDidMount')).toMatchObject({ edit: 'custom' })
    }

    const diff = ns.getComponentContract('diff-editor')
    if (diff.status === 'found') {
      const props = diff.contract.properties || []
      expect(props.some((prop) => prop.name === 'placeholder')).toBe(false)
      expect(props.some((prop) => prop.name === 'editorDidMount')).toBe(false)
      expect(props.find((prop) => prop.name === 'options')).toMatchObject({ valueType: 'object', edit: 'custom' })
    }

    const rich = ns.getComponentContract('input-rich-text')
    if (rich.status === 'found') {
      const props = rich.contract.properties || []
      for (const supported of ['vendor', 'options', 'receiver', 'videoReceiver', 'fileReceiver', 'fileField', 'buttons', 'borderMode', 'readOnly']) {
        expect(props.some((prop) => prop.name === supported), supported).toBe(true)
      }
      expect(props.some((prop) => prop.name === 'saveAsUbb')).toBe(false)
    }
  })

  it('validates raw zh-CN / en-US packs for all three contracts', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') continue
      const localeLookup = ns.getComponentContractLocales(unit.type)
      expect(localeLookup.status).toBe('found')
      if (localeLookup.status !== 'found') continue
      expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales), unit.type).toEqual([])
      const zh = Object.keys(localeLookup.locales['zh-CN'])
      const en = Object.keys(localeLookup.locales['en-US'])
      expect(zh, unit.type).toEqual(en)
      expect(zh.length, unit.type).toBeGreaterThan(60)
    }
    const editor = ns.getComponentContractLocales('editor')
    if (editor.status === 'found') {
      expect(editor.locales['zh-CN']['Editor.property.language']).toBe('高亮语言')
      expect(editor.locales['en-US']['Editor.property.language']).toBe('Language')
      expect(editor.locales['zh-CN']['Editor.runtime.fullscreen']).toBe('全屏')
      expect(editor.locales['en-US']['Editor.runtime.fullscreen']).toBe('Fullscreen')
      expect(editor.locales['zh-CN']['Editor.event.change']).toBe('值变化')
      expect(editor.locales['en-US']['Editor.event.change']).toBe('Value change')
      expect(editor.locales['zh-CN']['Editor.property.size.option.full']).toBe('占满父容器')
      expect(editor.locales['en-US']['Editor.property.size.option.full']).toBe('Fill parent')
    }
    const diff = ns.getComponentContractLocales('diff-editor')
    if (diff.status === 'found') {
      expect(diff.locales['zh-CN']['DiffEditor.property.diffValue']).toBe('左侧原值')
      expect(diff.locales['en-US']['DiffEditor.property.diffValue']).toBe('Original value')
      expect(diff.locales['zh-CN']['DiffEditor.event.change']).toBe('值变化')
      expect(diff.locales['en-US']['DiffEditor.event.change']).toBe('Value change')
    }
    const rich = ns.getComponentContractLocales('input-rich-text')
    if (rich.status === 'found') {
      expect(rich.locales['zh-CN']['InputRichText.property.value']).toBe('富文本内容')
      expect(rich.locales['en-US']['InputRichText.property.value']).toBe('Rich text content')
      expect(rich.locales['zh-CN']['InputRichText.property.vendor']).toBe('编辑器类型')
      expect(rich.locales['en-US']['InputRichText.property.vendor']).toBe('Editor type')
      expect(rich.locales['zh-CN']['InputRichText.event.change']).toBe('值变化')
      expect(rich.locales['en-US']['InputRichText.event.change']).toBe('Value change')
      expect(rich.locales['zh-CN']['InputRichText.runtime.loadFailed']).toBe('富文本编辑器加载失败')
      expect(rich.locales['en-US']['InputRichText.runtime.loadFailed']).toBe('Failed to load rich text editor')
    }
  })

  it('uses dedicated contract-reference panels with unique composed fields and zero diagnostics', () => {
    for (const unit of UNITS) {
      expect(hasDedicatedPanel(unit.type), unit.type).toBe(true)
      const raw = rawNodes(unit.type)
      const rawRefs = raw.filter((node) => node.type === 'contract-property').map((node) => String(node.name))
      expect(new Set(rawRefs), unit.type).toEqual(new Set(unit.refs))
      expect(rawRefs.length, unit.type).toBe(unit.refs.length)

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
      expect(handWrittenContractNames, unit.type).toEqual([])
      expect(
        raw.some((node) => {
          const name = String(node.name || '')
          return name.startsWith('themeCss') || name.startsWith('wrapperCustomStyle')
        }),
        unit.type,
      ).toBe(false)
      expect(raw.some((node) => node.type === 'event-editor' && node.name === 'onEvent')).toBe(true)

      if (unit.type === 'editor') {
        expect(
          raw.some(
            (node) => node.type === 'contract-property' && node.name === 'options' && node.customField?.type === 'json',
          ),
        ).toBe(true)
        expect(
          raw.some(
            (node) =>
              node.type === 'contract-property' &&
              node.name === 'intellisense' &&
              node.customField?.type === 'input-text',
          ),
        ).toBe(true)
      }
      if (unit.type === 'diff-editor') {
        expect(
          raw.some(
            (node) => node.type === 'contract-property' && node.name === 'options' && node.customField?.type === 'json',
          ),
        ).toBe(true)
      }

      const nodes = composedNodes(unit.type)
      for (const name of unit.properties) {
        expect(countContractField(nodes, name), `${unit.type}.${name}`).toBe(1)
      }
      expect(nodes.some((node) => node.type === 'contract-property'), unit.type).toBe(false)
      expect(nodes.some((node) => node.type === 'contract-style'), unit.type).toBe(false)
      expect(nodes.some((node) => node.type === 'theme-base-fields'), unit.type).toBe(false)
      expect(
        nodes.some((node) => {
          const name = String(node.name || '')
          return name.startsWith('themeCss') || name.startsWith('wrapperCustomStyle')
        }),
        unit.type,
      ).toBe(false)
      if (unit.type === 'editor') {
        expect(nodes.find((node) => node.__editorContractField === 'options')?.type).toBe('json')
        expect(nodes.find((node) => node.__editorContractField === 'intellisense')?.type).toBe('input-text')
        expect(typeof nodes.find((node) => node.__editorContractField === 'intellisense')?.pipeIn).toBe('function')
        expect(nodes.find((node) => node.__editorContractField === 'editorDidMount')?.type).toBe(
          'contract-property-readonly',
        )
      }
      if (unit.type === 'diff-editor') {
        expect(nodes.find((node) => node.__editorContractField === 'options')?.type).toBe('json')
      }

      const manager = new EditorManager({ autoFocus: true }, { type: unit.type })
      manager.buildPanels()
      expect(manager.getPluginProperties(unit.type)?.map((prop) => prop.name), unit.type).toEqual(unit.properties)
      expect(manager.getPluginEvents(unit.type)?.map((event) => event.eventName), unit.type).toEqual(unit.events)
      expect(manager.getPluginStyles(unit.type), unit.type).toEqual([])
      expect(manager.getPropertyContractDiagnostics(), unit.type).toEqual([])
      expect(manager.getStyleContractDiagnostics(), unit.type).toEqual([])
      expect(manager.getEventContractDiagnostics(), unit.type).toEqual([])

      const legacyKeys = (legacyFieldsForPanel(unit.type) || []).map((item) => item.key)
      expect(new Set(legacyKeys).size, unit.type).toBe(legacyKeys.length)
      const typeKeys = (typeProps[unit.type] || []).map((item) => item.key)
      expect(new Set(typeKeys).size, unit.type).toBe(typeKeys.length)
      const fieldKeys = fieldsForType(unit.type).map((item) => item.key)
      expect(new Set(fieldKeys).size, unit.type).toBe(fieldKeys.length)
      expect(fieldKeys, unit.type).toContain('value')
    }
  })

  it('resolves contract events for all three canonical types while preserving unrelated fallbacks', () => {
    for (const unit of UNITS) {
      expect(unit.type in BUILTIN_PLUGIN_EVENTS, unit.type).toBe(false)
      const resolved = resolveEditorEvents({ type: unit.type, includeGeneric: true })
      expect(resolved.source, unit.type).toBe('contract')
      expect(resolved.events?.map((event) => event.eventName), unit.type).toEqual(unit.events)
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: false }).source, unit.type).toBe('contract')
      expect(eventsForType(unit.type).map((item) => item.name), unit.type).toEqual(unit.events)
      expect(new Set(eventsForType(unit.type).map((item) => item.name)).size, unit.type).toBe(unit.events.length)
      const manager = new EditorManager({ autoFocus: true }, { type: unit.type })
      expect(manager.getPluginEvents(unit.type)?.map((event) => event.eventName), unit.type).toEqual(unit.events)
      const plugin = manager.plugins.find(
        (item) => item.rendererName === unit.type && item.events !== undefined,
      )
      expect(plugin, unit.type).toBeUndefined()
    }

    const en = makeTranslator('en-US')
    expect(eventsForType('editor', en).slice(0, 3).map((item) => item.label)).toEqual([
      'Value change',
      'Focus',
      'Blur',
    ])
    expect(eventsForType('diff-editor', en).slice(0, 3).map((item) => item.label)).toEqual([
      'Value change',
      'Focus',
      'Blur',
    ])
    expect(eventsForType('input-rich-text', en).map((item) => item.label)).toEqual([
      'Value change',
      'Click',
      'Mouse enter',
      'Mouse leave',
    ])

    // Editor language aliases stay registry aliases (same contract properties resolve), events keep generic fallback.
    expect(ns.getComponentContract('json-editor')).toMatchObject({ status: 'found', canonicalType: 'editor' })
    const aliasEvents = resolveEditorEvents({ type: 'json-editor', includeGeneric: true })
    expect(aliasEvents.source).toBe('generic')
    expect(aliasEvents.events?.map((event) => event.eventName)).toEqual(HOST)
    expect(hasDedicatedPanel('json-editor')).toBe(false)

    // Existing fallbacks are untouched.
    expect(resolveEditorEvents({ type: 'submit', includeGeneric: false }).source).toBe('legacy')
    expect(eventsForType('submit').length).toBeGreaterThan(0)
    expect(ns.getComponentContract('crud2').status).toBe('absent')
    expect(resolveEditorEvents({ type: 'crud2', includeGeneric: true }).source).toBe('generic')
    expect(buildPanelBody('cascader-select')).toBeUndefined()
  })
})
