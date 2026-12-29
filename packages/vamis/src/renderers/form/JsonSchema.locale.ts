import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'
import { createJsonSchemaLocaleEntries } from './json-schema-properties'
import { JSON_SCHEMA_OWN_SPECS } from './JsonSchema.meta'

const hostPair = hostMouseEventLocalePair('JsonSchema')
const ownEntries = createJsonSchemaLocaleEntries('JsonSchema', JSON_SCHEMA_OWN_SPECS)

export const JSON_SCHEMA_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'JsonSchema.runtime.addProperty': '添加属性',
    'JsonSchema.runtime.addItem': '添加项',
    'JsonSchema.runtime.keyPlaceholder': '字段名',
    'JsonSchema.runtime.boolean': '布尔值',
    'JsonSchema.runtime.object': '对象',
    'JsonSchema.runtime.array': '数组',
    'JsonSchema.runtime.numberPlaceholder': '请输入数字',
    'JSONSchema.key_invalid': '字段名格式错误',
  },
  'en-US': {
    'JsonSchema.runtime.addProperty': 'Add property',
    'JsonSchema.runtime.addItem': 'Add item',
    'JsonSchema.runtime.keyPlaceholder': 'Field name',
    'JsonSchema.runtime.boolean': 'Boolean',
    'JsonSchema.runtime.object': 'Object',
    'JsonSchema.runtime.array': 'Array',
    'JsonSchema.runtime.numberPlaceholder': 'Please enter a number',
    'JSONSchema.key_invalid': 'Invalid field name',
  },
}

export const JSON_SCHEMA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    ...ownEntries.zh,
    ...JSON_SCHEMA_RUNTIME_LOCALES['zh-CN'],
    'JsonSchema.group.basic': '基本',
    'JsonSchema.group.schema': 'Schema 与值',
    'JsonSchema.group.state': '状态',
    'JsonSchema.group.validation': '校验',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    ...ownEntries.en,
    ...JSON_SCHEMA_RUNTIME_LOCALES['en-US'],
    'JsonSchema.group.basic': 'Basic',
    'JsonSchema.group.schema': 'Schema & value',
    'JsonSchema.group.state': 'State',
    'JsonSchema.group.validation': 'Validation',
  },
}
