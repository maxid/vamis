import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>
const EVENTS = ['change', 'click', 'mouseenter', 'mouseleave']

describe('B-Opt2 U2 input-city canonical contract (pure entry)', () => {
  it('pure contract/locales expose exact P/E and zero import-time locale registration', () => {
    expect(makeTranslator('zh-CN')('InputCity.property.allowStreet')).toBe('InputCity.property.allowStreet')
    expect(makeTranslator('en-US')('InputCity.property.itemClassName')).toBe('InputCity.property.itemClassName')
    expect(makeTranslator('zh-CN')('InputCity.runtime.noResults')).toBe('InputCity.runtime.noResults')
    expect(makeTranslator('en-US')('InputCity.runtime.noResults')).toBe('InputCity.runtime.noResults')

    const lookup = ns.getComponentContract('input-city')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-city')
    expect(lookup.contract).toBe(bag.INPUT_CITY_CONTRACT)
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('input-city')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_CITY_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(Object.keys(bag.INPUT_CITY_RUNTIME_LOCALES['zh-CN'])).toEqual(Object.keys(bag.INPUT_CITY_RUNTIME_LOCALES['en-US']))
    for (const k of Object.keys(bag.INPUT_CITY_RUNTIME_LOCALES['zh-CN'])) {
      expect(bag.INPUT_CITY_RUNTIME_LOCALES['zh-CN'][k].length).toBeGreaterThan(0)
      expect(bag.INPUT_CITY_RUNTIME_LOCALES['en-US'][k].length).toBeGreaterThan(0)
    }

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(45)
    expect(new Set(names).size).toBe(45)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(34)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(11)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else expect(p.labelKey.startsWith('InputCity.property.'), `${p.name} ${p.labelKey}`).toBe(true)
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.placeholder).toBeUndefined()
    expect(byName.joinValues.defaultValue).toBe(true)
    expect(byName.allowCity.defaultValue).toBe(true)
    expect(byName.allowDistrict.defaultValue).toBe(true)
    expect(byName.allowStreet.defaultValue).toBeUndefined()
    expect(byName.options).toBeUndefined()
    expect(byName.multiple).toBeUndefined()

    const nonProp = bag.INPUT_CITY_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const seed of ['allowCity', 'allowDistrict', 'extractValue', 'searchable']) expect(names).toContain(seed)
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'placeholder', 'options', 'multiple', 'themeCss', 'wrapperCustomStyle']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    const changeProps = (lookup.contract.events![0].dataSchema?.[0] as any).properties
    expect(Object.keys(changeProps.data.properties)).toEqual(['value'])
    expect(changeProps.context).toBeUndefined()
  })
})
