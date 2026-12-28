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
    owner: 'Amis ConditionBuilder source（Vamis 未实现远程 fields）',
    reason: 'Vamis 运行时不请求远程字段配置，仅读取静态 fields。',
  },
  builderMode: {
    owner: 'Amis ConditionBuilder builderMode（Vamis 未实现 simple/full 模式切换）',
    reason: 'Vamis 仅提供完整嵌套组模式，不读取 builderMode。',
  },
  embed: {
    owner: 'Amis ConditionBuilder embed（Vamis 未实现非内嵌弹窗模式）',
    reason: 'Vamis 始终内嵌渲染，不读取 embed。',
  },
  title: {
    owner: 'Amis ConditionBuilder title（非内嵌弹窗标题）',
    reason: 'Vamis 未实现非内嵌弹窗，标题不消费。',
  },
  pickerIcon: {
    owner: 'Amis ConditionBuilder pickerIcon（非内嵌弹窗触发图标）',
    reason: 'Vamis 未实现非内嵌弹窗，pickerIcon 不消费。',
  },
  draggable: {
    owner: 'Amis ConditionBuilder draggable（Vamis 未实现拖拽排序）',
    reason: 'Vamis 条件规则不支持拖拽重排，不读取 draggable。',
  },
  searchable: {
    owner: 'Amis ConditionBuilder searchable（字段搜索）',
    reason: 'Vamis 字段选择不使用搜索模式，不读取 searchable。',
  },
  selectMode: {
    owner: 'Amis ConditionBuilder selectMode（list/tree/chained）',
    reason: 'Vamis 字段选择固定为原生列表，不读取 selectMode。',
  },
  showANDOR: {
    owner: 'Amis ConditionBuilder showANDOR（simple 模式切换按钮）',
    reason: '运行时未实现 showANDOR 显隐控制；且或切换始终由 ConditionGroup 工具栏呈现。',
  },
  inputSettings: {
    owner: 'Amis ConditionBuilder inputSettings',
    reason: 'Vamis 公式输入模式不读取 inputSettings，仅消费 formula。',
  },
  showIf: {
    owner: 'Amis ConditionBuilder showIf（条件启动条件）',
    reason: 'Vamis 未实现规则级启动条件，不读取 showIf。',
  },
  formulaForIf: {
    owner: 'Amis ConditionBuilder formulaForIf',
    reason: 'Vamis 未实现规则级启动条件公式，不读取 formulaForIf。',
  },
  uniqueFields: {
    owner: 'Amis ConditionBuilder uniqueFields',
    reason: 'Vamis 未限制字段唯一使用，不读取 uniqueFields。',
  },
  fieldClassName: {
    owner: 'Amis ConditionBuilder fieldClassName',
    reason: 'Vamis 未消费该字段类名，规则控件样式由内部类与 token 承担。',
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
