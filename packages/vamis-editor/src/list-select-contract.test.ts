import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

describe('B-Opt1 U5 list-select canonical contract', () => {
  it('exposes pure canonical contract/locales with G4 subset, template fields and 4 events', () => {
    expect(makeTranslator('zh-CN')('ListSelect.property.itemSchema')).toBe('ListSelect.property.itemSchema')
    const lookup = ns.getComponentContract('list-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('list-select')
    expect(lookup.contract).toBe(bag.LIST_SELECT_CONTRACT)
    expect(lookup.contract.type).toBe('list-select')

    const loc = ns.getComponentContractLocales('list-select')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.LIST_SELECT_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(56)
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(56)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(42)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(14)

    const expectedG4 = [
      ...ns.createFormItemProperties(),
      ...ns.createOptionsBaseProperties({ exclude: ['autoComplete', 'creatable'] }),
      ...ns.createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAll', 'checkAllBySearch', 'hideSelected'] }),
    ]
    expect(expectedG4).toHaveLength(46)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const shared of expectedG4) expect(byName[shared.name]).toEqual(shared)
    for (const own of ['itemSchema', 'activeItemSchema', 'imageClassName', 'itemClassName', 'listClassName', 'submitOnDBClick', 'readOnly', 'readOnlyOn', 'value', 'resetValue']) {
      expect(byName[own].labelKey.startsWith('ListSelect.property.')).toBe(true)
    }
    expect(byName.itemSchema.edit).toBe('custom')
    expect(byName.activeItemSchema.edit).toBe('custom')
    expect(names).toContain('placeholder')
    expect(names).not.toContain('searchable')
    expect(names).not.toContain('creatable')

    expect(lookup.contract.styles).toEqual([])
    const nonProp = bag.LIST_SELECT_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    expect(nonProp).toHaveProperty('searchable')
    expect(nonProp).toHaveProperty('themeCss')
    expect(nonProp).toHaveProperty('wrapperCustomStyle')

    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const changeProps = (lookup.contract.events?.[0].dataSchema?.[0] as any).properties.data.properties
    expect(Object.keys(changeProps).sort()).toEqual(['items', 'options', 'selectedItems', 'value'].sort())
  })
})
