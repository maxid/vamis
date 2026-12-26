import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import type { ComponentContract } from '@maxid-open/vamis/contracts'

const PACKS = [
  { type: 'button-group', key: 'BUTTON_GROUP', sample: 'ButtonGroup.property.btnLevel', runtimeSample: 'ButtonGroup.event.click' },
  { type: 'button-toolbar', key: 'BUTTON_TOOLBAR', sample: 'ButtonToolbar.property.buttons', runtimeSample: 'ButtonToolbar.event.click' },
  { type: 'breadcrumb', key: 'BREADCRUMB', sample: 'Breadcrumb.property.tooltipPosition', runtimeSample: 'Breadcrumb.dropdown' },
  { type: 'anchor-nav', key: 'ANCHOR_NAV', sample: 'AnchorNav.property.linkClassName', runtimeSample: 'AnchorNav.event.click' },
  { type: 'tooltip-wrapper', key: 'TOOLTIP_WRAPPER', sample: 'TooltipWrapper.property.tooltipStyle', runtimeSample: 'TooltipWrapper.event.mouseenter' },
  { type: 'popOver', key: 'POP_OVER', canonical: 'popover', sample: 'PopOver.property.popOverEnabled', runtimeSample: 'PopOver.viewDetail' },
  { type: 'custom', key: 'CUSTOM', sample: 'Custom.property.cssVars', runtimeSample: 'Custom.property.onMount' },
  { type: 'dropdown-button', key: 'DROPDOWN_BUTTON', sample: 'DropdownButton.property.mobileUI', runtimeSample: 'DropdownButton.property.btnClassName' },
  { type: 'nav', key: 'NAV', sample: 'Nav.property.overflow', runtimeSample: 'Nav.clearSearch' },
] as const

describe('B-F01 pure contracts entry locale side-effect invariant', () => {
  it('exports all 9 canonical contract/locale pairs with zero validation diagnostics, pairwise disjoint locale keys and no import-time locale registration', () => {
    const seenKeys = new Set<string>()
    for (const item of PACKS) {
      const canonical = 'canonical' in item ? item.canonical : item.type
      const lookup = ns.getComponentContract(item.type)
      expect(lookup.status).toBe('found')
      const localeLookup = ns.getComponentContractLocales(item.type)
      expect(localeLookup.status).toBe('found')
      if (lookup.status !== 'found' || localeLookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(canonical)
      const contract = lookup.contract as ComponentContract
      expect(contract).toBe((ns as unknown as Record<string, ComponentContract>)[`${item.key}_CONTRACT`])
      expect(ns.validateComponentContractLocales(contract, localeLookup.locales)).toEqual([])
      const nonProps = (ns as unknown as Record<string, Record<string, unknown>>)[`${item.key}_NON_PROPERTY_FIELDS`]
      const propNames = new Set((contract.properties || []).map((p) => p.name))
      for (const key of Object.keys(nonProps)) expect(propNames.has(key), `${canonical} NON_PROPERTY overlap ${key}`).toBe(false)
      for (const key of Object.keys(localeLookup.locales['zh-CN'])) {
        expect(seenKeys.has(key), `duplicate locale key across B-F01 packs: ${key}`).toBe(false)
        seenKeys.add(key)
      }
      expect(makeTranslator('zh-CN')(item.sample)).toBe(item.sample)
      expect(makeTranslator('en-US')(item.sample)).toBe(item.sample)
      expect(makeTranslator('en-US')(item.runtimeSample)).toBe(item.runtimeSample)
    }

    // popOver unitKey consistency with generator fallback `contract:${tokens[0].toLowerCase()}` and canonical popover.
    expect(`contract:${'popOver'.toLowerCase()}`).toBe('contract:popover')
    expect(ns.getComponentContract('popover').status).toBe('found')

    // Core keys reused rather than duplicated in component packs.
    expect(makeTranslator('zh-CN')('search')).toBe('搜索')
    expect(makeTranslator('en-US')('search')).toBe('Search')
    expect(makeTranslator('zh-CN')('Image.scrollPrev')).toBe('向左滚动')
    expect(makeTranslator('en-US')('Image.scrollPrev')).toBe('Scroll left')
    expect(makeTranslator('zh-CN')('placeholder.enter')).toBe('请输入')
    expect(makeTranslator('en-US')('placeholder.enter')).toBe('Enter')
    expect(ns.NAV_LOCALES['zh-CN'].search).toBeUndefined()
    expect(ns.NAV_LOCALES['zh-CN']['Image.scrollPrev']).toBeUndefined()
    expect(ns.NAV_LOCALES['zh-CN']['placeholder.enter']).toBeUndefined()
  })
})
