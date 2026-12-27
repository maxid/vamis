import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

describe('B-Opt1 U3 radios canonical contract', () => {
  it('exposes pure canonical contract with G4 subset, 4 real style regions and 4 events disjoint from NON_PROPERTY', () => {
    expect(makeTranslator('zh-CN')('Radios.property.optionType')).toBe('Radios.property.optionType')
    const lookup = ns.getComponentContract('radios')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('radios')
    expect(lookup.contract).toBe(bag.RADIOS_CONTRACT)
    expect(lookup.contract.type).toBe('radios')

    const loc = ns.getComponentContractLocales('radios')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.RADIOS_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(50)
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(50)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(38)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(12)

    const expectedG4 = [
      ...ns.createFormItemProperties({ exclude: ['placeholder'] }),
      ...ns.createOptionsBaseProperties({ exclude: ['autoComplete', 'multiple', 'delimiter', 'creatable', 'clearable'] }),
      ...ns.createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAll', 'checkAllBySearch', 'hideSelected'] }),
    ]
    expect(expectedG4).toHaveLength(42)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const shared of expectedG4) expect(byName[shared.name]).toEqual(shared)
    for (const own of ['columnsCount', 'optionType', 'optionClassName', 'itemClassName', 'readOnly', 'readOnlyOn', 'value', 'resetValue']) {
      expect(byName[own].labelKey.startsWith('Radios.property.')).toBe(true)
    }
    expect(names).not.toContain('placeholder')
    expect(names).not.toContain('multiple')
    expect(byName.optionType.options?.map((o) => o.value)).toEqual(['default', 'button'])

    const styles = lookup.contract.styles || []
    expect(styles.map((s) => s.className)).toEqual([
      'radiosControlClassName', 'radiosClassName', 'radiosCheckedInnerClassName', 'radiosShowClassName',
    ])
    expect(styles[0].states).toEqual(['default', 'hover', 'disabled'])
    expect(styles[0].selectors).toEqual([
      { labelKey: 'Radios.style.selector.root', selector: '.vamis-radios', isRoot: true },
      { labelKey: 'Radios.style.selector.option', selector: '.vamis-radio-option' },
    ])
    expect(styles[3].states).toEqual(['default'])
    expect(styles[0].selectors?.[0].isRoot).toBe(true)
    expect(styles.slice(1).some((s) => s.selectors?.some((sel) => sel.isRoot))).toBe(false)

    const nonProp = bag.RADIOS_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    expect(nonProp).toHaveProperty('themeCss.radiosControlCheckedClassName')
    expect(nonProp).toHaveProperty('themeCss.radiosCheckedClassName')
    expect(nonProp).toHaveProperty('placeholder')
    expect(nonProp).toHaveProperty('multiple')

    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const changeProps = (lookup.contract.events?.[0].dataSchema?.[0] as any).properties.data.properties
    expect(Object.keys(changeProps).sort()).toEqual(['items', 'options', 'selectedItems', 'value'].sort())
    expect(lookup.contract.events?.[0].dataSchema?.[0]).toHaveProperty('properties.data')
    expect((lookup.contract.events?.[0].dataSchema?.[0] as any).properties.context).toBeUndefined()
  })
})
