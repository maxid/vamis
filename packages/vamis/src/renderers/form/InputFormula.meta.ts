import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const INPUT_FORMULA_EVENT = {
  change: 'change',
} as const

const INPUT_FORMULA_OWN_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'value', labelKey: 'InputFormula.property.value', valueType: 'string', edit: 'custom' },
  { name: 'evalMode', labelKey: 'InputFormula.property.evalMode', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'mixedMode', labelKey: 'InputFormula.property.mixedMode', valueType: 'boolean', edit: 'auto' },
  {
    name: 'inputMode',
    labelKey: 'InputFormula.property.inputMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputFormula.property.inputMode.option.button', value: 'button' },
      { labelKey: 'InputFormula.property.inputMode.option.inputButton', value: 'input-button' },
      { labelKey: 'InputFormula.property.inputMode.option.inputGroup', value: 'input-group' },
    ],
  },
  { name: 'allowInput', labelKey: 'InputFormula.property.allowInput', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'variables', labelKey: 'InputFormula.property.variables', valueType: 'array', edit: 'custom' },
  { name: 'functions', labelKey: 'InputFormula.property.functions', valueType: 'array', edit: 'custom' },
  { name: 'btnLabel', labelKey: 'InputFormula.property.btnLabel', valueType: 'string', edit: 'auto' },
  { name: 'title', labelKey: 'InputFormula.property.title', valueType: 'string', edit: 'auto' },
  { name: 'header', labelKey: 'InputFormula.property.header', valueType: 'string', edit: 'auto' },
  {
    name: 'variableMode',
    labelKey: 'InputFormula.property.variableMode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'list',
    options: [
      { labelKey: 'InputFormula.property.variableMode.option.list', value: 'list' },
      { labelKey: 'InputFormula.property.variableMode.option.tabs', value: 'tabs' },
      { labelKey: 'InputFormula.property.variableMode.option.tree', value: 'tree' },
    ],
  },
  { name: 'icon', labelKey: 'InputFormula.property.icon', valueType: 'string', edit: 'auto' },
  {
    name: 'btnSize',
    labelKey: 'InputFormula.property.btnSize',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputFormula.property.btnSize.option.xs', value: 'xs' },
      { labelKey: 'InputFormula.property.btnSize.option.sm', value: 'sm' },
      { labelKey: 'InputFormula.property.btnSize.option.md', value: 'md' },
      { labelKey: 'InputFormula.property.btnSize.option.lg', value: 'lg' },
    ],
  },
  {
    name: 'borderMode',
    labelKey: 'InputFormula.property.borderMode',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'full',
    options: [
      { labelKey: 'InputFormula.property.borderMode.option.full', value: 'full' },
      { labelKey: 'InputFormula.property.borderMode.option.half', value: 'half' },
      { labelKey: 'InputFormula.property.borderMode.option.none', value: 'none' },
    ],
  },
  { name: 'variableClassName', labelKey: 'InputFormula.property.variableClassName', valueType: 'string', edit: 'auto' },
  { name: 'functionClassName', labelKey: 'InputFormula.property.functionClassName', valueType: 'string', edit: 'auto' },
  {
    name: 'level',
    labelKey: 'InputFormula.property.level',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'InputFormula.property.level.option.info', value: 'info' },
      { labelKey: 'InputFormula.property.level.option.success', value: 'success' },
      { labelKey: 'InputFormula.property.level.option.warning', value: 'warning' },
      { labelKey: 'InputFormula.property.level.option.danger', value: 'danger' },
      { labelKey: 'InputFormula.property.level.option.link', value: 'link' },
      { labelKey: 'InputFormula.property.level.option.primary', value: 'primary' },
      { labelKey: 'InputFormula.property.level.option.dark', value: 'dark' },
      { labelKey: 'InputFormula.property.level.option.light', value: 'light' },
    ],
  },
]

export const INPUT_FORMULA_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties(),
  INPUT_FORMULA_OWN_PROPERTIES,
])

export const INPUT_FORMULA_STYLES: readonly ComponentStyleContract[] = []
export const INPUT_FORMULA_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: INPUT_FORMULA_EVENT.change,
    eventLabel: 'InputFormula.event.change',
    description: 'InputFormula.event.change.description',
    dataSchema: valueEventDataSchema('InputFormula', false),
  },
  ...createHostMouseEvents('InputFormula'),
]

export interface InputFormulaNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const INPUT_FORMULA_NON_PROPERTY_FIELDS: Record<string, InputFormulaNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS 节点类型', reason: 'input-formula 与 formula 是两个独立 canonical；InputFormula.vue 为独立公式编辑器输入框（不读取 formula/condition/initSet/autoSet 计算配置）。' },
  formula: { owner: 'Formula.vue 计算引擎字段（formula canonical），InputFormula.vue 不读 schema.formula', reason: '本组件编辑的是字段公式字符串 value，不是自动求值公式 formula；不合并 formula 契约。' },
  condition: { owner: 'Formula.vue 作用条件字段（formula canonical）', reason: 'InputFormula.vue 不读 condition。' },
  initSet: { owner: 'Formula.vue 初始应用开关（formula canonical）', reason: 'InputFormula.vue 不读 initSet。' },
  autoSet: { owner: 'Formula.vue 自动应用开关（formula canonical）', reason: 'InputFormula.vue 不读 autoSet。' },
  selfVariableName: { owner: '未实现防自绑定字段：InputFormula.vue 不读 selfVariableName', reason: 'SFC 不读 selfVariableName。' },
  inputSettings: { owner: '未实现输入配置对象：InputFormula.vue 不读 inputSettings', reason: 'SFC 不读 inputSettings，不用 JSON 框虚报其生效。' },
  clearable: { owner: '未实现清除按钮：外层 Input 未绑 clearable', reason: 'InputFormula.vue 外层 Input 不传 clearable，不读 schema.clearable。' },
  readOnly: { owner: '只读语义由 allowInput=false（仅外层输入）或 FormItem disabled/static 承担', reason: 'InputFormula.vue 不读 readOnly，只读 schema.allowInput 控制外层输入 readonly。' },
  readonly: { owner: '同 readOnly，未消费的小写字段', reason: 'InputFormula.vue 不读 readonly。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem labelClass 回退', reason: '通用 class 由外观通用 className 槽位编辑；.vamis-formula-picker 的 is-input-group/is-button 由 inputMode 生成。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: '内联 style 作用于外层包裹 div，由外观通用 style.* 槽位编辑。' },
  themeCss: { owner: '无组件级 useCustomStyle 挂载：InputFormula.vue', reason: 'INPUT_FORMULA_STYLES 显式 []，不伪造 themeCss 区域；FormItem descriptionClassName 归 G4 owner。' },
  wrapperCustomStyle: { owner: 'FormItem.vue formItemWrapperClass（.vamis-form-item）', reason: 'InputFormula.vue 自身不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。' },
  onEvent: { owner: '事件页 EventEditor + INPUT_FORMULA_EVENTS（change + 3 宿主鼠标）', reason: 'change 由 emitChange（line 175 附近 runOnEvent）在外层输入 onInputChange 或弹窗确认 confirmEditor 写值前派发，payload {...data, value: next, [name]: next}，context 无 nativeEvent；prevented 使 writeValue 不写 store（注意 confirmEditor 不 await writeValue 而同步执行 open=false，因此 prevent change 会阻断写值但弹窗仍按现有代码关闭；语法校验失败则提前 return，弹窗保持打开且不派 change）。无 doAction（scoped api 仅 getValue/getData/validateControl）。外层按钮/输入点击冒泡到外层 .vamis-node 触发宿主 click。' },
}

export const INPUT_FORMULA_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'input-formula',
  properties: INPUT_FORMULA_PROPERTIES,
  styles: INPUT_FORMULA_STYLES,
  events: INPUT_FORMULA_EVENTS,
}
