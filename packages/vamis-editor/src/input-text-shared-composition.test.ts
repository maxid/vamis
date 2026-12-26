import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as C from '@maxid-open/vamis/contracts'

const INPUT_TEXT_OWN_18 = [
  'readOnly',
  'value',
  'prefix',
  'suffix',
  'trimContents',
  'clearValueOnEmpty',
  'revealPassword',
  'addOn',
  'maxLength',
  'minLength',
  'showCounter',
  'borderMode',
  'resetValue',
  'nativeAutoComplete',
  'inputControlClassName',
  'nativeInputClassName',
  'transform',
  'loadingConfig',
]

describe('G4 InputText composed FormItem + Options shared fragments', () => {
  it('composes INPUT_TEXT_PROPERTIES from FormItem and Options factories without duplicate ownership or selector-only leakage and keeps P-IT scenarios/defaults', () => {
    const m = C as Record<string, any>
    expect(typeof m.composeContractProperties).toBe('function')
    const fi = m.createFormItemProperties() as Array<{ name: string }>
    const optBase = m.createOptionsBaseProperties() as Array<{ name: string }>
    const all = m.INPUT_TEXT_PROPERTIES as Array<Record<string, any>>

    expect(all.map((p) => p.name)).toEqual([
      ...fi.map((p) => p.name),
      ...optBase.map((p) => p.name),
      ...INPUT_TEXT_OWN_18,
    ])
    expect(all).toHaveLength(65)
    expect(new Set(all.map((p) => p.name)).size).toBe(65)

    const fiByName = new Map(fi.map((p: any) => [p.name, p]))
    const optByName = new Map(optBase.map((p: any) => [p.name, p]))
    for (const prop of all) {
      if (fiByName.has(prop.name)) {
        expect(prop).toEqual(fiByName.get(prop.name))
      } else if (optByName.has(prop.name)) {
        if (prop.name === 'creatable') expect(prop).toEqual({ ...optByName.get(prop.name), defaultValue: true })
        else expect(prop).toEqual(optByName.get(prop.name))
      }
    }

    for (const selectorOnly of ['searchable', 'searchApi', 'filterOption', 'selectFirst', 'checkAll', 'checkAllBySearch', 'hideSelected']) {
      expect(all.map((p) => p.name)).not.toContain(selectorOnly)
    }
    expect(all.filter((p) => p.defaultValue !== undefined).map((p) => p.name).sort()).toEqual([
      'creatable',
      'joinValues',
      'revealPassword',
      'trimContents',
    ])

    expect(C.selectContractProperties(m.INPUT_TEXT_CONTRACT, 'input-text')).toHaveLength(64)
    expect(C.selectContractProperties(m.INPUT_TEXT_CONTRACT, 'input-password')).toHaveLength(65)
    expect(C.selectContractProperties(m.INPUT_TEXT_CONTRACT, 'input-text').map((p) => p.name)).not.toContain('revealPassword')

    const nonProps = m.INPUT_TEXT_NON_PROPERTY_FIELDS as Record<string, unknown>
    for (const key of Object.keys(nonProps)) {
      expect(all.map((p) => p.name)).not.toContain(key)
    }
    for (const migrated of ['name', 'label', 'description', 'remark', 'labelRemark', 'required', 'validateApi', 'validateOnChange', 'size', 'labelAlign', 'labelWidth', 'labelClassName', 'descriptionClassName', 'inputClassName']) {
      expect(nonProps).not.toHaveProperty(migrated)
    }
    expect(nonProps).toHaveProperty('type')
    expect(nonProps).toHaveProperty('themeCss')
    expect(nonProps).toHaveProperty('onEvent')

    const localeLookup = C.getComponentContractLocales('input-text')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status === 'found') {
      expect(C.validateComponentContractLocales(m.INPUT_TEXT_CONTRACT, localeLookup.locales)).toEqual([])
      expect(localeLookup.locales['zh-CN']['FormItem.property.label']).toBe('标题')
      expect(localeLookup.locales['en-US']['Options.property.valueField']).toBe('Value field')
      expect(localeLookup.locales['zh-CN']['InputText.property.placeholder']).toBe('占位提示')
      expect(localeLookup.locales['zh-CN']['InputText.property.options']).toBe('静态选项')
    }
    expect(makeTranslator('zh-CN')('FormItem.property.label')).toBe('FormItem.property.label')
  })
})
