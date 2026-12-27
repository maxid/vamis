import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const INPUT_NUMBER_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type InputNumberEventName = (typeof INPUT_NUMBER_EVENT)[keyof typeof INPUT_NUMBER_EVENT]

const INPUT_NUMBER_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputNumber.property.value', valueType: 'number', edit: 'custom' },
  { name: 'big', labelKey: 'InputNumber.property.big', valueType: 'boolean', edit: 'auto' },
  { name: 'min', labelKey: 'InputNumber.property.min', valueType: 'number', edit: 'custom' },
  { name: 'max', labelKey: 'InputNumber.property.max', valueType: 'number', edit: 'custom' },
  { name: 'step', labelKey: 'InputNumber.property.step', valueType: 'number', edit: 'custom' },
  { name: 'precision', labelKey: 'InputNumber.property.precision', valueType: 'number', edit: 'custom' },
  { name: 'unitOptions', labelKey: 'InputNumber.property.unitOptions', valueType: 'array', edit: 'custom' },
  { name: 'keyboard', labelKey: 'InputNumber.property.keyboard', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'kilobitSeparator', labelKey: 'InputNumber.property.kilobitSeparator', valueType: 'boolean', edit: 'auto' },
  { name: 'showAsPercent', labelKey: 'InputNumber.property.showAsPercent', valueType: 'boolean', edit: 'auto' },
  {
    name: 'displayMode',
    labelKey: 'InputNumber.property.displayMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputNumber.property.displayMode.option.base', value: 'base' },
      { labelKey: 'InputNumber.property.displayMode.option.enhance', value: 'enhance' },
    ],
  },
  {
    name: 'borderMode',
    labelKey: 'InputNumber.property.borderMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputNumber.property.borderMode.option.full', value: 'full' },
      { labelKey: 'InputNumber.property.borderMode.option.half', value: 'half' },
      { labelKey: 'InputNumber.property.borderMode.option.none', value: 'none' },
    ],
  },
  { name: 'prefix', labelKey: 'InputNumber.property.prefix', valueType: 'string', edit: 'auto' },
  { name: 'suffix', labelKey: 'InputNumber.property.suffix', valueType: 'string', edit: 'auto' },
  { name: 'showSteps', labelKey: 'InputNumber.property.showSteps', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'resetValue', labelKey: 'InputNumber.property.resetValue', valueType: 'number', edit: 'custom' },
  { name: 'clearValueOnEmpty', labelKey: 'InputNumber.property.clearValueOnEmpty', valueType: 'boolean', edit: 'auto' },
  { name: 'readOnly', labelKey: 'InputNumber.property.readOnly', valueType: 'boolean', edit: 'auto' },
]

export const INPUT_NUMBER_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_NUMBER_OWN_PROPERTIES,
])

export const INPUT_NUMBER_STYLES: readonly never[] = []
export const INPUT_NUMBER_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_NUMBER_EVENT.change,
    eventLabel: 'InputNumber.event.change',
    description: 'InputNumber.event.change.description',
    dataSchema: valueEventDataSchema('InputNumber', false),
  },
  {
    eventName: INPUT_NUMBER_EVENT.focus,
    eventLabel: 'InputNumber.event.focus',
    description: 'InputNumber.event.focus.description',
    dataSchema: valueEventDataSchema('InputNumber', false),
  },
  {
    eventName: INPUT_NUMBER_EVENT.blur,
    eventLabel: 'InputNumber.event.blur',
    description: 'InputNumber.event.blur.description',
    dataSchema: valueEventDataSchema('InputNumber', false),
  },
  ...createHostMouseEvents('InputNumber'),
]

export interface InputNumberNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_NUMBER_NON_PROPERTY_FIELDS: Record<string, InputNumberNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由通用渲染器注册体系持有，不进入业务属性编辑。' },
  unit: {
    owner: '非顶层 schema 字段：当前单位来自 InputNumber.vue 本地 unit ref 与 unitOptions/值后缀（numberUnitFromValue / numberAttachUnit）',
    reason: 'InputNumber.vue 与 core utils/input-number.ts 均不读取顶层 schema.unit（源码核查 0 处）；单位显示来自 unitOptions 选项 label，单位值来自 unitOptions 第 1 项或当前值后缀同步，不虚报 unit 顶层属性。',
  },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputNumber.vue', reason: 'INPUT_NUMBER_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputNumber.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用节点 class 由外观通用 className 槽位编辑；.vamis-number 上的边框/模式/状态类由 borderMode/displayMode/内部状态生成。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_NUMBER_EVENTS（change/focus/blur + 3 宿主鼠标）', reason: 'InputNumber.vue emitEvent 调 createVamisEvent(eventName, payload) 不传 native，事件 context 恒为 {}（无 nativeEvent），dataSchema 只声明 data.value；宿主鼠标由外层 .vamis-node 派发并带 context.nativeEvent（输入框自身 @click.stop 阻止输入区点击冒泡到宿主 click）。' },
}

export const INPUT_NUMBER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-number',
  properties: INPUT_NUMBER_PROPERTIES,
  styles: INPUT_NUMBER_STYLES,
  events: INPUT_NUMBER_EVENTS,
}
