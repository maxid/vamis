// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import * as ns from '@maxid-open/vamis/contracts'
import { registerRenderer, type SchemaObject } from '@maxid-open/vamis-core'
import { buildPanelBody, hasDedicatedPanel, legacyFieldsForPanel } from './panel-metadata'
import { EditorManager } from './manager'
import { fieldsForType, typeProps } from './panels'
import { resolveEditorEvents } from './event-actions'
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

const bag = ns as unknown as Record<string, any>

const OWN_NAMES = [
  'value',
  'format',
  'valueFormat',
  'inputFormat',
  'displayFormat',
  'timeFormat',
  'timeConstraints',
  'viewMode',
  'minDate',
  'maxDate',
  'minDuration',
  'maxDuration',
  'shortcuts',
  'ranges',
  'transform',
  'disabledDate',
  'startPlaceholder',
  'endPlaceholder',
  'extraName',
  'joinValues',
  'delimiter',
  'utc',
  'clearable',
  'closeOnSelect',
  'embed',
  'animation',
  'readOnly',
  'inputForbid',
  'popOverContainerSelector',
  'mobileUI',
  'resetValue',
]

interface UnitSpec {
  type: string
  prefix: string
  contract: string
  properties: string
  styles: string
  events: string
  nonProperty: string
  locales: string
}

const UNITS: readonly UnitSpec[] = [
  {
    type: 'input-date-range',
    prefix: 'InputDateRange',
    contract: 'INPUT_DATE_RANGE_CONTRACT',
    properties: 'INPUT_DATE_RANGE_PROPERTIES',
    styles: 'INPUT_DATE_RANGE_STYLES',
    events: 'INPUT_DATE_RANGE_EVENTS',
    nonProperty: 'INPUT_DATE_RANGE_NON_PROPERTY_FIELDS',
    locales: 'INPUT_DATE_RANGE_LOCALES',
  },
  {
    type: 'input-month-range',
    prefix: 'InputMonthRange',
    contract: 'INPUT_MONTH_RANGE_CONTRACT',
    properties: 'INPUT_MONTH_RANGE_PROPERTIES',
    styles: 'INPUT_MONTH_RANGE_STYLES',
    events: 'INPUT_MONTH_RANGE_EVENTS',
    nonProperty: 'INPUT_MONTH_RANGE_NON_PROPERTY_FIELDS',
    locales: 'INPUT_MONTH_RANGE_LOCALES',
  },
  {
    type: 'input-quarter-range',
    prefix: 'InputQuarterRange',
    contract: 'INPUT_QUARTER_RANGE_CONTRACT',
    properties: 'INPUT_QUARTER_RANGE_PROPERTIES',
    styles: 'INPUT_QUARTER_RANGE_STYLES',
    events: 'INPUT_QUARTER_RANGE_EVENTS',
    nonProperty: 'INPUT_QUARTER_RANGE_NON_PROPERTY_FIELDS',
    locales: 'INPUT_QUARTER_RANGE_LOCALES',
  },
  {
    type: 'input-time-range',
    prefix: 'InputTimeRange',
    contract: 'INPUT_TIME_RANGE_CONTRACT',
    properties: 'INPUT_TIME_RANGE_PROPERTIES',
    styles: 'INPUT_TIME_RANGE_STYLES',
    events: 'INPUT_TIME_RANGE_EVENTS',
    nonProperty: 'INPUT_TIME_RANGE_NON_PROPERTY_FIELDS',
    locales: 'INPUT_TIME_RANGE_LOCALES',
  },
  {
    type: 'input-year-range',
    prefix: 'InputYearRange',
    contract: 'INPUT_YEAR_RANGE_CONTRACT',
    properties: 'INPUT_YEAR_RANGE_PROPERTIES',
    styles: 'INPUT_YEAR_RANGE_STYLES',
    events: 'INPUT_YEAR_RANGE_EVENTS',
    nonProperty: 'INPUT_YEAR_RANGE_NON_PROPERTY_FIELDS',
    locales: 'INPUT_YEAR_RANGE_LOCALES',
  },
]

const ALL_TYPES = [
  'input-date-range',
  'input-datetime-range',
  'input-month-range',
  'input-quarter-range',
  'input-time-range',
  'input-year-range',
]

const ALIAS = 'input-datetime-range'
const CANONICAL = 'input-date-range'

describe('B-Date2 range contracts and locales', () => {
  it('registers five canonical contracts with shared range property fragment, 6 events and explicit empty styles', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(unit.type)
      expect(lookup.contract).toBe(bag[unit.contract])

      const loc = ns.getComponentContractLocales(unit.type)
      expect(loc.status).toBe('found')
      if (loc.status !== 'found') continue
      expect(loc.locales).toBe(bag[unit.locales])
      expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
      expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
      for (const key of Object.keys(loc.locales['zh-CN'])) {
        expect(String(loc.locales['zh-CN'][key]).trim(), `${unit.prefix} zh ${key}`).not.toBe('')
        expect(String(loc.locales['en-US'][key]).trim(), `${unit.prefix} en ${key}`).not.toBe('')
      }

      const props = lookup.contract.properties || []
      expect(props).toBe(bag[unit.properties])
      expect(props).toHaveLength(66)
      const byName = Object.fromEntries(props.map((p) => [p.name, p]))
      for (const own of OWN_NAMES) {
        expect(byName[own], `${unit.type}.${own}`).toBeTruthy()
        expect(byName[own].labelKey).toBe(`${unit.prefix}.property.${own}`)
      }
      expect(byName.value.edit).toBe('custom')
      expect(byName.resetValue.edit).toBe('custom')
      expect(byName.timeConstraints.valueType).toBe('object')
      expect(byName.shortcuts.valueType).toBe('array')
      expect(byName.ranges.valueType).toBe('array')
      expect(byName.disabledDate.edit).toBe('custom')
      expect(byName.transform.edit).toBe('custom')
      expect(byName.clearable.defaultValue).toBe(true)
      expect(byName.closeOnSelect.defaultValue).toBe(true)
      expect(byName.joinValues.defaultValue).toBe(true)
      expect(byName.animation.defaultValue).toBe(true)
      expect(byName.borderMode).toBeUndefined()
      expect(byName.viewMode.options?.map((o: any) => o.value)).toEqual(['days', 'months', 'quarters', 'years', 'time'])
      for (const own of ['format', 'valueFormat', 'inputFormat', 'displayFormat', 'timeFormat']) {
        expect(byName[own].edit).toBe('auto')
      }
      for (const own of ['minDuration', 'maxDuration']) {
        expect(byName[own].valueType).toBe('string')
        expect(byName[own].edit).toBe('auto')
      }
      expect(byName.placeholder).toBeUndefined()
      expect(byName.dateFormat).toBeUndefined()

      expect(lookup.contract.styles).toBe(bag[unit.styles])
      expect(lookup.contract.styles).toEqual([])
      expect(lookup.contract.events).toBe(bag[unit.events])
      expect(lookup.contract.events?.map((e) => e.eventName)).toEqual([
        'change',
        'focus',
        'blur',
        'click',
        'mouseenter',
        'mouseleave',
      ])
      for (const event of lookup.contract.events || []) {
        expect(event.eventLabel.startsWith(`${unit.prefix}.event.`)).toBe(true)
        expect(event.description?.startsWith(`${unit.prefix}.event.`)).toBe(true)
      }
      const change = lookup.contract.events!.find((e) => e.eventName === 'change')!
      const changeSchema = change.dataSchema?.[0] as { properties?: Record<string, any> }
      expect(changeSchema.properties?.data?.properties?.value).toBeTruthy()
      expect(changeSchema.properties?.context).toBeUndefined()
      for (const name of ['focus', 'blur', 'click', 'mouseenter', 'mouseleave']) {
        const ev = lookup.contract.events!.find((e) => e.eventName === name)!
        const schema = ev.dataSchema?.[0] as { properties?: Record<string, any> }
        expect(schema.properties?.data?.properties?.value ?? schema.properties?.context, name).toBeTruthy()
        if (name === 'click' || name === 'mouseenter' || name === 'mouseleave') {
          expect(schema.properties?.context?.properties?.nativeEvent, name).toBeTruthy()
        } else {
          expect(schema.properties?.data?.properties?.value, name).toBeTruthy()
          expect(schema.properties?.context?.properties?.nativeEvent, name).toBeTruthy()
        }
      }

      const nonProp = bag[unit.nonProperty] || {}
      for (const key of Object.keys(nonProp)) expect(byName[key], `${unit.type} nonProperty ${key}`).toBeUndefined()
      for (const key of [
        'type',
        'id',
        'className',
        'style',
        'themeCss',
        'wrapperCustomStyle',
        'onEvent',
        'placeholder',
        'dateFormat',
        'timezone',
        'showSeconds',
        'native',
        'strictMode',
      ]) {
        expect(nonProp).toHaveProperty(key)
      }
      const localeZh = loc.locales['zh-CN'] as Record<string, string>
      for (const own of OWN_NAMES) expect(localeZh[`${unit.prefix}.property.${own}`], `${unit.prefix} locale ${own}`).toBeTruthy()
      for (const key of [
        'event.change',
        'event.change.description',
        'event.focus',
        'event.blur',
        'event.click',
        'event.mouseenter',
        'event.mouseleave',
        'event.data.data',
        'event.data.value',
        'event.data.context',
        'event.data.nativeEvent',
        'group.basic',
        'group.format',
        'group.range',
        'group.behavior',
      ]) {
        expect(localeZh[`${unit.prefix}.${key}`], `${unit.prefix} ${key}`).toBeTruthy()
      }
    }
  })

  it('binds input-datetime-range as scenario alias of canonical input-date-range', () => {
    const canonical = ns.getComponentContract(CANONICAL)
    expect(canonical.status).toBe('found')
    if (canonical.status !== 'found') return
    expect(canonical.contract.scenarioTypes).toEqual([ALIAS])
    const lookup = ns.getComponentContract(ALIAS)
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe(CANONICAL)
    expect(lookup.contract).toBe(bag.INPUT_DATE_RANGE_CONTRACT)
    expect(ns.selectContractProperties(lookup.contract, ALIAS)).toHaveLength(66)
    expect(ns.selectContractEvents(lookup.contract, ALIAS).map((e) => e.eventName)).toEqual([
      'change',
      'focus',
      'blur',
      'click',
      'mouseenter',
      'mouseleave',
    ])
    const loc = ns.getComponentContractLocales(ALIAS)
    expect(loc.status).toBe('found')
    if (loc.status === 'found') expect(loc.locales).toBe(bag.INPUT_DATE_RANGE_LOCALES)
    const events = resolveEditorEvents({ type: ALIAS, includeGeneric: true })
    expect(events.source).toBe('contract')
    expect(events.events?.map((e) => e.eventName)).toEqual([
      'change',
      'focus',
      'blur',
      'click',
      'mouseenter',
      'mouseleave',
    ])
  })

  it('creates fresh label-prefixed property objects per prefix and keeps NON_PROPERTY disjoint', () => {
    const dateProps = bag.INPUT_DATE_RANGE_PROPERTIES as Array<{ name: string; labelKey: string }>
    const monthProps = bag.INPUT_MONTH_RANGE_PROPERTIES as Array<{ name: string; labelKey: string }>
    expect(dateProps).not.toBe(monthProps)
    const dateFormat = dateProps.find((p) => p.name === 'format')!
    const monthFormat = monthProps.find((p) => p.name === 'format')!
    expect(dateFormat).not.toBe(monthFormat)
    expect(dateFormat.labelKey).toBe('InputDateRange.property.format')
    expect(monthFormat.labelKey).toBe('InputMonthRange.property.format')
    expect(dateProps.map((p) => p.name)).toEqual(monthProps.map((p) => p.name))
    expect((bag.createDateRangeOwnProperties('CustomRange') as Array<{ labelKey: string }>)[0].labelKey).toBe(
      'CustomRange.property.value',
    )
    expect(bag.DATE_RANGE_OWN_PROPERTY_NAMES).toEqual(OWN_NAMES)
  })
})

describe('B-Date2 dedicated range panels and manager paths', () => {
  it('builds dedicated contract-ref panels for all six types with zero diagnostics and no handwritten business fields', () => {
    for (const type of ALL_TYPES) {
      registerRenderer({ type, name: `RangeStub_${type.replace(/-/g, '_')}`, component: { name: 'RangePanelStub' } })
      expect(hasDedicatedPanel(type), type).toBe(true)
    }

    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status !== 'found') throw new Error(`missing ${unit.type}`)
      const propNames = lookup.contract.properties!.map((p) => p.name)

      const raw = buildPanelBody(unit.type, { composeContractProperties: false, composeContractStyles: false })!
      const rawNodes = collectNodes(raw)
      for (const name of OWN_NAMES.filter((item) => item !== 'mobileUI')) {
        expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ${unit.type}.${name}`).toHaveLength(1)
      }
      expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === 'mobileUI')).toHaveLength(0)
      const rawPropsTab = (raw[0].tabs as SchemaObject[]).find((t) => t.__editorId === 'properties')!
      expect(
        collectNodes(rawPropsTab.body).filter(
          (n) =>
            typeof n.name === 'string' &&
            n.type !== 'tabs' &&
            n.type !== 'collapse' &&
            n.type !== 'contract-property' &&
            n.panelCustomControl !== true,
        ),
      ).toEqual([])

      const built = buildPanelBody(unit.type)!
      const builtNodes = collectNodes(built)
      for (const name of propNames) {
        expect(builtNodes.filter((n) => n.__editorContractField === name), `built ${unit.type}.${name}`).toHaveLength(1)
      }
      expect(builtNodes.find((n) => n.__editorContractField === 'value')?.type).toBe('input-text')
      expect(builtNodes.find((n) => n.__editorContractField === 'resetValue')?.type).toBe('input-text')
      expect(builtNodes.find((n) => n.__editorContractField === 'shortcuts')?.type).toBe('contract-property-readonly')
      expect(builtNodes.find((n) => n.__editorContractField === 'ranges')?.type).toBe('contract-property-readonly')
      expect(builtNodes.find((n) => n.__editorContractField === 'transform')?.type).toBe('contract-property-readonly')
      expect(builtNodes.find((n) => n.__editorContractField === 'viewMode')?.type).toBe('select')
      expect(builtNodes.find((n) => n.__editorContractField === 'mobileUI')?.__editorContractAuto).toBe(true)
      expect(builtNodes.find((n) => n.__editorContractField === 'placeholder')).toBeUndefined()
      expect(builtNodes.find((n) => n.__editorContractField === 'dateFormat')).toBeUndefined()

      const manager = new EditorManager({ autoFocus: true }, { type: unit.type })
      manager.buildPanels()
      const mBody = (manager.state.panels.find((p) => p.key === 'config')?.body as SchemaObject[]) || []
      const mNodes = collectNodes(mBody)
      for (const name of propNames) {
        expect(mNodes.filter((n) => n.__editorContractField === name), `manager ${unit.type}.${name}`).toHaveLength(1)
      }
      expect(manager.getPluginProperties(unit.type)).toHaveLength(66)
      expect(manager.getPluginEvents(unit.type)?.map((e) => e.eventName)).toEqual([
        'change',
        'focus',
        'blur',
        'click',
        'mouseenter',
        'mouseleave',
      ])
      expect(manager.getPropertyContractDiagnostics()).toEqual([])
      expect(manager.getStyleContractDiagnostics()).toEqual([])
      expect(manager.getEventContractDiagnostics()).toEqual([])
      for (const keys of [
        (legacyFieldsForPanel(unit.type) || []).map((f) => f.key),
        (typeProps[unit.type] || []).map((f) => f.key),
        fieldsForType(unit.type).map((f) => f.key),
      ]) {
        expect(new Set(keys).size).toBe(keys.length)
      }
    }
  })

  it('makes alias panel inherit the canonical input-date-range layout and contract properties', () => {
    const canonical = buildPanelBody(CANONICAL)!
    const canonicalNames = collectNodes(canonical)
      .map((n) => n.__editorContractField)
      .filter((n): n is string => typeof n === 'string')
    expect(canonicalNames).toHaveLength(66)
    const aliasBody = buildPanelBody(ALIAS)!
    const aliasNames = collectNodes(aliasBody)
      .map((n) => n.__editorContractField)
      .filter((n): n is string => typeof n === 'string')
    expect(aliasNames).toEqual(canonicalNames)
    expect(hasDedicatedPanel(ALIAS)).toBe(true)
    for (const keys of [
      (legacyFieldsForPanel(ALIAS) || []).map((f) => f.key),
      (typeProps[ALIAS] || []).map((f) => f.key),
      fieldsForType(ALIAS).map((f) => f.key),
    ]) {
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})
