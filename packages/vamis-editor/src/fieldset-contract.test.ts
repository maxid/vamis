import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'
import { resolveEditorEvents } from './event-actions'

describe('B-FormCore canonical fieldset contract', () => {
  it('exposes fieldset via public query with initial toggle properties, empty styles/events and pure exports', () => {
    const lookup = ns.getComponentContract('fieldset')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    expect(lookup.canonicalType).toBe('fieldset')
    expect(lookup.contract.protocol).toBe(1)
    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const names = lookup.contract.properties?.map((p) => p.name) || []
    expect(names).toEqual(expect.arrayContaining(['collapsable', 'collapsed', 'titlePosition', 'mountOnEnter', 'unmountOnExit', 'showArrow']))
    const byName = new Map(lookup.contract.properties?.map((p) => [p.name, p]))
    expect(byName.get('collapsable')).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(byName.get('showArrow')?.defaultValue).toBe(true)
    expect(byName.get('titlePosition')?.options?.map((o) => o.value)).toEqual(['top', 'bottom'])

    const localeLookup = ns.getComponentContractLocales('fieldset')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(makeTranslator('zh-CN')('FieldSet.property.title')).toBe('FieldSet.property.title')

    const bag = ns as unknown as Record<string, unknown>
    expect(lookup.contract).toBe(bag.FIELD_SET_CONTRACT)
    expect(localeLookup.locales).toBe(bag.FIELD_SET_LOCALES)
  })
})

describe('B-FormCore fieldset full audit fields and alias events', () => {
  it('declares only real SFC/FormLayout consumed fields (15) with 3 host mouse events and canonical fieldSet alias resolution', () => {
    const lookup = ns.getComponentContract('fieldset')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const expected = [
      'title', 'collapsable', 'collapsed', 'titlePosition', 'collapseTitle',
      'mountOnEnter', 'unmountOnExit', 'showArrow', 'expandIcon', 'subFormMode',
      'headingClassName', 'bodyClassName', 'body', 'label', 'mode',
    ]
    expect(lookup.contract.properties?.map((p) => p.name)).toEqual(expected)
    expect(lookup.contract.styles).toEqual([])
    expect(lookup.contract.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])
    const byName = new Map(lookup.contract.properties?.map((p) => [p.name, p]))
    expect(byName.get('expandIcon')).toMatchObject({ valueType: 'schema', edit: 'custom' })
    expect(byName.get('body')).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(byName.get('subFormHorizontal')).toBeUndefined()

    const aliasLookup = ns.getComponentContract('fieldSet')
    expect(aliasLookup.status).toBe('found')
    if (aliasLookup.status === 'found') expect(aliasLookup.canonicalType).toBe('fieldset')
    const aliasEvents = resolveEditorEvents({ type: 'fieldSet', includeGeneric: true })
    expect(aliasEvents.source).toBe('contract')
    expect(aliasEvents.events?.map((e) => e.eventName)).toEqual(['click', 'mouseenter', 'mouseleave'])

    const localeLookup = ns.getComponentContractLocales('fieldset')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    expect(localeLookup.locales['zh-CN']['FieldSet.event.click']).toBe('点击')
    expect(localeLookup.locales['en-US']['FieldSet.event.mouseenter']).toBe('Mouse enter')
    expect(localeLookup.locales['zh-CN']['FormItem.property.label']).toBe('标题')

    const bag = ns as unknown as Record<string, any>
    expect(bag.FIELD_SET_NON_PROPERTY_FIELDS.collapseHeader.owner).toContain('collapseTitle')
    for (const key of Object.keys(bag.FIELD_SET_NON_PROPERTY_FIELDS)) expect(expected).not.toContain(key)
  })
})
