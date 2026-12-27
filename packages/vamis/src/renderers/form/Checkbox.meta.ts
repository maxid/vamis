import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const CHECKBOX_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CheckboxEventName = (typeof CHECKBOX_EVENT)[keyof typeof CHECKBOX_EVENT]

const CHECKBOX_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'option', labelKey: 'Checkbox.property.option', valueType: 'string', edit: 'auto' },
  { name: 'trueValue', labelKey: 'Checkbox.property.trueValue', valueType: 'string', edit: 'custom' },
  { name: 'falseValue', labelKey: 'Checkbox.property.falseValue', valueType: 'string', edit: 'custom' },
  { name: 'value', labelKey: 'Checkbox.property.value', valueType: 'string', edit: 'custom' },
  { name: 'resetValue', labelKey: 'Checkbox.property.resetValue', valueType: 'string', edit: 'custom' },
  {
    name: 'optionType',
    labelKey: 'Checkbox.property.optionType',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Checkbox.property.optionType.option.default', value: 'default' },
      { labelKey: 'Checkbox.property.optionType.option.button', value: 'button' },
    ],
  },
  { name: 'partial', labelKey: 'Checkbox.property.partial', valueType: 'boolean', edit: 'auto' },
  { name: 'checked', labelKey: 'Checkbox.property.checked', valueType: 'boolean', edit: 'auto' },
  { name: 'readOnly', labelKey: 'Checkbox.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'readOnlyOn', labelKey: 'Checkbox.property.readOnlyOn', valueType: 'string', edit: 'auto' },
  { name: 'badge', labelKey: 'Checkbox.property.badge', valueType: 'object', edit: 'custom' },
]

export const CHECKBOX_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  CHECKBOX_OWN_PROPERTIES,
])

export const CHECKBOX_STYLES: readonly never[] = []
export const CHECKBOX_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CHECKBOX_EVENT.change,
    eventLabel: 'Checkbox.event.change',
    description: 'Checkbox.event.change.description',
    dataSchema: valueEventDataSchema('Checkbox', false),
  },
  ...createHostMouseEvents('Checkbox'),
]

export interface CheckboxNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CHECKBOX_NON_PROPERTY_FIELDS: Record<string, CheckboxNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由通用渲染器注册体系持有，不进入业务属性编辑。' },
  placeholder: { owner: '无运行时消费：Checkbox.vue 只渲染 option 文本/Schema', reason: 'Checkbox.vue 未读取 schema.placeholder，G4 基本片段按适用子集剔除 placeholder。' },
  options: { owner: '多选控件 Checkboxes 的 Options 状态机，非单 Checkbox', reason: 'Checkbox.vue 只读单数字段 option，不读取 options/source/multiple/joinValues 多选配置。' },
  source: { owner: '多选控件 Checkboxes source', reason: '单 Checkbox 不消费 source 数据源。' },
  multiple: { owner: '多选控件 Options multiple', reason: '单 Checkbox 不消费 multiple 多选序列化字段。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：Checkbox.vue', reason: 'CHECKBOX_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'Checkbox.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用节点 class 由外观通用 className 槽位编辑；option 文案类由 G4 labelClassName 编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  onEvent: { owner: '事件页 EventEditor + CHECKBOX_EVENTS（change + 3 宿主鼠标）', reason: 'change 由 emitChange 的 runOnEvent 真实派发（context 为 {} 无 nativeEvent），宿主鼠标由外层 .vamis-node 派发并带 context.nativeEvent。' },
}

export const CHECKBOX_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'checkbox',
  properties: CHECKBOX_PROPERTIES,
  styles: CHECKBOX_STYLES,
  events: CHECKBOX_EVENTS,
}
