import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

describe('B-Opt1 U8 matrix-checkboxes canonical contract', () => {
  it('exposes pure canonical contract with rows/columns/source/matrix fields, 3 verified textAlign values and 4 events', () => {
    expect(makeTranslator('zh-CN')('MatrixCheckboxes.property.singleSelectMode')).toBe('MatrixCheckboxes.property.singleSelectMode')
    const lookup = ns.getComponentContract('matrix-checkboxes')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('matrix-checkboxes')
    expect(lookup.contract).toBe(bag.MATRIX_CHECKBOXES_CONTRACT)
    expect(lookup.contract.type).toBe('matrix-checkboxes')

    const loc = ns.getComponentContractLocales('matrix-checkboxes')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.MATRIX_CHECKBOXES_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(46)
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(46)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(32)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(14)

    const expectedG4 = [
      ...ns.createFormItemProperties({ exclude: ['placeholder'] }),
      ...ns.createOptionsValueSerializationProperties({ exclude: ['joinValues', 'extractValue', 'delimiter'] }),
    ]
    expect(expectedG4).toHaveLength(36)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const shared of expectedG4) expect(byName[shared.name]).toEqual(shared)
    expect(byName.multiple.labelKey).toBe('Options.property.multiple')
    for (const own of ['columns', 'rows', 'source', 'rowLabel', 'textAlign', 'xCheckAll', 'yCheckAll', 'singleSelectMode', 'value', 'resetValue']) {
      expect(byName[own].labelKey.startsWith('MatrixCheckboxes.property.')).toBe(true)
    }
    expect(byName.textAlign.options?.map((o) => o.value)).toEqual(['left', 'center', 'right'])
    expect(byName.textAlign.defaultValue).toBeUndefined()
    expect(byName.singleSelectMode.options?.map((o) => o.value)).toEqual(['cell', 'row', 'column'])
    expect(byName.singleSelectMode.defaultValue).toBeUndefined()
    for (const absent of ['placeholder', 'joinValues', 'labelField', 'valueField', 'searchable']) expect(names).not.toContain(absent)

    expect(lookup.contract.styles).toEqual([])
    const nonProp = bag.MATRIX_CHECKBOXES_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['placeholder', 'labelField', 'valueField', 'joinValues', 'readOnly', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'click', 'mouseenter', 'mouseleave'])
    const changeProps = (lookup.contract.events?.[0].dataSchema?.[0] as any).properties.data.properties
    expect(Object.keys(changeProps)).toEqual(['value'])
    expect((lookup.contract.events?.[0].dataSchema?.[0] as any).properties.context).toBeUndefined()
  })
})
