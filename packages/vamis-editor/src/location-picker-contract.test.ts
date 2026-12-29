import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>
const EVENTS = ['change', 'click', 'mouseenter', 'mouseleave']

describe('B-Opt2 U7 location-picker canonical contract (pure entry)', () => {
  it('pure entry exposes exact LocationPicker contract including map fields and NON_PROPERTY boundaries', () => {
    expect(makeTranslator('zh-CN')('LocationPicker.property.onlySelectCurrentLoc')).toBe('LocationPicker.property.onlySelectCurrentLoc')
    expect(makeTranslator('en-US')('LocationPicker.property.getLocationPlaceholder')).toBe('LocationPicker.property.getLocationPlaceholder')

    const lookup = ns.getComponentContract('location-picker')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('location-picker')
    expect(lookup.contract).toBe(bag.LOCATION_PICKER_CONTRACT)
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('location-picker')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.LOCATION_PICKER_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(46)
    expect(new Set(names).size).toBe(46)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(35)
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
      } else expect(p.labelKey.startsWith('LocationPicker.property.'), `${p.name} ${p.labelKey}`).toBe(true)
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.clearable.labelKey).toBe('Options.property.clearable')
    expect(byName.placeholder).toBeTruthy()
    expect(byName.onlySelectCurrentLoc.valueType).toBe('boolean')
    expect(byName.getLocationPlaceholder.valueType).toBe('string')
    expect(byName.vendor.valueType).toBe('string')
    expect(byName.vendor.defaultValue).toBe('baidu')
    expect(byName.ak.valueType).toBe('string')
    expect(byName.coordinatesType.defaultValue).toBe('bd09')
    expect(byName.autoSelectCurrentLoc.valueType).toBe('boolean')
    expect(byName.hideViewControl.valueType).toBe('boolean')

    const nonProp = bag.LOCATION_PICKER_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const seed of ['ak', 'coordinatesType', 'autoSelectCurrentLoc', 'vendor', 'hideViewControl']) expect(nonProp).not.toHaveProperty(seed)
    for (const seed of ['placeholder']) expect(names).toContain(seed)
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'themeCss', 'wrapperCustomStyle']) expect(nonProp).toHaveProperty(key)

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    const changeProps = (lookup.contract.events![0].dataSchema?.[0] as any).properties
    expect(Object.keys(changeProps.data.properties)).toEqual(['value'])
    expect(changeProps.context).toBeUndefined()
  })
})
