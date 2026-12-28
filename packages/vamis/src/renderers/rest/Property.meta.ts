import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { PROPERTY_PROPERTIES } from '../display-chart-properties'
export { PROPERTY_PROPERTIES }

export const PROPERTY_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type PropertyEventName = (typeof PROPERTY_EVENT)[keyof typeof PROPERTY_EVENT]

export const PROPERTY_STYLES: readonly ComponentStyleContract[] = []

export const PROPERTY_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Property')

export interface PropertyNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const PROPERTY_NON_PROPERTY_FIELDS: Record<string, PropertyNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS property',
    reason: '节点 type 保持 property。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Property.vue 自身不读取 id。',
  },
  className: {
    owner: 'Property.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '根 div 与外层 .vamis-node 同时挂 className；由外观通用槽位编辑。',
  },
  style: {
    owner: 'Property.vue rootStyle resolveInlineStyle(schema.style) 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式同时落根 div 与外层节点；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Property.vue 未调用 useCustomStyle',
    reason: 'PROPERTY_STYLES 显式 []，不伪造 themeCss 区域；单元格样式走 titleStyle/labelStyle/contentStyle。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Property.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + PROPERTY_EVENTS（3 个宿主鼠标事件）',
    reason:
      'Property.vue 无 runOnEvent，运行时无专有事件；click/mouseenter/mouseleave 由外层 .vamis-node 派发，context.nativeEvent 为原生鼠标事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：Property.vue 仅读取列/模式/分隔符/标题/列表',
    reason: '不虚报默认值属性。',
  },
  'items.*': {
    owner: 'items 数组元素（label/content/span/visibleOn/hiddenOn）由 Property.vue prepareRows 消费',
    reason: '属性列表整体 JSON custom 编辑，不拆嵌套键。',
  },
  'title.*': {
    owner: 'title 可为字符串模板或 SchemaNode；Property.vue nodesOf(title) 走 SchemaRenderer',
    reason: '复杂 SchemaNode 回落只读卡保留源码入口，不字符串化。',
  },
}

export const PROPERTY_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'property',
  properties: PROPERTY_PROPERTIES,
  styles: PROPERTY_STYLES,
  events: PROPERTY_EVENTS,
}
