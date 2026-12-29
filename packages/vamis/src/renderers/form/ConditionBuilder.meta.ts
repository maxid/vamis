import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { composeContractProperties, createFormItemProperties } from '../FormItem.meta'
import { createHostMouseEvents } from '../host-mouse-events'

export const CONDITION_BUILDER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

const CONDITION_BUILDER_PROPERTIES_OWN: readonly ComponentPropertyContract[] = [
  {
    name: 'value',
    labelKey: 'ConditionBuilder.property.value',
    descriptionKey: 'ConditionBuilder.property.value.description',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'fields',
    labelKey: 'ConditionBuilder.property.fields',
    descriptionKey: 'ConditionBuilder.property.fields.description',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'formula',
    labelKey: 'ConditionBuilder.property.formula',
    descriptionKey: 'ConditionBuilder.property.formula.description',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'showNot',
    labelKey: 'ConditionBuilder.property.showNot',
    descriptionKey: 'ConditionBuilder.property.showNot.description',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: false,
  },
  {
    name: 'addBtnVisibleOn',
    labelKey: 'ConditionBuilder.property.addBtnVisibleOn',
    descriptionKey: 'ConditionBuilder.property.addBtnVisibleOn.description',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'addGroupBtnVisibleOn',
    labelKey: 'ConditionBuilder.property.addGroupBtnVisibleOn',
    descriptionKey: 'ConditionBuilder.property.addGroupBtnVisibleOn.description',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'resetValue',
    labelKey: 'ConditionBuilder.property.resetValue',
    descriptionKey: 'ConditionBuilder.property.resetValue.description',
    valueType: 'object',
    edit: 'custom',
  },
]

export const CONDITION_BUILDER_PROPERTIES: readonly ComponentPropertyContract[] = composeContractProperties([
  createFormItemProperties({ exclude: ['placeholder'] }),
  CONDITION_BUILDER_PROPERTIES_OWN,
])

/** ConditionBuilder.vue / ConditionGroup.vue 未调用 useCustomStyle：显式空样式，不伪造 themeCss 区域。 */
export const CONDITION_BUILDER_STYLES: readonly ComponentStyleContract[] = []

export const CONDITION_BUILDER_EVENTS: readonly ComponentEventContract[] =
  createHostMouseEvents('ConditionBuilder')

export const CONDITION_BUILDER_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'clear',
    actionLabel: 'ConditionBuilder.action.clear',
    description: 'ConditionBuilder.action.clear.description',
  },
  {
    actionType: 'reset',
    actionLabel: 'ConditionBuilder.action.reset',
    description: 'ConditionBuilder.action.reset.description',
  },
  {
    actionType: 'setValue',
    actionLabel: 'ConditionBuilder.action.setValue',
    description: 'ConditionBuilder.action.setValue.description',
  },
]

export interface ConditionBuilderNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CONDITION_BUILDER_NON_PROPERTY_FIELDS: Record<string, ConditionBuilderNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS condition-builder',
    reason: '节点 type 由渲染器注册体系持有，不作为条件构建器业务属性。',
  },
  id: {
    owner: 'SchemaRenderer 节点 id 与 scoped registry',
    reason: '通用节点标识，用于组件动作定位，不作为条件构建器业务属性。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node 与外观通用 className 槽位',
    reason: '通用节点类名由外观通用槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle',
    reason: '内联样式作用于外层节点，由外观通用 style.* 槽位编辑。',
  },
  themeCss: {
    owner: '无组件级 useCustomStyle 挂载：ConditionBuilder.vue / ConditionGroup.vue',
    reason: 'CONDITION_BUILDER_STYLES 显式 []，不伪造 themeCss 区域；FormItem 外壳样式归 G4 owner。',
  },
  wrapperCustomStyle: {
    owner: 'FormItem.vue formItemWrapperClass',
    reason: 'ConditionBuilder.vue 与 ConditionGroup.vue 不调用 useCustomStyle 注入 wrapperCustomStyle，不声明 selectors。',
  },
  onEvent: {
    owner: '事件页 EventEditor + CONDITION_BUILDER_EVENTS（3 宿主鼠标）',
    reason: '运行时无专有事件派发（源码无 runOnEvent/dispatchEvent）；宿主鼠标 click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent。',
  },
  desc: {
    owner: 'FormItem.vue description ?? desc 回退别名',
    reason: 'FormItem 兼容别名，编辑入口统一收敛到 description 避免双写。',
  },
  placeholder: {
    owner: 'FormItem.vue 静态占位/控件占位透传（ConditionBuilder 未消费）',
    reason: '运行时 ConditionBuilder 不读取顶层 schema.placeholder；条件值占位来自 fields[].placeholder，不声明无效槽位。',
  },
  source: {
    owner: 'ConditionBuilder.vue sourcePlan / requestApi（远程 fields）',
    reason: '运行时已消费 source（API / 纯变量 / loading / URL 插值重拉）；编辑器面板不单独建属性控件，字段仍走 fields。',
  },
  builderMode: {
    owner: 'ConditionGroup.vue builderMode（simple/full）',
    reason: '运行时已消费 simple/full（隐藏工具栏与添加条件组）；枚举无合适 auto 控件，不单列契约属性。',
  },
  embed: {
    owner: 'ConditionBuilder.vue embed（非内嵌 Modal）',
    reason: '运行时已实现 embed:false Modal 草稿模式；编辑器面板不单列，避免与运行时展示模式双写。',
  },
  title: {
    owner: 'ConditionBuilder.vue embed:false Modal 标题',
    reason: '非内嵌模式标题已消费；面板不单列。',
  },
  pickerIcon: {
    owner: 'ConditionBuilder.vue embed:false pickerIcon（SchemaRenderer）',
    reason: '非内嵌触发图标为 SchemaNode，运行时已消费；复杂对象走 schema 源码编辑。',
  },
  draggable: {
    owner: 'ConditionGroup.vue draggable（同组拖拽排序）',
    reason: '运行时已消费 draggable（默认 true，false 关闭拖拽）；面板不单列。',
  },
  searchable: {
    owner: 'ConditionFieldPicker / ConditionPicker searchable',
    reason: '运行时已消费字段列表/树搜索（字段级与规则级均生效）；面板不单列。',
  },
  selectMode: {
    owner: 'ConditionFieldPicker.vue selectMode（list/tree/chained）',
    reason: '运行时已支持 list / tree / chained 三种字段选择模式；面板不单列。',
  },
  showANDOR: {
    owner: 'ConditionGroup.vue showANDOR（simple 模式工具栏）',
    reason: '运行时已消费 simple 模式下的且/或工具栏显隐；面板不单列。',
  },
  inputSettings: {
    owner: 'ConditionFormulaValue.vue formula.inputSettings / schema.inputSettings',
    reason: '运行时已消费 inputSettings（text / number / boolean / select / date / time / datetime 类型与 min/max/step/precision/options/multiple/trueLabel/falseLabel/defaultValue）；复杂对象走 schema 源码编辑。',
  },
  showIf: {
    owner: 'ConditionIfValue.vue showIf / rule.if',
    reason: '运行时已消费 showIf（规则级启动条件按钮与公式弹窗），归一化保留 if；面板不单列。',
  },
  formulaForIf: {
    owner: 'ConditionIfValue.vue formulaForIf',
    reason: '运行时已消费 formulaForIf（启动条件公式配置）；复杂对象走 schema 源码编辑。',
  },
  uniqueFields: {
    owner: 'ConditionBuilder.vue uniqueFields / core conditionUsedFields',
    reason: '运行时已消费 uniqueFields（已用字段在字段选项禁用）；面板不单列。',
  },
  fieldClassName: {
    owner: 'Amis ConditionBuilder fieldClassName（Amis 6.13 Field.tsx 未消费）',
    reason: 'Vamis 未消费该字段类名，与 Amis 6.13 源码声明未使用一致。',
  },
  funcs: {
    owner: 'Amis ConditionBuilder funcs',
    reason: 'Vamis 公式变量来自 formula.variables，不读取 funcs。',
  },
  config: {
    owner: 'Amis ConditionBuilder config',
    reason: 'Vamis 条件构建器未消费配置对象，类型/操作符由 fields[] 与内置表驱动。',
  },
}

export const CONDITION_BUILDER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'condition-builder',
  properties: CONDITION_BUILDER_PROPERTIES,
  styles: CONDITION_BUILDER_STYLES,
  events: CONDITION_BUILDER_EVENTS,
  actions: CONDITION_BUILDER_ACTIONS,
}
