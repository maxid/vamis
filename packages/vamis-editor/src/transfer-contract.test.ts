import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>
const EVENTS = ['change', 'selectAll', 'deferLoadFinished', 'click', 'mouseenter', 'mouseleave']

describe('B-Opt3 U1 transfer canonical contract (pure entry)', () => {
  it('pure entry exposes exact Transfer contract, G4/shared owners and 0 import-time locale registration', () => {
    expect(makeTranslator('zh-CN')('Transfer.property.resultListModeFollowSelect')).toBe('Transfer.property.resultListModeFollowSelect')
    expect(makeTranslator('en-US')('Transfer.property.selectMode')).toBe('Transfer.property.selectMode')
    expect(makeTranslator('zh-CN')('Transfer.runtime.all')).toBe('Transfer.runtime.all')

    const lookup = ns.getComponentContract('transfer')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('transfer')
    expect(lookup.contract).toBe(bag.TRANSFER_CONTRACT)
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.type).toBe('transfer')
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('transfer')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.TRANSFER_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    for (const k of Object.keys(loc.locales['zh-CN'])) {
      expect(loc.locales['zh-CN'][k].length).toBeGreaterThan(0)
      expect(loc.locales['en-US'][k].length).toBeGreaterThan(0)
    }

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(84)
    expect(new Set(names).size).toBe(84)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(62)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(22)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) {
        expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      } else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else {
        expect(p.labelKey.startsWith('Transfer.property.'), `${p.name} ${p.labelKey}`).toBe(true)
      }
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.mode).toBeUndefined()
    expect(byName.multiple).toBeUndefined()
    expect(byName.clearable).toBeUndefined()
    expect(byName.checkAll.defaultValue).toBe(true)
    expect(byName.joinValues.defaultValue).toBe(true)
    expect(byName.statistics.defaultValue).toBe(true)
    expect(byName.initiallyOpen.defaultValue).toBe(true)
    expect(byName.autoCheckChildren.defaultValue).toBe(true)
    expect(byName.sortable.defaultValue).toBeUndefined()
    expect(byName.selectMode.options?.map((o) => o.value)).toEqual(['list', 'table', 'tree', 'chained', 'associated'])
    expect(byName.searchResultMode.options?.map((o) => o.value)).toEqual(['list', 'table', 'tree', 'chained'])
    expect(byName.leftMode.options?.map((o) => o.value)).toEqual(['list', 'tree'])
    expect(byName.rightMode.options?.map((o) => o.value)).toEqual(['list', 'table', 'tree', 'chained'])
    expect(byName.deferApi.edit).toBe('custom')
    expect(byName.leftDefaultValue.edit).toBe('custom')

    const nonProp = bag.TRANSFER_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const seed of bag.TRANSFER_CONTRACT.properties.map((p: { name: string }) => p.name)) expect(nonProp).not.toContain(seed)
    for (const seed of ['options', 'source', 'labelField', 'valueField', 'joinValues', 'extractValue', 'delimiter', 'searchable', 'searchApi', 'selectMode', 'sortable', 'statistics', 'showArrow', 'checkAll', 'onlyChildren', 'selectTitle', 'resultTitle', 'leftTitle', 'rightTitle', 'searchPlaceholder', 'resultSearchable', 'resultTitle', 'menuTpl', 'valueTpl', 'resultSearchPlaceholder', 'itemHeight', 'virtualThreshold', 'showInvalidMatch', 'initiallyOpen', 'autoCheckChildren', 'pagination']) {
      expect(names.includes(seed) || !!nonProp[seed], `seed covered ${seed}`).toBe(true)
    }
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'mode', 'multiple', 'clearable', 'autoComplete', 'themeCss', 'wrapperCustomStyle']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    const evBy = Object.fromEntries((lookup.contract.events || []).map((e) => [e.eventName, e]))
    for (const n of ['change', 'selectAll', 'deferLoadFinished']) {
      expect((evBy[n].dataSchema?.[0] as any).properties.context).toBeUndefined()
    }
    expect(Object.keys((evBy.change.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options', 'selectedItems', 'value'])
    expect(Object.keys((evBy.selectAll.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options', 'selectedItems', 'value'])
    expect(Object.keys((evBy.deferLoadFinished.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['items', 'result', 'value'])
    expect(evBy.change.defaultShow).toBe(true)
  })
})
