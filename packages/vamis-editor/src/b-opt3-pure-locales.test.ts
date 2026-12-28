import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const UNITS = [
  { type: 'transfer', pascal: 'Transfer', props: 84, auto: 62, events: 6, keys: 171, sample: 'Transfer.property.resultListModeFollowSelect' },
  { type: 'transfer-picker', pascal: 'TransferPicker', props: 88, auto: 66, events: 6, keys: 183, sample: 'TransferPicker.property.pickerSize' },
  { type: 'tabs-transfer', pascal: 'TabsTransfer', props: 80, auto: 59, events: 7, keys: 175, sample: 'TabsTransfer.property.checkAllLabel' },
  { type: 'tabs-transfer-picker', pascal: 'TabsTransferPicker', props: 84, auto: 63, events: 6, keys: 184, sample: 'TabsTransferPicker.property.borderMode' },
] as const

const interpParams = (s: string) => [...s.matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((m) => m[1].trim()).sort()

describe('B-Opt3 pure contracts entry and 4 locale pack invariants', () => {
  it('registers zero contract or runtime locale strings on pure import', () => {
    for (const u of UNITS) {
      expect(makeTranslator('zh-CN')(u.sample), u.type).toBe(u.sample)
      expect(makeTranslator('en-US')(u.sample)).toBe(u.sample)
    }
    for (const k of Object.keys(bag.TRANSFER_RUNTIME_LOCALES['zh-CN'])) {
      expect(makeTranslator('zh-CN')(k)).toBe(k)
      expect(makeTranslator('en-US')(k)).toBe(k)
    }
    expect(makeTranslator('zh-CN')('FormItem.property.name')).toBe('FormItem.property.name')
    expect(makeTranslator('en-US')('Options.property.options')).toBe('Options.property.options')
  })

  it('exposes 4 canonical contracts via DEFAULT_ENTRIES with exact counts, owners, interpolation parity and non-overlap', () => {
    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    const g4Shared = new Map<string, string>()
    let sumP = 0, sumAuto = 0, sumCustom = 0, sumE = 0

    expect(Object.keys(bag.TRANSFER_RUNTIME_LOCALES['zh-CN'])).toEqual(Object.keys(bag.TRANSFER_RUNTIME_LOCALES['en-US']))
    expect(Object.keys(bag.TRANSFER_RUNTIME_LOCALES['zh-CN'])).toHaveLength(5)

    for (const u of UNITS) {
      const upper = u.type.replace(/-/g, '_').toUpperCase()
      const lookup = ns.getComponentContract(u.type)
      expect(lookup.status, u.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(u.type)
      expect(lookup.contract).toBe(bag[`${upper}_CONTRACT`])
      expect(lookup.contract.protocol).toBe(1)
      expect(lookup.contract.type).toBe(u.type)
      expect(lookup.contract.scenarioTypes).toBeUndefined()

      const loc = ns.getComponentContractLocales(u.type)
      expect(loc.status).toBe('found')
      if (loc.status !== 'found') continue
      expect(loc.locales).toBe(bag[`${upper}_LOCALES`])
      expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
      expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
      expect(Object.keys(loc.locales['zh-CN'])).toHaveLength(u.keys)
      for (const key of Object.keys(loc.locales['zh-CN'])) {
        expect(loc.locales['zh-CN'][key].length).toBeGreaterThan(0)
        expect(loc.locales['en-US'][key].length).toBeGreaterThan(0)
        expect(interpParams(loc.locales['zh-CN'][key]), `interp zh ${key}`).toEqual(interpParams(loc.locales['en-US'][key]))
      }

      const props = lookup.contract.properties || []
      const names = props.map((p) => p.name)
      expect(props, u.type).toHaveLength(u.props)
      expect(new Set(names).size).toBe(u.props)
      expect(props.filter((p) => p.edit === 'auto')).toHaveLength(u.auto)
      expect(props.filter((p) => p.edit === 'custom')).toHaveLength(u.props - u.auto)
      sumP += props.length; sumAuto += u.auto; sumCustom += u.props - u.auto; sumE += u.events

      for (const p of props) {
        if (p.labelKey.startsWith('FormItem.property.')) expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
        else if (p.labelKey.startsWith('Options.property.')) {
          const o = optMap.get(p.name)
          expect(p.labelKey).toBe(o.labelKey)
          expect(p.valueType).toBe(o.valueType)
          expect(p.edit).toBe(o.edit)
        } else expect(p.labelKey.startsWith(`${u.pascal}.property.`), `${u.type} own ${p.labelKey}`).toBe(true)
      }

      for (const key of Object.keys(loc.locales['zh-CN'])) {
        if (key.startsWith('FormItem.') || key.startsWith('Options.')) {
          if (g4Shared.has(key)) expect(loc.locales['zh-CN'][key], `G4 value ${key}`).toBe(g4Shared.get(key))
          else g4Shared.set(key, loc.locales['zh-CN'][key])
        } else {
          for (const other of UNITS.filter((o) => o.type !== u.type)) {
            expect(key.startsWith(`${other.pascal}.property.`) || key.startsWith(`${other.pascal}.event.`) || key.startsWith(`${other.pascal}.group.`)).toBe(false)
          }
        }
      }

      const nonProp = bag[`${upper}_NON_PROPERTY_FIELDS`]
      expect(nonProp).toBeTruthy()
      for (const [k, meta] of Object.entries(nonProp)) {
        expect(names).not.toContain(k)
        expect((meta as { owner?: string }).owner?.length).toBeGreaterThan(0)
        expect((meta as { reason?: string }).reason?.length).toBeGreaterThan(0)
      }

      expect(lookup.contract.styles).toEqual([])
      expect(lookup.contract.actions || []).toEqual([])
    }

    expect([sumP, sumAuto, sumCustom, sumE]).toEqual([336, 250, 86, 25])
    // B-Opt1 / B-Opt2 unaffected; non-target CRUD stays absent
    expect(ns.getComponentContract('select')).toMatchObject({ status: 'found', canonicalType: 'select' })
    expect(ns.getComponentContract('picker')).toMatchObject({ status: 'found', canonicalType: 'picker' })
    expect(ns.getComponentContract('crud2').status).toBe('absent')
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
  })
})
