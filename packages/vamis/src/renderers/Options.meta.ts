import type { ComponentPropertyContract } from '../component-contract'
import { cloneSharedProperties, type FormItemFragmentOptions } from './FormItem.meta'

const OPTIONS_BASE_SOURCE: readonly ComponentPropertyContract[] = [
  { name: 'options', labelKey: 'Options.property.options', valueType: 'array', edit: 'custom' },
  { name: 'source', labelKey: 'Options.property.source', valueType: 'string', edit: 'auto' },
  { name: 'autoComplete', labelKey: 'Options.property.autoComplete', valueType: 'string', edit: 'auto' },
  { name: 'labelField', labelKey: 'Options.property.labelField', valueType: 'string', edit: 'auto' },
  { name: 'valueField', labelKey: 'Options.property.valueField', valueType: 'string', edit: 'auto' },
  { name: 'multiple', labelKey: 'Options.property.multiple', valueType: 'boolean', edit: 'auto' },
  { name: 'joinValues', labelKey: 'Options.property.joinValues', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'extractValue', labelKey: 'Options.property.extractValue', valueType: 'boolean', edit: 'auto' },
  { name: 'delimiter', labelKey: 'Options.property.delimiter', valueType: 'string', edit: 'auto' },
  { name: 'creatable', labelKey: 'Options.property.creatable', valueType: 'boolean', edit: 'auto' },
  { name: 'clearable', labelKey: 'Options.property.clearable', valueType: 'boolean', edit: 'auto' },
]

const OPTIONS_SEARCH_SOURCE: readonly ComponentPropertyContract[] = [
  { name: 'searchable', labelKey: 'Options.property.searchable', valueType: 'boolean', edit: 'auto' },
  { name: 'searchApi', labelKey: 'Options.property.searchApi', valueType: 'string', edit: 'auto' },
  { name: 'filterOption', labelKey: 'Options.property.filterOption', valueType: 'string', edit: 'auto' },
  { name: 'selectFirst', labelKey: 'Options.property.selectFirst', valueType: 'boolean', edit: 'auto' },
  { name: 'checkAll', labelKey: 'Options.property.checkAll', valueType: 'boolean', edit: 'auto' },
  { name: 'checkAllBySearch', labelKey: 'Options.property.checkAllBySearch', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'hideSelected', labelKey: 'Options.property.hideSelected', valueType: 'boolean', edit: 'auto' },
]

export function createOptionsBaseProperties(options: FormItemFragmentOptions = {}): ComponentPropertyContract[] {
  return cloneSharedProperties(OPTIONS_BASE_SOURCE, options.exclude)
}

export function createOptionsSourceProperties(options: FormItemFragmentOptions = {}): ComponentPropertyContract[] {
  return cloneSharedProperties(OPTIONS_BASE_SOURCE.filter((p) => p.name === 'options' || p.name === 'source' || p.name === 'autoComplete'), options.exclude)
}

export function createOptionsFieldProjectionProperties(options: FormItemFragmentOptions = {}): ComponentPropertyContract[] {
  return cloneSharedProperties(OPTIONS_BASE_SOURCE.filter((p) => p.name === 'labelField' || p.name === 'valueField'), options.exclude)
}

export function createOptionsValueSerializationProperties(options: FormItemFragmentOptions = {}): ComponentPropertyContract[] {
  return cloneSharedProperties(
    OPTIONS_BASE_SOURCE.filter((p) => p.name === 'multiple' || p.name === 'joinValues' || p.name === 'extractValue' || p.name === 'delimiter'),
    options.exclude,
  )
}

export function createOptionsInteractionProperties(options: FormItemFragmentOptions = {}): ComponentPropertyContract[] {
  return cloneSharedProperties(OPTIONS_BASE_SOURCE.filter((p) => p.name === 'creatable' || p.name === 'clearable'), options.exclude)
}

export function createOptionsSearchProperties(options: FormItemFragmentOptions = {}): ComponentPropertyContract[] {
  return cloneSharedProperties(OPTIONS_SEARCH_SOURCE, options.exclude)
}

export function createOptionsProperties(options: FormItemFragmentOptions = {}): ComponentPropertyContract[] {
  return cloneSharedProperties([...OPTIONS_BASE_SOURCE, ...OPTIONS_SEARCH_SOURCE], options.exclude)
}

export interface OptionsNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const OPTIONS_NON_PROPERTY_FIELDS: Record<string, OptionsNonPropertyFieldMeta> = {
  placeholder: {
    owner: 'FormItem 基本片段 placeholder / optionsControl placeholder 回退 Select.placeholder',
    reason: '占位文案字段由 FormItem 基本片段统一持有，Options 片段不重复定义；运行时缺省回退控件 placeholder 或 Select.placeholder。',
  },
  value: {
    owner: 'FormContext / useFieldValue 字段值绑定与各控件专有 value 契约',
    reason: '表单项当前值走 name 对应数据域或控件专有 value 属性，不在 Options 片段重复声明默认值编辑。',
  },
  resetValue: {
    owner: 'optionsResetValue / 各控件专有 resetValue 契约（如 INPUT_TEXT_PROPERTIES）',
    reason: '清空回退值支持任意类型（字符串、对象等），InputText 已有 string auto 槽位，Options 基座不重复造第二份。',
  },
  searchPlaceholder: { owner: '消费选择器自身输入皮肤（如 Select.vue 搜索框占位）', reason: 'optionsControl.ts 状态机不消费 searchPlaceholder，属消费控件外观文案，不强加给 InputText。' },
  addApi: { owner: 'optionsControl CUD 状态机 / 各选择器专有契约批次', reason: '新增接口支持 API 对象或字符串，无专用编辑器前走源码不字符串化；不在共享基座预迁具体控件 CCP。' },
  editApi: { owner: 'optionsControl CUD 状态机 / 各选择器专有契约批次', reason: '编辑接口配置归具体选择器 CCP 批次审计，不伪造通用字符串编辑器。' },
  deleteApi: { owner: 'optionsControl CUD 状态机 / 各选择器专有契约批次', reason: '删除接口配置归具体选择器 CCP 批次审计，保留作者 API 对象原值。' },
  addControls: { owner: 'optionsControl addControls / optionsFormControls', reason: '自定义新增子表单项 Schema 数组属嵌套子 Schema，走源码不字符串化。' },
  editControls: { owner: 'optionsControl editControls / optionsFormControls', reason: '自定义编辑子表单项 Schema 数组属嵌套子 Schema，走源码不字符串化。' },
  onEvent: { owner: '事件页 EventEditor 与各具体选择器事件契约（B-Opt*）', reason: '共享状态机内部对消费控件 schema 派发 change/focus/blur，canonical options 伪类型不预迁也不伪造鼠标事件。' },
}

export const OPTIONS_PROPERTIES: readonly ComponentPropertyContract[] = createOptionsProperties()
export const OPTIONS_STYLES: readonly never[] = []
export const OPTIONS_EVENTS: readonly never[] = []

export const OPTIONS_CONTRACT = {
  protocol: 1,
  type: 'options',
  properties: OPTIONS_PROPERTIES,
  styles: OPTIONS_STYLES,
  events: OPTIONS_EVENTS,
} as const
