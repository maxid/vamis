import type { LocaleConfig } from '@maxid-open/vamis-core'
import type { ComponentPropertyContract } from '../../component-contract'

/**
 * B-Builder 共享片段：json-schema / json-schema-editor 都是 JSON Schema 表单族，
 * 共用 FormItem 外壳与对象值域 `value`，以及同一套属性/双语词条工厂。
 * 各自差异字段（schema / definitions / rootTypeMutable 等）由组件 meta 的 specs 补充。
 */
export interface JsonSchemaPropertySpec {
  name: string
  zh: string
  en: string
  descriptionZh?: string
  descriptionEn?: string
  valueType: ComponentPropertyContract['valueType']
  edit: ComponentPropertyContract['edit']
  accepts?: readonly (string | number | boolean | null)[]
  defaultValue?: string | number | boolean | null
}

export const JSON_SCHEMA_SHARED_SPECS: readonly JsonSchemaPropertySpec[] = [
  {
    name: 'value',
    zh: '默认值（对象）',
    en: 'Default value (object)',
    descriptionZh: '表单初始化时写入字段的对象值；缺省不播种',
    descriptionEn: 'Object value seeded into the form field on initialization; omitted when unset',
    valueType: 'object',
    edit: 'custom',
  },
]

export function createJsonSchemaProperties(
  prefix: string,
  specs: readonly JsonSchemaPropertySpec[],
): ComponentPropertyContract[] {
  return specs.map((spec) => {
    const property: ComponentPropertyContract = {
      name: spec.name,
      labelKey: `${prefix}.property.${spec.name}`,
      valueType: spec.valueType,
      edit: spec.edit,
    }
    if (spec.accepts) property.accepts = [...spec.accepts]
    if (spec.defaultValue !== undefined) property.defaultValue = spec.defaultValue
    if (spec.descriptionZh && spec.descriptionEn) {
      property.descriptionKey = `${prefix}.property.${spec.name}.description`
    }
    return property
  })
}

export interface JsonSchemaLocaleEntries {
  zh: LocaleConfig
  en: LocaleConfig
}

/** 生成共享属性双语词条；纯函数不注册 locale。 */
export function createJsonSchemaLocaleEntries(
  prefix: string,
  specs: readonly JsonSchemaPropertySpec[],
): JsonSchemaLocaleEntries {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const spec of specs) {
    zh[`${prefix}.property.${spec.name}`] = spec.zh
    en[`${prefix}.property.${spec.name}`] = spec.en
    if (spec.descriptionZh && spec.descriptionEn) {
      zh[`${prefix}.property.${spec.name}.description`] = spec.descriptionZh
      en[`${prefix}.property.${spec.name}.description`] = spec.descriptionEn
    }
  }
  return { zh, en }
}
