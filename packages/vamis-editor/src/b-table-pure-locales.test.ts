import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const UNITS = [
  { type: 'table', prefix: 'Table', locales: 'TABLE_LOCALES', runtime: 'TABLE_RUNTIME_LOCALES' },
  { type: 'table2', prefix: 'Table2', locales: 'TABLE2_LOCALES', runtime: 'TABLE2_RUNTIME_LOCALES' },
  { type: 'table-view', prefix: 'TableView', locales: 'TABLE_VIEW_LOCALES', runtime: '' },
] as const

const interpParams = (text: string) =>
  [...String(text).matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((match) => match[1].trim()).sort()

const bag = ns as unknown as Record<string, any>

function collectSchemaTitles(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) collectSchemaTitles(item, out)
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (key === 'title' && typeof item === 'string') out.push(item)
      else collectSchemaTitles(item, out)
    }
  }
  return out
}

describe('B-TABLE pure contracts entry and locale packs', () => {
  it('does not register component locales when importing the pure contracts entry', () => {
    for (const unit of UNITS) {
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.name`)).toBe(`${unit.prefix}.property.name`)
      expect(makeTranslator('zh-CN')(`${unit.prefix}.group.basic`)).toBe(`${unit.prefix}.group.basic`)
      if (unit.type !== 'table-view') {
        expect(makeTranslator('zh-CN')(`${unit.prefix}.column.label`)).toBe(`${unit.prefix}.column.label`)
      }
    }
  })

  it('keeps zh-CN / en-US keys, order, values, interpolation params and validator diagnostics aligned', () => {
    for (const unit of UNITS) {
      const lookup = ns.getComponentContract(unit.type)
      expect(lookup.status, unit.type).toBe('found')
      if (lookup.status !== 'found') continue
      const localeLookup = ns.getComponentContractLocales(unit.type)
      expect(localeLookup.status, unit.type).toBe('found')
      if (localeLookup.status !== 'found') continue
      expect(localeLookup.locales, unit.type).toBe(bag[unit.locales])
      expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales), unit.type).toEqual([])
      const zh = localeLookup.locales['zh-CN']
      const en = localeLookup.locales['en-US']
      expect(Object.keys(zh), unit.type).toEqual(Object.keys(en))
      for (const key of Object.keys(zh)) {
        expect(String(zh[key]).trim(), `${unit.type} zh ${key}`).not.toBe('')
        expect(String(en[key]).trim(), `${unit.type} en ${key}`).not.toBe('')
        expect(interpParams(zh[key]), `${unit.type} interpolation ${key}`).toEqual(interpParams(en[key]))
        expect(key.startsWith(`${unit.prefix}.`), `${unit.type} unexpected locale key ${key}`).toBe(true)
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
        for (const title of collectSchemaTitles(event.dataSchema)) {
          if (!title.startsWith(`${unit.prefix}.`)) continue
          expect(zh[title], `${unit.type} dataSchema ${title}`).toBeTruthy()
          expect(en[title], `${unit.type} dataSchema ${title}`).toBeTruthy()
        }
      }
      for (const action of lookup.contract.actions || []) {
        expect(zh[action.actionLabel], `${unit.type} ${action.actionLabel}`).toBeTruthy()
        expect(en[action.actionLabel], `${unit.type} ${action.actionLabel}`).toBeTruthy()
        if (action.description) {
          expect(zh[action.description], `${unit.type} ${action.description}`).toBeTruthy()
          expect(en[action.description], `${unit.type} ${action.description}`).toBeTruthy()
        }
      }
      if (unit.runtime) {
        const runtimeZh = bag[unit.runtime]['zh-CN']
        const runtimeEn = bag[unit.runtime]['en-US']
        expect(Object.keys(runtimeZh).sort(), `${unit.type} runtime zh`).toEqual(Object.keys(runtimeEn).sort())
        for (const key of Object.keys(runtimeZh)) {
          expect(zh[key], `${unit.type} runtime merged zh ${key}`).toBe(runtimeZh[key])
          expect(en[key], `${unit.type} runtime merged en ${key}`).toBe(runtimeEn[key])
          expect(key.startsWith(`${unit.prefix}.runtime.`), `${unit.type} runtime key ${key}`).toBe(true)
        }
        expect(Object.keys(runtimeZh).length, `${unit.type} runtime keys`).toBeGreaterThan(0)
      }
    }
  })

  it('contains shared column-field and table-view capacity locale keys for both languages', () => {
    for (const prefix of ['Table', 'Table2']) {
      const lookup = ns.getComponentContract(prefix.toLowerCase())
      if (lookup.status !== 'found') throw new Error(prefix)
      const locales = ns.getComponentContractLocales(prefix.toLowerCase())
      if (locales.status !== 'found') throw new Error(prefix)
      for (const spec of ns.TABLE_COLUMN_FIELD_SPECS) {
        for (const language of ['zh-CN', 'en-US'] as const) {
          expect(String(locales.locales[language][`${prefix}.column.${spec.name}`] || '').trim()).not.toBe('')
          for (const option of spec.options || []) {
            expect(
              String(locales.locales[language][`${prefix}.column.${spec.name}.option.${option.value}`] || '').trim(),
            ).not.toBe('')
          }
        }
      }
    }
    const view = ns.getComponentContractLocales('table-view')
    if (view.status !== 'found') throw new Error('table-view')
    for (const spec of ns.TABLE_VIEW_CAPACITY_SPECS) {
      for (const language of ['zh-CN', 'en-US'] as const) {
        expect(String(view.locales[language][`TableView.view.${spec.scope}.${spec.name}`] || '').trim()).not.toBe('')
      }
    }
  })

  it('keeps the shared table column capability fragment free of editor runtime side effects', () => {
    expect(ns.TABLE_COLUMN_FIELD_SPECS.length).toBeGreaterThan(20)
    expect(ns.TABLE_COLUMN_FIELD_SPECS.some((spec) => spec.name === 'children')).toBe(true)
    expect(ns.TABLE_COLUMN_FIELD_SPECS.some((spec) => spec.name === 'quickEdit')).toBe(true)
    expect(Object.keys(bag).some((key) => key.includes('registerLocale'))).toBe(false)
  })
})
