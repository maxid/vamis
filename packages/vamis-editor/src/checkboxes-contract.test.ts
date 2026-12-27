import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const OWN_PROPS = [
  'checkAllText', 'defaultCheckAll', 'columnsCount', 'optionType', 'menuTpl', 'itemClassName',
  'readOnly', 'readOnlyOn', 'value', 'resetValue', 'addApi', 'addControls',
]

describe('B-Opt1 U2 checkboxes canonical contract', () => {
  it('exposes pure canonical contract/locales with G4 subset, no fake multiple/clearable/placeholder and 5 real events', () => {
    expect(makeTranslator('zh-CN')('Checkboxes.property.optionType')).toBe('Checkboxes.property.optionType')
    const lookup = ns.getComponentContract('checkboxes')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('checkboxes')
    expect(lookup.contract).toBe(bag.CHECKBOXES_CONTRACT)
    expect(lookup.contract.type).toBe('checkboxes')
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('checkboxes')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.CHECKBOXES_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(57)
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(57)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(42)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(15)

    const expectedG4 = [
      ...ns.createFormItemProperties({ exclude: ['placeholder'] }),
      ...ns.createOptionsBaseProperties({ exclude: ['autoComplete', 'multiple', 'clearable'] }),
      ...ns.createOptionsSearchProperties({ exclude: ['searchable', 'searchApi', 'filterOption', 'checkAllBySearch', 'hideSelected'] }),
    ]
    expect(expectedG4).toHaveLength(45)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const shared of expectedG4) expect(byName[shared.name]).toEqual(shared)
    for (const own of OWN_PROPS) expect(byName[own].labelKey.startsWith('Checkboxes.property.')).toBe(true)
    for (const absent of ['placeholder', 'multiple', 'clearable', 'searchable', 'searchApi', 'hideSelected']) {
      expect(names, absent).not.toContain(absent)
    }
    expect(byName.optionType.options?.map((o) => o.value)).toEqual(['default', 'button'])
    expect(byName.columnsCount.editorPrecision).toBe(0)
    expect(byName.joinValues.defaultValue).toBe(true)

    expect(lookup.contract.styles).toEqual([])
    const nonProp = bag.CHECKBOXES_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['placeholder', 'multiple', 'clearable', 'searchable', 'themeCss', 'wrapperCustomStyle', 'onEvent', 'className', 'style']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'addConfirm', 'click', 'mouseenter', 'mouseleave'])
    expect(lookup.contract.events?.some((e) => e.eventName === 'focus' || e.eventName === 'blur' || e.eventName === 'editConfirm')).toBe(false)
    const changeProps = (lookup.contract.events?.[0].dataSchema?.[0] as any).properties.data.properties
    expect(Object.keys(changeProps).sort()).toEqual(['items', 'options', 'selectedItems', 'value'].sort())
    const addProps = (lookup.contract.events?.[1].dataSchema?.[0] as any).properties.data.properties
    expect(addProps.item).toBeTruthy()
    expect(addProps.selectedItems).toBeUndefined()
  })
})
