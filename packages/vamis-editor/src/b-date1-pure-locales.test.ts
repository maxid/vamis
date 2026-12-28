import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const UNITS = [
  { type: 'input-date', pascal: 'InputDate', keys: 117, aliases: ['input-datetime', 'input-time'] },
  { type: 'input-month', pascal: 'InputMonth', keys: 117, aliases: [] },
  { type: 'input-quarter', pascal: 'InputQuarter', keys: 117, aliases: [] },
  { type: 'input-year', pascal: 'InputYear', keys: 117, aliases: [] },
] as const

const interpParams = (s: string) => [...s.matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((m) => m[1].trim()).sort()

describe('B-Date1 pure contracts entry and 4 locale pack invariants', () => {
  it('registers zero contract locale strings on pure import', () => {
    for (const u of UNITS) {
      expect(makeTranslator('zh-CN')(`${u.pascal}.property.format`), u.type).toBe(`${u.pascal}.property.format`)
      expect(makeTranslator('en-US')(`${u.pascal}.event.change`)).toBe(`${u.pascal}.event.change`)
    }
    expect(makeTranslator('zh-CN')('FormItem.property.name')).toBe('FormItem.property.name')
  })

  it('exposes 4 canonical contracts with 264 properties, 24 events, empty styles and disjoint prefixed locales', () => {
    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const sharedValues = new Map<string, string>()
    let sumP = 0
    let sumAuto = 0
    let sumCustom = 0
    let sumE = 0
    const seenOwnKeys = new Set<string>()

    for (const u of UNITS) {
      const upper = u.type.replace(/-/g, '_').toUpperCase()
      const lookup = ns.getComponentContract(u.type)
      expect(lookup.status, u.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(u.type)
      expect(lookup.contract).toBe(bag[`${upper}_CONTRACT`])
      expect(lookup.contract.protocol).toBe(1)
      expect(lookup.contract.type).toBe(u.type)
      expect(lookup.contract.scenarioTypes).toEqual(u.aliases.length ? ['input-datetime', 'input-time'] : undefined)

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
      expect(props, u.type).toHaveLength(66)
      expect(new Set(names).size).toBe(66)
      expect(props.filter((p) => p.edit === 'auto')).toHaveLength(49)
      expect(props.filter((p) => p.edit === 'custom')).toHaveLength(17)
      sumP += props.length
      sumAuto += 49
      sumCustom += 17
      sumE += lookup.contract.events?.length || 0

      for (const p of props) {
        if (p.labelKey.startsWith('FormItem.property.')) {
          expect(p.labelKey).toBe(fiMap.get(p.name).labelKey)
          expect(p.valueType).toBe(fiMap.get(p.name).valueType)
          expect(p.edit).toBe(fiMap.get(p.name).edit)
        } else {
          expect(p.labelKey.startsWith(`${u.pascal}.property.`), `${u.type} own ${p.labelKey}`).toBe(true)
        }
      }

      for (const key of Object.keys(loc.locales['zh-CN'])) {
        if (key.startsWith('FormItem.')) {
          if (sharedValues.has(key)) expect(loc.locales['zh-CN'][key], `G4 value ${key}`).toBe(sharedValues.get(key))
          else sharedValues.set(key, loc.locales['zh-CN'][key])
        } else {
          expect(key.startsWith(`${u.pascal}.`), `${u.type} locale key ${key}`).toBe(true)
          expect(seenOwnKeys.has(key), `duplicate own key ${key}`).toBe(false)
          seenOwnKeys.add(key)
          expect(loc.locales['zh-CN'][key]).not.toBe(loc.locales['en-US'][key])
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
      expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['change', 'focus', 'blur', 'click', 'mouseenter', 'mouseleave'])
    }

    expect([sumP, sumAuto, sumCustom, sumE]).toEqual([264, 196, 68, 24])
    for (const alias of ['input-datetime', 'input-time']) {
      expect(ns.getComponentContract(alias)).toMatchObject({ status: 'found', canonicalType: 'input-date' })
    }
    expect(ns.getComponentContract('input-date-range').status).toBe('found')
    expect(ns.getComponentContract('input-month-range').status).toBe('found')
    expect(ns.getComponentContract('condition-builder').status).toBe('absent')
  })
})
