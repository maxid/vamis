import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const PICKER_EVENTS = ['change', 'itemClick', 'click', 'mouseenter', 'mouseleave']

describe('B-Opt2 U1 picker canonical contract (pure entry)', () => {
  it('registers zero locales on pure import and exposes exact Picker contract', () => {
    expect(makeTranslator('zh-CN')('Picker.property.pickerSchema')).toBe('Picker.property.pickerSchema')
    expect(makeTranslator('en-US')('Picker.property.pickerSchema')).toBe('Picker.property.pickerSchema')
    expect(makeTranslator('en-US')('Picker.event.itemClick')).toBe('Picker.event.itemClick')

    const lookup = ns.getComponentContract('picker')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('picker')
    expect(lookup.contract).toBe(bag.PICKER_CONTRACT)
    expect(lookup.contract.type).toBe('picker')
    expect(lookup.contract.scenarioTypes).toBeUndefined()

    const loc = ns.getComponentContractLocales('picker')
    expect(loc.status).toBe('found')
    if (loc.status !== 'found') return
    expect(loc.locales).toBe(bag.PICKER_LOCALES)
    expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
    expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
    for (const key of Object.keys(loc.locales['zh-CN'])) {
      expect(loc.locales['zh-CN'][key].length).toBeGreaterThan(0)
      expect(loc.locales['en-US'][key].length).toBeGreaterThan(0)
    }

    const props = lookup.contract.properties || []
    expect(props).toHaveLength(58)
    const names = props.map((p) => p.name)
    expect(new Set(names).size).toBe(58)
    expect(props.filter((p) => p.edit === 'auto')).toHaveLength(44)
    expect(props.filter((p) => p.edit === 'custom')).toHaveLength(14)

    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    for (const p of props) {
      if (p.labelKey.startsWith('FormItem.property.')) {
        expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
      } else if (p.labelKey.startsWith('Options.property.')) {
        const o = optMap.get(p.name)
        expect(o, p.name).toBeTruthy()
        expect(p.labelKey).toBe(o.labelKey)
        expect(p.valueType).toBe(o.valueType)
        expect(p.edit).toBe(o.edit)
      } else {
        expect(p.labelKey.startsWith('Picker.property.'), `${p.name} ${p.labelKey}`).toBe(true)
      }
    }

    const byName = Object.fromEntries(props.map((p) => [p.name, p]))
    expect(byName.placeholder).toBeTruthy()
    expect(byName.options.edit).toBe('custom')
    expect(byName.joinValues.defaultValue).toBe(true)
    expect(byName.itemClearable.defaultValue).toBe(true)
    expect(byName.modalMode.options?.map((o: { value: unknown }) => o.value)).toEqual(['dialog', 'drawer'])
    expect(byName.modalMode.defaultValue).toBe('dialog')
    expect(byName.modalSize.options?.map((o: { value: unknown }) => o.value)).toEqual(['xs', 'sm', 'md', 'lg', 'xl', 'full'])
    expect(byName.maxTagCount.editorPrecision).toBe(0)
    expect(byName.perPage.editorPrecision).toBe(0)
    expect(byName.searchable).toBeUndefined()
    expect(byName.autoComplete).toBeUndefined()
    expect(byName.creatable).toBeUndefined()
    expect(byName.multiple).toBeTruthy()

    const nonProp = bag.PICKER_NON_PROPERTY_FIELDS || {}
    for (const key of Object.keys(nonProp)) expect(names).not.toContain(key)
    for (const seed of ['options', 'source', 'multiple', 'joinValues', 'extractValue', 'labelField', 'valueField', 'searchable', 'clearable', 'modalTitle', 'placeholder']) {
      expect(names.includes(seed) || !!nonProp[seed], `seed ${seed} accounted`).toBe(true)
    }
    for (const key of ['type', 'id', 'className', 'style', 'onEvent', 'themeCss', 'wrapperCustomStyle', 'searchable', 'autoComplete', 'creatable', 'searchApi', 'labelFieldX']) {
      if (key === 'labelFieldX') continue
      expect(nonProp, `nonProp ${key}`).toHaveProperty(key)
    }

    expect(lookup.contract.styles).toEqual([])
    expect(bag.PICKER_STYLES).toEqual([])
    expect(bag.PICKER_ACTIONS || lookup.contract.actions || []).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(PICKER_EVENTS)
    const evBy = Object.fromEntries((lookup.contract.events || []).map((e) => [e.eventName, e]))
    expect(evBy.change.defaultShow).toBe(true)
    const changeProps = (evBy.change.dataSchema?.[0] as any).properties.data.properties
    expect(Object.keys(changeProps).sort()).toEqual(['items', 'option', 'selectedItems', 'value'])
    expect((evBy.change.dataSchema?.[0] as any).properties.context).toBeUndefined()
    const clickProps = (evBy.itemClick.dataSchema?.[0] as any).properties.data.properties
    expect(Object.keys(clickProps)).toEqual(['item'])
  })
})
