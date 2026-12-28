import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { TIMELINE_PROPERTIES } from '../display-chart-properties'
export { TIMELINE_PROPERTIES }

export const TIMELINE_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type TimelineEventName = (typeof TIMELINE_EVENT)[keyof typeof TIMELINE_EVENT]

export const TIMELINE_STYLES: readonly ComponentStyleContract[] = []

export const TIMELINE_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Timeline')

export interface TimelineNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TIMELINE_NON_PROPERTY_FIELDS: Record<string, TimelineNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS timeline',
    reason: '节点 type 保持 timeline。',
  },
  id: {
    owner: 'Timeline.vue scoped API 注册与 SchemaRenderer nodeId',
    reason: '通用节点标识，仅用于 API 注册，不进入业务属性。',
  },
  className: {
    owner: 'Timeline.vue root resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '根 div 与外层 .vamis-node 同时挂 className；由外观通用槽位编辑。',
  },
  style: {
    owner: 'Timeline.vue root resolveInlineStyle(schema.style) 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式同时落根 div 与外层节点；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Timeline.vue 未调用 useCustomStyle',
    reason: 'TIMELINE_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Timeline.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + TIMELINE_EVENTS（3 个宿主鼠标事件）',
    reason:
      'Timeline.vue 无 runOnEvent，运行时无专有事件；click/mouseenter/mouseleave 由外层 .vamis-node 派发，context.nativeEvent 为原生鼠标事件。',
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
    owner: '运行时未消费 schema.defaultValue：items/source 为节点数据来源',
    reason: '不虚报默认值属性。',
  },
  'items.*': {
    owner: 'items 节点元素（time/title/detail/icon/color/className/align/dotSize/lineColor/backgroundColor/hideDot/cardSchema 等）由 Timeline.vue 消费',
    reason: '节点数组整体 JSON custom 编辑，不拆嵌套键；detailCollapsedText/detailExpandedText 等 Amis 折叠文案字段 Vamis 未实现，不虚报。',
  },
  'itemTitleSchema.*': {
    owner: 'itemTitleSchema 作为统一标题模板交给 SchemaRenderer 消费',
    reason: '复杂 Schema 以 custom 只读卡展示源码入口，不字符串化。',
  },
  'cardSchema.*': {
    owner: 'cardSchema 作为统一卡片模板交给 SchemaRenderer 消费',
    reason: '复杂 Schema 以 custom 只读卡展示源码入口，不字符串化。',
  },
}

export const TIMELINE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'timeline',
  properties: TIMELINE_PROPERTIES,
  styles: TIMELINE_STYLES,
  events: TIMELINE_EVENTS,
}
