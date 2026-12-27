import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const EVENTS = ['change', 'focus', 'blur', 'itemClick', 'addConfirm', 'editConfirm', 'deleteConfirm', 'deferLoadFinished', 'click', 'mouseenter', 'mouseleave']

describe('B-Opt2 U4 tree-select canonical contract (pure entry)', () => {
  it('pure entry exposes exact tree-select contract/locales with no import-time registration', () => {
    expect(makeTranslator('zh-CN')('TreeSelect.property.optionsPlaceholder')).toBe('TreeSelect.property.optionsPlaceholder')
    expect(makeTranslator('en-US')('TreeSelect.property.maxTagCount')).toBe('TreeSelect.property.maxTagCount')
    expect(makeTranslator('zh-CN')('TreeField.runtime.rootLabel')).toBe('TreeField.runtime.rootLabel')

    const lookup = ns.getComponentContract('tree-select')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('tree-select')
    expect(lookup.contract).toBe(bag.TREE_SELECT_CONTRACT)
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('tree-select')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.TREE_SELECT_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(105)
    expect(new Set(names).size).toBe(105)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(77)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(28)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else expect(p.labelKey.startsWith('TreeSelect.property.'), `${p.name} ${p.labelKey}`).toBe(true)
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.options).toBeTruthy()
    expect(byName.clearable).toBeTruthy()
    expect(byName.placeholder).toBeTruthy()
    expect(byName.optionsPlaceholder).toBeTruthy()
    expect(byName.heightAuto).toBeUndefined()
    expect(byName.highlightTxt).toBeUndefined()
    expect(byName.treeContainerClassName).toBeUndefined()
    expect(byName.overflowTagPopover.edit).toBe('custom')
    expect(byName.mobileUI.valueType).toBe('boolean')

    const nonProp = bag.TREE_SELECT_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const seed of ['options', 'source', 'multiple', 'joinValues', 'extractValue', 'labelField', 'valueField', 'searchable', 'clearable', 'placeholder', 'cascade']) expect(names).toContain(seed)
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'heightAuto', 'itemHeight', 'highlightTxt', 'themeCss', 'wrapperCustomStyle']) expect(nonProp).toHaveProperty(key)

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    const evBy = Object.fromEntries((lookup.contract.events || []).map((e) => [e.eventName, e]))
    for (const name of EVENTS) {
      if (name === 'click' || name === 'mouseenter' || name === 'mouseleave') continue
      expect((evBy[name].dataSchema?.[0] as any).properties.context).toBeUndefined()
    }
    expect(Object.keys((evBy.change.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options', 'selectedItems', 'value'])
    expect(Object.keys((evBy.focus.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options', 'selectedItems', 'value'])
    expect(Object.keys((evBy.itemClick.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options'])
  })
})
