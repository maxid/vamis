import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const INPUT_RANGE_EVENT = {
  change: 'change',
  focus: 'focus',
  blur: 'blur',
} as const

const INPUT_RANGE_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputRange.property.value', valueType: 'number', edit: 'custom' },
  { name: 'min', labelKey: 'InputRange.property.min', valueType: 'number', edit: 'custom' },
  { name: 'max', labelKey: 'InputRange.property.max', valueType: 'number', edit: 'custom' },
  { name: 'step', labelKey: 'InputRange.property.step', valueType: 'number', edit: 'custom' },
  { name: 'multiple', labelKey: 'InputRange.property.multiple', valueType: 'boolean', edit: 'auto' },
  { name: 'joinValues', labelKey: 'InputRange.property.joinValues', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'delimiter', labelKey: 'InputRange.property.delimiter', valueType: 'string', edit: 'auto' },
  { name: 'extraName', labelKey: 'InputRange.property.extraName', descriptionKey: 'InputRange.property.extraName.hint', valueType: 'string', edit: 'auto' },
  { name: 'showInput', labelKey: 'InputRange.property.showInput', valueType: 'boolean', edit: 'auto' },
  { name: 'showInputUnit', labelKey: 'InputRange.property.showInputUnit', valueType: 'boolean', edit: 'auto' },
  { name: 'clearable', labelKey: 'InputRange.property.clearable', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'unit', labelKey: 'InputRange.property.unit', valueType: 'string', edit: 'auto' },
  { name: 'showSteps', labelKey: 'InputRange.property.showSteps', valueType: 'boolean', edit: 'auto' },
  { name: 'parts', labelKey: 'InputRange.property.parts', valueType: 'number', edit: 'custom' },
  { name: 'marks', labelKey: 'InputRange.property.marks', valueType: 'object', edit: 'custom' },
  { name: 'tooltipVisible', labelKey: 'InputRange.property.tooltipVisible', valueType: 'boolean', edit: 'auto' },
  {
    name: 'tooltipPlacement',
    labelKey: 'InputRange.property.tooltipPlacement',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputRange.property.tooltipPlacement.option.auto', value: 'auto' },
      { labelKey: 'InputRange.property.tooltipPlacement.option.top', value: 'top' },
      { labelKey: 'InputRange.property.tooltipPlacement.option.right', value: 'right' },
      { labelKey: 'InputRange.property.tooltipPlacement.option.bottom', value: 'bottom' },
      { labelKey: 'InputRange.property.tooltipPlacement.option.left', value: 'left' },
    ],
  },
  { name: 'readOnly', labelKey: 'InputRange.property.readOnly', valueType: 'boolean', edit: 'auto' },
  { name: 'resetValue', labelKey: 'InputRange.property.resetValue', valueType: 'number', edit: 'auto' },
]

export const INPUT_RANGE_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  INPUT_RANGE_OWN_PROPERTIES,
])

export const INPUT_RANGE_STYLES: readonly ComponentStyleContract[] = []
export const INPUT_RANGE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_RANGE_EVENT.change,
    eventLabel: 'InputRange.event.change',
    description: 'InputRange.event.change.description',
    dataSchema: valueEventDataSchema('InputRange', false),
  },
  {
    eventName: INPUT_RANGE_EVENT.focus,
    eventLabel: 'InputRange.event.focus',
    description: 'InputRange.event.focus.description',
    dataSchema: valueEventDataSchema('InputRange', false),
  },
  {
    eventName: INPUT_RANGE_EVENT.blur,
    eventLabel: 'InputRange.event.blur',
    description: 'InputRange.event.blur.description',
    dataSchema: valueEventDataSchema('InputRange', false),
  },
  ...createHostMouseEvents('InputRange'),
]

export interface InputRangeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_RANGE_NON_PROPERTY_FIELDS: Record<string, InputRangeNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: '节点 type 身份由渲染器注册体系持有，不进入业务属性编辑。' },
  placeholder: { owner: '无运行时消费：InputRange.vue 与 RangeSlider.vue 不读取 schema.placeholder', reason: '按 G4 适用子集剔除 placeholder。' },
  precision: { owner: '由 step 小数位数派生：InputRange.vue precisionOf(step) 与 RangeSlider stepPrecision', reason: 'Vamis SFC 不读顶层 schema.precision（Amis 编辑器面板字段）；值小数精度由 step 小数位计算，不虚报 precision 输入项。' },
  tipFormatter: { owner: 'RangeSlider.vue labelShowing（仅 typeof === function 时调用）', reason: 'tipFormatter 仅接受运行时函数引用，JSON/YAML 字符串不会被当公式执行；不提供文本输入框避免误把函数字符串写入 schema。' },
  onAfterChange: { owner: 'InputRange.vue 本地 onAfterChange 空实现回调（line 213）', reason: '拖拽结束仅触发内部回调，SFC 不派发 onAfterChange 事件，不伪造事件项。' },
  readonly: { owner: '未消费的小写别名：InputRange.vue locked 只读 readOnly', reason: 'SFC 不读取小写 readonly，统一使用 readOnly 属性。' },
  className: { owner: 'InputRange.vue 根 .vamis-range 拼接 schema.className 与 SchemaRenderer 外层 .vamis-node', reason: '通用 class 由外观通用 className 槽位编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputRange.vue', reason: 'INPUT_RANGE_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputRange.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_RANGE_EVENTS（change/focus/blur + 3 宿主鼠标）', reason: 'change 在 emitChange 写值前 runOnEvent（payload value 与 [name] 为格式化后的单值 number、双值分隔字符串或 {min,max} 对象；extraName 双字段时 store 分别写 min/max 两键而 payload.value/[name] 为 [min,max] 数组），prevented 不写值，context 无 nativeEvent。focus/blur 仅由 showInput 数字输入框 @focus/@blur 经 emitFocusBlur 派发（无 prevented 写值阻断语义，滑块拖动本身不触发 focus/blur）。宿主鼠标由外层 .vamis-node 派发并带 nativeEvent。doAction 支持 clear（写 min 或 {min,max}）/reset/setValue（走 emitChange）。' },
}

export const INPUT_RANGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-range',
  properties: INPUT_RANGE_PROPERTIES,
  styles: INPUT_RANGE_STYLES,
  events: INPUT_RANGE_EVENTS,
}
