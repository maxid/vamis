import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsBaseProperties, createOptionsSearchProperties } from '../Options.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'
import { createOptionValueProperties, optionCommonNonPropertyFields } from '../options-contract-shared'

export const INPUT_CITY_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const INPUT_CITY_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'allowCity', labelKey: 'InputCity.property.allowCity', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'allowDistrict', labelKey: 'InputCity.property.allowDistrict', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'allowStreet', labelKey: 'InputCity.property.allowStreet', valueType: 'boolean', edit: 'auto' },
  { name: 'itemClassName', labelKey: 'InputCity.property.itemClassName', valueType: 'string', edit: 'auto' },
]

export const INPUT_CITY_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  createOptionsBaseProperties({
    exclude: ['options', 'source', 'autoComplete', 'labelField', 'valueField', 'multiple', 'creatable', 'clearable'],
  }),
  createOptionsSearchProperties({
    exclude: ['searchApi', 'filterOption', 'selectFirst', 'checkAll', 'checkAllBySearch', 'hideSelected'],
  }),
  createOptionValueProperties('InputCity'),
  INPUT_CITY_OWN_PROPERTIES,
])

export const INPUT_CITY_STYLES: readonly ComponentStyleContract[] = []

export const INPUT_CITY_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_CITY_EVENT.change,
    eventLabel: 'InputCity.event.change',
    description: 'InputCity.event.change.description',
    defaultShow: true,
    dataSchema: valueEventDataSchema('InputCity', false),
  },
  ...createHostMouseEvents('InputCity'),
]

export interface InputCityNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_CITY_NON_PROPERTY_FIELDS: Record<string, InputCityNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('InputCity', 'change 由 InputCity.vue emitChange 经 runOnEvent 派发（context 无 nativeEvent）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发（CitySelect 触发器点击冒泡一次）。'),
  placeholder: { owner: 'InputCity.vue CitySelect 固定占位 env.translate(Select.placeholder)', reason: 'InputCity.vue 桌面三个 CitySelect 与移动 CityArea 的 placeholder 固定取 env.translate(Select.placeholder)（未读取 schema.placeholder）；FormItem 片段显式 exclude placeholder 避免假占位编辑。' },
  options: { owner: 'InputCity.vue 内置 ../../data/cityData 全国省市区库', reason: '城市选择数据固定来自内置 cityData 省市区编码映射，不消费 schema.options 自定义候选。' },
  source: { owner: 'InputCity.vue 内置 ../../data/cityData', reason: 'InputCity.vue 不发起 source 远程选项请求（无 requestApi/optionsControl 调用），不虚报远程数据源接口。' },
  multiple: { owner: 'InputCity.vue 省/市/区/街道单选联动状态', reason: 'InputCity.vue 各 CitySelect 单选并逐级覆盖 state，不支持多选值模型。' },
  labelField: { owner: 'InputCity.vue cityData 名称与编码映射', reason: '内置城市选项由 nameOf(code) 与编码字段固定映射，不读取 labelField。' },
  valueField: { owner: 'InputCity.vue 6 位行政编码输出', reason: '输出固定使用行政编码 code，不读取 valueField。' },
  clearable: { owner: 'InputCity.vue 无清除按钮（清空走 doAction clear）', reason: 'InputCity.vue 模板未渲染 clearable 清除按钮，清空通过组件 doAction clear 写空串。' },
  readOnly: { owner: 'InputCity.vue locked = props.disabled || schema.disabled', reason: 'InputCity.vue 只读锁定由 disabled 计算，不读取 schema.readOnly。' },
  readOnlyOn: { owner: 'SchemaRenderer disabled 计算', reason: 'InputCity.vue 未读取 readOnlyOn。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'InputCity.vue 自身未调用 useCustomStyle，INPUT_CITY_STYLES 显式 []；不伪造专有 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: 'InputCity.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const INPUT_CITY_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-city',
  properties: INPUT_CITY_PROPERTIES,
  styles: INPUT_CITY_STYLES,
  events: INPUT_CITY_EVENTS,
}
