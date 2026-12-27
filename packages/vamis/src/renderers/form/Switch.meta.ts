import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const SWITCH_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type SwitchEventName = (typeof SWITCH_EVENT)[keyof typeof SWITCH_EVENT]

const SWITCH_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'option', labelKey: 'Switch.property.option', valueType: 'string', edit: 'auto' },
  { name: 'optionAtLeft', labelKey: 'Switch.property.optionAtLeft', valueType: 'boolean', edit: 'auto' },
  { name: 'onText', labelKey: 'Switch.property.onText', valueType: 'string', edit: 'auto' },
  { name: 'offText', labelKey: 'Switch.property.offText', valueType: 'string', edit: 'auto' },
  { name: 'trueValue', labelKey: 'Switch.property.trueValue', valueType: 'string', edit: 'custom' },
  { name: 'falseValue', labelKey: 'Switch.property.falseValue', valueType: 'string', edit: 'custom' },
  { name: 'value', labelKey: 'Switch.property.value', valueType: 'string', edit: 'custom' },
  { name: 'resetValue', labelKey: 'Switch.property.resetValue', valueType: 'string', edit: 'custom' },
  {
    name: 'size',
    labelKey: 'Switch.property.size',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Switch.property.size.option.md', value: 'md' },
      { labelKey: 'Switch.property.size.option.sm', value: 'sm' },
    ],
  },
  { name: 'readOnly', labelKey: 'Switch.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'readOnlyOn', labelKey: 'Switch.property.readOnlyOn', valueType: 'string', edit: 'auto' },
  { name: 'loading', labelKey: 'Switch.property.loading', valueType: 'boolean', edit: 'auto' },
  { name: 'loadingOn', labelKey: 'Switch.property.loadingOn', valueType: 'string', edit: 'auto' },
]

export const SWITCH_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder', 'size'] }),
  SWITCH_OWN_PROPERTIES,
])

export const SWITCH_STYLES: readonly never[] = []
export const SWITCH_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: SWITCH_EVENT.change,
    eventLabel: 'Switch.event.change',
    description: 'Switch.event.change.description',
    dataSchema: valueEventDataSchema('Switch', false),
  },
  ...createHostMouseEvents('Switch'),
]

export interface SwitchNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const SWITCH_NON_PROPERTY_FIELDS: Record<string, SwitchNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由通用渲染器注册体系持有，不进入业务属性编辑。' },
  placeholder: { owner: '无运行时消费：Switch.vue 渲染 onText/offText/option', reason: 'Switch.vue 未读取 schema.placeholder，G4 基本片段已按适用子集剔除。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Switch.vue', reason: 'SWITCH_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'Switch.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用节点 class 由外观通用 className 槽位编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  onEvent: { owner: '事件页 EventEditor + SWITCH_EVENTS（change + 3 宿主鼠标）', reason: 'change 由 emitChange 的 runOnEvent 真实派发（context 为 {} 无 nativeEvent），宿主鼠标由外层 .vamis-node 派发并带 context.nativeEvent。' },
}

export const SWITCH_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'switch',
  properties: SWITCH_PROPERTIES,
  styles: SWITCH_STYLES,
  events: SWITCH_EVENTS,
}
