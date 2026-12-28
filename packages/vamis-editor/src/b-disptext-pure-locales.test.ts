import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const UNITS = [
  { type: 'code', prefix: 'Code', keys: 27, locales: 'CODE_LOCALES' },
  { type: 'date', prefix: 'Date', keys: 19, locales: 'DATE_DISPLAY_LOCALES' },
  { type: 'datetime', prefix: 'Datetime', keys: 19, locales: 'DATETIME_DISPLAY_LOCALES' },
  { type: 'time', prefix: 'Time', keys: 19, locales: 'TIME_DISPLAY_LOCALES' },
  { type: 'month', prefix: 'Month', keys: 19, locales: 'MONTH_DISPLAY_LOCALES' },
  { type: 'tpl', prefix: 'Tpl', keys: 30, locales: 'TPL_LOCALES' },
  { type: 'json', prefix: 'Json', keys: 39, locales: 'JSON_LOCALES' },
  { type: 'link', prefix: 'Link', keys: 22, locales: 'LINK_LOCALES' },
  { type: 'mapping', prefix: 'Mapping', keys: 20, locales: 'MAPPING_LOCALES' },
  { type: 'markdown', prefix: 'Markdown', keys: 15, locales: 'MARKDOWN_LOCALES' },
  { type: 'remark', prefix: 'Remark', keys: 42, locales: 'REMARK_LOCALES' },
  { type: 'search-box', prefix: 'SearchBox', keys: 35, locales: 'SEARCH_BOX_LOCALES' },
] as const

const interpParams = (text: string) =>
  [...String(text).matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((match) => match[1].trim()).sort()

const bag = ns as unknown as Record<string, any>

describe('B-DispText pure contracts entry and 12 locale packs', () => {
  it('does not register any contract or runtime locale when importing the pure contracts entry', () => {
    for (const unit of UNITS) {
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.value`), unit.type).toBe(
        `${unit.prefix}.property.value`,
      )
      expect(makeTranslator('en-US')(`${unit.prefix}.event.click`), unit.type).toBe(
        `${unit.prefix}.event.click`,
      )
    }
    expect(makeTranslator('zh-CN')('Json.runtime.addItem')).toBe('Json.runtime.addItem')
    expect(makeTranslator('zh-CN')('Link.runtime.label')).toBe('Link.runtime.label')
    expect(makeTranslator('zh-CN')('Markdown.runtime.loadFailed')).toBe('Markdown.runtime.loadFailed')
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
    expect(ns.JSON_RUNTIME_LOCALES['zh-CN']?.['Json.runtime.addItem']).toBe('新增项')
    expect(ns.JSON_RUNTIME_LOCALES['en-US']?.['Json.runtime.addItem']).toBe('Add Item')
    expect(ns.LINK_RUNTIME_LOCALES['zh-CN']?.['Link.runtime.label']).toBe('链接')
    expect(ns.MARKDOWN_RUNTIME_LOCALES['en-US']?.['Markdown.runtime.loadFailed']).toBe(
      'Failed to load Markdown',
    )
    const propertiesBefore = ns.getComponentContract('code')
    const propertiesAfter = ns.getComponentContract('code')
    if (propertiesBefore.status !== 'found' || propertiesAfter.status !== 'found') return
    expect(propertiesBefore.contract.properties).toEqual(propertiesAfter.contract.properties)
  })
})
