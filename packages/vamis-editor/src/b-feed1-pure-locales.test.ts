import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const UNITS = [
  { type: 'alert', prefix: 'Alert', keys: 31, locales: 'ALERT_LOCALES' },
  { type: 'spinner', prefix: 'Spinner', keys: 29, locales: 'SPINNER_LOCALES' },
  { type: 'avatar', prefix: 'Avatar', keys: 35, locales: 'AVATAR_LOCALES' },
  { type: 'toast', prefix: 'Toast', keys: 23, locales: 'TOAST_LOCALES' },
  { type: 'badge', prefix: 'Badge', keys: 26, locales: 'BADGE_LOCALES' },
] as const

const interpParams = (text: string) =>
  [...String(text).matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((match) => match[1].trim()).sort()

const bag = ns as unknown as Record<string, any>

describe('B-Feed1 pure contracts entry and 5 locale packs', () => {
  it('does not register any component locale when importing the pure contracts entry', () => {
    for (const unit of UNITS) {
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.badge`), unit.type).not.toBe(
        unit.locales === 'BADGE_LOCALES' ? '角标类型' : '',
      )
      expect(makeTranslator('zh-CN')(`${unit.prefix}.group.basic`), unit.type).toBe(`${unit.prefix}.group.basic`)
      expect(makeTranslator('en-US')(`${unit.prefix}.property.level`), unit.type).toBe(`${unit.prefix}.property.level`)
    }
    for (const key of [
      'Alert.event.close',
      'Alert.event.data.data',
      'Toast.property.items',
      'Badge.property.mode',
    ]) {
      expect(makeTranslator('zh-CN')(key), key).toBe(key)
    }
    // 运行时固定文案复用 core 既有键，不在本批词包重复打包
    expect(makeTranslator('zh-CN')('Alert.close')).toBe('关闭提示')
    expect(makeTranslator('en-US')('Alert.close')).toBe('Close alert')
    expect(makeTranslator('zh-CN')('Toast.fallback')).toBe('提示')
    expect(makeTranslator('en-US')('Toast.fallback')).toBe('Notice')
  })

  it('keeps zh-CN / en-US keys, order, non-empty values, interpolation params and validator diagnostics aligned', () => {
    let totalKeys = 0
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status, unit.type).toBe('found')
      if (lookup.status !== 'found') continue
      const localeLookup = ns.getComponentContractLocales(unit.type)
      expect(localeLookup.status, unit.type).toBe('found')
      if (localeLookup.status !== 'found') continue
      expect(localeLookup.locales, unit.type).toBe(bag[unit.locales])
      expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
      const zh = localeLookup.locales['zh-CN']
      const en = localeLookup.locales['en-US']
      expect(Object.keys(zh), unit.type).toEqual(Object.keys(en))
      expect(Object.keys(zh), `${unit.type} key count`).toHaveLength(unit.keys)
      for (const key of Object.keys(zh)) {
        expect(String(zh[key]).trim(), `${unit.type} zh ${key}`).not.toBe('')
        expect(String(en[key]).trim(), `${unit.type} en ${key}`).not.toBe('')
        expect(interpParams(zh[key]), `${unit.type} interpolation ${key}`).toEqual(interpParams(en[key]))
        expect(key.startsWith(`${unit.prefix}.`), `${unit.type} unexpected locale key ${key}`).toBe(true)
        expect(key.includes('.runtime.'), `${unit.type} should not ship fake runtime keys`).toBe(false)
      }
      for (const prop of lookup.contract.properties || []) {
        expect(zh[prop.labelKey], `${unit.type} ${prop.labelKey}`).toBeTruthy()
        expect(en[prop.labelKey], `${unit.type} ${prop.labelKey}`).toBeTruthy()
        for (const option of prop.options || []) {
          expect(zh[option.labelKey], `${unit.type} ${option.labelKey}`).toBeTruthy()
          expect(en[option.labelKey], `${unit.type} ${option.labelKey}`).toBeTruthy()
        }
      }
      for (const event of lookup.contract.events || []) {
        expect(zh[event.eventLabel], `${unit.type} ${event.eventLabel}`).toBeTruthy()
        expect(en[event.eventLabel], `${unit.type} ${event.eventLabel}`).toBeTruthy()
        if (event.description) {
          expect(zh[event.description], `${unit.type} ${event.description}`).toBeTruthy()
          expect(en[event.description], `${unit.type} ${event.description}`).toBeTruthy()
        }
      }
      totalKeys += Object.keys(zh).length
    }
    expect(totalKeys).toBe(144)
  })

  it('keeps the five locale packs isolated from each other', () => {
    const seen = new Set<string>()
    for (const unit of UNITS) {
      const localeLookup = ns.getComponentContractLocales(unit.type)
      if (localeLookup.status !== 'found') continue
      for (const key of Object.keys(localeLookup.locales['zh-CN'])) {
        expect(seen.has(key), `duplicate owned key ${key}`).toBe(false)
        seen.add(key)
      }
    }
  })
})
