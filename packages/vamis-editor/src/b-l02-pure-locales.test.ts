import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import {
  COLLAPSE_CONTRACT,
  COLLAPSE_GROUP_CONTRACT,
  COLLAPSE_GROUP_NON_PROPERTY_FIELDS,
  COLLAPSE_NON_PROPERTY_FIELDS,
  PAGINATION_CONTRACT,
  PAGINATION_NON_PROPERTY_FIELDS,
  PAGINATION_WRAPPER_CONTRACT,
  PAGINATION_WRAPPER_NON_PROPERTY_FIELDS,
  PORTLET_CONTRACT,
  PORTLET_NON_PROPERTY_FIELDS,
  TABS_CONTRACT,
  TABS_NON_PROPERTY_FIELDS,
  getComponentContract,
  getComponentContractLocales,
  validateComponentContractLocales,
} from '@maxid-open/vamis/contracts'

const CANONICALS = [
  { type: 'pagination-wrapper', contract: PAGINATION_WRAPPER_CONTRACT, nonProps: PAGINATION_WRAPPER_NON_PROPERTY_FIELDS, samples: ['PaginationWrapper.property.perPage', 'PaginationWrapper.placeholder', 'PaginationWrapper.event.click'] },
  { type: 'pagination', contract: PAGINATION_CONTRACT, nonProps: PAGINATION_NON_PROPERTY_FIELDS, samples: ['Pagination.property.mode', 'Pagination.event.change', 'Pagination.event.click'] },
  { type: 'collapse', contract: COLLAPSE_CONTRACT, nonProps: COLLAPSE_NON_PROPERTY_FIELDS, samples: ['Collapse.property.title', 'Collapse.event.collapse', 'Collapse.event.click'] },
  { type: 'collapse-group', contract: COLLAPSE_GROUP_CONTRACT, nonProps: COLLAPSE_GROUP_NON_PROPERTY_FIELDS, samples: ['CollapseGroup.property.activeKey', 'CollapseGroup.event.change'] },
  { type: 'portlet', contract: PORTLET_CONTRACT, nonProps: PORTLET_NON_PROPERTY_FIELDS, samples: ['Portlet.property.tabsMode', 'Portlet.defaultTabTitle', 'Portlet.event.change'] },
  { type: 'tabs', contract: TABS_CONTRACT, nonProps: TABS_NON_PROPERTY_FIELDS, samples: ['Tabs.property.tabsMode', 'Tabs.style.titleControlClassName', 'Tabs.defaultTabTitle', 'Tabs.event.delete'] },
]

describe('B-L02 pure contracts entry locale side-effect invariant', () => {
  it('exposes all 6 canonical contracts/locales with zero validation diagnostics and zero non-property overlap without registering metadata or runtime keys on pure import', () => {
    for (const item of CANONICALS) {
      const lookup = getComponentContract(item.type)
      expect(lookup.status).toBe('found')
      const localeLookup = getComponentContractLocales(item.type)
      expect(localeLookup.status).toBe('found')
      if (lookup.status !== 'found' || localeLookup.status !== 'found') return
      expect(lookup.contract).toBe(item.contract)
      expect(lookup.canonicalType).toBe(item.type)
      expect(validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
      const names = new Set((lookup.contract.properties || []).map((p) => p.name))
      for (const key of Object.keys(item.nonProps)) expect(names.has(key)).toBe(false)
      for (const key of item.samples) {
        expect(makeTranslator('zh-CN')(key)).toBe(key)
        expect(makeTranslator('en-US')(key)).toBe(key)
      }
    }
    expect(makeTranslator('zh-CN')('Panel.collapse')).toBe('折叠')
    expect(makeTranslator('en-US')('Panel.collapse')).toBe('Collapse')
    expect(makeTranslator('zh-CN')('Tabs.close')).toBe('关闭')
    expect(makeTranslator('en-US')('Tabs.close')).toBe('Close')
    expect(makeTranslator('en-US')('Pagination.prev')).toBe('Previous page')
    expect(makeTranslator('zh-CN')('more')).toBe('更多')
    expect(makeTranslator('en-US')('more')).toBe('More')
  })
})
