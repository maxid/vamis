import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const HBOX_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type HBoxEventName = (typeof HBOX_EVENT)[keyof typeof HBOX_EVENT]

export interface HBoxNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const HBOX_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'gap',
    labelKey: 'HBox.property.gap',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'HBox.property.gap.option.xs', value: 'xs' },
      { labelKey: 'HBox.property.gap.option.sm', value: 'sm' },
      { labelKey: 'HBox.property.gap.option.base', value: 'base' },
      { labelKey: 'HBox.property.gap.option.none', value: 'none' },
      { labelKey: 'HBox.property.gap.option.md', value: 'md' },
      { labelKey: 'HBox.property.gap.option.lg', value: 'lg' },
    ],
  },
  {
    name: 'align',
    labelKey: 'HBox.property.align',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'HBox.property.align.option.left', value: 'left' },
      { labelKey: 'HBox.property.align.option.right', value: 'right' },
      { labelKey: 'HBox.property.align.option.center', value: 'center' },
      { labelKey: 'HBox.property.align.option.between', value: 'between' },
    ],
  },
  {
    name: 'columns',
    labelKey: 'HBox.property.columns',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'body',
    labelKey: 'HBox.property.body',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'subFormHorizontal',
    labelKey: 'HBox.property.subFormHorizontal',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'subFormMode',
    labelKey: 'HBox.property.subFormMode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'HBox.property.subFormMode.option.inherit', value: '' },
      { labelKey: 'HBox.property.subFormMode.option.normal', value: 'normal' },
      { labelKey: 'HBox.property.subFormMode.option.inline', value: 'inline' },
      { labelKey: 'HBox.property.subFormMode.option.horizontal', value: 'horizontal' },
    ],
  },
  {
    name: 'valign',
    labelKey: 'HBox.property.valign',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'HBox.property.valign.option.top', value: 'top' },
      { labelKey: 'HBox.property.valign.option.middle', value: 'middle' },
      { labelKey: 'HBox.property.valign.option.bottom', value: 'bottom' },
      { labelKey: 'HBox.property.valign.option.between', value: 'between' },
    ],
  },
]

export const HBOX_NON_PROPERTY_FIELDS: Record<string, HBoxNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical hbox）', reason: '节点渲染类型标识由节点类型负责。' },
  id: { owner: 'SchemaRenderer nodeId', reason: '节点 id 由通用节点管道维护；HBox 无 CustomStyle 样式注入。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass（根）；列 columnClassName 为 columns[i] 内嵌字段由 HBox.vue colClass 挂载', reason: '根 className 与列 columnClassName 分层归属，列类名不提升为根属性。' },
  style: { owner: '根 style 由 SchemaRenderer 外层 nodeStyle；列 width/height/style 由 hboxColumnStyle 合并到列 div（columns[i] 内嵌）', reason: '列宽（auto/custom）、列高与列 style 属于列项内嵌配置，不建顶层 width/height 伪属性。' },
  themeCss: { owner: '无运行时挂载：HBox.vue 未调用 useCustomStyle 或 <CustomStyle>（Amis HBox 源码无 themeCss）', reason: '按真实挂载原则 HBOX_STYLES 显式为 []，不声明 themeCss 区域也不补伪管道。' },
  wrapperCustomStyle: { owner: '无运行时挂载：HBox.vue 未注入 wrapperCustomStyle CSS，也未挂载 wrapperClass', reason: 'HBOX_STYLES 为空故不声明 selectors，wrapperCustomStyle 原值随 Schema 透传保真。' },
  onEvent: { owner: '事件页 EventEditor + HBOX_CONTRACT.events', reason: '事件监听与动作配置归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible；列级 visible 在 columns[i] 由 isVisible 过滤', reason: '根 visible 归公共状态组；列内嵌 visible/visibleOn 属列项配置。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供根 visibleOn；列内嵌 visibleOn 属列项配置。' },
  disabled: { owner: 'SchemaRenderer disabled 计算（HBox.vue 不接收 disabled prop 转发）', reason: 'HBox.vue 只声明 schema prop，不消费 disabled，公共状态组也不暴露 HBox disabled。' },
}

export const HBOX_STYLES: readonly ComponentStyleContract[] = []

export const HBOX_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('HBox')

export const HBOX_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'hbox',
  properties: HBOX_PROPERTIES,
  styles: HBOX_STYLES,
  events: HBOX_EVENTS,
}
