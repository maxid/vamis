import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const UNITS = [
  { type: 'input-date-range', pascal: 'InputDateRange', aliases: ['input-datetime-range'] },
  { type: 'input-month-range', pascal: 'InputMonthRange', aliases: [] },
  { type: 'input-quarter-range', pascal: 'InputQuarterRange', aliases: [] },
  { type: 'input-time-range', pascal: 'InputTimeRange', aliases: [] },
  { type: 'input-year-range', pascal: 'InputYearRange', aliases: [] },
] as const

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

const interpParams = (s: string) => [...s.matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((m) => m[1].trim()).sort()

describe('B-Date2 pure contracts entry and 5 locale pack invariants', () => {
  it('registers zero contract locale strings on pure import', () => {
    for (const u of UNITS) {
      expect(makeTranslator('zh-CN')(`${u.pascal}.property.format`), u.type).toBe(`${u.pascal}.property.format`)
      expect(makeTranslator('en-US')(`${u.pascal}.event.change`)).toBe(`${u.pascal}.event.change`)
    }
    expect(makeTranslator('zh-CN')('FormItem.property.name')).toBe('FormItem.property.name')
  })

  it('exposes 5 canonical contracts with 330 properties, 30 events, empty styles and prefixed locales', () => {
    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const sharedValues = new Map<string, string>()
    let sumP = 0
    let sumAuto = 0
    let sumCustom = 0
    let sumE = 0
    const seenOwnKeys = new Set<string>()

    for (const u of UNITS) {
      const upper = u.type.replace(/-/g, '_').toUpperCase()
      const lookup = ns.getComponentContract(u.type)
      expect(lookup.status, u.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(u.type)
      expect(lookup.contract).toBe(bag[`${upper}_CONTRACT`])
      expect(lookup.contract.protocol).toBe(1)
      expect(lookup.contract.type).toBe(u.type)
      expect(lookup.contract.scenarioTypes).toEqual(u.aliases.length ? ['input-datetime-range'] : undefined)

      const loc = ns.getComponentContractLocales(u.type)
      expect(loc.status).toBe('found')
      if (loc.status !== 'found') continue
      expect(loc.locales).toBe(bag[`${upper}_LOCALES`])
      expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
      expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
      expect(Object.keys(loc.locales['zh-CN'])).toHaveLength(112)
      for (const key of Object.keys(loc.locales['zh-CN'])) {
        expect(loc.locales['zh-CN'][key].length).toBeGreaterThan(0)
        expect(loc.locales['en-US'][key].length).toBeGreaterThan(0)
        expect(interpParams(loc.locales['zh-CN'][key]), `interp zh ${key}`).toEqual(interpParams(loc.locales['en-US'][key]))
      }

      const props = lookup.contract.properties || []
      const names = props.map((p) => p.name)
      expect(props, u.type).toHaveLength(66)
      expect(new Set(names).size).toBe(66)
      expect(props.filter((p) => p.edit === 'auto')).toHaveLength(50)
      expect(props.filter((p) => p.edit === 'custom')).toHaveLength(16)
      sumP += props.length
      sumAuto += 50
      sumCustom += 16
      sumE += lookup.contract.events?.length || 0

      for (const own of OWN_NAMES) expect(names, `${u.type}.${own}`).toContain(own)
      for (const p of props) {
        if (p.labelKey.startsWith('FormItem.property.')) {
          expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
          expect(p.valueType).toBe(fiMap.get(p.name).valueType)
          expect(p.edit).toBe(fiMap.get(p.name).edit)
        } else {
          expect(p.labelKey.startsWith(`${u.pascal}.property.`), `${u.type} own ${p.labelKey}`).toBe(true)
        }
      }

      const byName = Object.fromEntries(props.map((p) => [p.name, p]))
      for (const own of ['value', 'timeConstraints', 'shortcuts', 'ranges', 'transform', 'disabledDate', 'resetValue']) {
        expect(byName[own].edit, `${u.type}.${own}`).toBe('custom')
      }
      for (const own of ['joinValues', 'clearable', 'closeOnSelect', 'animation']) {
        expect(byName[own].defaultValue, `${u.type}.${own}`).toBe(true)
      }
      expect(byName.viewMode.options?.map((o: any) => o.value)).toEqual(['days', 'months', 'quarters', 'years', 'time'])
      for (const own of ['minDuration', 'maxDuration', 'format', 'valueFormat', 'inputFormat', 'displayFormat', 'timeFormat', 'delimiter']) {
        expect(byName[own].edit, `${u.type}.${own}`).toBe('auto')
      }
      expect(byName.placeholder).toBeUndefined()
      expect(byName.dateFormat).toBeUndefined()

      for (const key of Object.keys(loc.locales['zh-CN'])) {
        if (key.startsWith('FormItem.')) {
          if (sharedValues.has(key)) expect(loc.locales['zh-CN'][key], `G4 value ${key}`).toBe(sharedValues.get(key))
          else sharedValues.set(key, loc.locales['zh-CN'][key])
        } else {
          expect(key.startsWith(`${u.pascal}.`), `${u.type} locale key ${key}`).toBe(true)
          expect(seenOwnKeys.has(key), `duplicate own key ${key}`).toBe(false)
          seenOwnKeys.add(key)
          expect(loc.locales['zh-CN'][key]).not.toBe(loc.locales['en-US'][key])
        }
      }

      const nonProp = bag[`${upper}_NON_PROPERTY_FIELDS`]
      expect(nonProp).toBeTruthy()
      for (const [k, meta] of Object.entries(nonProp)) {
        expect(names).not.toContain(k)
        expect((meta as { owner?: string }).owner?.length).toBeGreaterThan(0)
        expect((meta as { reason?: string }).reason?.length).toBeGreaterThan(0)
      }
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
      expect(lookup.contract.styles).toEqual([])
      expect(lookup.contract.actions || []).toEqual([])
      expect(lookup.contract.events?.map((e) => e.eventName)).toEqual([
        'change',
        'focus',
        'blur',
        'click',
        'mouseenter',
        'mouseleave',
      ])
    }

    expect([sumP, sumAuto, sumCustom, sumE]).toEqual([330, 250, 80, 30])
    expect(ns.getComponentContract('input-datetime-range')).toMatchObject({
      status: 'found',
      canonicalType: 'input-date-range',
    })
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
  })
})
