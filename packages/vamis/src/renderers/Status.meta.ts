import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { STATUS_PROPERTIES } from './display-badge-properties'
export { STATUS_PROPERTIES }

export const STATUS_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type StatusEventName = (typeof STATUS_EVENT)[keyof typeof STATUS_EVENT]

export const STATUS_STYLES: readonly ComponentStyleContract[] = []

export const STATUS_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Status')

export interface StatusNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const STATUS_NON_PROPERTY_FIELDS: Record<string, StatusNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS status',
    reason: '节点 type 保持 status。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Status.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位',
    reason: 'Status.vue 根的 className 来自 source[value].className，schema.className 由外层节点消费；源映射类名在 source 对象内编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle + 外观通用 style.* 槽位',
    reason: 'Status.vue 根 style 仅合并 source[value].color；schema.style 由外层节点与通用外观编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Status.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'STATUS_STYLES 显式 []，不伪造 themeCss 区域；状态色由 vamis-status.is-* 主题 token 消费。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Status.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + STATUS_EVENTS（3 个宿主鼠标事件）',
    reason: 'Status.vue 无 runOnEvent；点击/移入/移出由外层 .vamis-node 派发，context.nativeEvent 为原生鼠标事件。',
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
    owner: '运行时未消费 schema.defaultValue：Status.vue 只读 value/name/data 回退链',
    reason: 'Amis 的纯变量 defaultValue 回退不在 Vamis 状态取值链中，不虚报属性。',
  },
  'source.*': {
    owner: 'source 状态映射对象内部字段（icon/label/color/className）',
    reason: 'source 属性整体以 JSON custom 编辑，不建顶层重复键。',
  },
  'map.*': {
    owner: 'map 状态图标映射对象内部字段',
    reason: 'map 属性整体以 JSON custom 编辑。',
  },
  'labelMap.*': {
    owner: 'labelMap 状态标签映射对象内部字段',
    reason: 'labelMap 属性整体以 JSON custom 编辑。',
  },
}

export const STATUS_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'status',
  properties: STATUS_PROPERTIES,
  styles: STATUS_STYLES,
  events: STATUS_EVENTS,
}
