import { describe, expect, it } from 'vitest'
import { TYPE_CATALOGS } from '@maxid-open/vamis-core'
import * as contractsMod from '@maxid-open/vamis/contracts'

export const INPUT_TEXT_EXPECTED_PROPERTY_NAMES = [
  'name', 'label', 'placeholder', 'description', 'labelRemark', 'remark',
  'required', 'requiredOn', 'validations', 'validationErrors', 'autoFill', 'validateApi', 'validateOnChange', 'submitOnChange', 'clearValueOnHidden',
  'disabled', 'disabledOn', 'visible', 'visibleOn', 'static', 'staticOn', 'staticSchema', 'staticPlaceholder',
  'staticClassName', 'staticLabelClassName', 'staticInputClassName',
  'mode', 'size', 'labelAlign', 'labelWidth', 'inline', 'horizontal', 'labelOverflow', 'labelClassName', 'inputClassName', 'descriptionClassName',
  'options', 'source', 'autoComplete', 'labelField', 'valueField', 'multiple', 'joinValues', 'extractValue', 'delimiter', 'creatable', 'clearable',
  'readOnly', 'value', 'prefix', 'suffix', 'trimContents', 'clearValueOnEmpty', 'revealPassword', 'addOn', 'maxLength', 'minLength',
  'showCounter', 'borderMode', 'resetValue', 'nativeAutoComplete', 'inputControlClassName', 'nativeInputClassName', 'transform', 'loadingConfig',
]
describe('P-IT InputText canonical contract and locales', () => {
  it('registers canonical input-text protocol 1 with all 26 seeds plus real non-seed fields, 3 mounted style regions and disjoint non-property owners', () => {
    const mod = contractsMod as Record<string, any>
    const contract = mod.INPUT_TEXT_CONTRACT
    expect(contract).toBeTruthy()
    expect(contract.protocol).toBe(1)
    expect(contract.type).toBe('input-text')

    const lookup = contractsMod.getComponentContract('input-text')
    expect(lookup.status).toBe('found')
    if (lookup.status === 'found') {
      expect(lookup.canonicalType).toBe('input-text')
      expect(lookup.contract).toBe(contract)
    }
    const passwordLookup = contractsMod.getComponentContract('input-password')
    expect(passwordLookup.status).toBe('found')
    if (passwordLookup.status === 'found') expect(passwordLookup.canonicalType).toBe('input-text')

    const properties = mod.INPUT_TEXT_PROPERTIES as Array<Record<string, any>>
    expect(properties.map((p) => p.name)).toEqual(INPUT_TEXT_EXPECTED_PROPERTY_NAMES)
    const seedKeys = Object.keys((TYPE_CATALOGS as Record<string, { properties?: Record<string, unknown> }>)['input-text'].properties || {})
    expect(seedKeys).toHaveLength(26)
    for (const key of seedKeys) {
      expect(INPUT_TEXT_EXPECTED_PROPERTY_NAMES, `seed ${key}`).toContain(key)
    }

    const autoNames = properties.filter((p) => p.edit === 'auto').map((p) => p.name)
    const customNames = properties.filter((p) => p.edit === 'custom').map((p) => p.name)
    expect(autoNames).toHaveLength(52)
    expect(customNames).toEqual([
      'labelRemark', 'remark', 'validations', 'validationErrors', 'autoFill', 'validateApi', 'staticSchema', 'labelWidth', 'horizontal',
      'options', 'addOn', 'transform', 'loadingConfig',
    ])
    const defaultProps = properties.filter((p) => p.defaultValue !== undefined).map((p) => p.name)
    expect([...defaultProps].sort()).toEqual(['creatable', 'joinValues', 'revealPassword', 'trimContents'])
    for (const name of defaultProps) {
      expect(properties.find((p) => p.name === name)?.defaultValue).toBe(true)
    }
    expect(properties.find((p) => p.name === 'revealPassword')?.types).toEqual(['input-password'])
    expect(properties.find((p) => p.name === 'borderMode')?.options?.map((o: { value: string }) => o.value)).toEqual([
      'full',
      'half',
      'none',
    ])

    const styles = mod.INPUT_TEXT_STYLES as Array<Record<string, any>>
    expect(styles.map((s) => s.className)).toEqual(['inputControlClassName', 'labelClassName', 'addOnClassName'])

    const nonProps = mod.INPUT_TEXT_NON_PROPERTY_FIELDS as Record<string, { owner: string; reason: string }>
    expect(nonProps).toBeTruthy()
    for (const key of Object.keys(nonProps)) {
      expect(INPUT_TEXT_EXPECTED_PROPERTY_NAMES, `nonProp ${key}`).not.toContain(key)
      expect(nonProps[key].owner.length).toBeGreaterThan(0)
      expect(nonProps[key].reason.length).toBeGreaterThan(0)
    }
    for (const key of ['type', 'id', 'className', 'style', 'themeCss', 'wrapperCustomStyle', 'onEvent']) {
      expect(nonProps).toHaveProperty(key)
    }

    const locales = mod.INPUT_TEXT_EVENT_LOCALES as Record<string, Record<string, string>>
    expect(locales).toBeTruthy()
    expect(Object.keys(locales['zh-CN']).sort()).toEqual(Object.keys(locales['en-US']).sort())
    const contractLocaleLookup = contractsMod.getComponentContractLocales('input-text')
    expect(contractLocaleLookup.status).toBe('found')
    if (contractLocaleLookup.status === 'found') {
      expect(contractsMod.validateComponentContractLocales(contract, contractLocaleLookup.locales)).toEqual([])
    }
  })
})

describe('P-IT InputText style states verified by Chromium computed values', () => {
  it('declares only computed-style-verified states per mounted region from real browser evidence', () => {
    const styles = (contractsMod as Record<string, any>).INPUT_TEXT_STYLES as Array<{ className: string; states: string[] }>
    const byClass = new Map(styles.map((s) => [s.className, s.states]))
    expect(byClass.get('inputControlClassName')).toEqual(['default', 'hover', 'focused', 'disabled'])
    expect(byClass.get('labelClassName')).toEqual(['default', 'hover', 'active', 'disabled'])
    expect(byClass.get('addOnClassName')).toEqual(['default', 'hover', 'active', 'focused', 'disabled'])
  })
})
