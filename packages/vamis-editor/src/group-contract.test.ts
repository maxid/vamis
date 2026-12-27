import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

describe('B-FormCore canonical group contract', () => {
  it('exposes group via public query with initial own properties, empty styles/events and pure exported contract/locales', () => {
    const lookup = ns.getComponentContract('group')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('group')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const names = lookup.contract.properties?.map((p) => p.name) || []
    expect(names).toEqual(expect.arrayContaining(['body', 'direction', 'gap', 'subFormMode']))
    const byName = new Map(lookup.contract.properties?.map((p) => [p.name, p]))
    expect(byName.get('body')).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(byName.get('direction')?.options?.map((o) => o.value)).toEqual(['horizontal', 'vertical'])
    expect(byName.get('gap')?.options?.map((o) => o.value)).toEqual(['xs', 'sm', 'normal'])
    expect(byName.get('subFormMode')?.options?.map((o) => o.value)).toEqual(['normal', 'inline', 'horizontal'])

    const localeLookup = ns.getComponentContractLocales('group')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(localeLookup.canonicalType).toBe('group')
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(makeTranslator('zh-CN')('Group.property.gap')).toBe('Group.property.gap')

    const bag = ns as unknown as Record<string, unknown>
    expect(lookup.contract).toBe(bag.GROUP_CONTRACT)
    expect(localeLookup.locales).toBe(bag.GROUP_LOCALES)
    const nonProps = bag.GROUP_NON_PROPERTY_FIELDS as Record<string, unknown>
    for (const key of Object.keys(nonProps)) expect(names).not.toContain(key)
  })
})

describe('B-FormCore group full audit subset and host events', () => {
  it('reuses the exact G4 FormItem(container) fragment subset and exposes 3 real host mouse events with empty styles', () => {
    const lookup = ns.getComponentContract('group')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const expectedProps = [
      'body', 'direction', 'gap', 'subFormMode',
      'label', 'description', 'labelRemark', 'remark',
      'mode', 'labelAlign', 'labelWidth', 'labelOverflow', 'labelClassName', 'inputClassName',
    ]
    expect(lookup.contract.properties?.map((p) => p.name)).toEqual(expectedProps)
    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const localeLookup = ns.getComponentContractLocales('group')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(localeLookup.locales['zh-CN']['Group.event.click']).toBe('点击')
    expect(localeLookup.locales['en-US']['Group.event.click']).toBe('Click')
    expect(localeLookup.locales['zh-CN']['FormItem.property.label']).toBe('标题')
    expect(localeLookup.locales['en-US']['FormItem.property.label']).toBe('Label')
    const bag = ns as unknown as Record<string, any>
    expect(bag.GROUP_NON_PROPERTY_FIELDS.columnRatio.owner).toContain('body[i].columnRatio')
    for (const key of Object.keys(bag.GROUP_NON_PROPERTY_FIELDS)) {
      expect(expectedProps).not.toContain(key)
    }
  })
})
