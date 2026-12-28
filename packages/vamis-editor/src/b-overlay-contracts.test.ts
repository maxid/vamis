// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import type { SchemaObject } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import {
  buildPanelBody,
  hasDedicatedPanel,
  legacyFieldsForPanel,
} from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { eventsForType, resolveEditorEvents } from './event-actions'
import './builtins'

const HOST = ['click', 'mouseenter', 'mouseleave']
const EVENTS = [...HOST, 'confirm', 'cancel']
const ACTIONS = ['confirm', 'cancel', 'setValue']
const DIALOG_STYLES = [
  'dialogClassName',
  'dialogMaskClassName',
  'dialogHeaderClassName',
  'dialogTitleClassName',
  'dialogBodyClassName',
  'dialogFooterClassName',
]
const DRAWER_STYLES = [
  'drawerClassName',
  'drawerMaskClassName',
  'drawerHeaderClassName',
  'drawerTitleClassName',
  'drawerBodyClassName',
  'drawerFooterClassName',
]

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

function tabNodes(type: string, tabId: 'properties' | 'appearance', composed: boolean): SchemaObject[] {
  const body = buildPanelBody(type, {
    composeContractProperties: composed,
    composeContractStyles: composed,
    schema: { type, id: `${type}-style-1` },
  })!
  const tabs = body.find((node) => node.type === 'tabs')?.tabs as SchemaObject[] | undefined
  const tab = tabs?.find((item) => item.__editorId === tabId)
  return collectNodes(tab?.body)
}

interface UnitSpec {
  type: 'dialog' | 'drawer'
  prefix: 'Dialog' | 'Drawer'
  canonical: 'dialog' | 'drawer'
  properties: number
  auto: number
  custom: number
  propertyNames: string[]
  styles: string[]
  nonProperty: Record<string, { owner?: string; reason?: string }>
}

const UNITS: readonly UnitSpec[] = [
  {
    type: 'dialog',
    prefix: 'Dialog',
    canonical: 'dialog',
    properties: 19,
    auto: 13,
    custom: 6,
    propertyNames: [
      'title', 'body', 'size', 'width', 'height', 'confirm', 'actions',
      'showCloseButton', 'closeOnEsc', 'closeOnOutside', 'showErrorMsg', 'showLoading',
      'disabled', 'draggable', 'headerClassName', 'bodyClassName', 'footerClassName', 'data', 'name',
    ],
    styles: DIALOG_STYLES,
    nonProperty: ns.DIALOG_NON_PROPERTY_FIELDS,
  },
  {
    type: 'drawer',
    prefix: 'Drawer',
    canonical: 'drawer',
    properties: 17,
    auto: 11,
    custom: 6,
    propertyNames: [
      'title', 'body', 'position', 'size', 'width', 'height', 'confirm', 'actions',
      'overlay', 'showCloseButton', 'closeOnEsc', 'closeOnOutside',
      'headerClassName', 'bodyClassName', 'footerClassName', 'data', 'name',
    ],
    styles: DRAWER_STYLES,
    nonProperty: ns.DRAWER_NON_PROPERTY_FIELDS,
  },
]

describe('B-Overlay dialog/drawer contracts, panels and Manager paths', () => {
  it('registers two canonical contracts with exact properties, events, actions and six real style regions', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status, unit.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(unit.canonical)
      expect(lookup.contract.protocol).toBe(1)
      expect(lookup.contract.type).toBe(unit.canonical)
      const props = lookup.contract.properties || []
      expect(props.map((prop) => prop.name), unit.type).toEqual(unit.propertyNames)
      expect(props.filter((prop) => prop.edit === 'auto')).toHaveLength(unit.auto)
      expect(props.filter((prop) => prop.edit === 'custom')).toHaveLength(unit.custom)
      expect(props.some((prop) => prop.edit === 'readonly')).toBe(false)
      for (const prop of props) {
        expect(prop.labelKey, `${unit.type}.${prop.name}`).toBe(`${unit.prefix}.property.${prop.name}`)
      }
      const dialogSize = props.find((prop) => prop.name === 'size')
      const sizeValues = (dialogSize?.options || []).map((option) => option.value)
      expect(sizeValues, unit.type).toEqual(
        unit.type === 'dialog'
          ? ['xs', 'sm', 'md', 'lg', 'xl', 'full', 'custom']
          : ['xs', 'sm', 'md', 'lg', 'xl'],
      )
      if (unit.type === 'drawer') {
        expect(props.find((prop) => prop.name === 'position')?.options?.map((option) => option.value)).toEqual([
          'left', 'right', 'top', 'bottom',
        ])
      }
      expect((lookup.contract.events || []).map((event) => event.eventName), unit.type).toEqual(EVENTS)
      for (const event of lookup.contract.events || []) {
        expect(event.eventLabel, `${unit.type}.${event.eventName}`).toBe(`${unit.prefix}.event.${event.eventName}`)
        if (event.eventName === 'confirm' || event.eventName === 'cancel') {
          const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
          expect(schema.properties?.data).toBeTruthy()
          expect(event.description).toBe(`${unit.prefix}.event.${event.eventName}.description`)
        } else {
          const schema = event.dataSchema?.[0] as { properties?: Record<string, any> }
          expect(schema.properties?.context?.properties?.nativeEvent).toBeTruthy()
        }
      }
      expect((lookup.contract.actions || []).map((action) => action.actionType), unit.type).toEqual(ACTIONS)
      for (const action of lookup.contract.actions || []) {
        expect(action.actionLabel).toBe(`${unit.prefix}.action.${action.actionType}`)
        expect(action.description).toBe(`${unit.prefix}.action.${action.actionType}.description`)
      }
      const styles = lookup.contract.styles || []
      expect(styles.map((style) => style.className), unit.type).toEqual(unit.styles)
      for (const [index, style] of styles.entries()) {
        expect(style.labelKey).toBe(`${unit.prefix}.style.${style.className}`)
        expect(style.states).toEqual(['default'])
        expect(style.capabilities?.length || 0).toBeGreaterThan(0)
        if (index === 0) {
          expect(style.selectors).toEqual([
            { labelKey: `${unit.prefix}.style.selector.root`, selector: 'root', isRoot: true },
          ])
        } else {
          expect(style.selectors).toBeUndefined()
        }
      }
      const names = props.map((prop) => prop.name)
      for (const [key, meta] of Object.entries(unit.nonProperty)) {
        expect(names, `${unit.type} non-property ${key}`).not.toContain(key)
        expect(meta.owner, `${unit.type}.${key}.owner`).toBeTruthy()
        expect(meta.reason, `${unit.type}.${key}.reason`).toBeTruthy()
      }
      for (const shared of [
        'type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'visible', 'visibleOn',
      ]) {
        expect(Object.keys(unit.nonProperty), `${unit.type} owner ${shared}`).toContain(shared)
      }
    }
  })

  it('keeps both types as dedicated contract panels with contract-only events and styles', () => {
    for (const unit of UNITS) {
      expect(hasDedicatedPanel(unit.type), unit.type).toBe(true)
      const rawProps = tabNodes(unit.type, 'properties', false)
      const rawNames = rawProps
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
      expect(new Set(rawNames), `${unit.type} raw property fields`).toEqual(new Set(['visible', 'visibleOn']))

      const resolvedProps = tabNodes(unit.type, 'properties', true)
      const fieldCounts = new Map<string, number>()
      for (const node of resolvedProps) {
        const field = node.__editorContractField
        if (typeof field === 'string' && field) fieldCounts.set(field, (fieldCounts.get(field) || 0) + 1)
      }
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status !== 'found') throw new Error(unit.type)
      for (const prop of lookup.contract.properties || []) {
        expect(fieldCounts.get(prop.name), `${unit.type}.${prop.name}`).toBe(1)
      }
      expect(fieldCounts.size).toBe(unit.properties)

      const manager = new EditorManager({ autoFocus: true }, { type: unit.type })
      expect(manager.getPluginProperties(unit.type)?.map((prop) => prop.name)).toEqual(unit.propertyNames)
      expect(manager.getPluginEvents(unit.type)?.map((event) => event.eventName), `${unit.type} events`).toEqual(EVENTS)
      expect(manager.getPluginStyles(unit.type)?.map((style) => style.className), `${unit.type} styles`).toEqual(
        unit.styles,
      )
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: true }).source).toBe('contract')
      expect(resolveEditorEvents({ type: unit.type, includeGeneric: false }).source).toBe('contract')
      expect(eventsForType(unit.type).map((event) => event.name)).toEqual(EVENTS)
      const legacy = legacyFieldsForPanel(unit.type) || []
      expect(new Set(legacy.map((field) => field.key)).size).toBe(legacy.length)
      expect(new Set((typeProps[unit.type] || []).map((field) => field.key)).size).toBe(
        (typeProps[unit.type] || []).length,
      )
      expect(new Set((fieldsForType(unit.type) || []).map((field) => field.key)).size).toBe(
        (fieldsForType(unit.type) || []).length,
      )

      const rawAppearance = tabNodes(unit.type, 'appearance', false)
      expect(rawAppearance.filter((node) => node.type === 'contract-style')).toHaveLength(0)
      expect(rawAppearance.filter((node) => node.type === 'theme-base-fields')).toHaveLength(0)
      expect(rawAppearance.some((node) => typeof node.name === 'string' && node.name.startsWith('themeCss.'))).toBe(false)
      expect(rawAppearance.some((node) => typeof node.name === 'string' && node.name.startsWith('wrapperCustomStyle'))).toBe(false)

      const resolvedAppearance = tabNodes(unit.type, 'appearance', true)
      const themeBase = resolvedAppearance.filter((node) => node.type === 'theme-base-fields')
      expect(themeBase.map((node) => node.classname), `${unit.type} theme regions`).toEqual(unit.styles)
      for (const style of unit.styles) {
        expect(
          resolvedAppearance.filter((node) => node.__editorId === `contract-style:base:${style}`),
          `${unit.type}.${style} base group`,
        ).toHaveLength(1)
      }
      expect(
        resolvedAppearance.filter((node) => node.__editorId?.startsWith('contract-style:css:')),
        `${unit.type} css groups`,
      ).toHaveLength(1)
      const wrapperFields = resolvedAppearance.filter(
        (node) => typeof node.name === 'string' && node.name.startsWith('wrapperCustomStyle'),
      )
      expect(wrapperFields.map((node) => node.name), `${unit.type} wrapper fields`).toEqual(['wrapperCustomStyle[root]'])
      expect(wrapperFields[0].selector).toBe('root')
    }
  })
})
