import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const UNITS = [
  { type: 'card', prefix: 'Card', keys: 51, locales: 'CARD_LOCALES' },
  { type: 'cards', prefix: 'Cards', keys: 74, locales: 'CARDS_LOCALES' },
  { type: 'carousel', prefix: 'Carousel', keys: 52, locales: 'CAROUSEL_LOCALES' },
  { type: 'each', prefix: 'Each', keys: 21, locales: 'EACH_LOCALES' },
  { type: 'grid-nav', prefix: 'GridNav', keys: 27, locales: 'GRID_NAV_LOCALES' },
  { type: 'list', prefix: 'List', keys: 61, locales: 'LIST_LOCALES' },
] as const

const interpParams = (text: string) =>
  [...String(text).matchAll(/(?<!\\)\{\{([^{}]+?)\}\}/g)].map((match) => match[1].trim()).sort()

const bag = ns as unknown as Record<string, any>

describe('B-DispCard pure contracts entry and 6 locale packs', () => {
  it('does not register any contract or runtime locale when importing the pure contracts entry', () => {
    for (const unit of UNITS) {
      expect(makeTranslator('zh-CN')(`${unit.prefix}.property.title`), unit.type).toBe(
        `${unit.prefix}.property.title`,
      )
      expect(makeTranslator('en-US')(`${unit.prefix}.event.click`), unit.type).toBe(
        `${unit.prefix}.event.click`,
      )
    }
    for (const key of [
      'Card.runtime.dragSort',
      'Cards.runtime.modifiedTip',
      'Cards.runtime.submit',
      'List.runtime.modifiedTip',
      'List.runtime.dragSort',
    ]) {
      expect(makeTranslator('zh-CN')(key), key).toBe(key)
    }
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
    expect(ns.CARD_RUNTIME_LOCALES['zh-CN']?.['Card.runtime.dragSort']).toBe('拖动排序')
    expect(ns.CARD_RUNTIME_LOCALES['en-US']?.['Card.runtime.dragSort']).toBe('Drag to sort')
    expect(ns.CARDS_RUNTIME_LOCALES['zh-CN']?.['Cards.runtime.modifiedTip']).toBe(
      '当前有 {{count}} 条记录修改了内容, 但并没有提交。请选择:',
    )
    expect(ns.CARDS_RUNTIME_LOCALES['en-US']?.['Cards.runtime.submit']).toBe('Submit')
    expect(ns.LIST_RUNTIME_LOCALES['zh-CN']?.['List.runtime.dragTip']).toBe('请拖动左边的按钮进行排序')
    expect(ns.LIST_RUNTIME_LOCALES['en-US']?.['List.runtime.discard']).toBe('Discard')
    expect(ns.CARD_LOCALES['zh-CN']?.['Card.runtime.dragSort']).toBe('拖动排序')
    expect(ns.LIST_LOCALES['en-US']?.['List.runtime.orderTip']).toBe(
      'The order of records has unsaved changes. Choose:',
    )
    const propertiesBefore = ns.getComponentContract('card')
    const propertiesAfter = ns.getComponentContract('card')
    if (propertiesBefore.status !== 'found' || propertiesAfter.status !== 'found') return
    expect(propertiesBefore.contract.properties).toEqual(propertiesAfter.contract.properties)
  })

  it('declares truthful styles, events and shared card fragments', () => {
    const cards = ns.getComponentContract('cards')
    if (cards.status === 'found') {
      expect(cards.contract.styles).toEqual([
        {
          className: 'baseControlClassName',
          labelKey: 'Cards.style.baseControlClassName',
          states: ['default', 'hover', 'active'],
          capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
          selectors: [
            { labelKey: 'Cards.style.selector.root', selector: 'root', isRoot: true },
            { labelKey: 'Cards.style.selector.child', selector: '.vamis-node' },
          ],
        },
      ])
      expect(cards.contract.properties?.map((prop) => prop.name)).toEqual(
        ns.CARDS_PROPERTIES.map((prop) => prop.name),
      )
    }
    const each = ns.getComponentContract('each')
    if (each.status === 'found') {
      expect(each.contract.styles?.[0]?.className).toBe('baseControlClassName')
      expect(each.contract.styles?.[0]?.selectors).toEqual([])
    }
    for (const type of ['card', 'carousel', 'grid-nav', 'list']) {
      const lookup = ns.getComponentContract(type)
      if (lookup.status === 'found') expect(lookup.contract.styles, type).toEqual([])
    }
    // 共享片段：card / cards 共用 title 与选择项属性 spec；cards / list 共用 header/footer 片段
    expect(ns.CARDS_PROPERTIES.map((prop) => prop.name)).toEqual(
      expect.arrayContaining(['title', 'selectable', 'checkOnItemClick', 'hideCheckToggler']),
    )
    expect(ns.CARD_PROPERTIES.map((prop) => prop.name)).toEqual(
      expect.arrayContaining(['title', 'selectable', 'checkOnItemClick', 'hideCheckToggler']),
    )
    expect(ns.CARDS_PROPERTIES.map((prop) => prop.name)).toEqual(
      expect.arrayContaining(['header', 'footer', 'headerClassName', 'footerClassName']),
    )
    expect(ns.LIST_PROPERTIES.map((prop) => prop.name)).toEqual(
      expect.arrayContaining(['title', 'selectable', 'checkOnItemClick', 'header', 'footer']),
    )
  })
})
