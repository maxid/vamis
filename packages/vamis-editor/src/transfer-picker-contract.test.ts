import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>
const EVENTS = ['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave']
const SEEDS = ['options', 'source', 'labelField', 'valueField', 'joinValues', 'extractValue', 'delimiter', 'selectMode', 'searchable', 'leftMode', 'leftOptions', 'sortable', 'menuTpl', 'valueTpl', 'placeholder', 'pickerSize', 'borderMode', 'maxTagCount', 'overflowTagPopover', 'columns', 'searchApi']

describe('B-Opt3 U2 transfer-picker canonical contract (pure entry)', () => {
  it('pure entry exposes exact TransferPicker contract and reuses core factories cleanly', () => {
    expect(makeTranslator('zh-CN')('TransferPicker.property.pickerSize')).toBe('TransferPicker.property.pickerSize')
    expect(makeTranslator('en-US')('TransferPicker.property.borderMode')).toBe('TransferPicker.property.borderMode')
    expect(makeTranslator('en-US')('TransferPicker.property.selectMode')).toBe('TransferPicker.property.selectMode')

    const lookup = ns.getComponentContract('transfer-picker')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('transfer-picker')
    expect(lookup.contract).toBe(bag.TRANSFER_PICKER_CONTRACT)
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('transfer-picker')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.TRANSFER_PICKER_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

    const props = lookup.contract.properties || []
    const names = props.map((p) => p.name)
    expect(props).toHaveLength(89)
    expect(new Set(names).size).toBe(89)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(66)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(23)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else expect(p.labelKey.startsWith('TransferPicker.property.'), `${p.name} ${p.labelKey}`).toBe(true)
    }

    // shared pure factories output identical property objects (single source, fresh objects)
    const coreFactory = ns.createTransferCoreProperties('TransferPicker')
    for (const cp of coreFactory) expect(props.find((p) => p.name === cp.name)).toEqual(cp)
    for (const tp of ns.createTransferPickerTriggerProperties('TransferPicker')) expect(props.find((p) => p.name === tp.name)).toEqual(tp)
    for (const ro of ns.createOptionReadOnlyProperties('TransferPicker', false)) expect(props.find((p) => p.name === ro.name)).toEqual(ro)

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.mode).toBeUndefined()
    expect(byName.placeholder).toBeTruthy()
    expect(byName.placeholder.labelKey).toBe('FormItem.property.placeholder')
    expect(byName.readOnly.valueType).toBe('boolean')
    expect(byName.readOnlyOn).toBeUndefined()
    expect(byName.checkAll.defaultValue).toBe(true)
    expect(byName.pickerSize.options?.map((o: { value: unknown }) => o.value)).toEqual(['xs', 'sm', 'md', 'lg', 'xl', 'full'])
    expect(byName.borderMode.options?.map((o: { value: unknown }) => o.value)).toEqual(['full', 'half', 'none'])
    expect(byName.modalMode).toBeUndefined()
    expect(byName.embed).toBeUndefined()
    expect(byName.pickerSchema).toBeUndefined()

    const nonProp = bag.TRANSFER_PICKER_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const s of SEEDS) expect(names).toContain(s)
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'mode', 'multiple', 'clearable', 'modalTitle', 'modalMode', 'modalSize', 'embed', 'pickerSchema', 'readOnlyOn', 'themeCss', 'wrapperCustomStyle']) {
      expect(nonProp).toHaveProperty(key)
    }

    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(EVENTS)
    const evBy = Object.fromEntries((lookup.contract.events || []).map((e) => [e.eventName, e]))
    expect(Object.keys((evBy.change.dataSchema?.[0] as any).properties.data.properties).sort()).toEqual(['item', 'items', 'options', 'selectedItems', 'value'])
    expect(Object.keys((evBy.focus.dataSchema?.[0] as any).properties.data.properties)).toEqual(['value'])
    expect(Object.keys((evBy.blur.dataSchema?.[0] as any).properties.data.properties)).toEqual(['value'])
    for (const n of ['change', 'focus', 'blur']) expect((evBy[n].dataSchema?.[0] as any).properties.context).toBeUndefined()
  })
})
