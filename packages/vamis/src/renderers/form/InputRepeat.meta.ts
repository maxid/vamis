import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const INPUT_REPEAT_EVENT = {
  change: 'change',
} as const

const INPUT_REPEAT_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputRepeat.property.value', valueType: 'string', edit: 'auto' },
  { name: 'options', labelKey: 'InputRepeat.property.options', valueType: 'string', edit: 'custom' },
  { name: 'resetValue', labelKey: 'InputRepeat.property.resetValue', valueType: 'string', edit: 'auto' },
]

export const INPUT_REPEAT_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_REPEAT_OWN_PROPERTIES,
])

export const INPUT_REPEAT_STYLES: readonly ComponentStyleContract[] = []
export const INPUT_REPEAT_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_REPEAT_EVENT.change,
    eventLabel: 'InputRepeat.event.change',
    description: 'InputRepeat.event.change.description',
    dataSchema: valueEventDataSchema('InputRepeat', false),
  },
  ...createHostMouseEvents('InputRepeat'),
]

export interface InputRepeatNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_REPEAT_NON_PROPERTY_FIELDS: Record<string, InputRepeatNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由渲染器注册体系持有，不进入业务属性编辑。' },
  frequency: { owner: '非独立 schema 字段：由 value 字符串冒号前缀解析（value.split(":")[0]）', reason: '周期档位存储在 name 对应的表单字符串 value 中（形如 daily:2），不存在顶层 schema.frequency 配置。' },
  count: { owner: '非独立 schema 字段：由 value 字符串冒号后缀解析（parseInt(parts[1])，非正整数显示回退 1）', reason: '次数编码在 value 字符串内，不单独声明顶层 count 属性。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用节点 class 由外观通用 className 槽位编辑；.vamis-repeat 的 is-disabled 由 disabled 状态生成。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputRepeat.vue', reason: 'INPUT_REPEAT_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputRepeat.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_REPEAT_EVENTS（change + 3 宿主鼠标）', reason: 'Vamis InputRepeat.vue emitChange 真实调用 runOnEvent("change")，payload 为 {...data, value: next, [name]: next}，context 无 nativeEvent，prevented 阻止写入表单值；Amis 6.13 原 RepeatControl 直接 onChange 无 dispatchEvent，此 change 为 Vamis 真实运行时能力并如实描述。宿主 click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 nativeEvent；doAction clear/reset/setValue 与 setData 也走 emitChange。' },
}

export const INPUT_REPEAT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-repeat',
  properties: INPUT_REPEAT_PROPERTIES,
  styles: INPUT_REPEAT_STYLES,
  events: INPUT_REPEAT_EVENTS,
}
