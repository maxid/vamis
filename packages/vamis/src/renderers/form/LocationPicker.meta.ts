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
  { name: 'onlySelectCurrentLoc', labelKey: 'LocationPicker.property.onlySelectCurrentLoc', valueType: 'boolean', edit: 'auto' },
  { name: 'getLocationPlaceholder', labelKey: 'LocationPicker.property.getLocationPlaceholder', valueType: 'string', edit: 'auto' },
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
  ...optionCommonNonPropertyFields('LocationPicker', 'change 由 LocationPicker.vue UI 清除按钮 onClear → commit emitChange 派发（context 无 nativeEvent，payload 含 value/[name]）；根壳点击 onClick 不弹地图不写值但冒泡宿主 click 一次，doAction clear/reset/setValue 直写不派 change。'),
  ak: { owner: 'LocationPicker.vue 不加载在线地图 SDK（onClick 空实现注释）', reason: '种子表按 Amis 列出 ak，但 Vamis LocationPicker 明确不在线加载百度/高德脚本，全文未读取 schema.ak，不声明无效密钥属性。' },
  coordinatesType: { owner: 'LocationPicker.vue value 坐标字段原样透传', reason: 'LocationPicker.vue 未读取 coordinatesType；对象值中的 lng/lat 原样保留，不做坐标系转换。' },
  autoSelectCurrentLoc: { owner: 'Amis/种子字段在 Vamis 中对应 onlySelectCurrentLoc', reason: 'Vamis LocationPicker.vue 未读取 autoSelectCurrentLoc；控制获取当前定位占位分支的真实字段是 onlySelectCurrentLoc（已入契约属性），不重复声明未接字段。' },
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
