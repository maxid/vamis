import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import * as C from '@maxid-open/vamis/contracts'

const EXPECTED_OPTIONS_BASE = [
  'options',
  'source',
  'autoComplete',
  'labelField',
  'valueField',
  'multiple',
  'joinValues',
  'extractValue',
  'delimiter',
  'creatable',
  'clearable',
]

const EXPECTED_OPTIONS_SEARCH = [
  'searchable',
  'searchApi',
  'filterOption',
  'selectFirst',
  'checkAll',
  'checkAllBySearch',
  'hideSelected',
]

describe('G4 Options shared property fragment factories', () => {
  it('separates InputText-shared base options fields from selector-only search/selection fields with independent deep copies', () => {
    const m = C as Record<string, any>
    expect(typeof m.createOptionsBaseProperties).toBe('function')
    expect(typeof m.createOptionsSearchProperties).toBe('function')
    expect(typeof m.createOptionsProperties).toBe('function')

    const base = m.createOptionsBaseProperties() as ComponentPropertyContract[]
    const search = m.createOptionsSearchProperties() as ComponentPropertyContract[]
    const all = m.createOptionsProperties() as ComponentPropertyContract[]

    expect(base.map((p) => p.name)).toEqual(EXPECTED_OPTIONS_BASE)
    expect(search.map((p) => p.name)).toEqual(EXPECTED_OPTIONS_SEARCH)
    expect(all.map((p) => p.name)).toEqual([...EXPECTED_OPTIONS_BASE, ...EXPECTED_OPTIONS_SEARCH])
    expect(new Set(all.map((p) => p.name)).size).toBe(all.length)

    const formItemNames = new Set(m.createFormItemProperties().map((p: ComponentPropertyContract) => p.name))
    for (const prop of all) {
      expect(formItemNames.has(prop.name), `no FormItem overlap for ${prop.name}`).toBe(false)
      expect(prop.labelKey).toBe(`Options.property.${prop.name}`)
    }

    const byName = new Map(all.map((p) => [p.name, p]))
    expect(byName.get('options')).toMatchObject({ valueType: 'array', edit: 'custom' })
    expect(byName.get('options')!.defaultValue).toBeUndefined()
    expect(byName.get('source')).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(byName.get('autoComplete')).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(byName.get('autoComplete')!.accepts).toBeUndefined()
    expect(byName.get('labelField')!.defaultValue).toBeUndefined()
    expect(byName.get('valueField')!.defaultValue).toBeUndefined()
    expect(byName.get('delimiter')!.defaultValue).toBeUndefined()
    expect(byName.get('joinValues')).toMatchObject({ valueType: 'boolean', edit: 'auto', defaultValue: true })
    expect(byName.get('creatable')).toMatchObject({ valueType: 'boolean', edit: 'auto' })
    expect(byName.get('creatable')!.defaultValue).toBeUndefined()
    expect(byName.get('checkAllBySearch')!.defaultValue).toBe(true)
    expect(byName.get('filterOption')).toMatchObject({ valueType: 'string', edit: 'auto' })

    const again = m.createOptionsProperties() as ComponentPropertyContract[]
    ;(byName.get('searchable') as { valueType: string }).valueType = 'object'
    all.length = 0
    expect(again).toHaveLength(18)
    expect(again.find((p) => p.name === 'searchable')!.valueType).toBe('boolean')
  })
})

describe('G4 Options canonical contract registration', () => {
  it('registers options canonical with 18 properties, explicit empty styles/events, complete locales and non-property owners without pseudo runtime claims', async () => {
    const { makeTranslator } = await import('@maxid-open/vamis-core')
    const m = C as Record<string, any>
    const contract = m.OPTIONS_CONTRACT
    expect(contract).toBeDefined()
    expect(contract.protocol).toBe(1)
    expect(contract.type).toBe('options')
    expect(contract.properties.map((p: ComponentPropertyContract) => p.name)).toEqual([
      ...EXPECTED_OPTIONS_BASE,
      ...EXPECTED_OPTIONS_SEARCH,
    ])
    expect(contract.styles).toEqual([])
    expect(contract.events).toEqual([])

    expect(C.getComponentContract('options').status).toBe('found')
    expect(C.getComponentContract('select')).toMatchObject({ status: 'found', canonicalType: 'select' })
    expect(C.getComponentContract('checkboxes')).toMatchObject({ status: 'found', canonicalType: 'checkboxes' })
    const localeLookup = C.getComponentContractLocales('options')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status === 'found') {
      expect(C.validateComponentContractLocales(contract, localeLookup.locales)).toEqual([])
      expect(localeLookup.locales['en-US']['Options.runtime.createLabel']).toContain('{{label}}')
      expect(localeLookup.locales['zh-CN']['Options.runtime.createLabel']).toContain('{{label}}')
    }

    const nonProps = m.OPTIONS_NON_PROPERTY_FIELDS as Record<string, { owner: string; reason: string }>
    expect(nonProps).toBeDefined()
    for (const key of Object.keys(nonProps)) {
      expect([...EXPECTED_OPTIONS_BASE, ...EXPECTED_OPTIONS_SEARCH]).not.toContain(key)
    }
    expect(nonProps).toHaveProperty('placeholder')
    expect(nonProps).toHaveProperty('value')
    expect(makeTranslator('zh-CN')('Options.property.options')).toBe('Options.property.options')
    expect(makeTranslator('zh-CN')('Options.runtime.option')).toBe('Options.runtime.option')
  })
})
