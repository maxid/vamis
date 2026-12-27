import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

const bag = ns as unknown as Record<string, any>

const UNITS = [
  { type: 'select', pascal: 'Select', props: 106, auto: 76, styles: [] as string[], events: 10, sample: 'Select.property.selectMode' },
  { type: 'checkboxes', pascal: 'Checkboxes', props: 57, auto: 42, styles: [] as string[], events: 5, sample: 'Checkboxes.property.optionType' },
  { type: 'radios', pascal: 'Radios', props: 50, auto: 38, styles: ['radiosControlClassName', 'radiosClassName', 'radiosCheckedInnerClassName', 'radiosShowClassName'], events: 4, sample: 'Radios.property.optionType' },
  { type: 'button-group-select', pascal: 'ButtonGroupSelect', props: 59, auto: 45, styles: [] as string[], events: 4, sample: 'ButtonGroupSelect.property.btnLevel' },
  { type: 'list-select', pascal: 'ListSelect', props: 56, auto: 42, styles: [] as string[], events: 4, sample: 'ListSelect.property.itemSchema' },
  { type: 'chart-radios', pascal: 'ChartRadios', props: 47, auto: 34, styles: [] as string[], events: 4, sample: 'ChartRadios.property.chartValueField' },
  { type: 'input-tag', pascal: 'InputTag', props: 54, auto: 41, styles: [] as string[], events: 6, sample: 'InputTag.property.enableBatchAdd' },
  { type: 'matrix-checkboxes', pascal: 'MatrixCheckboxes', props: 46, auto: 32, styles: [] as string[], events: 4, sample: 'MatrixCheckboxes.property.singleSelectMode' },
] as const

describe('B-Opt1 pure contracts entry and 8 locale pack invariants', () => {
  it('registers zero locale strings at pure contracts import time (including component runtime packs)', () => {
    for (const u of UNITS) {
      expect(makeTranslator('zh-CN')(u.sample)).toBe(u.sample)
      expect(makeTranslator('en-US')(u.sample)).toBe(u.sample)
    }
    expect(makeTranslator('zh-CN')('FormItem.property.name')).toBe('FormItem.property.name')
    expect(makeTranslator('en-US')('Select.runtime.noResultsText')).toBe('Select.runtime.noResultsText')
    expect(makeTranslator('en-US')('ListSelect.runtime.optionIndex')).toBe('ListSelect.runtime.optionIndex')
    expect(makeTranslator('en-US')('MatrixCheckboxes.runtime.loadFailed')).toBe('MatrixCheckboxes.runtime.loadFailed')
  })

  it('exposes 8 canonical contracts via DEFAULT_ENTRIES without colliding with radio/checkbox/FormB1 and keeps G4 labelKey ownership pure', () => {
    const fiMap = new Map<string, any>(ns.createFormItemProperties().map((p: { name: string }) => [p.name, p]))
    const optMap = new Map<string, any>(ns.createOptionsProperties().map((p: { name: string }) => [p.name, p]))
    let totalP = 0
    let totalAuto = 0
    let totalCustom = 0
    let totalE = 0

    for (const u of UNITS) {
      const upper = u.type.replace(/-/g, '_').toUpperCase()
      const lookup = ns.getComponentContract(u.type)
      expect(lookup.status, u.type).toBe('found')
      if (lookup.status !== 'found') continue
      expect(lookup.canonicalType).toBe(u.type)
      expect(lookup.contract.type).toBe(u.type)
      expect(lookup.contract.protocol).toBe(1)
      expect(lookup.contract).toBe(bag[`${upper}_CONTRACT`])

      const loc = ns.getComponentContractLocales(u.type)
      expect(loc.status).toBe('found')
      if (loc.status !== 'found') continue
      expect(loc.locales).toBe(bag[`${upper}_LOCALES`])
      expect(ns.validateComponentContractLocales(lookup.contract, loc.locales)).toEqual([])
      expect(Object.keys(loc.locales['zh-CN'])).toEqual(Object.keys(loc.locales['en-US']))

      const props = lookup.contract.properties || []
      const names = props.map((p) => p.name)
      expect(props, u.type).toHaveLength(u.props)
      expect(new Set(names).size, u.type).toBe(u.props)
      expect(props.filter((p) => p.edit === 'auto'), `${u.type} auto`).toHaveLength(u.auto)
      const customCount = props.filter((p) => p.edit === 'custom').length
      expect(props.every((p) => p.edit === 'auto' || p.edit === 'custom'), u.type).toBe(true)
      totalP += props.length
      totalAuto += u.auto
      totalCustom += customCount
      totalE += lookup.contract.events?.length || 0

      for (const p of props) {
        if (p.labelKey.startsWith('FormItem.property.')) {
          const f = fiMap.get(p.name)
          expect(f, `${u.type} G4 FormItem owner ${p.name}`).toBeTruthy()
          expect(p.labelKey).toBe(f.labelKey)
        } else if (p.labelKey.startsWith('Options.property.')) {
          const o = optMap.get(p.name)
          expect(o, `${u.type} G4 Options owner ${p.name}`).toBeTruthy()
          expect(p.labelKey).toBe(o.labelKey)
          expect(p.valueType).toBe(o.valueType)
          expect(p.edit).toBe(o.edit)
        } else {
          expect(p.labelKey.startsWith(`${u.pascal}.property.`), `${u.type} own prefix ${p.name} ${p.labelKey}`).toBe(true)
        }
      }

      const nonProp = bag[`${upper}_NON_PROPERTY_FIELDS`]
      expect(nonProp, u.type).toBeTruthy()
      for (const [k, meta] of Object.entries(nonProp)) {
        expect(names, `${u.type} nonProp overlap ${k}`).not.toContain(k)
        expect((meta as { owner?: string }).owner?.length).toBeGreaterThan(0)
        expect((meta as { reason?: string }).reason?.length).toBeGreaterThan(0)
      }

      expect(lookup.contract.styles?.map((s) => s.className) || []).toEqual([...u.styles])
      expect(lookup.contract.events).toHaveLength(u.events)
      expect(lookup.contract.actions || []).toEqual([])
    }

    expect(totalP).toBe(475)
    expect(totalAuto).toBe(350)
    expect(totalCustom).toBe(125)
    expect(totalE).toBe(41)

    // Single checkbox/radio/switch B-FormB1 contracts unaffected; only multi-select aliases select.
    expect(ns.getComponentContract('radio')).toMatchObject({ status: 'found', canonicalType: 'radio' })
    expect(ns.getComponentContract('checkbox')).toMatchObject({ status: 'found', canonicalType: 'checkbox' })
    expect(ns.getComponentContract('switch')).toMatchObject({ status: 'found', canonicalType: 'switch' })
    expect(ns.getComponentContract('multi-select')).toMatchObject({ status: 'found', canonicalType: 'select' })
  })
})
