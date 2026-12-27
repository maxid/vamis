import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const UNITS = [
  { type: 'checkbox', contractKey: 'CHECKBOX_CONTRACT', localeKey: 'CHECKBOX_LOCALES', nonPropKey: 'CHECKBOX_NON_PROPERTY_FIELDS', sample: 'Checkbox.property.option', formItemShell: true },
  { type: 'input-color', contractKey: 'INPUT_COLOR_CONTRACT', localeKey: 'INPUT_COLOR_LOCALES', nonPropKey: 'INPUT_COLOR_NON_PROPERTY_FIELDS', sample: 'InputColor.property.format', formItemShell: true },
  { type: 'hidden', contractKey: 'HIDDEN_CONTRACT', localeKey: 'HIDDEN_LOCALES', nonPropKey: 'HIDDEN_NON_PROPERTY_FIELDS', sample: 'Hidden.property.value', formItemShell: false },
  { type: 'uuid', contractKey: 'UUID_CONTRACT', localeKey: 'UUID_LOCALES', nonPropKey: 'UUID_NON_PROPERTY_FIELDS', sample: 'Uuid.property.length', formItemShell: false },
  { type: 'input-number', contractKey: 'INPUT_NUMBER_CONTRACT', localeKey: 'INPUT_NUMBER_LOCALES', nonPropKey: 'INPUT_NUMBER_NON_PROPERTY_FIELDS', sample: 'InputNumber.property.precision', formItemShell: true },
  { type: 'radio', contractKey: 'RADIO_CONTRACT', localeKey: 'RADIO_LOCALES', nonPropKey: 'RADIO_NON_PROPERTY_FIELDS', sample: 'Radio.property.optionType', formItemShell: true },
  { type: 'switch', contractKey: 'SWITCH_CONTRACT', localeKey: 'SWITCH_LOCALES', nonPropKey: 'SWITCH_NON_PROPERTY_FIELDS', sample: 'Switch.property.onText', formItemShell: true },
  { type: 'static', contractKey: 'STATIC_CONTRACT', localeKey: 'STATIC_LOCALES', nonPropKey: 'STATIC_NON_PROPERTY_FIELDS', sample: 'Static.property.borderMode', formItemShell: true },
  { type: 'textarea', contractKey: 'TEXTAREA_CONTRACT', localeKey: 'TEXTAREA_LOCALES', nonPropKey: 'TEXTAREA_NON_PROPERTY_FIELDS', sample: 'Textarea.property.minRows', formItemShell: true },
]

describe('B-FormB1 pure contracts entry and 9 locale pack invariants', () => {
  it('exposes all 9 canonical contracts/locales with zero validation diagnostics, key order parity, G4 single source and zero import-time locale registration', () => {
    const g4Source = new Map(ns.createFormItemProperties().map((p) => [p.name, p]))
    const ownPrefixKeySets: string[][] = []

    for (const u of UNITS) {
      const lookup = ns.getComponentContract(u.type)
      expect(lookup.status, u.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(u.type)
      expect(lookup.contract).toBe(bag[u.contractKey])
      const loc = ns.getComponentContractLocales(u.type)
      expect(loc.status).toBe('found')
      if (loc.status !== 'found') continue
      expect(loc.locales).toBe(bag[u.localeKey])
      expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
      expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
      expect(lookup.contract.styles).toEqual([])

      const props = lookup.contract.properties || []
      const names = new Set(props.map((p) => p.name))
      expect(names.has('options')).toBe(false)
      expect(names.has('multiple')).toBe(false)
      for (const key of Object.keys(bag[u.nonPropKey])) expect(names.has(key)).toBe(false)
      expect(makeTranslator('zh-CN')(u.sample)).toBe(u.sample)
      expect(makeTranslator('en-US')(u.sample)).toBe(u.sample)

      for (const p of props) {
        if (u.type === 'switch' && p.name === 'size') continue
        const g4 = g4Source.get(p.name)
        if (g4 && p.labelKey.startsWith('FormItem.')) {
          expect(p.valueType, `${u.type}.${p.name} valueType`).toBe(g4.valueType)
          expect(p.edit, `${u.type}.${p.name} edit`).toBe(g4.edit)
          expect(loc.locales['zh-CN'][p.labelKey]).toBe(bag.FORM_ITEM_LOCALES['zh-CN'][p.labelKey])
        }
      }

      const prefix = `${u.type.replace(/(^|-)([a-z])/g, (_m, _d, c: string) => c.toUpperCase())}.`
      const prefixLabel = u.type === 'input-color' ? 'InputColor.' : u.type === 'input-number' ? 'InputNumber.' : prefix
      ownPrefixKeySets.push(Object.keys(loc.locales['zh-CN']).filter((k) => k.startsWith(prefixLabel)))
    }

    for (let i = 0; i < ownPrefixKeySets.length; i += 1) {
      for (let j = i + 1; j < ownPrefixKeySets.length; j += 1) {
        const overlap = ownPrefixKeySets[i].filter((k) => ownPrefixKeySets[j].includes(k))
        expect(overlap, `prefix overlap ${i} vs ${j}`).toEqual([])
      }
    }

    expect(ns.getComponentContract('static-tpl').status).toBe('found')
    if (ns.getComponentContract('static-tpl').status === 'found') {
      expect((ns.getComponentContract('static-tpl') as { canonicalType?: string }).canonicalType).toBe('static')
    }
  })
})
