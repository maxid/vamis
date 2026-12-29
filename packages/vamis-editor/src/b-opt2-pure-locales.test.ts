import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const UNITS = [
  { type: 'picker', pascal: 'Picker', props: 58, auto: 44, events: 5, sample: 'Picker.property.pickerSchema', runtimeSample: '' },
  { type: 'input-city', pascal: 'InputCity', props: 45, auto: 34, events: 4, sample: 'InputCity.property.allowStreet', runtimeSample: 'InputCity.runtime.noResults' },
  { type: 'input-tree', pascal: 'InputTree', props: 103, auto: 76, events: 9, sample: 'InputTree.property.enableNodePath', runtimeSample: 'TreeField.runtime.rootLabel' },
  { type: 'tree-select', pascal: 'TreeSelect', props: 105, auto: 77, events: 11, sample: 'TreeSelect.property.maxTagCount', runtimeSample: 'TreeField.runtime.rootLabel' },
  { type: 'nested-select', pascal: 'NestedSelect', props: 61, auto: 48, events: 6, sample: 'NestedSelect.property.checkAllLabel', runtimeSample: 'NestedSelect.runtime.noResultsText' },
  { type: 'chained-select', pascal: 'ChainedSelect', props: 47, auto: 35, events: 4, sample: 'ChainedSelect.property.searchPlaceholder', runtimeSample: '' },
  { type: 'location-picker', pascal: 'LocationPicker', props: 46, auto: 35, events: 4, sample: 'LocationPicker.property.getLocationPlaceholder', runtimeSample: 'LocationPicker.runtime.unsupportedVendor' },
] as const

describe('B-Opt2 pure contracts entry and 7 locale pack invariants', () => {
  it('registers zero locale strings (contract or runtime packs) on pure import', () => {
    for (const u of UNITS) {
      expect(makeTranslator('zh-CN')(u.sample), u.type).toBe(u.sample)
      expect(makeTranslator('en-US')(u.sample), u.type).toBe(u.sample)
      if (u.runtimeSample) {
        expect(makeTranslator('zh-CN')(u.runtimeSample), `${u.type} rt zh`).toBe(u.runtimeSample)
        expect(makeTranslator('en-US')(u.runtimeSample), `${u.type} rt en`).toBe(u.runtimeSample)
      }
    }
    expect(makeTranslator('zh-CN')('FormItem.property.name')).toBe('FormItem.property.name')
    expect(makeTranslator('en-US')('Options.property.options')).toBe('Options.property.options')
    expect(makeTranslator('en-US')('LocationPicker.placeholder')).toBe('Pick location')
    expect(makeTranslator('en-US')('City.street')).toBe('Enter street address')
  })

  it('exposes 7 canonical contracts via DEFAULT_ENTRIES with exact counts, G4 owners, clean locales and non-migration boundary', () => {
    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    let totalP = 0
    let totalAuto = 0
    let totalCustom = 0
    let totalE = 0
    const sharedG4Values = new Map<string, string>()

    for (const u of UNITS) {
      const upper = u.type.replace(/-/g, '_').toUpperCase()
      const lookup = ns.getComponentContract(u.type)
      expect(lookup.status, u.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(u.type)
      expect(lookup.contract).toBe(bag[`${upper}_CONTRACT`])
      expect(lookup.contract.protocol).toBe(1)
      expect(lookup.contract.type).toBe(u.type)

      const loc = ns.getComponentContractLocales(u.type)
      expect(loc.status, u.type).toBe('found')
      if (loc.status !== 'found') continue
      expect(loc.locales).toBe(bag[`${upper}_LOCALES`])
      expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
      expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

      for (const [lang, other] of [['zh-CN', 'en-US'], ['en-US', 'zh-CN']] as const) {
        for (const [k, v] of Object.entries(loc.locales[lang])) {
          expect(typeof v).toBe('string')
          expect((v as string).length, `${u.type} ${lang} ${k}`).toBeGreaterThan(0)
          expect(loc.locales[other][k]).toBeTruthy()
        }
      }

      const props = lookup.contract.properties || []
      const names = props.map((p) => p.name)
      expect(props, u.type).toHaveLength(u.props)
      expect(new Set(names).size, u.type).toBe(u.props)
      expect(props.filter((p) => p.edit === 'auto'), `${u.type} auto`).toHaveLength(u.auto)
      const custom = props.filter((p) => p.edit === 'custom').length
      expect(props.every((p) => p.edit === 'auto' || p.edit === 'custom')).toBe(true)
      totalP += props.length
      totalAuto += u.auto
      totalCustom += custom
      totalE += lookup.contract.events?.length || 0

      for (const p of props) {
        if (p.labelKey.startsWith('FormItem.property.')) {
          const f = fiMap.get(p.name)
          expect(f, `${u.type} G4 FI ${p.name}`).toBeTruthy()
          expect(p.labelKey).toBe(f.labelKey)
        } else if (p.labelKey.startsWith('Options.property.')) {
          const o = optMap.get(p.name)
          expect(o, `${u.type} G4 Opt ${p.name}`).toBeTruthy()
          expect(p.labelKey).toBe(o.labelKey)
          expect(p.valueType).toBe(o.valueType)
          expect(p.edit).toBe(o.edit)
        } else {
          expect(p.labelKey.startsWith(`${u.pascal}.property.`), `${u.type} own ${p.labelKey}`).toBe(true)
        }
      }

      for (const key of Object.keys(loc.locales['zh-CN'])) {
        if (key.startsWith('FormItem.') || key.startsWith('Options.')) {
          const prev = sharedG4Values.get(key)
          if (prev) expect(loc.locales['zh-CN'][key], `G4 shared value ${key}`).toBe(prev)
          else sharedG4Values.set(key, loc.locales['zh-CN'][key])
        } else {
          const others = UNITS.filter((o) => o.type !== u.type).map((o) => o.pascal)
          for (const p of others) {
            expect(key.startsWith(`${p}.property.`) || key.startsWith(`${p}.event.`) || key.startsWith(`${p}.group.`)).toBe(false)
          }
        }
      }

      const nonProp = bag[`${upper}_NON_PROPERTY_FIELDS`]
      expect(nonProp, u.type).toBeTruthy()
      for (const [k, meta] of Object.entries(nonProp)) {
        expect(names, `${u.type} nonProp overlap ${k}`).not.toContain(k)
        expect((meta as { owner?: string }).owner?.length).toBeGreaterThan(0)
        expect((meta as { reason?: string }).reason?.length).toBeGreaterThan(0)
      }

      expect(lookup.contract.styles).toEqual([])
      expect(lookup.contract.actions || []).toEqual([])
    }

    expect(totalP).toBe(465)
    expect(totalAuto).toBe(349)
    expect(totalCustom).toBe(116)
    expect(totalE).toBe(43)

    expect(ns.getComponentContract('cascader-select').status).toBe('absent')
    expect(ns.getComponentContract('multi-select')).toMatchObject({ status: 'found', canonicalType: 'select' })
    expect(ns.getComponentContract('select').status).toBe('found')

    expect(makeTranslator('en-US')('LocationPicker.getLocation')).toBe('Click to obtain location information')
  })
})
