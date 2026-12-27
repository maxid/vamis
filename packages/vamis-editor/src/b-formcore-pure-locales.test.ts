import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

describe('B-FormCore pure contracts entry locale side-effect invariant', () => {
  it('exposes group/fieldset/form canonical entries with zero locale validation diagnostics, key parity and pure imports', () => {
    const packs = [
      { type: 'group', contractKey: 'GROUP_CONTRACT', localeKey: 'GROUP_LOCALES', nonPropKey: 'GROUP_NON_PROPERTY_FIELDS', sample: 'Group.property.gap' },
      { type: 'fieldset', contractKey: 'FIELD_SET_CONTRACT', localeKey: 'FIELD_SET_LOCALES', nonPropKey: 'FIELD_SET_NON_PROPERTY_FIELDS', sample: 'FieldSet.property.title' },
      { type: 'form', contractKey: 'FORM_CONTRACT', localeKey: 'FORM_LOCALES', nonPropKey: 'FORM_NON_PROPERTY_FIELDS', sample: 'Form.property.rules' },
    ]
    const bag = ns as unknown as Record<string, any>
    for (const p of packs) {
      const lookup = ns.getComponentContract(p.type)
      expect(lookup.status).toBe('found')
      if (lookup.status !== 'found') continue
      const loc = ns.getComponentContractLocales(p.type)
      expect(loc.status).toBe('found')
      if (loc.status !== 'found') continue
      expect(lookup.contract).toBe(bag[p.contractKey])
      expect(loc.locales).toBe(bag[p.localeKey])
      expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
      expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
      const propNames = new Set((lookup.contract.properties || []).map((x) => x.name))
      for (const key of Object.keys(bag[p.nonPropKey])) expect(propNames.has(key)).toBe(false)
      expect(makeTranslator('zh-CN')(p.sample)).toBe(p.sample)
      expect(makeTranslator('en-US')(p.sample)).toBe(p.sample)
    }

    expect(makeTranslator('zh-CN')('Form.submit')).toBe('提交')
    expect(makeTranslator('en-US')('Form.submit')).toBe('Submit')
    const groupOwn = Object.keys(ns.GROUP_LOCALES['zh-CN']).filter((k) => k.startsWith('Group.'))
    const fsOwn = Object.keys(ns.FIELD_SET_LOCALES['zh-CN']).filter((k) => k.startsWith('FieldSet.'))
    const formOwn = Object.keys(ns.FORM_LOCALES['zh-CN']).filter((k) => k.startsWith('Form.'))
    for (const k of groupOwn) expect(fsOwn).not.toContain(k)
    for (const k of groupOwn) expect(formOwn).not.toContain(k)
    for (const k of fsOwn) expect(formOwn).not.toContain(k)
    for (const key of Object.keys(ns.FORM_RUNTIME_LOCALES['zh-CN'])) {
      expect(ns.FORM_LOCALES['zh-CN'][key]).toBe(ns.FORM_RUNTIME_LOCALES['zh-CN'][key])
    }
    for (const key of Object.keys(ns.FIELD_SET_LOCALES['zh-CN'])) expect(key.startsWith('FieldSet.runtime.')).toBe(false)
    for (const key of Object.keys(ns.GROUP_LOCALES['zh-CN'])) expect(key.startsWith('Group.runtime.')).toBe(false)

    expect(ns.getComponentContract('fieldSet').status).toBe('found')
    expect(`contract:${'fieldset'}`).toBe('contract:fieldset')
  })
})
