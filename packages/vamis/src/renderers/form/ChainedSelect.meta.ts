import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createOptionsSearchProperties, createOptionsSourceProperties, createOptionsValueSerializationProperties } from '../Options.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'
import { optionCommonNonPropertyFields } from '../options-contract-shared'

export const CHAINED_SELECT_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const CHAINED_SELECT_OPTIONS_PROPS = [
  ...createOptionsSourceProperties(),
  ...createOptionsValueSerializationProperties({ exclude: ['multiple', 'extractValue'] }),
  ...createOptionsSearchProperties({
    exclude: ['searchApi', 'filterOption', 'selectFirst', 'checkAll', 'checkAllBySearch', 'hideSelected'],
  }),
]

const CHAINED_SELECT_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'searchPlaceholder', labelKey: 'ChainedSelect.property.searchPlaceholder', valueType: 'string', edit: 'auto' },
  { name: 'overlay', labelKey: 'ChainedSelect.property.overlay', valueType: 'object', edit: 'custom' },
  { name: 'popOverContainerSelector', labelKey: 'ChainedSelect.property.popOverContainerSelector', valueType: 'string', edit: 'auto' },
  { name: 'mobileUI', labelKey: 'ChainedSelect.property.mobileUI', valueType: 'boolean', edit: 'auto' },
  { name: 'value', labelKey: 'ChainedSelect.property.value', valueType: 'string', edit: 'custom' },
]

export const CHAINED_SELECT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  CHAINED_SELECT_OPTIONS_PROPS,
  CHAINED_SELECT_OWN_PROPERTIES,
])

export const CHAINED_SELECT_STYLES: readonly ComponentStyleContract[] = []

export const CHAINED_SELECT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CHAINED_SELECT_EVENT.change,
    eventLabel: 'ChainedSelect.event.change',
    description: 'ChainedSelect.event.change.description',
    defaultShow: true,
    dataSchema: valueEventDataSchema('ChainedSelect', false),
  },
  ...createHostMouseEvents('ChainedSelect'),
]

export interface ChainedSelectNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CHAINED_SELECT_NON_PROPERTY_FIELDS: Record<string, ChainedSelectNonPropertyFieldMeta> = {
  ...optionCommonNonPropertyFields('ChainedSelect', 'change 由 ChainedSelect.vue write 经 runOnEvent 派发（context 无 nativeEvent，payload 只有 value/[name] 无 options/item）；宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发（下拉候选在 Teleport 浮层内点击不冒泡到外层节点）。'),
  multiple: { owner: 'ChainedSelect.vue valuesOf/write 固定逐级单选路径模型', reason: 'ChainedSelect 每级只存一个选中值并向下截断（values.value.slice(0, level)），无 multiple 多选分支，种子 multiple 不生效。' },
  extractValue: { owner: 'ChainedSelect.vue pick/write 直接使用 option.value 字符串', reason: 'ChainedSelect pick 固定 push String(option.value)，不读取 extractValue，值由 joinValues/delimiter 决定字符串或字符串数组。' },
  labelField: { owner: 'ChainedSelect.vue normalizeOptions(raw) 默认 label', reason: 'staticLevels 与 listFrom 调 normalizeOptions 时未传 labelField，标签字段固定 label。' },
  valueField: { owner: 'ChainedSelect.vue normalizeOptions(raw) 默认 value', reason: 'staticLevels 与 listFrom 调 normalizeOptions 时未传 valueField，值字段固定 value。' },
  clearable: { owner: 'ChainedSelect.vue 无清空按钮（清空走 doAction clear）', reason: '模板仅渲染每级下拉触发器与 Spinner/箭头，未渲染 clearable 清空按钮（种子 clearable 未读取），清空通过 doAction clear。' },
  resetValue: { owner: 'ChainedSelect.vue doAction reset 使用 pristine 初值', reason: 'doAction reset 写 pristine（挂载时 stored 或 schema.value），未读取 schema.resetValue，不声明无效回退值槽位。' },
  themeCss: { owner: 'FormItem G4 descriptionClassName 样式区域契约与节点原值透传', reason: 'ChainedSelect.vue 自身未调用 useCustomStyle，CHAINED_SELECT_STYLES 显式 []，不伪造专有 themeCss 区域。' },
  wrapperCustomStyle: { owner: 'FormItem.vue wrapperClass（inject:false）与原值透传', reason: 'ChainedSelect.vue 自身无 CSS 注入管道，wrapperCustomStyle 原值透传。' },
}

export const CHAINED_SELECT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'chained-select',
  properties: CHAINED_SELECT_PROPERTIES,
  styles: CHAINED_SELECT_STYLES,
  events: CHAINED_SELECT_EVENTS,
}
