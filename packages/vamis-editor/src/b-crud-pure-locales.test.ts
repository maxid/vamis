import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

describe('B-CRUD contract and locale pure entry', () => {
  it('keeps contract import side-effect free and exposes raw bilingual packs', () => {
    const lookup = ns.getComponentContract('crud')
    expect(lookup.status).toBe('found')
    if (lookup.status !== 'found') return
    const localeLookup = ns.getComponentContractLocales('crud')
    expect(localeLookup.status).toBe('found')
    if (localeLookup.status !== 'found') return
    expect(ns.validateComponentContractLocales(lookup.contract, localeLookup.locales)).toEqual([])
    const zh = Object.keys(localeLookup.locales['zh-CN'])
    const en = Object.keys(localeLookup.locales['en-US'])
    expect(zh).toEqual(en)
    expect(zh.length).toBe(126)
    // 纯入口未注册任何词包：未调用编辑器 resolver 前翻译器对契约键返回裸 key。
    for (const key of [
      'CRUD.property.title',
      'CRUD.event.selectedChange',
      'CRUD.event.data.selectedItems',
      'CRUD.action.submitQuickEdit',
      'CRUD.runtime.loadFailed',
      'CRUD.column.label',
    ]) {
      expect(makeTranslator('zh-CN')(key), key).toBe(key)
      expect(makeTranslator('en-US')(key), key).toBe(key)
    }
    expect(localeLookup.locales['zh-CN']['CRUD.property.columns']).toBe('列配置')
    expect(localeLookup.locales['en-US']['CRUD.property.columns']).toBe('Columns')
    expect(localeLookup.locales['zh-CN']['CRUD.event.selectedChange.description']).toContain('selectedItems')
    expect(localeLookup.locales['en-US']['CRUD.event.selectedChange.description']).toContain('selectedItems')
    expect(localeLookup.locales['zh-CN']['CRUD.action.discardQuickEdit.description']).toBeTruthy()
    expect(localeLookup.locales['en-US']['CRUD.action.discardQuickEdit.description']).toBeTruthy()
    expect(ns.CRUD_NON_PROPERTY_FIELDS.onEvent.owner).toContain('CRUD_EVENTS')
    expect(Object.keys(ns.CRUD_NON_PROPERTY_FIELDS).some((key) => key === 'title')).toBe(false)
  })
})
