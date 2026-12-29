import { describe, expect, it } from 'vitest'
import { makeTranslator } from '@maxid-open/vamis-core'
import * as ns from '@maxid-open/vamis/contracts'

describe('B-Builder contract and locale pure entry', () => {
  it('keeps contract import side-effect free and exposes raw bilingual packs for all three canonicals', () => {
    for (const [type, prefix, localeKeys] of [
      ['condition-builder', 'ConditionBuilder', 89],
      ['json-schema', 'JsonSchema', 82],
      ['json-schema-editor', 'JsonSchemaEditor', 110],
    ] as const) {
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
      expect(Object.keys(zh), type).toHaveLength(localeKeys)
      const sampleKeys = [
        lookup.contract.properties![0].labelKey,
        lookup.contract.properties!.find((prop) => prop.name === 'value')!.labelKey,
        lookup.contract.events![0].eventLabel,
        lookup.contract.events![0].description!,
        lookup.contract.events!.find((event) => event.eventName === 'mouseleave')!.eventLabel,
        ...(lookup.contract.actions || []).flatMap((action) => [action.actionLabel, action.description!]),
      ]
      for (const key of sampleKeys) {
        expect(makeTranslator('zh-CN')(key), key).toBe(key)
        expect(makeTranslator('en-US')(key), key).toBe(key)
        expect(zh[key], `${type}:${key}`).toBeTruthy()
        expect(en[key], `${type}:${key}`).toBeTruthy()
      }
      expect(Object.keys(zh).some((key) => key.startsWith(`${prefix}.property.`))).toBe(true)
      expect(Object.keys(zh).some((key) => key.startsWith(`${prefix}.event.`))).toBe(true)
    }

    expect(ns.CONDITION_BUILDER_LOCALES['zh-CN']['ConditionBuilder.property.fields']).toBe('字段定义')
    expect(ns.CONDITION_BUILDER_LOCALES['en-US']['ConditionBuilder.property.fields']).toBe('Field definitions')
    expect(ns.CONDITION_BUILDER_LOCALES['zh-CN']['ConditionBuilder.action.reset']).toBe('重置')
    expect(ns.CONDITION_BUILDER_LOCALES['en-US']['ConditionBuilder.action.reset']).toBe('Reset')
    expect(ns.JSON_SCHEMA_LOCALES['zh-CN']['JsonSchema.property.schema']).toBe('JSON Schema')
    expect(ns.JSON_SCHEMA_RUNTIME_LOCALES['zh-CN']['JsonSchema.runtime.addProperty']).toBe('添加属性')
    expect(ns.JSON_SCHEMA_RUNTIME_LOCALES['en-US']['JsonSchema.runtime.addProperty']).toBe('Add property')
    expect(ns.JSON_SCHEMA_EDITOR_LOCALES['zh-CN']['JsonSchemaEditor.property.definitions']).toBe('类型定义模板')
    expect(ns.JSON_SCHEMA_EDITOR_LOCALES['en-US']['JsonSchemaEditor.property.definitions']).toBe('Type definitions')
    expect(ns.JSON_SCHEMA_EDITOR_RUNTIME_LOCALES['zh-CN']['JsonSchemaEditor.runtime.titlePlaceholder']).toBe('名称')
    expect(ns.JSON_SCHEMA_EDITOR_RUNTIME_LOCALES['en-US']['JsonSchemaEditor.runtime.titlePlaceholder']).toBe('Title')

    for (const [type, fields] of [
      ['condition-builder', ns.CONDITION_BUILDER_NON_PROPERTY_FIELDS],
      ['json-schema', ns.JSON_SCHEMA_NON_PROPERTY_FIELDS],
      ['json-schema-editor', ns.JSON_SCHEMA_EDITOR_NON_PROPERTY_FIELDS],
    ] as const) {
      for (const [key, value] of Object.entries(fields)) {
        expect(value.owner, `${type}.${key}`).toBeTruthy()
        expect(value.reason, `${type}.${key}`).toBeTruthy()
      }
    }
    expect(ns.CONDITION_BUILDER_NON_PROPERTY_FIELDS.onEvent.owner).toContain('CONDITION_BUILDER_EVENTS')
    expect(ns.JSON_SCHEMA_NON_PROPERTY_FIELDS.onEvent.owner).toContain('JSON_SCHEMA_EVENTS')
    expect(ns.JSON_SCHEMA_EDITOR_NON_PROPERTY_FIELDS.onEvent.owner).toContain('JSON_SCHEMA_EDITOR_EVENTS')
    expect(ns.JSON_SCHEMA_SHARED_SPECS.map((spec) => spec.name)).toEqual(['value'])
    expect(new Set([...ns.JSON_SCHEMA_OWN_SPECS, ...ns.JSON_SCHEMA_EDITOR_OWN_SPECS].map((spec) => spec.name)).size)
      .toBeGreaterThan(1)
  })
})
