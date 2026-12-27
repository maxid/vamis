import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const EVENTS = ['change', 'itemClick', 'addConfirm', 'editConfirm', 'deleteConfirm', 'deferLoadFinished', 'click', 'mouseenter', 'mouseleave']

describe('B-Opt2 U3 input-tree canonical contract (pure entry)', () => {
  it('pure entry exposes exact tree contract, locales and zero import-time registration', () => {
    expect(makeTranslator('zh-CN')('InputTree.property.enableNodePath')).toBe('InputTree.property.enableNodePath')
    expect(makeTranslator('en-US')('InputTree.property.enableNodePath')).toBe('InputTree.property.enableNodePath')
    expect(makeTranslator('en-US')('TreeField.runtime.rootLabel')).toBe('TreeField.runtime.rootLabel')

    const lookup = ns.getComponentContract('input-tree')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('input-tree')
    expect(lookup.contract).toBe(bag.INPUT_TREE_CONTRACT)
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('input-tree')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.INPUT_TREE_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    expect(Object.keys(bag.TREE_FIELD_RUNTIME_LOCALES['zh-CN'])).toEqual(Object.keys(bag.TREE_FIELD_RUNTIME_LOCALES['en-US']))

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(103)
    expect(new Set(names).size).toBe(103)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(76)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(27)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else expect(p.labelKey.startsWith('InputTree.property.'), `${p.name} ${p.labelKey}`).toBe(true)
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.clearable).toBeUndefined()
    expect(byName.optionsPlaceholder).toBeUndefined()
    expect(byName.joinValues.defaultValue).toBe(true)
    expect(byName.autoCheckChildren.defaultValue).toBe(true)
    expect(byName.rootCreatable.defaultValue).toBe(true)
    expect(byName.showIcon.defaultValue).toBe(true)
    expect(byName.hideRoot.defaultValue).toBe(true)
    expect(byName.initiallyOpen.defaultValue).toBe(true)
    expect(byName.onlyLeaf.defaultValue).toBeUndefined()
    expect(byName.deferApi.edit).toBe('custom')
    expect(byName.addApi.edit).toBe('custom')
    expect(byName.rootValue.edit).toBe('custom')
    expect(byName.menuTpl.valueType).toBe('schema')

    const nonProp = bag.INPUT_TREE_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const seed of ['options', 'source', 'multiple', 'joinValues', 'extractValue', 'labelField', 'valueField', 'searchable', 'cascade', 'showOutline']) expect(names).toContain(seed)
    expect(nonProp).toHaveProperty('clearable')
    expect(nonProp).toHaveProperty('optionsPlaceholder')
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'themeCss', 'wrapperCustomStyle', 'filterOption', 'itemHeight']) expect(nonProp).toHaveProperty(key)

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    const evBy = Object.fromEntries((lookup.contract.events || []).map((e) => [e.eventName, e]))
    for (const name of EVENTS) {
      if (name === 'click' || name === 'mouseenter' || name === 'mouseleave') continue
      expect((evBy[name].dataSchema?.[0] as any).properties.context).toBeUndefined()
    }
    expect(Object.keys((evBy.change.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options', 'selectedItems', 'value'])
    expect(Object.keys((evBy.itemClick.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options'])
    expect(Object.keys((evBy.addConfirm.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options', 'value'])
    expect(Object.keys((evBy.deferLoadFinished.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['items', 'result', 'value'])
  })
})
