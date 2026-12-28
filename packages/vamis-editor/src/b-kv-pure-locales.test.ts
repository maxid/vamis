import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

describe('B-KV contract and locale pure entry', () => {
  it('keeps contract import side-effect free and exposes raw bilingual packs for both canonicals', () => {
    for (const type of ['input-kv', 'input-kvs'] as const) {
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
        lookup.contract.properties!.find((prop) => prop.name === 'value')!.labelKey,
        lookup.contract.events![0].eventLabel,
        lookup.contract.events![0].description!,
        lookup.contract.events!.find((event) => event.eventName === 'dragEnd')!.eventLabel,
        lookup.contract.actions![0].actionLabel,
        lookup.contract.actions![0].description!,
      ]
      for (const key of sampleKeys) {
        // 纯入口未注册任何词包：未调用编辑器 resolver 前翻译器对契约键返回裸 key。
        expect(makeTranslator('zh-CN')(key), key).toBe(key)
        expect(makeTranslator('en-US')(key), key).toBe(key)
        expect(zh[key], `${type}:${key}`).toBeTruthy()
        expect(en[key], `${type}:${key}`).toBeTruthy()
      }
    }
    expect(ns.INPUT_KV_LOCALES['zh-CN']['InputKV.property.valueType']).toBe('值类型')
    expect(ns.INPUT_KV_LOCALES['en-US']['InputKV.property.valueType']).toBe('Value type')
    expect(ns.INPUT_KV_LOCALES['zh-CN']['InputKV.property.keySchema']).toBe('键控件 Schema')
    expect(ns.INPUT_KV_LOCALES['en-US']['InputKV.property.keySchema']).toBe('Key cell schema')
    expect(ns.INPUT_KV_LOCALES['zh-CN']['InputKV.event.add']).toBe('新增前')
    expect(ns.INPUT_KV_LOCALES['en-US']['InputKV.event.add']).toBe('Before add')
    expect(ns.INPUT_KVS_LOCALES['zh-CN']['InputKVS.property.keyItem']).toBe('键控件配置')
    expect(ns.INPUT_KVS_LOCALES['en-US']['InputKVS.property.keyItem']).toBe('Key item schema')
    expect(ns.INPUT_KVS_LOCALES['zh-CN']['InputKVS.property.valueItems']).toBe('值控件列表')
    expect(ns.INPUT_KVS_LOCALES['en-US']['InputKVS.property.valueItems']).toBe('Value item schemas')
    expect(ns.INPUT_KVS_LOCALES['zh-CN']['InputKVS.event.dragEnd']).toBe('拖拽结束')
    expect(ns.INPUT_KVS_LOCALES['en-US']['InputKVS.event.dragEnd']).toBe('Drag end')
    expect(Object.keys(ns.INPUT_KV_LOCALES['zh-CN']).length).toBe(126)
    expect(Object.keys(ns.INPUT_KVS_LOCALES['zh-CN']).length).toBe(120)

    for (const meta of [
      ...Object.entries(ns.INPUT_KV_NON_PROPERTY_FIELDS).map(([key, value]) => ['input-kv', key, value] as const),
      ...Object.entries(ns.INPUT_KVS_NON_PROPERTY_FIELDS).map(([key, value]) => ['input-kvs', key, value] as const),
    ]) {
      expect(meta[2].owner, `${meta[0]}.${meta[1]}`).toBeTruthy()
      expect(meta[2].reason, `${meta[0]}.${meta[1]}`).toBeTruthy()
    }
    expect(ns.INPUT_KV_NON_PROPERTY_FIELDS.onEvent.owner).toContain('INPUT_KV_EVENTS')
    expect(ns.INPUT_KVS_NON_PROPERTY_FIELDS.onEvent.owner).toContain('INPUT_KVS_EVENTS')
    expect(Object.keys(ns.INPUT_KV_NON_PROPERTY_FIELDS)).not.toContain('valueType')
    expect(Object.keys(ns.INPUT_KVS_NON_PROPERTY_FIELDS)).not.toContain('valueItems')
    expect(new Set([...ns.KEY_VALUE_SHARED_SPECS, ...ns.INPUT_KV_SPECIFIC_SPECS].map((spec) => spec.name)).size)
      .toBe(ns.KEY_VALUE_SHARED_SPECS.length + ns.INPUT_KV_SPECIFIC_SPECS.length)
    expect(new Set([...ns.KEY_VALUE_SHARED_SPECS, ...ns.INPUT_KVS_SPECIFIC_SPECS].map((spec) => spec.name)).size)
      .toBe(ns.KEY_VALUE_SHARED_SPECS.length + ns.INPUT_KVS_SPECIFIC_SPECS.length)
  })
})
