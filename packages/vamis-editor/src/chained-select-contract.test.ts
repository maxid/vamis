import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>
const EVENTS = ['change', 'click', 'mouseenter', 'mouseleave']

describe('B-Opt2 U6 chained-select canonical contract (pure entry)', () => {
  it('pure entry exposes exact ChainedSelect fields/events and G4 ownership', () => {
    expect(makeTranslator('zh-CN')('ChainedSelect.property.searchPlaceholder')).toBe('ChainedSelect.property.searchPlaceholder')
    expect(makeTranslator('en-US')('ChainedSelect.property.overlay')).toBe('ChainedSelect.property.overlay')

    const lookup = ns.getComponentContract('chained-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('chained-select')
    expect(lookup.contract).toBe(bag.CHAINED_SELECT_CONTRACT)
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('chained-select')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.CHAINED_SELECT_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(47)
    expect(new Set(names).size).toBe(47)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(35)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(12)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else expect(p.labelKey.startsWith('ChainedSelect.property.'), `${p.name} ${p.labelKey}`).toBe(true)
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.options.edit).toBe('custom')
    expect(byName.source).toBeTruthy()
    expect(byName.autoComplete).toBeTruthy()
    expect(byName.joinValues.defaultValue).toBe(true)
    expect(byName.multiple).toBeUndefined()
    expect(byName.extractValue).toBeUndefined()
    expect(byName.labelField).toBeUndefined()
    expect(byName.valueField).toBeUndefined()
    expect(byName.resetValue).toBeUndefined()
    expect(byName.value.edit).toBe('custom')

    const nonProp = bag.CHAINED_SELECT_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const seed of ['options', 'source', 'multiple', 'joinValues', 'extractValue', 'labelField', 'valueField', 'searchable', 'clearable', 'placeholder']) {
      expect(names.includes(seed) || !!nonProp[seed], `seed ${seed}`).toBe(true)
    }
    expect(nonProp).toHaveProperty('multiple')
    expect(nonProp).toHaveProperty('clearable')
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'themeCss', 'wrapperCustomStyle']) expect(nonProp).toHaveProperty(key)

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    const changeProps = (lookup.contract.events![0].dataSchema?.[0] as any).properties
    expect(Object.keys(changeProps.data.properties)).toEqual(['value'])
    expect(changeProps.context).toBeUndefined()
  })
})
