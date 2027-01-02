import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

describe('B-Opt1 U4 button-group-select canonical contract', () => {
  it('exposes pure canonical contract with G4 subset, Action level option value source and 4 events', () => {
    expect(makeTranslator('zh-CN')('ButtonGroupSelect.property.btnLevel')).toBe('ButtonGroupSelect.property.btnLevel')
    const lookup = ns.getComponentContract('button-group-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('button-group-select')
    expect(lookup.contract).toBe(bag.BUTTON_GROUP_SELECT_CONTRACT)
    expect(lookup.contract.type).toBe('button-group-select')

    const loc = ns.getComponentContractLocales('button-group-select')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.BUTTON_GROUP_SELECT_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(60)
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(60)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(46)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(14)

    const expectedG4 = [
      ...ns.createFormItemProperties(),
      ...ns.createOptionsBaseProperties({ exclude: ['autoComplete', 'creatable'] }),
      ...ns.createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAll', 'checkAllBySearch', 'hideSelected'] }),
    ]
    expect(expectedG4).toHaveLength(46)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const shared of expectedG4) expect(byName[shared.name]).toEqual(shared)

    const actionLevelValues = ns.ACTION_PROPERTIES.find((p: { name: string }) => p.name === 'level')!.options!.map((o: { value: unknown }) => o.value)
    expect(byName.btnLevel.options?.map((o) => o.value)).toEqual(actionLevelValues)
    expect(byName.btnActiveLevel.options?.map((o) => o.value)).toEqual(actionLevelValues)
    expect(byName.btnLevel.options?.[0].labelKey.startsWith('ButtonGroupSelect.property.btnLevel.option.')).toBe(true)
    for (const own of ['btnClassName', 'btnActiveClassName', 'vertical', 'tiled', 'block', 'appearance', 'badge', 'buttons']) {
      expect(byName[own].labelKey.startsWith('ButtonGroupSelect.property.')).toBe(true)
    }
    expect(byName.appearance.options?.map((o) => o.value)).toEqual(['default', 'separated', 'text', 'segmented'])
    expect(names).toContain('placeholder')
    expect(names).toContain('size')
    expect(names).toContain('multiple')
    for (const absent of ['searchable', 'searchApi', 'creatable']) expect(names).not.toContain(absent)

    expect(lookup.contract.styles).toEqual([])
    const nonProp = bag.BUTTON_GROUP_SELECT_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['searchable', 'creatable', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'className', 'style', 'type']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const changeProps = (lookup.contract.events?.[0].dataSchema?.[0] as any).properties.data.properties
    expect(Object.keys(changeProps).sort()).toEqual(['items', 'options', 'selectedItems', 'value'].sort())
    expect((lookup.contract.events?.[0].dataSchema?.[0] as any).properties.context).toBeUndefined()
  })
})
