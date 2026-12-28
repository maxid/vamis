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
  'isEndDate',
  'viewMode',
  'minDate',
  'maxDate',
  'shortcuts',
  'disabledDate',
  'utc',
  'clearable',
  'closeOnSelect',
  'embed',
  'inputForbid',
  'borderMode',
  'readOnly',
  'resetValue',
  'mobileUI',
  'mobileCalendarMode',
  'popOverContainerSelector',
  'largeMode',
  'schedules',
  'scheduleAction',
  'scheduleClassNames',
  'inputControlClassName',
  'nativeInputClassName',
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
    type: 'input-date',
    prefix: 'InputDate',
    contract: 'INPUT_DATE_CONTRACT',
    properties: 'INPUT_DATE_PROPERTIES',
    styles: 'INPUT_DATE_STYLES',
    events: 'INPUT_DATE_EVENTS',
    nonProperty: 'INPUT_DATE_NON_PROPERTY_FIELDS',
    locales: 'INPUT_DATE_LOCALES',
  },
  {
    type: 'input-month',
    prefix: 'InputMonth',
    contract: 'INPUT_MONTH_CONTRACT',
    properties: 'INPUT_MONTH_PROPERTIES',
    styles: 'INPUT_MONTH_STYLES',
    events: 'INPUT_MONTH_EVENTS',
    nonProperty: 'INPUT_MONTH_NON_PROPERTY_FIELDS',
    locales: 'INPUT_MONTH_LOCALES',
  },
  {
    type: 'input-quarter',
    prefix: 'InputQuarter',
    contract: 'INPUT_QUARTER_CONTRACT',
    properties: 'INPUT_QUARTER_PROPERTIES',
    styles: 'INPUT_QUARTER_STYLES',
    events: 'INPUT_QUARTER_EVENTS',
    nonProperty: 'INPUT_QUARTER_NON_PROPERTY_FIELDS',
    locales: 'INPUT_QUARTER_LOCALES',
  },
  {
    type: 'input-year',
    prefix: 'InputYear',
    contract: 'INPUT_YEAR_CONTRACT',
    properties: 'INPUT_YEAR_PROPERTIES',
    styles: 'INPUT_YEAR_STYLES',
    events: 'INPUT_YEAR_EVENTS',
    nonProperty: 'INPUT_YEAR_NON_PROPERTY_FIELDS',
    locales: 'INPUT_YEAR_LOCALES',
  },
]

const ALL_TYPES = [
  'input-date',
  'input-datetime',
  'input-time',
  'input-month',
  'input-quarter',
  'input-year',
]

describe('B-Date1 pure date contracts and locales', () => {
  it('registers four canonical contracts with shared date property fragment, 6 events and explicit empty styles', () => {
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
      expect(byName.value.valueType).toBe('string')
      expect(byName.resetValue.edit).toBe('custom')
      expect(byName.timeConstraints.valueType).toBe('object')
      expect(byName.shortcuts.valueType).toBe('array')
      expect(byName.disabledDate.edit).toBe('custom')
      expect(byName.clearable.defaultValue).toBe(true)
      expect(byName.closeOnSelect.defaultValue).toBe(true)
      expect(byName.isEndDate.edit).toBe('auto')
      expect(byName.borderMode.options?.map((o: any) => o.value)).toEqual(['full', 'half', 'none'])
      expect(byName.viewMode.options?.map((o: any) => o.value)).toEqual(['days', 'months', 'quarters', 'years', 'time'])
      expect(byName.mobileCalendarMode.options?.map((o: any) => o.value)).toEqual(['picker', 'calendar'])
      expect(byName.mobileCalendarMode.defaultValue).toBe('picker')
      for (const own of ['format', 'valueFormat', 'inputFormat', 'displayFormat', 'timeFormat']) {
        expect(byName[own].edit).toBe('auto')
      }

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
      for (const key of ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'timezone', 'showSeconds', 'native', 'strictMode']) {
        expect(nonProp).toHaveProperty(key)
      }
      const localeZh = loc.locales['zh-CN'] as Record<string, string>
      for (const own of OWN_NAMES) expect(localeZh[`${unit.prefix}.property.${own}`], `${unit.prefix} locale ${own}`).toBeTruthy()
      for (const key of ['event.change', 'event.change.description', 'event.focus', 'event.blur', 'event.click', 'event.mouseenter', 'event.mouseleave', 'event.data.data', 'event.data.value', 'event.data.context', 'event.data.nativeEvent', 'group.basic', 'group.format', 'group.range', 'group.behavior', 'group.calendar']) {
        expect(localeZh[`${unit.prefix}.${key}`], `${unit.prefix} ${key}`).toBeTruthy()
      }
    }
  })

  it('binds input-datetime / input-time as scenario aliases of canonical input-date', () => {
    const canonical = ns.getComponentContract('input-date')
    expect(canonical.status).toBe('found')
    if (canonical.status !== 'found') return
    expect(canonical.contract.scenarioTypes).toEqual(['input-datetime', 'input-time'])
    for (const alias of ['input-datetime', 'input-time']) {
      const lookup = ns.getComponentContract(alias)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe('input-date')
      expect(lookup.contract).toBe(bag.INPUT_DATE_CONTRACT)
      expect(ns.selectContractProperties(lookup.contract, alias)).toHaveLength(66)
      expect(ns.selectContractEvents(lookup.contract, alias).map((e) => e.eventName)).toEqual([
        'change',
        'focus',
        'blur',
        'click',
        'mouseenter',
        'mouseleave',
      ])
      const loc = ns.getComponentContractLocales(alias)
      expect(loc.status).toBe('found')
      if (loc.status === 'found') expect(loc.locales).toBe(bag.INPUT_DATE_LOCALES)
      const events = resolveEditorEvents({ type: alias, includeGeneric: true })
      expect(events.source).toBe('contract')
      expect(events.events?.map((e) => e.eventName)).toEqual([
        'change',
        'focus',
        'blur',
        'click',
        'mouseenter',
        'mouseleave',
      ])
    }
  })

  it('creates fresh label-prefixed property objects per prefix and keeps NON_PROPERTY disjoint', () => {
    const dateProps = bag.INPUT_DATE_PROPERTIES as Array<{ name: string; labelKey: string }>
    const monthProps = bag.INPUT_MONTH_PROPERTIES as Array<{ name: string; labelKey: string }>
    expect(dateProps).not.toBe(monthProps)
    const dateFormat = dateProps.find((p) => p.name === 'format')!
    const monthFormat = monthProps.find((p) => p.name === 'format')!
    expect(dateFormat).not.toBe(monthFormat)
    expect(dateFormat.labelKey).toBe('InputDate.property.format')
    expect(monthFormat.labelKey).toBe('InputMonth.property.format')
    expect(dateProps.map((p) => p.name)).toEqual(monthProps.map((p) => p.name))
    expect((bag.createDateOwnProperties('CustomDate') as Array<{ labelKey: string }>)[0].labelKey).toBe('CustomDate.property.value')
    expect(bag.DATE_OWN_PROPERTY_NAMES).toEqual(OWN_NAMES)
  })
})

describe('B-Date1 dedicated date panels and manager paths', () => {
  it('builds dedicated contract-ref panels for all six types with zero diagnostics and no handwritten business fields', () => {
    for (const type of ALL_TYPES) {
      registerRenderer({ type, name: `DateStub_${type.replace('-', '_')}`, component: { name: 'DatePanelStub' } })
      expect(hasDedicatedPanel(type), type).toBe(true)
    }

    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      if (lookup.status !== 'found') throw new Error(`missing ${unit.type}`)
      const propNames = lookup.contract.properties!.map((p) => p.name)

      const raw = buildPanelBody(unit.type, { composeContractProperties: false, composeContractStyles: false })!
      const rawNodes = collectNodes(raw)
      for (const name of OWN_NAMES.filter((item) => item !== 'largeMode')) {
        expect(rawNodes.filter((n) => n.type === 'contract-property' && n.name === name), `raw ${unit.type}.${name}`).toHaveLength(1)
      }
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
      expect(builtNodes.find((n) => n.__editorContractField === 'shortcuts')?.type).toBe('contract-property-readonly')
      expect(builtNodes.find((n) => n.__editorContractField === 'borderMode')?.type).toBe('select')
      expect(builtNodes.find((n) => n.__editorContractField === 'largeMode')?.__editorContractAuto).toBe(true)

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

  it('makes alias panels inherit the canonical input-date layout and contract properties', () => {
    const canonical = buildPanelBody('input-date')!
    const canonicalNames = collectNodes(canonical)
      .map((n) => n.__editorContractField)
      .filter((n): n is string => typeof n === 'string')
    expect(canonicalNames).toHaveLength(66)
    for (const alias of ['input-datetime', 'input-time']) {
      const aliasBody = buildPanelBody(alias)!
      const aliasNames = collectNodes(aliasBody)
        .map((n) => n.__editorContractField)
        .filter((n): n is string => typeof n === 'string')
      expect(aliasNames).toEqual(canonicalNames)
      expect(hasDedicatedPanel(alias)).toBe(true)
      for (const keys of [
        (legacyFieldsForPanel(alias) || []).map((f) => f.key),
        (typeProps[alias] || []).map((f) => f.key),
        fieldsForType(alias).map((f) => f.key),
      ]) {
        expect(new Set(keys).size).toBe(keys.length)
      }
    }
  })
})
