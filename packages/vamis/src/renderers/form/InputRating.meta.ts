import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const INPUT_RATING_EVENT = {
  change: 'change',
} as const

const INPUT_RATING_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputRating.property.value', valueType: 'number', edit: 'custom' },
  { name: 'count', labelKey: 'InputRating.property.count', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'half', labelKey: 'InputRating.property.half', valueType: 'boolean', edit: 'auto' },
  { name: 'allowClear', labelKey: 'InputRating.property.allowClear', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'readOnly', labelKey: 'InputRating.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'char', labelKey: 'InputRating.property.char', valueType: 'string', edit: 'auto' },
  { name: 'texts', labelKey: 'InputRating.property.texts', valueType: 'object', edit: 'custom' },
  { name: 'colors', labelKey: 'InputRating.property.colors', valueType: 'string', edit: 'custom' },
  { name: 'inactiveColor', labelKey: 'InputRating.property.inactiveColor', valueType: 'string', edit: 'auto' },
  {
    name: 'textPosition',
    labelKey: 'InputRating.property.textPosition',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputRating.property.textPosition.option.left', value: 'left' },
      { labelKey: 'InputRating.property.textPosition.option.right', value: 'right' },
    ],
  },
  { name: 'charClassName', labelKey: 'InputRating.property.charClassName', valueType: 'string', edit: 'auto' },
  { name: 'textClassName', labelKey: 'InputRating.property.textClassName', valueType: 'string', edit: 'auto' },
  { name: 'resetValue', labelKey: 'InputRating.property.resetValue', valueType: 'number', edit: 'auto' },
]

export const INPUT_RATING_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  INPUT_RATING_OWN_PROPERTIES,
])

export const INPUT_RATING_STYLES: readonly ComponentStyleContract[] = []
export const INPUT_RATING_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_RATING_EVENT.change,
    eventLabel: 'InputRating.event.change',
    description: 'InputRating.event.change.description',
    dataSchema: valueEventDataSchema('InputRating', false),
  },
  ...createHostMouseEvents('InputRating'),
]

export interface InputRatingNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_RATING_NON_PROPERTY_FIELDS: Record<string, InputRatingNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由渲染器注册体系持有，不进入业务属性编辑。' },
  placeholder: { owner: '无运行时消费：InputRating.vue 不读 schema.placeholder，FormItem 外壳也不渲染 placeholder', reason: '按 G4 适用子集剔除 placeholder。' },
  readonly: { owner: 'InputRating.vue readOnly computed 的小写回退别名（schema.readOnly === true || schema.readonly === true）', reason: '编辑入口统一收敛到 camelCase readOnly，避免同一语义双字段重复写入。' },
  className: { owner: 'InputRating.vue resolveClassName(schema.className, data)（叠加在 .vamis-rating 内层）与 SchemaRenderer 外层 .vamis-node', reason: '通用 class 通道由外观通用 className 槽位编辑；星级/文案类分别由 charClassName/textClassName 编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑；星星前景色由内联 style.color（colors/inactiveColor）驱动。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputRating.vue', reason: 'INPUT_RATING_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputRating.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_RATING_EVENTS（change + 3 宿主鼠标）', reason: 'InputRating.vue commit 在写值前 runOnEvent("change")，payload {...data, value, [name]}（value 为数字分值或 doAction clear 的空串），context 无 nativeEvent，prevented 不写值；setData 直接 write 不派 change。星 click 未 stop，会继续冒泡触发外层 .vamis-node 宿主 click。doAction 支持 clear（写 ""）/reset（pristine ?? resetValue ?? ""）/setValue（clamp 0..count）。' },
}

export const INPUT_RATING_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-rating',
  properties: INPUT_RATING_PROPERTIES,
  styles: INPUT_RATING_STYLES,
  events: INPUT_RATING_EVENTS,
}
