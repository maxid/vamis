import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

describe('B-Opt1 U7 input-tag canonical contract', () => {
  it('exposes pure canonical contract with G4 subset, tag limits/batch/fold fields and 6 real events (no fake multiple/creatable/readOnlyOn)', () => {
    expect(makeTranslator('zh-CN')('InputTag.property.enableBatchAdd')).toBe('InputTag.property.enableBatchAdd')
    const lookup = ns.getComponentContract('input-tag')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-tag')
    expect(lookup.contract).toBe(bag.INPUT_TAG_CONTRACT)
    expect(lookup.contract.type).toBe('input-tag')

    const loc = ns.getComponentContractLocales('input-tag')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_TAG_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(54)
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(54)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(41)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(13)

    const expectedG4 = [
      ...ns.createFormItemProperties(),
      ...ns.createOptionsBaseProperties({ exclude: ['autoComplete', 'multiple', 'creatable'] }),
    ]
    expect(expectedG4).toHaveLength(44)
    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    for (const shared of expectedG4) expect(byName[shared.name]).toEqual(shared)
    for (const own of ['max', 'maxTagLength', 'maxTagCount', 'dropdown', 'enableBatchAdd', 'separator', 'optionsTip', 'readOnly', 'value', 'resetValue']) {
      expect(byName[own].labelKey.startsWith('InputTag.property.')).toBe(true)
    }
    for (const absent of ['multiple', 'creatable', 'readOnlyOn', 'allowCreate', 'searchable']) expect(names).not.toContain(absent)
    expect(byName.dropdown.defaultValue).toBe(true)
    expect(byName.max.editorPrecision).toBe(0)
    expect(byName.max.defaultValue).toBeUndefined()
    expect(byName.optionsTip.edit).toBe('custom')

    expect(lookup.contract.styles).toEqual([])
    const nonProp = bag.INPUT_TAG_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const key of ['multiple', 'creatable', 'allowCreate', 'readOnlyOn', 'searchable', 'draggable', 'themeCss', 'wrapperCustomStyle']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    for (const idx of [0, 1, 2]) {
      const ev = lookup.contract.events![idx]
      const dataProps = (ev.dataSchema?.[0] as any).properties.data.properties
      expect(Object.keys(dataProps).sort()).toEqual(['items', 'options', 'selectedItems', 'value'].sort())
      expect((ev.dataSchema?.[0] as any).properties.context).toBeUndefined()
    }
  })
})
