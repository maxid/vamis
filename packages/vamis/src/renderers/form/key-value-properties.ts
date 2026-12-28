import type { LocaleConfig } from '@maxid-open/vamis-core'
import type {
  ComponentActionContract,
  ComponentEventContract,
  ComponentPropertyContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

/**
 * B-KV 共享片段：input-kv / input-kvs 都是 Combo 的 schema 扩展（core form-extra.ts）。
 * 两组件共享 FormItem 外壳、行增删/拖拽行为、值域联动的键值属性和事件词条；
 * 各自的键/值字段配置（keySchema/valueSchema/keyItem/valueItems 等）由下方独立规格补充。
 */
export interface KeyValuePropertySpec {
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

export const KEY_VALUE_SHARED_SPECS: readonly KeyValuePropertySpec[] = [
  {
    name: 'value',
    zh: '默认值（对象）',
    en: 'Default value (object)',
    descriptionZh: '表单初始化时写入字段的对象值；缺省不播种',
    descriptionEn: 'Object value seeded into the form field on initialization; omitted when unset',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'scaffold',
    zh: '新增行默认值',
    en: 'Row scaffold',
    descriptionZh: '点击新增时创建的默认行对象',
    descriptionEn: 'Default row object created when adding a row',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'addable',
    zh: '可新增',
    en: 'Addable',
    descriptionZh: '允许新增行，默认开启',
    descriptionEn: 'Allow adding rows (enabled by default)',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'removable',
    zh: '可删除',
    en: 'Removable',
    descriptionZh: '允许删除行，默认开启',
    descriptionEn: 'Allow removing rows (enabled by default)',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  {
    name: 'draggable',
    zh: '可拖拽排序',
    en: 'Draggable',
    descriptionZh: '默认开启；false 关闭行拖拽排序',
    descriptionEn: 'Enabled by default; false disables row drag sorting',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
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
    descriptionZh: '配置 deleteApi 时的确认提示，默认使用内置删除确认文案',
    descriptionEn: 'Confirmation text used with deleteApi; defaults to the built-in delete prompt',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'addButtonText',
    zh: '新增按钮文案',
    en: 'Add button text',
    descriptionZh: '为空时使用内置新增文案',
    descriptionEn: 'Falls back to the built-in add label when empty',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'addButtonClassName',
    zh: '新增按钮类名',
    en: 'Add button class',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'draggableTip',
    zh: '拖拽提示',
    en: 'Drag hint',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'itemClassName',
    zh: '行 CSS 类名',
    en: 'Row CSS class',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'itemsWrapperClassName',
    zh: '行容器 CSS 类名',
    en: 'Rows container CSS class',
    valueType: 'string',
    edit: 'auto',
  },
]

export const INPUT_KV_SPECIFIC_SPECS: readonly KeyValuePropertySpec[] = [
  {
    name: 'valueType',
    zh: '值类型',
    en: 'Value type',
    descriptionZh: '值控件的类型（未配置 valueSchema 时生效），默认 input-text',
    descriptionEn: 'Renderer type for value cells used when valueSchema is unset; defaults to input-text',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'input-text',
  },
  {
    name: 'keyPlaceholder',
    zh: '键占位提示',
    en: 'Key placeholder',
    descriptionZh: '未配置 keySchema 时的键占位提示（默认 Key）',
    descriptionEn: 'Placeholder for the key cell when keySchema is unset (defaults to Key)',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'valuePlaceholder',
    zh: '值占位提示',
    en: 'Value placeholder',
    descriptionZh: '未配置 valueSchema 时的值占位提示（默认 Value）',
    descriptionEn: 'Placeholder for the value cell when valueSchema is unset (defaults to Value)',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'keySchema',
    zh: '键控件 Schema',
    en: 'Key cell schema',
    descriptionZh: '自定义 key 列的表单项 Schema（覆盖 keyPlaceholder）',
    descriptionEn: 'Custom form item schema for the key column (overrides keyPlaceholder)',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'valueSchema',
    zh: '值控件 Schema',
    en: 'Value cell schema',
    descriptionZh: '自定义 value 列的表单项 Schema（覆盖 valueType/valuePlaceholder）',
    descriptionEn: 'Custom form item schema for the value column (overrides valueType/valuePlaceholder)',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'defaultValue',
    zh: '值默认值',
    en: 'Cell default value',
    descriptionZh: '行值为空时写入对象的回退值',
    descriptionEn: 'Fallback value written to the object when a row value is empty',
    valueType: 'string',
    edit: 'custom',
    accepts: ['number', 'boolean'],
  },
  {
    name: 'autoParseJSON',
    zh: '自动解析 JSON 字符串',
    en: 'Auto parse JSON strings',
    descriptionZh: '值以 { 开头时尝试 JSON.parse（默认开启）',
    descriptionEn: 'Try JSON.parse when a value starts with { (enabled by default)',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
]

export const INPUT_KVS_SPECIFIC_SPECS: readonly KeyValuePropertySpec[] = [
  {
    name: 'keyItem',
    zh: '键控件配置',
    en: 'Key item schema',
    descriptionZh: '自定义 key 列的表单项 Schema（默认 input-text，name 固定为 _key）',
    descriptionEn: 'Custom form item schema for the key column (input-text by default, name fixed to _key)',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'valueItems',
    zh: '值控件列表',
    en: 'Value item schemas',
    descriptionZh: '值区域的表单项 Schema 数组；单个 name="_value" 时启用扁平值模式',
    descriptionEn: 'Form item schemas for the value area; a single name="_value" enables flat value mode',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'valueIsArray',
    zh: '值按数组处理',
    en: 'Value as array',
    descriptionZh: '扁平模式下把 _value 写为数组（默认按对象处理）',
    descriptionEn: 'Write _value as an array in flat mode (object by default)',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'multiLine',
    zh: '多行展示',
    en: 'Multi-line layout',
    descriptionZh: '默认竖排展示；false 时与 Combo 行内布局一致',
    descriptionEn: 'Vertical layout by default; false uses the inline Combo row layout',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
]

export const INPUT_KV_TOTAL_SPECS: readonly KeyValuePropertySpec[] = [
  ...KEY_VALUE_SHARED_SPECS,
  ...INPUT_KV_SPECIFIC_SPECS,
]

export const INPUT_KVS_TOTAL_SPECS: readonly KeyValuePropertySpec[] = [
  ...KEY_VALUE_SHARED_SPECS,
  ...INPUT_KVS_SPECIFIC_SPECS,
]

export function createKeyValueProperties(
  prefix: string,
  specs: readonly KeyValuePropertySpec[],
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
    return property
  })
}

export const KEY_VALUE_EVENT = {
  add: 'add',
  delete: 'delete',
  dragEnd: 'dragEnd',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type KeyValueEventName = (typeof KEY_VALUE_EVENT)[keyof typeof KEY_VALUE_EVENT]

const KEY_VALUE_EVENT_FIELDS: Record<'add' | 'delete' | 'dragEnd', readonly string[]> = {
  add: ['value'],
  delete: ['key', 'index', 'item', 'value'],
  dragEnd: ['index', 'oldIndex', 'item', 'value', 'oldValue'],
}

function keyValueEventDataSchema(prefix: string, fields: readonly string[]): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {}
  for (const field of fields) {
    properties[field] = { title: `${prefix}.event.data.${field}` }
  }
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: `${prefix}.event.data.data`,
          properties,
        },
      },
    },
  ]
}

export function createKeyValueEvents(prefix: string): ComponentEventContract[] {
  const own: ComponentEventContract[] = (['add', 'delete', 'dragEnd'] as const).map((eventName) => ({
    eventName,
    eventLabel: `${prefix}.event.${eventName}`,
    description: `${prefix}.event.${eventName}.description`,
    dataSchema: keyValueEventDataSchema(prefix, KEY_VALUE_EVENT_FIELDS[eventName]),
  }))
  return [...own, ...createHostMouseEvents(prefix)]
}

/** 动作词条按 prefix 生成 fresh 对象，避免 input-kv / input-kvs 共享可变 locale 引用。 */
export function createKeyValueActions(prefix: string): ComponentActionContract[] {
  return [
    { actionType: 'clear', actionLabel: `${prefix}.action.clear`, description: `${prefix}.action.clear.description` },
    { actionType: 'reset', actionLabel: `${prefix}.action.reset`, description: `${prefix}.action.reset.description` },
    {
      actionType: 'setValue',
      actionLabel: `${prefix}.action.setValue`,
      description: `${prefix}.action.setValue.description`,
    },
  ]
}

export interface KeyValueLocaleEntries {
  zh: LocaleConfig
  en: LocaleConfig
}

/** 生成属性、事件（含 dataSchema 标题）与动作的双语词条；纯函数不注册 locale。 */
export function createKeyValueLocaleEntries(
  prefix: string,
  specs: readonly KeyValuePropertySpec[],
): KeyValueLocaleEntries {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  const put = (key: string, zhValue: string, enValue: string) => {
    zh[key] = zhValue
    en[key] = enValue
  }
  for (const spec of specs) {
    put(`${prefix}.property.${spec.name}`, spec.zh, spec.en)
    if (spec.descriptionZh && spec.descriptionEn) {
      put(`${prefix}.property.${spec.name}.description`, spec.descriptionZh, spec.descriptionEn)
    }
    if (spec.options) {
      for (const option of spec.options) {
        put(`${prefix}.property.${spec.name}.option.${option.value}`, option.zh, option.en)
      }
    }
  }
  put(`${prefix}.event.add`, '新增前', 'Before add')
  put(
    `${prefix}.event.add.description`,
    '点击新增添加行前派发；data.value 为新增前的值，preventDefault 阻止新增',
    'Fired before adding a row; data.value is the value before insertion, and preventDefault blocks the add',
  )
  put(`${prefix}.event.delete`, '删除行', 'Delete row')
  put(
    `${prefix}.event.delete.description`,
    '删除行前派发；data.key/data.index/data.item 为被删行，data.value 为删除前值，preventDefault 阻止删除',
    'Fired before removing a row; data.key/data.index/data.item describe the row and data.value is the previous value; preventDefault blocks the removal',
  )
  put(`${prefix}.event.dragEnd`, '拖拽结束', 'Drag end')
  put(
    `${prefix}.event.dragEnd.description`,
    '行拖拽落位后派发；data.index/data.oldIndex 为排序前后下标，data.value 为排序后值',
    'Fired after a row is dropped; data.index/data.oldIndex are the new and previous indexes, and data.value is the sorted value',
  )
  put(`${prefix}.event.data.data`, '事件数据', 'Event data')
  put(`${prefix}.event.data.value`, '当前表单值', 'Current form value')
  put(`${prefix}.event.data.key`, '被删除行的索引', 'Index of the removed row')
  put(`${prefix}.event.data.index`, '行索引', 'Row index')
  put(`${prefix}.event.data.item`, '行数据', 'Row data')
  put(`${prefix}.event.data.oldIndex`, '原索引', 'Previous index')
  put(`${prefix}.event.data.oldValue`, '原值', 'Previous value')

  put(`${prefix}.action.clear`, '清空', 'Clear')
  put(`${prefix}.action.clear.description`, '清空全部键值对', 'Clear all entries')
  put(`${prefix}.action.reset`, '重置', 'Reset')
  put(`${prefix}.action.reset.description`, '恢复为初始值', 'Restore the initial value')
  put(`${prefix}.action.setValue`, '赋值', 'Set value')
  put(`${prefix}.action.setValue.description`, '更新表单值（对象）', 'Update the form value (object)')

  return { zh, en }
}
