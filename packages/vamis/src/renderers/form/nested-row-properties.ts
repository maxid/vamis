import type { LocaleConfig } from '@maxid-open/vamis-core'
import type { ComponentPropertyContract } from '../../component-contract'
import { createFormItemProperties } from '../FormItem.meta'

/**
 * B-Combo 共享片段：combo / input-table 都是「行数组 + 嵌套 FormItem/校验」型控件。
 * 行操作字段（新增/删除/拖拽/限额/删除接口/新增默认行）与双语词条在这里单点声明，
 * 两个 canonical 通过前缀与覆盖项复用，避免复制 label/options/defaultValue 真源。
 */
export interface NestedRowPropertySpec {
  name: string
  zh: string
  en: string
  descriptionZh?: string
  descriptionEn?: string
  valueType: ComponentPropertyContract['valueType']
  edit: ComponentPropertyContract['edit']
  accepts?: readonly (string | number | boolean | null)[]
  defaultValue?: string | number | boolean | null
  editorPrecision?: number
  options?: readonly { value: string; zh: string; en: string }[]
}

export const NESTED_ROW_SPECS: readonly NestedRowPropertySpec[] = [
  {
    name: 'scaffold',
    zh: '新增行默认值',
    en: 'Row scaffold',
    descriptionZh: '新增行时创建的默认行对象（支持数据映射表达式）',
    descriptionEn: 'Default row object created when adding a row (supports data mapping expressions)',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'addable',
    zh: '可新增',
    en: 'Addable',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'removable',
    zh: '可删除',
    en: 'Removable',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'draggable',
    zh: '可拖拽排序',
    en: 'Draggable',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'minLength',
    zh: '最少行数',
    en: 'Minimum rows',
    descriptionZh: '数字或表达式（从当前表单域解析）；0 或未写表示不限制',
    descriptionEn: 'Number or expression resolved from the current form data; 0 or omitted means no limit',
    valueType: 'number',
    edit: 'custom',
    accepts: ['string'],
    editorPrecision: 0,
  },
  {
    name: 'maxLength',
    zh: '最多行数',
    en: 'Maximum rows',
    descriptionZh: '数字或表达式（从当前表单域解析）；0 或未写表示不限制',
    descriptionEn: 'Number or expression resolved from the current form data; 0 or omitted means no limit',
    valueType: 'number',
    edit: 'custom',
    accepts: ['string'],
    editorPrecision: 0,
  },
  {
    name: 'deleteApi',
    zh: '删除接口',
    en: 'Delete API',
    descriptionZh: '删除行前请求；成功后才真正删除（字符串或 API 配置）',
    descriptionEn: 'Requested before deleting a row; the row is removed only on success (string or API config)',
    valueType: 'object',
    edit: 'custom',
    accepts: ['string'],
  },
  {
    name: 'deleteConfirmText',
    zh: '删除确认文案',
    en: 'Delete confirm text',
    descriptionZh: '配置 deleteApi 时的确认提示，默认「确认要删除？」',
    descriptionEn: 'Confirmation text used with deleteApi; defaults to the built-in delete prompt',
    valueType: 'string',
    edit: 'auto',
  },
]

/** 嵌套 FormItem/校验属性片段（combo / input-table 直接复用 G4 36 项）。 */
export function createNestedFormItemProperties(exclude: readonly string[] = []): ComponentPropertyContract[] {
  return createFormItemProperties(exclude.length ? { exclude } : {})
}

export interface CreateNestedRowOptions {
  exclude?: readonly string[]
  overrides?: Record<string, Partial<ComponentPropertyContract>>
}

export function createNestedRowProperties(
  prefix: string,
  options: CreateNestedRowOptions = {},
): ComponentPropertyContract[] {
  const excluded = new Set(options.exclude ?? [])
  const overrides = options.overrides ?? {}
  return NESTED_ROW_SPECS.filter((spec) => !excluded.has(spec.name)).map((spec) => {
    const property: ComponentPropertyContract = {
      name: spec.name,
      labelKey: `${prefix}.property.${spec.name}`,
      valueType: spec.valueType,
      edit: spec.edit,
    }
    if (spec.accepts) property.accepts = [...spec.accepts]
    if (spec.defaultValue !== undefined) property.defaultValue = spec.defaultValue
    if (spec.editorPrecision !== undefined) property.editorPrecision = spec.editorPrecision
    if (spec.descriptionZh && spec.descriptionEn) {
      property.descriptionKey = `${prefix}.property.${spec.name}.description`
    }
    if (spec.options) {
      property.options = spec.options.map((option) => ({
        labelKey: `${prefix}.property.${spec.name}.option.${option.value}`,
        value: option.value,
      }))
    }
    return { ...property, ...(overrides[spec.name] ?? {}) }
  })
}

export function createNestedRowLocaleEntries(
  prefix: string,
  specs: readonly NestedRowPropertySpec[] = NESTED_ROW_SPECS,
): { zh: LocaleConfig; en: LocaleConfig } {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const spec of specs) {
    zh[`${prefix}.property.${spec.name}`] = spec.zh
    en[`${prefix}.property.${spec.name}`] = spec.en
    if (spec.descriptionZh && spec.descriptionEn) {
      zh[`${prefix}.property.${spec.name}.description`] = spec.descriptionZh
      en[`${prefix}.property.${spec.name}.description`] = spec.descriptionEn
    }
    if (spec.options) {
      for (const option of spec.options) {
        zh[`${prefix}.property.${spec.name}.option.${option.value}`] = option.zh
        en[`${prefix}.property.${spec.name}.option.${option.value}`] = option.en
      }
    }
  }
  return { zh, en }
}
