import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>
const EVENTS = ['change', 'selectAll', 'tab-change', 'deferLoadFinished', 'click', 'mouseenter', 'mouseleave']
const SEEDS = ['options', 'labelField', 'valueField', 'joinValues', 'extractValue', 'delimiter', 'selectMode', 'searchable', 'sortable', 'menuTpl', 'valueTpl', 'placeholder', 'maxTagCount', 'leftMode', 'searchApi']

describe('B-Opt3 U3 tabs-transfer canonical contract (pure entry)', () => {
  it('pure entry exposes exact TabsTransfer contract with tab slot/override boundaries and 7 events', () => {
    expect(makeTranslator('zh-CN')('TabsTransfer.property.checkAllLabel')).toBe('TabsTransfer.property.checkAllLabel')
    expect(makeTranslator('en-US')('TabsTransfer.event.tab-change')).toBe('TabsTransfer.event.tab-change')
    expect(makeTranslator('zh-CN')('TabsTransfer.property.options.description')).toBe('TabsTransfer.property.options.description')

    const lookup = ns.getComponentContract('tabs-transfer')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('tabs-transfer')
    expect(lookup.contract).toBe(bag.TABS_TRANSFER_CONTRACT)
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('tabs-transfer')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.TABS_TRANSFER_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(80)
    expect(new Set(names).size).toBe(80)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(59)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(21)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else expect(p.labelKey.startsWith('TabsTransfer.property.'), `${p.name} ${p.labelKey}`).toBe(true)
    }

    // shared factory consistency for included/excluded core specs
    const coreAll = new Map<string, any>(ns.createTransferCoreProperties('TabsTransfer').map((p: any) => [p.name, p]))
    for (const name of ['statistics', 'leftTitle', 'selectTitle', 'pagination']) {
      expect(names).not.toContain(name)
      expect(bag.TABS_TRANSFER_NON_PROPERTY_FIELDS).toHaveProperty(name)
      expect(coreAll.has(name)).toBe(true) // excluded only per TabsTransfer override, present in shared spec
    }
    for (const name of ['resultTitle', 'rightTitle', 'selectMode', 'leftMode', 'deferApi']) {
      expect(props.find((p) => p.name === name)).toEqual(coreAll.get(name))
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.source).toBeUndefined()
    expect(byName.maxTagCount).toBeUndefined()
    expect(byName.placeholder.labelKey).toBe('FormItem.property.placeholder')
    expect(byName.checkAll.defaultValue).toBe(true)
    expect(byName.options.descriptionKey).toBe('TabsTransfer.property.options.description')

    const nonProp = bag.TABS_TRANSFER_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const s of SEEDS) {
      expect(names.includes(s) || !!nonProp[s], `seed ${s} covered`).toBe(true)
    }
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'source', 'maxTagCount', 'statistics', 'leftTitle', 'selectTitle', 'pagination', 'defaultSelectedIndex', 'themeCss', 'wrapperCustomStyle']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    const evBy = Object.fromEntries((lookup.contract.events || []).map((e) => [e.eventName, e]))
    expect(Object.keys((evBy['tab-change'].dataSchema?.[0] as any).properties.data.properties)).toEqual(['key'])
    expect((evBy['tab-change'].dataSchema?.[0] as any).properties.context).toBeUndefined()
    for (const n of ['change', 'selectAll', 'deferLoadFinished']) expect((evBy[n].dataSchema?.[0] as any).properties.context).toBeUndefined()
  })
})
