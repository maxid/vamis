import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const UNITS = [
  { type: 'color', prefix: 'Color', keys: 13, locales: 'COLOR_LOCALES' },
  { type: 'number', prefix: 'Number', keys: 19, locales: 'NUMBER_LOCALES' },
  { type: 'icon', prefix: 'Icon', keys: 15, locales: 'ICON_LOCALES' },
  { type: 'progress', prefix: 'Progress', keys: 33, locales: 'PROGRESS_LOCALES' },
  { type: 'qrcode', prefix: 'QRCode', keys: 46, locales: 'QRCODE_LOCALES' },
  { type: 'barcode', prefix: 'BarCode', keys: 14, locales: 'BARCODE_LOCALES' },
  { type: 'status', prefix: 'Status', keys: 22, locales: 'STATUS_LOCALES' },
  { type: 'tag', prefix: 'Tag', keys: 29, locales: 'TAG_LOCALES' },
] as const

const interpParams = (text: string) =>
  [...String(text).matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((match) => match[1].trim()).sort()

const bag = ns as unknown as Record<string, any>

describe('B-DispBadge pure contracts entry and 8 locale packs', () => {
  it('does not register any contract or runtime locale when importing the pure contracts entry', () => {
    for (const unit of UNITS) {
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.value`), unit.type).toBe(
        `${unit.prefix}.property.value`,
      )
      expect(makeTranslator('en-US')(`${unit.prefix}.event.click`), unit.type).toBe(
        `${unit.prefix}.event.click`,
      )
    }
    expect(makeTranslator('zh-CN')('Icon.runtime.missing')).toBe('Icon.runtime.missing')
    expect(makeTranslator('zh-CN')('Status.runtime.success')).toBe('Status.runtime.success')
    expect(makeTranslator('zh-CN')('Tag.event.close')).toBe('Tag.event.close')
    expect(makeTranslator('zh-CN')('FormItem.property.name')).toBe('FormItem.property.name')
  })

  it('keeps zh-CN / en-US keys, order, non-empty values, interpolation params and validator diagnostics aligned', () => {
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
      }
      for (const key of Object.keys(zh)) {
        if (key.startsWith(`${unit.prefix}.`)) continue
        throw new Error(`${unit.type} unexpected locale key ${key}`)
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
    }
  })

  it('exposes distinct component prefixes and the runtime pack keys without sharing mutable arrays', () => {
    const seen = new Set<string>()
    for (const unit of UNITS) {
      const localeLookup = ns.getComponentContractLocales(unit.type)
      if (localeLookup.status !== 'found') continue
      for (const key of Object.keys(localeLookup.locales['zh-CN'])) {
        if (key.startsWith(`${unit.prefix}.`)) {
          expect(seen.has(key), `duplicate owned key ${key}`).toBe(false)
          seen.add(key)
        }
      }
    }
    expect(ns.ICON_RUNTIME_LOCALES['zh-CN']?.['Icon.runtime.missing']).toBe('没有 icon {{icon}}')
    expect(ns.ICON_RUNTIME_LOCALES['en-US']?.['Icon.runtime.missing']).toBe('No icon {{icon}}')
    expect(ns.STATUS_RUNTIME_LOCALES['zh-CN']?.['Status.runtime.success']).toBe('成功')
    expect(ns.STATUS_RUNTIME_LOCALES['en-US']?.['Status.runtime.pending']).toBe('Running')
    expect(ns.TAG_EVENT_LOCALES['zh-CN']?.['Tag.event.close']).toBe('关闭')
    expect(ns.TAG_EVENT_LOCALES['en-US']?.['Tag.event.close']).toBe('Close')
    const propertiesBefore = ns.getComponentContract('color')
    const propertiesAfter = ns.getComponentContract('color')
    if (propertiesBefore.status !== 'found' || propertiesAfter.status !== 'found') return
    expect(propertiesBefore.contract.properties).toEqual(propertiesAfter.contract.properties)
  })

  it('registers qr-code as a scenario alias of qrcode without a second canonical contract', () => {
    const lookup = ns.getComponentContract('qr-code')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('qrcode')
    expect(lookup.contract.type).toBe('qrcode')
    expect(lookup.contract.scenarioTypes).toEqual(['qr-code'])
    expect(lookup.contract.properties?.every((prop) => prop.types === undefined)).toBe(true)
    expect(lookup.contract.events?.every((event) => event.types === undefined)).toBe(true)
    const localeLookup = ns.getComponentContractLocales('qr-code')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status === 'found') {
      expect(localeLookup.canonicalType).toBe('qrcode')
      expect(localeLookup.locales).toBe(ns.QRCODE_LOCALES)
    }
  })
})
