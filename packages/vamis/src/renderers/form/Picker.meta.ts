import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties } from '../Options.meta'
import { createHostMouseEvents } from '../host-mouse-events'
import { createOptionValueProperties, optionCommonNonPropertyFields } from '../options-contract-shared'

export const PICKER_EVENT = {
  change: 'change',
  itemClick: 'itemClick',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const PICKER_MODAL_MODE_VALUES = ['dialog', 'drawer'] as const
const PICKER_MODAL_SIZE_VALUES = ['xs', 'sm', 'md', 'lg', 'xl', 'full'] as const

const PICKER_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'modalTitle', labelKey: 'Picker.property.modalTitle', valueType: 'string', edit: 'auto' },
  {
    name: 'modalMode',
    labelKey: 'Picker.property.modalMode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'dialog',
    options: PICKER_MODAL_MODE_VALUES.map((value) => ({ labelKey: `Picker.property.modalMode.option.${value}`, value })),
  },
  {
    name: 'modalSize',
    labelKey: 'Picker.property.modalSize',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'md',
    options: PICKER_MODAL_SIZE_VALUES.map((value) => ({ labelKey: `Picker.property.modalSize.option.${value}`, value })),
  },
  { name: 'pickerSchema', labelKey: 'Picker.property.pickerSchema', valueType: 'object', edit: 'custom' },
  { name: 'embed', labelKey: 'Picker.property.embed', valueType: 'boolean', edit: 'auto' },
  { name: 'perPage', labelKey: 'Picker.property.perPage', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'maxTagCount', labelKey: 'Picker.property.maxTagCount', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'overflowConfig', labelKey: 'Picker.property.overflowConfig', valueType: 'object', edit: 'custom' },
  { name: 'itemClearable', labelKey: 'Picker.property.itemClearable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'labelTpl', labelKey: 'Picker.property.labelTpl', valueType: 'string', edit: 'auto' },
  { name: 'popOverContainerSelector', labelKey: 'Picker.property.popOverContainerSelector', valueType: 'string', edit: 'auto' },
]

export const PICKER_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  createOptionsBaseProperties({ exclude: ['autoComplete', 'creatable'] }),
  createOptionValueProperties('Picker'),
  PICKER_OWN_PROPERTIES,
])

export const PICKER_STYLES: readonly ComponentStyleContract[] = []

const PICKER_CHANGE_DATA_SCHEMA = [
  {
    type: 'object',
    properties: {
      data: {
        type: 'object',
        title: 'Picker.event.data.data',
        properties: {
          value: { title: 'Picker.event.data.value' },
          option: { title: 'Picker.event.data.option' },
          selectedItems: { title: 'Picker.event.data.selectedItems' },
          items: { type: 'array', title: 'Picker.event.data.items' },
        },
      },
    },
  },
]

const PICKER_ITEM_CLICK_DATA_SCHEMA = [
  {
    type: 'object',
    properties: {
      data: {
        type: 'object',
        title: 'Picker.event.data.data',
        properties: {
          item: { type: 'object', title: 'Picker.event.data.item' },
        },
      },
    },
  },
]

export const PICKER_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: PICKER_EVENT.change,
    eventLabel: 'Picker.event.change',
    description: 'Picker.event.change.description',
    defaultShow: true,
    dataSchema: PICKER_CHANGE_DATA_SCHEMA,
  },
  {
    eventName: PICKER_EVENT.itemClick,
    eventLabel: 'Picker.event.itemClick',
    description: 'Picker.event.itemClick.description',
    dataSchema: PICKER_ITEM_CLICK_DATA_SCHEMA,
  },
  ...createHostMouseEvents('Picker'),
]

export interface PickerNonPropertyFieldMeta {
  owner: string
  reason: string
}

const innerPickerSchemaOnly = {
  owner: 'Picker.vue pickerSchema 内层 CRUD Schema',
  reason: 'Picker.vue 外层不读取该字段也不注入 effectivePickerSchema；相关搜索/选择/补全行为需在 pickerSchema 内层 CRUD 上配置，不作为外层专有开关虚报。',
}

export const PICKER_NON_PROPERTY_FIELDS: Record<string, PickerNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('Picker', 'change/itemClick 由 Picker.vue dispatchPickerEvent 经 runOnEvent 派发（createVamisEvent 未传 native 参数，context 无 nativeEvent）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发。'),
  ...Object.fromEntries(['searchable', 'autoComplete', 'creatable', 'searchApi', 'filterOption', 'selectFirst', 'checkAll', 'checkAllBySearch', 'hideSelected'].map((key) => [key, innerPickerSchemaOnly])),
  readOnly: { owner: 'SchemaRenderer disabled 计算（Picker.vue props.disabled）', reason: 'Picker.vue 仅消费 disabled prop，不读取 schema.readOnly；禁用编辑走 FormItem G4 disabled/disabledOn。' },
  readOnlyOn: { owner: 'SchemaRenderer disabled 计算（Picker.vue props.disabled）', reason: 'Picker.vue 未读取 readOnlyOn，不声明伪只读表达式。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与 SchemaRenderer 外层节点', reason: 'Picker.vue 自身未调用 useCustomStyle（FormItem inject:false），PICKER_STYLES 显式 []；不重复伪造 themeCss 专有区域，原值透传。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与节点原值透传', reason: 'Picker.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传，不声明选择器样式区域。' },
}

export const PICKER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'picker',
  properties: PICKER_PROPERTIES,
  styles: PICKER_STYLES,
  events: PICKER_EVENTS,
}
