import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../component-contract'
import { ACTION_PROPERTIES } from './Action.meta'
import { createHostMouseEvents } from './host-mouse-events'

export const BUTTON_GROUP_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ButtonGroupEventName = (typeof BUTTON_GROUP_EVENT)[keyof typeof BUTTON_GROUP_EVENT]

export interface ButtonGroupNonPropertyFieldMeta {
  owner: string
  reason: string
}

function actionOptionValues(name: string): (string | number | boolean | null)[] {
  const prop = ACTION_PROPERTIES.find((item) => item.name === name)
  return (prop?.options || []).map((option) => option.value)
}

function enumOptions(prefix: string, values: readonly (string | number | boolean | null)[]): { labelKey: string; value: string | number | boolean | null }[] {
  return values.map((value) => ({
    labelKey: `${prefix}.${String(value)}`,
    value,
  }))
}

export function createButtonCollectionProperties(labelPrefix: string): ComponentPropertyContract[] {
  return [
    {
      name: 'buttons',
      labelKey: `${labelPrefix}.property.buttons`,
      valueType: 'array',
      edit: 'custom',
    },
    {
      name: 'body',
      labelKey: `${labelPrefix}.property.body`,
      valueType: 'array',
      edit: 'custom',
    },
  ]
}

export const BUTTON_GROUP_PROPERTIES: readonly ComponentPropertyContract[] = [
  ...createButtonCollectionProperties('ButtonGroup'),
  {
    name: 'vertical',
    labelKey: 'ButtonGroup.property.vertical',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'tiled',
    labelKey: 'ButtonGroup.property.tiled',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'btnLevel',
    labelKey: 'ButtonGroup.property.btnLevel',
    valueType: 'string',
    edit: 'auto',
    options: enumOptions('ButtonGroup.property.btnLevel.option', actionOptionValues('level')),
  },
  {
    name: 'size',
    labelKey: 'ButtonGroup.property.size',
    valueType: 'string',
    edit: 'auto',
    options: enumOptions('ButtonGroup.property.size.option', actionOptionValues('size')),
  },
  {
    name: 'disabled',
    labelKey: 'ButtonGroup.property.disabled',
    valueType: 'boolean',
    edit: 'auto',
  },
]

export const BUTTON_GROUP_STYLES = [] as const

export const BUTTON_GROUP_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('ButtonGroup')

export const BUTTON_GROUP_NON_PROPERTY_FIELDS: Record<string, ButtonGroupNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS', reason: '节点 type 保持 button-group 身份。' },
  id: { owner: 'SchemaRenderer 外层 .vamis-node nodeId', reason: 'ButtonGroup.vue 无 useCustomStyle，id 由外层节点管道承载。' },
  btnClassName: { owner: '未消费（Amis ButtonGroupSelect 遗留类名）', reason: 'Vamis buttonGroupButtons 只处理 btnLevel/size/disabled/vertical/tiled，未读取 btnClassName，不伪造面板能力。' },
  btnActiveLevel: { owner: '未消费（Amis 点选态 level）', reason: 'ButtonGroup.vue 无点选 selectedOptions 状态，core buttonGroupButtons 未读取 btnActiveLevel。' },
  btnActiveClassName: { owner: '未消费（Amis 点选态 className）', reason: 'Vamis ButtonGroup 无点选态实现，不声明伪属性。' },
  options: { owner: '未消费（Amis ButtonGroupSelect options 输入）', reason: 'core buttonGroupButtons 只读取 schema.buttons ?? schema.body，不读 options。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: 'ButtonGroup.vue 内层 div[data-vamis-button-group] 未绑 schema.className，顶层类名落外层宿主节点。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle + 外观通用 style.* 槽位', reason: 'renderer-defs 未设 styleToComponent，内联 style 落外层 .vamis-node。' },
  themeCss: { owner: '无运行时挂载：ButtonGroup.vue 未调用 useCustomStyle 或 CustomStyle', reason: 'BUTTON_GROUP_STYLES 显式为 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：ButtonGroup.vue 未注入 wrapperCustomStyle CSS', reason: '不声明 selectors，原值随 Schema 透传保真。' },
  onEvent: { owner: '事件页 EventEditor + BUTTON_GROUP_CONTRACT.events', reason: '宿主鼠标事件由 SchemaRenderer 外层 .vamis-node 派发，组件自身无专有事件。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  disabledOn: { owner: 'SchemaRenderer isDisabled/statusDisabled 计算 disabled prop', reason: '表达式禁用由核心状态表达式链处理；ButtonGroup 子按钮禁用另由 buttonGroupButtons 读 schema.disabled 写入子项。' },
}

export const BUTTON_GROUP_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'button-group',
  properties: BUTTON_GROUP_PROPERTIES,
  styles: BUTTON_GROUP_STYLES,
  events: BUTTON_GROUP_EVENTS,
}
