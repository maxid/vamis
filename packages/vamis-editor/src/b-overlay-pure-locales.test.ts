import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const UNITS = [
  { type: 'dialog', prefix: 'Dialog', keys: 56, locales: 'DIALOG_LOCALES' },
  { type: 'drawer', prefix: 'Drawer', keys: 56, locales: 'DRAWER_LOCALES' },
] as const

const interpParams = (text: string) =>
  [...String(text).matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((match) => match[1].trim()).sort()

const bag = ns as unknown as Record<string, any>

describe('B-Overlay pure contracts entry and locale packs', () => {
  it('does not register component locales when importing the pure contracts entry', () => {
    for (const unit of UNITS) {
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.title`)).toBe(`${unit.prefix}.property.title`)
      expect(makeTranslator('zh-CN')(`${unit.prefix}.group.basic`)).toBe(`${unit.prefix}.group.basic`)
      expect(makeTranslator('en-US')(`${unit.prefix}.event.confirm`)).toBe(`${unit.prefix}.event.confirm`)
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.title`)).not.toBe('标题')
    }
  })

  it('keeps zh-CN / en-US keys, order, values, interpolation params and validator diagnostics aligned', () => {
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
      for (const action of lookup.contract.actions || []) {
        expect(zh[action.actionLabel], `${unit.type} ${action.actionLabel}`).toBeTruthy()
        expect(en[action.actionLabel], `${unit.type} ${action.actionLabel}`).toBeTruthy()
        if (action.description) {
          expect(zh[action.description], `${unit.type} ${action.description}`).toBeTruthy()
          expect(en[action.description], `${unit.type} ${action.description}`).toBeTruthy()
        }
      }
      for (const style of lookup.contract.styles || []) {
        expect(zh[style.labelKey], `${unit.type} ${style.labelKey}`).toBeTruthy()
        expect(en[style.labelKey], `${unit.type} ${style.labelKey}`).toBeTruthy()
        for (const selector of style.selectors || []) {
          expect(zh[selector.labelKey], `${unit.type} ${selector.labelKey}`).toBeTruthy()
          expect(en[selector.labelKey], `${unit.type} ${selector.labelKey}`).toBeTruthy()
        }
      }
      totalKeys += Object.keys(zh).length
    }
    expect(totalKeys).toBe(112)
  })

  it('keeps the two locale packs isolated and exposes all shared Overlay fragment keys', () => {
    const seen = new Set<string>()
    for (const unit of UNITS) {
      const lookup = ns.getComponentContractLocales(unit.type)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') continue
      for (const key of Object.keys(lookup.locales['zh-CN'])) {
        expect(seen.has(key), `duplicate owned key ${key}`).toBe(false)
        seen.add(key)
      }
    }
    const dialog = ns.DIALOG_LOCALES
    const drawer = ns.DRAWER_LOCALES
    for (const field of [
      'title', 'body', 'width', 'height', 'actions', 'data', 'name',
      'headerClassName', 'bodyClassName', 'footerClassName', 'confirm',
    ]) {
      expect(dialog['zh-CN'][`Dialog.property.${field}`], `dialog shared ${field}`).toBeTruthy()
      expect(dialog['en-US'][`Dialog.property.${field}`], `dialog shared ${field} en`).toBeTruthy()
      expect(drawer['zh-CN'][`Drawer.property.${field}`], `drawer shared ${field}`).toBeTruthy()
      expect(drawer['en-US'][`Drawer.property.${field}`], `drawer shared ${field} en`).toBeTruthy()
    }
    expect(dialog['zh-CN']['Dialog.property.title']).toBe('标题')
    expect(dialog['en-US']['Dialog.property.title']).toBe('Title')
    expect(drawer['zh-CN']['Drawer.property.position']).toBe('弹出方向')
    expect(drawer['en-US']['Drawer.property.position']).toBe('Position')
  })
})
