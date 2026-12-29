import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>
const EVENTS = ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave']
const SEEDS = ['options', 'pickerSize', 'sortable', 'searchable', 'menuTpl', 'valueTpl', 'labelField', 'valueField', 'maxTagCount', 'overflowTagPopover', 'joinValues', 'extractValue']

describe('B-Opt3 U4 tabs-transfer-picker canonical contract (pure entry)', () => {
  it('pure entry exposes exact TabsTransferPicker contract and clean factory ownership', () => {
    expect(makeTranslator('zh-CN')('TabsTransferPicker.property.pickerSize')).toBe('TabsTransferPicker.property.pickerSize')
    expect(makeTranslator('en-US')('TabsTransferPicker.property.readOnly')).toBe('TabsTransferPicker.property.readOnly')

    const lookup = ns.getComponentContract('tabs-transfer-picker')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('tabs-transfer-picker')
    expect(lookup.contract).toBe(bag.TABS_TRANSFER_PICKER_CONTRACT)
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('tabs-transfer-picker')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.TABS_TRANSFER_PICKER_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(86)
    expect(new Set(names).size).toBe(86)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(64)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(22)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else expect(p.labelKey.startsWith('TabsTransferPicker.property.'), `${p.name} ${p.labelKey}`).toBe(true)
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.maxTagCount).toBeTruthy() // outer TransferPicker trigger consumes maxTagCount
    expect(byName.placeholder).toBeTruthy()
    expect(byName.source).toBeTruthy()
    expect(byName.statistics).toBeUndefined()
    expect(byName.pagination).toBeUndefined()
    expect(byName.readOnly).toBeTruthy()
    expect(byName.checkAll.defaultValue).toBe(true)
    expect(byName.options.descriptionKey).toBe('TabsTransferPicker.property.options.description')

    const nonProp = bag.TABS_TRANSFER_PICKER_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const s of SEEDS) expect(names).toContain(s)
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'modalMode', 'modalTitle', 'modalSize', 'embed', 'pickerSchema', 'readOnlyOn', 'themeCss', 'wrapperCustomStyle']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    const evBy = Object.fromEntries((lookup.contract.events || []).map((e) => [e.eventName, e]))
    expect(Object.keys((evBy.change.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options', 'selectedItems', 'value'])
    expect(Object.keys((evBy.focus.dataSchema?.[0] as any).properties.data.properties)).toEqual(['value'])
    for (const n of ['change', 'focus', 'blur']) expect((evBy[n].dataSchema?.[0] as any).properties.context).toBeUndefined()
  })
})
