import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const TEN = [
  { type: 'formula', pascal: 'Formula', props: 11, events: 0, sample: 'Formula.property.formula' },
  { type: 'input-array', pascal: 'InputArray', props: 54, events: 3, sample: 'InputArray.property.scaffold' },
  { type: 'input-group', pascal: 'InputGroup', props: 38, events: 3, sample: 'InputGroup.property.validationConfig' },
  { type: 'input-repeat', pascal: 'InputRepeat', props: 39, events: 4, sample: 'InputRepeat.property.options' },
  { type: 'input-rating', pascal: 'InputRating', props: 48, events: 4, sample: 'InputRating.property.count' },
  { type: 'input-range', pascal: 'InputRange', props: 54, events: 6, sample: 'InputRange.property.parts' },
  { type: 'input-verification-code', pascal: 'InputVerificationCode', props: 41, events: 5, sample: 'InputVerificationCode.property.length' },
  { type: 'input-signature', pascal: 'InputSignature', props: 48, events: 4, sample: 'InputSignature.property.bgColor' },
  { type: 'input-sub-form', pascal: 'InputSubForm', props: 53, events: 3, sample: 'InputSubForm.property.form' },
  { type: 'input-formula', pascal: 'InputFormula', props: 46, events: 4, sample: 'InputFormula.property.mixedMode' },
] as const

describe('B-FormB2 pure contracts entry and 10 locale pack invariants', () => {
  it('exposes all 10 canonical contracts/locales without import-time locale registration, G4 single source, prefix-pure own labels and disjoint NON_PROPERTY', () => {
    const g4 = new Map(ns.createFormItemProperties().map((p) => [p.name, p]))
    const g4Names = new Set(g4.keys())
    let totalProps = 0
    let totalEvents = 0

    for (const u of TEN) {
      const lookup = ns.getComponentContract(u.type)
      expect(lookup.status, u.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(u.type)
      expect(lookup.contract).toBe(bag[`${u.type.replace(/-/g, '_').toUpperCase()}_CONTRACT`])
      const loc = ns.getComponentContractLocales(u.type)
      expect(loc.status).toBe('found')
      if (loc.status !== 'found') continue
      expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
      expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))
      expect(lookup.contract.styles).toEqual([])
      expect(lookup.contract.events || []).toHaveLength(u.events)

      const props = lookup.contract.properties || []
      expect(props, u.type).toHaveLength(u.props)
      const names = new Set(props.map((p) => p.name))
      expect(names.size).toBe(props.length)
      for (const k of Object.keys(bag[`${u.type.replace(/-/g, '_').toUpperCase()}_NON_PROPERTY_FIELDS`])) {
        expect(names.has(k), `${u.type} nonProp overlap ${k}`).toBe(false)
      }
      for (const p of props) {
        const isG4Prop = g4Names.has(p.name)
        if (isG4Prop && p.labelKey.startsWith('FormItem.')) {
          const g = g4.get(p.name)!
          expect(p.valueType, `${u.type}.${p.name} valueType`).toBe(g.valueType)
          expect(p.edit, `${u.type}.${p.name} edit`).toBe(g.edit)
          expect(p.labelKey).toBe(g.labelKey)
        } else {
          expect(p.labelKey.startsWith(`${u.pascal}.property.`), `${u.type}.${p.name} own labelKey ${p.labelKey}`).toBe(true)
          expect(p.labelKey.startsWith('Options.'), `${u.type}.${p.name} must not use Options owner key`).toBe(false)
        }
      }

      expect(makeTranslator('zh-CN')(u.sample), `pure zh ${u.type}`).toBe(u.sample)
      expect(makeTranslator('en-US')(u.sample), `pure en ${u.type}`).toBe(u.sample)
      totalProps += props.length
      totalEvents += lookup.contract.events?.length || 0
    }

    expect(totalProps).toBe(432)
    expect(totalEvents).toBe(36)
    expect(ns.getComponentContract('formula')).not.toEqual(ns.getComponentContract('input-formula'))
  })
})
