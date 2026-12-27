import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

describe('B-Opt1 U6 chart-radios canonical contract', () => {
  it('exposes pure canonical contract with G4 subset, chart fields and 4 events', () => {
    expect(makeTranslator('zh-CN')('ChartRadios.property.chartValueField')).toBe('ChartRadios.property.chartValueField')
    const lookup = ns.getComponentContract('chart-radios')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('chart-radios')
    expect(lookup.contract).toBe(bag.CHART_RADIOS_CONTRACT)
    expect(lookup.contract.type).toBe('chart-radios')

    const loc = ns.getComponentContractLocales('chart-radios')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.CHART_RADIOS_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(47)
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(47)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(34)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(13)

    const expectedG4 = [
      ...ns.createFormItemProperties({ exclude: ['placeholder'] }),
      ...ns.createOptionsBaseProperties({ exclude: ['autoComplete', 'multiple', 'joinValues', 'extractValue', 'delimiter', 'creatable'] }),
      ...ns.createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAll', 'checkAllBySearch', 'hideSelected'] }),
    ]
    expect(expectedG4).toHaveLength(41)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const shared of expectedG4) expect(byName[shared.name]).toEqual(shared)
    for (const own of ['chartValueField', 'config', 'showTooltipOnHighlight', 'readOnly', 'value', 'resetValue']) {
      expect(byName[own].labelKey.startsWith('ChartRadios.property.')).toBe(true)
    }
    expect(byName.config.edit).toBe('custom')
    expect(byName.showTooltipOnHighlight.defaultValue).toBeUndefined()
    for (const absent of ['placeholder', 'multiple', 'readOnlyOn']) expect(names).not.toContain(absent)

    expect(lookup.contract.styles).toEqual([])
    const nonProp = bag.CHART_RADIOS_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['placeholder', 'multiple', 'readOnlyOn', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const changeProps = (lookup.contract.events?.[0].dataSchema?.[0] as any).properties.data.properties
    expect(Object.keys(changeProps).sort()).toEqual(['items', 'options', 'selectedItems', 'value'].sort())
    expect((lookup.contract.events?.[0].dataSchema?.[0] as any).properties.context).toBeUndefined()
  })
})
