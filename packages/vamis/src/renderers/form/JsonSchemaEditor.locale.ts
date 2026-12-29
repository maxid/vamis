import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'
import { createJsonSchemaLocaleEntries } from './json-schema-properties'
import { JSON_SCHEMA_EDITOR_OWN_SPECS } from './JsonSchemaEditor.meta'

const hostPair = hostMouseEventLocalePair('JsonSchemaEditor')
const ownEntries = createJsonSchemaLocaleEntries('JsonSchemaEditor', JSON_SCHEMA_EDITOR_OWN_SPECS)

export const JSON_SCHEMA_EDITOR_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'JsonSchemaEditor.runtime.type.string': '字符串',
    'JsonSchemaEditor.runtime.type.number': '数字',
    'JsonSchemaEditor.runtime.type.integer': '整数',
    'JsonSchemaEditor.runtime.type.boolean': '布尔',
    'JsonSchemaEditor.runtime.type.null': 'Null',
    'JsonSchemaEditor.runtime.type.object': '对象',
    'JsonSchemaEditor.runtime.type.array': '数组',
    'JsonSchemaEditor.runtime.keyPlaceholder': '字段名',
    'JsonSchemaEditor.runtime.titlePlaceholder': '名称',
    'JsonSchemaEditor.runtime.required': '必填',
    'JsonSchemaEditor.runtime.itemsLabel': '成员类型',
    'JsonSchemaEditor.runtime.addProperty': '添加属性',
    'JsonSchemaEditor.runtime.editDetail': '编辑详情',
    'JsonSchemaEditor.runtime.keyLabel': '字段名',
    'JsonSchemaEditor.runtime.titleLabel': '名称',
    'JsonSchemaEditor.runtime.descriptionLabel': '描述',
    'JsonSchemaEditor.runtime.descriptionPlaceholder': '描述',
    'JsonSchemaEditor.runtime.defaultLabel': '默认值',
    'JsonSchemaEditor.runtime.defaultPlaceholder': '默认值',
    'JsonSchemaEditor.runtime.typeLabel': '字段类型',
    'JsonSchemaEditor.runtime.requiredFieldLabel': '是否必填',
    'JsonSchemaEditor.runtime.keyRequired': '请输入字段名',
    'JsonSchemaEditor.runtime.keyDuplicated': '字段名已经存在',
  },
  'en-US': {
    'JsonSchemaEditor.runtime.type.string': 'String',
    'JsonSchemaEditor.runtime.type.number': 'Number',
    'JsonSchemaEditor.runtime.type.integer': 'Integer',
    'JsonSchemaEditor.runtime.type.boolean': 'Boolean',
    'JsonSchemaEditor.runtime.type.null': 'Null',
    'JsonSchemaEditor.runtime.type.object': 'Object',
    'JsonSchemaEditor.runtime.type.array': 'Array',
    'JsonSchemaEditor.runtime.keyPlaceholder': 'Field name',
    'JsonSchemaEditor.runtime.titlePlaceholder': 'Title',
    'JsonSchemaEditor.runtime.required': 'Required',
    'JsonSchemaEditor.runtime.itemsLabel': 'Item type',
    'JsonSchemaEditor.runtime.addProperty': 'Add property',
    'JsonSchemaEditor.runtime.editDetail': 'Edit details',
    'JsonSchemaEditor.runtime.keyLabel': 'Field name',
    'JsonSchemaEditor.runtime.titleLabel': 'Name',
    'JsonSchemaEditor.runtime.descriptionLabel': 'Description',
    'JsonSchemaEditor.runtime.descriptionPlaceholder': 'Description',
    'JsonSchemaEditor.runtime.defaultLabel': 'Default value',
    'JsonSchemaEditor.runtime.defaultPlaceholder': 'Default value',
    'JsonSchemaEditor.runtime.typeLabel': 'Field type',
    'JsonSchemaEditor.runtime.requiredFieldLabel': 'Required',
    'JsonSchemaEditor.runtime.keyRequired': 'Field name is required',
    'JsonSchemaEditor.runtime.keyDuplicated': 'Field name already exists',
  },
}

export const JSON_SCHEMA_EDITOR_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    ...ownEntries.zh,
    ...JSON_SCHEMA_EDITOR_RUNTIME_LOCALES['zh-CN'],
    'JsonSchemaEditor.group.basic': '基本',
    'JsonSchemaEditor.group.schema': 'Schema 与值',
    'JsonSchemaEditor.group.type': '类型选项',
    'JsonSchemaEditor.group.state': '状态',
    'JsonSchemaEditor.group.validation': '校验',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    ...ownEntries.en,
    ...JSON_SCHEMA_EDITOR_RUNTIME_LOCALES['en-US'],
    'JsonSchemaEditor.group.basic': 'Basic',
    'JsonSchemaEditor.group.schema': 'Schema & value',
    'JsonSchemaEditor.group.type': 'Type options',
    'JsonSchemaEditor.group.state': 'State',
    'JsonSchemaEditor.group.validation': 'Validation',
  },
}
