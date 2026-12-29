import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>
const EVENTS = ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave']

describe('B-Opt2 U5 nested-select canonical contract (pure entry)', () => {
  it('pure contract/locales expose exact fields/events and keep cascader-select independent absent', () => {
    expect(makeTranslator('zh-CN')('NestedSelect.property.checkAllLabel')).toBe('NestedSelect.property.checkAllLabel')
    expect(makeTranslator('en-US')('NestedSelect.runtime.noResultsText')).toBe('NestedSelect.runtime.noResultsText')

    const lookup = ns.getComponentContract('nested-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('nested-select')
    expect(lookup.contract).toBe(bag.NESTED_SELECT_CONTRACT)
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    expect(ns.getComponentContract('cascader-select').status).toBe('absent')

    const loc = ns.getComponentContractLocales('nested-select')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.NESTED_SELECT_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(Object.keys(bag.NESTED_SELECT_RUNTIME_LOCALES['zh-CN'])).toEqual(Object.keys(bag.NESTED_SELECT_RUNTIME_LOCALES['en-US']))

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(61)
    expect(new Set(names).size).toBe(61)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(48)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(13)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else expect(p.labelKey.startsWith('NestedSelect.property.'), `${p.name} ${p.labelKey}`).toBe(true)
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.checkAll.defaultValue).toBe(true)
    expect(byName.joinValues.defaultValue).toBe(true)
    expect(byName.placeholder).toBeTruthy()
    expect(byName.onlyLeaf).toBeTruthy()
    expect(byName.creatable).toBeUndefined()
    expect(byName.popOverContainerSelector).toBeUndefined()
    expect(byName.maxTagCount).toBeTruthy()
    expect(byName.overflowTagPopover).toBeTruthy()

    const nonProp = bag.NESTED_SELECT_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const seed of ['options', 'source', 'multiple', 'joinValues', 'extractValue', 'labelField', 'valueField', 'searchable', 'clearable', 'placeholder', 'onlyChildren']) expect(names).toContain(seed)
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'creatable', 'filterOption', 'themeCss', 'wrapperCustomStyle']) expect(nonProp).toHaveProperty(key)

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    for (const e of lookup.contract.events!.slice(0, 3)) {
      expect((e.dataSchema?.[0] as any).properties.context).toBeUndefined()
      expect(Object.keys((e.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['items', 'options', 'selectedItems', 'value'])
    }
  })
})
