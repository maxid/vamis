import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const RADIO_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type RadioEventName = (typeof RADIO_EVENT)[keyof typeof RADIO_EVENT]

const RADIO_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'option', labelKey: 'Radio.property.option', valueType: 'string', edit: 'auto' },
  { name: 'trueValue', labelKey: 'Radio.property.trueValue', valueType: 'string', edit: 'custom' },
  { name: 'falseValue', labelKey: 'Radio.property.falseValue', valueType: 'string', edit: 'custom' },
  { name: 'value', labelKey: 'Radio.property.value', valueType: 'string', edit: 'custom' },
  { name: 'resetValue', labelKey: 'Radio.property.resetValue', valueType: 'string', edit: 'custom' },
  {
    name: 'optionType',
    labelKey: 'Radio.property.optionType',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Radio.property.optionType.option.default', value: 'default' },
      { labelKey: 'Radio.property.optionType.option.button', value: 'button' },
    ],
  },
  { name: 'partial', labelKey: 'Radio.property.partial', valueType: 'boolean', edit: 'auto' },
  { name: 'checked', labelKey: 'Radio.property.checked', valueType: 'boolean', edit: 'auto' },
  { name: 'readOnly', labelKey: 'Radio.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'readOnlyOn', labelKey: 'Radio.property.readOnlyOn', valueType: 'string', edit: 'auto' },
  { name: 'badge', labelKey: 'Radio.property.badge', valueType: 'object', edit: 'custom' },
]

export const RADIO_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  RADIO_OWN_PROPERTIES,
])

export const RADIO_STYLES: readonly never[] = []
export const RADIO_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: RADIO_EVENT.change,
    eventLabel: 'Radio.event.change',
    description: 'Radio.event.change.description',
    dataSchema: valueEventDataSchema('Radio', false),
  },
  ...createHostMouseEvents('Radio'),
]

export interface RadioNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const RADIO_NON_PROPERTY_FIELDS: Record<string, RadioNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由通用渲染器注册体系持有，不进入业务属性编辑。' },
  placeholder: { owner: '无运行时消费：Radio.vue 只渲染 option 文本/Schema', reason: 'Radio.vue 全文未读取 schema.placeholder，G4 基本片段已按适用子集剔除 placeholder。' },
  options: { owner: '多选/多选项控件 Options 状态机（如 Radios/Select），非单 Radio', reason: 'Radio.vue 只读取单数字段 option（文本/数字或子 Schema），未接入 useOptionsControl；不混入 Options 多选项清单。' },
  source: { owner: '多选项控件 Options source 加载', reason: '单 Radio 不消费 source 数据源字段。' },
  multiple: { owner: '多选控件序列化 Options multiple', reason: '单 Radio 不消费 multiple/joinValues/extractValue/delimiter。' },
  joinValues: { owner: 'Options joinValues 序列化', reason: '单 Radio 不消费 joinValues。' },
  comboOnRadioChange: { owner: 'Combo NestedFormScope 注入 ComboRadioApi（非 schema 顶层字段）', reason: 'Radio.vue onToggle 在派发 change 前调用 combo.onChange（返回 false 阻断后续事件与写值），该钩子来自父 Combo 运行时注入而非本组件 schema 字段。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Radio.vue', reason: 'RADIO_STYLES 显式 []，不伪造 themeCss 区域；FormItem 描述样式归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'Radio.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用节点 class 由外观通用 className 槽位编辑；option 旁文本类由 G4 labelClassName 编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  onEvent: { owner: '事件页 EventEditor + RADIO_EVENTS（change + 3 宿主鼠标）', reason: 'change 由 emitChange 的 runOnEvent 真实派发（context 为 {} 无 nativeEvent），宿主鼠标由外层 .vamis-node 派发并带 context.nativeEvent。' },
}

export const RADIO_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'radio',
  properties: RADIO_PROPERTIES,
  styles: RADIO_STYLES,
  events: RADIO_EVENTS,
}
