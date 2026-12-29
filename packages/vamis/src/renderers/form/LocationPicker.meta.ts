import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties } from '../Options.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'
import { createOptionValueProperties, optionCommonNonPropertyFields } from '../options-contract-shared'

export const LOCATION_PICKER_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const LOCATION_PICKER_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'vendor',
    labelKey: 'LocationPicker.property.vendor',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'baidu',
    options: [
      { labelKey: 'LocationPicker.option.baidu', value: 'baidu' },
      { labelKey: 'LocationPicker.option.gaode', value: 'gaode' },
    ],
  },
  { name: 'ak', labelKey: 'LocationPicker.property.ak', valueType: 'string', edit: 'auto' },
  {
    name: 'coordinatesType',
    labelKey: 'LocationPicker.property.coordinatesType',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'bd09',
    options: [
      { labelKey: 'LocationPicker.option.bd09', value: 'bd09' },
      { labelKey: 'LocationPicker.option.gcj02', value: 'gcj02' },
    ],
  },
  { name: 'autoSelectCurrentLoc', labelKey: 'LocationPicker.property.autoSelectCurrentLoc', valueType: 'boolean', edit: 'auto' },
  { name: 'onlySelectCurrentLoc', labelKey: 'LocationPicker.property.onlySelectCurrentLoc', valueType: 'boolean', edit: 'auto' },
  { name: 'getLocationPlaceholder', labelKey: 'LocationPicker.property.getLocationPlaceholder', valueType: 'string', edit: 'auto' },
  { name: 'hideViewControl', labelKey: 'LocationPicker.property.hideViewControl', valueType: 'boolean', edit: 'auto' },
]

export const LOCATION_PICKER_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  createOptionsBaseProperties({
    exclude: ['options', 'source', 'autoComplete', 'labelField', 'valueField', 'multiple', 'joinValues', 'extractValue', 'delimiter', 'creatable'],
  }),
  createOptionValueProperties('LocationPicker'),
  LOCATION_PICKER_OWN_PROPERTIES,
])

export const LOCATION_PICKER_STYLES: readonly ComponentStyleContract[] = []

export const LOCATION_PICKER_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: LOCATION_PICKER_EVENT.change,
    eventLabel: 'LocationPicker.event.change',
    description: 'LocationPicker.event.change.description',
    defaultShow: true,
    dataSchema: valueEventDataSchema('LocationPicker', false),
  },
  ...createHostMouseEvents('LocationPicker'),
]

export interface LocationPickerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const LOCATION_PICKER_NON_PROPERTY_FIELDS: Record<string, LocationPickerNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('LocationPicker', 'change 由 LocationPicker.vue 地图选点/搜索选择/UI 清除/移动确认经 commit → emitChange 派发（context 无 nativeEvent，payload 含 value/[name]，对象附带 vendor）；根壳点击打开/关闭地图弹层且冒泡宿主 click 一次，doAction clear/reset/setValue 与 setData 直写不派 change。'),
  readOnly: { owner: 'LocationPicker.vue locked = props.disabled || schema.disabled', reason: '锁定只由 disabled 决定，未读取 schema.readOnly。' },
  readOnlyOn: { owner: 'SchemaRenderer disabled 计算', reason: 'LocationPicker.vue 未读取 readOnlyOn。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'LocationPicker.vue 自身未调用 useCustomStyle，LOCATION_PICKER_STYLES 显式 []，不伪造专有 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: 'LocationPicker.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const LOCATION_PICKER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'location-picker',
  properties: LOCATION_PICKER_PROPERTIES,
  styles: LOCATION_PICKER_STYLES,
  events: LOCATION_PICKER_EVENTS,
}
