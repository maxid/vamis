import { describe, expect, it } from 'vitest'
import type { ComponentPropertyContract } from '@maxid-open/vamis/contracts'
import * as C from '@maxid-open/vamis/contracts'

const EXPECTED_FORM_ITEM_FIELDS = [
  'name',
  'label',
  'placeholder',
  'description',
  'labelRemark',
  'remark',
  'required',
  'requiredOn',
  'validations',
  'validationErrors',
  'autoFill',
  'validateApi',
  'validateOnChange',
  'submitOnChange',
  'clearValueOnHidden',
  'disabled',
  'disabledOn',
  'visible',
  'visibleOn',
  'static',
  'staticOn',
  'staticSchema',
  'staticPlaceholder',
  'staticClassName',
  'staticLabelClassName',
  'staticInputClassName',
  'mode',
  'size',
  'labelAlign',
  'labelWidth',
  'inline',
  'horizontal',
  'labelOverflow',
  'labelClassName',
  'inputClassName',
  'descriptionClassName',
]

describe('G4 FormItem shared property fragment factories', () => {
  it('exposes composable group fragments covering 36 real FormItem fields as fresh deep clones without cross-call mutation or overlap', () => {
    const m = C as Record<string, any>
    expect(typeof m.createFormItemProperties).toBe('function')
    expect(typeof m.createFormItemBasicProperties).toBe('function')
    expect(typeof m.createFormItemRemarkProperties).toBe('function')
    expect(typeof m.createFormItemValidationProperties).toBe('function')
    expect(typeof m.createFormItemStateProperties).toBe('function')
    expect(typeof m.createFormItemLayoutProperties).toBe('function')

    const all = m.createFormItemProperties() as ComponentPropertyContract[]
    expect(all.map((p) => p.name)).toEqual(EXPECTED_FORM_ITEM_FIELDS)
    expect(new Set(all.map((p) => p.name)).size).toBe(all.length)

    const groups = [
      m.createFormItemBasicProperties(),
      m.createFormItemRemarkProperties(),
      m.createFormItemValidationProperties(),
      m.createFormItemStateProperties(),
      m.createFormItemLayoutProperties(),
    ] as ComponentPropertyContract[][]
    const groupNames = groups.flat().map((p) => p.name)
    expect(groupNames).toHaveLength(EXPECTED_FORM_ITEM_FIELDS.length)
    expect([...groupNames].sort()).toEqual([...EXPECTED_FORM_ITEM_FIELDS].sort())

    for (const prop of all) {
      expect(prop.labelKey).toBe(`FormItem.property.${prop.name}`)
      expect(['string', 'number', 'boolean', 'object', 'array', 'schema']).toContain(prop.valueType)
      expect(['auto', 'custom', 'readonly']).toContain(prop.edit)
      expect(prop.defaultValue, `${prop.name} dynamic default`).toBeUndefined()
    }

    const byName = new Map(all.map((p) => [p.name, p]))
    expect(byName.get('name')).toMatchObject({ valueType: 'string', edit: 'auto' })
    expect(byName.get('label')).toMatchObject({ valueType: 'string', edit: 'auto', accepts: [false] })
    expect(byName.get('labelRemark')).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(byName.get('remark')).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(byName.get('validations')).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(byName.get('validationErrors')).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(byName.get('autoFill')).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(byName.get('validateApi')).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(byName.get('staticSchema')?.edit).toBe('custom')
    expect(byName.get('horizontal')).toMatchObject({ valueType: 'object', edit: 'custom' })
    expect(byName.get('size')?.options?.map((o) => o.value)).toEqual(['xs', 'sm', 'md', 'lg', 'full'])
    expect(byName.get('mode')?.options?.map((o) => o.value)).toEqual(['normal', 'horizontal', 'inline', 'row'])
    expect(byName.get('labelAlign')?.options?.map((o) => o.value)).toEqual(['inherit', 'left', 'right'])

    const second = m.createFormItemProperties() as ComponentPropertyContract[]
    expect(second).not.toBe(all)
    expect(second[0]).not.toBe(all[0])
    expect(second.find((p) => p.name === 'size')!.options).not.toBe(byName.get('size')!.options)
    ;(byName.get('label')!.accepts as unknown[]).push('MUTATED')
    ;(byName.get('size')!.options![0] as { value: unknown }).value = 'MUTATED'
    all.push({ name: 'extraField', labelKey: 'x', valueType: 'string', edit: 'auto' })
    expect(m.createFormItemProperties().map((p: ComponentPropertyContract) => p.name)).toEqual(EXPECTED_FORM_ITEM_FIELDS)
    expect(second.map((p) => p.name)).toEqual(EXPECTED_FORM_ITEM_FIELDS)
    expect(second.find((p) => p.name === 'label')!.accepts).toEqual([false])
    expect(second.find((p) => p.name === 'size')!.options![0].value).toBe('xs')

    const withoutPlaceholder = m.createFormItemProperties({ exclude: ['placeholder'] }) as ComponentPropertyContract[]
    expect(withoutPlaceholder.map((p) => p.name)).toEqual(EXPECTED_FORM_ITEM_FIELDS.filter((n) => n !== 'placeholder'))
    expect(m.createFormItemProperties()).toHaveLength(EXPECTED_FORM_ITEM_FIELDS.length)
  })
})

describe('G4 FormItem canonical contract registration', () => {
  it('registers formitem canonical with FormItem property fragment, one descriptionClassName style region, zero pseudo events, valid locales and no import registration side effect', async () => {
    const { makeTranslator } = await import('@maxid-open/vamis-core')
    const m = C as Record<string, any>
    const contract = m.FORM_ITEM_CONTRACT
    expect(contract).toBeDefined()
    expect(contract.protocol).toBe(1)
    expect(contract.type).toBe('formitem')
    expect(contract.properties.map((p: ComponentPropertyContract) => p.name)).toEqual(EXPECTED_FORM_ITEM_FIELDS)
    expect(contract.events).toEqual([])
    expect(contract.styles.map((s: { className: string }) => s.className)).toEqual(['descriptionClassName'])
    expect(contract.styles[0].labelKey).toBe('FormItem.style.descriptionClassName')

    const lookup = C.getComponentContract('formitem')
    expect(lookup.status).toBe('found')
    if (lookup.status === 'found') {
      expect(lookup.canonicalType).toBe('formitem')
      expect(lookup.contract).toBe(contract)
    }

    const localeLookup = C.getComponentContractLocales('formitem')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status === 'found') {
      expect(C.validateComponentContractLocales(contract, localeLookup.locales)).toEqual([])
      expect(localeLookup.locales['zh-CN']['FormItem.runtime.validateFailed']).toBe('表单验证失败')
      expect(localeLookup.locales['en-US']['FormItem.runtime.validateFailed']).toBe('Form validation failed')
    }

    expect(typeof m.createFormItemStyles).toBe('function')
    const stylesA = m.createFormItemStyles()
    const stylesB = m.createFormItemStyles()
    expect(stylesA).not.toBe(stylesB)
    stylesA[0].className = 'MUTATED'
    expect(stylesB[0].className).toBe('descriptionClassName')

    const nonProps = m.FORM_ITEM_NON_PROPERTY_FIELDS as Record<string, { owner: string; reason: string }>
    for (const key of Object.keys(nonProps)) {
      expect(EXPECTED_FORM_ITEM_FIELDS).not.toContain(key)
      expect(nonProps[key].owner.length).toBeGreaterThan(0)
      expect(nonProps[key].reason.length).toBeGreaterThan(0)
    }
    expect(nonProps).toHaveProperty('readOnly')
    expect(nonProps).toHaveProperty('themeCss')

    expect(makeTranslator('zh-CN')('FormItem.property.label')).toBe('FormItem.property.label')
    expect(makeTranslator('zh-CN')('FormItem.runtime.validateFailed')).toBe('FormItem.runtime.validateFailed')
  })
})
