import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

describe('B-Combo contract and locale pure entry', () => {
  it('keeps contract import side-effect free and exposes raw bilingual packs for all three canonicals', () => {
    for (const type of ['combo', 'input-table', 'wizard'] as const) {
      const lookup = ns.getComponentContract(type)
      expect(lookup.status, type).toBe('found')
      if (lookup.status !== 'found') continue
      const localeLookup = ns.getComponentContractLocales(type)
      expect(localeLookup.status, type).toBe('found')
      if (localeLookup.status !== 'found') continue
      expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales), type).toEqual([])
      const zh = localeLookup.locales['zh-CN']
      const en = localeLookup.locales['en-US']
      expect(Object.keys(zh), type).toEqual(Object.keys(en))
      const sampleKeys = [
        lookup.contract.properties![0].labelKey,
        lookup.contract.events![0].eventLabel,
        lookup.contract.events![0].description!,
        lookup.contract.actions![0].actionLabel,
        lookup.contract.actions![0].description!,
      ]
      if (type === 'input-table') sampleKeys.push('InputTable.runtime.index')
      if (type === 'wizard') sampleKeys.push('Wizard.runtime.next')
      for (const key of sampleKeys) {
        // 纯入口未注册任何词包：未调用编辑器 resolver 前翻译器对契约键返回裸 key。
        expect(makeTranslator('zh-CN')(key), key).toBe(key)
        expect(makeTranslator('en-US')(key), key).toBe(key)
        expect(zh[key], `${type}:${key}`).toBeTruthy()
        expect(en[key], `${type}:${key}`).toBeTruthy()
      }
    }
    expect(ns.COMBO_LOCALES['zh-CN']['Combo.property.items']).toBe('组合项配置')
    expect(ns.COMBO_LOCALES['en-US']['Combo.property.items']).toBe('Items')
    expect(ns.COMBO_LOCALES['zh-CN']['Combo.property.addable']).toBe('可新增')
    expect(ns.INPUT_TABLE_LOCALES['zh-CN']['InputTable.property.columns']).toBe('列定义')
    expect(ns.INPUT_TABLE_LOCALES['en-US']['InputTable.property.columns']).toBe('Columns')
    expect(ns.INPUT_TABLE_LOCALES['zh-CN']['InputTable.property.addable']).toBe('可新增')
    expect(ns.INPUT_TABLE_LOCALES['zh-CN']['InputTable.runtime.index']).toBe('序号')
    expect(ns.INPUT_TABLE_LOCALES['en-US']['InputTable.runtime.index']).toBe('Index')
    expect(ns.WIZARD_LOCALES['zh-CN']['Wizard.property.steps']).toBe('步骤设置')
    expect(ns.WIZARD_LOCALES['en-US']['Wizard.property.steps']).toBe('Steps')
    expect(ns.WIZARD_LOCALES['zh-CN']['Wizard.runtime.next']).toBe('下一步')
    expect(ns.WIZARD_LOCALES['en-US']['Wizard.runtime.next']).toBe('Next')
    expect(ns.WIZARD_LOCALES['zh-CN']['Wizard.runtime.step']).toContain('{{index}}')
    expect(ns.WIZARD_LOCALES['en-US']['Wizard.runtime.step']).toContain('{{index}}')

    for (const meta of [
      ...Object.entries(ns.COMBO_NON_PROPERTY_FIELDS).map(([key, value]) => ['combo', key, value] as const),
      ...Object.entries(ns.INPUT_TABLE_NON_PROPERTY_FIELDS).map(([key, value]) => ['input-table', key, value] as const),
      ...Object.entries(ns.WIZARD_NON_PROPERTY_FIELDS).map(([key, value]) => ['wizard', key, value] as const),
    ]) {
      expect(meta[2].owner, `${meta[0]}.${meta[1]}`).toBeTruthy()
      expect(meta[2].reason, `${meta[0]}.${meta[1]}`).toBeTruthy()
    }
    expect(ns.COMBO_NON_PROPERTY_FIELDS.onEvent.owner).toContain('COMBO_EVENTS')
    expect(ns.INPUT_TABLE_NON_PROPERTY_FIELDS.onEvent.owner).toContain('INPUT_TABLE_EVENTS')
    expect(ns.WIZARD_NON_PROPERTY_FIELDS.onEvent.owner).toContain('WIZARD_EVENTS')
    expect(Object.keys(ns.COMBO_NON_PROPERTY_FIELDS)).not.toContain('items')
    expect(Object.keys(ns.INPUT_TABLE_NON_PROPERTY_FIELDS)).not.toContain('columns')
    expect(Object.keys(ns.WIZARD_NON_PROPERTY_FIELDS)).not.toContain('steps')
  })
})
