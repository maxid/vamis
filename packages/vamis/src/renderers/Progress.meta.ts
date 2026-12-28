import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { PROGRESS_PROPERTIES } from './display-badge-properties'
export { PROGRESS_PROPERTIES }

export const PROGRESS_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ProgressEventName = (typeof PROGRESS_EVENT)[keyof typeof PROGRESS_EVENT]

export const PROGRESS_STYLES: readonly ComponentStyleContract[] = []

export const PROGRESS_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Progress')

export interface ProgressNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const PROGRESS_NON_PROPERTY_FIELDS: Record<string, ProgressNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS progress',
    reason: '节点 type 保持 progress。',
  },
  id: {
    owner: 'Progress.vue progressApi 注册名（id 或 name）+ SchemaRenderer 外层 nodeId',
    reason: 'id 用于 scoped 组件定位，不参与显示属性编辑。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位',
    reason: 'Progress.vue 根 div 绑定 progressClassName，schema.className 由外层节点消费。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle + 外观通用 style.* 槽位',
    reason: 'Progress.vue 不读取 schema.style，由外层节点与通用外观编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Progress.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'PROGRESS_STYLES 显式 []，不伪造 themeCss 区域；条形/环形颜色经 map/bg-* 类与主题 token 消费。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Progress.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + PROGRESS_EVENTS（3 个宿主鼠标事件）',
    reason: 'Progress.vue 无 runOnEvent；点击/移入/移出由外层 .vamis-node 派发，context.nativeEvent 为原生鼠标事件。scoped doAction reset/setValue 不属于 onEvent 事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  placeholder: {
    owner: '运行时未消费 schema.placeholder：Progress.vue 不渲染空值占位',
    reason: '空值由 value 归零与 valueTpl/showLabel 呈现，不虚报占位属性。',
  },
  progressBarClassName: {
    owner: '运行时未消费 schema.progressBarClassName（Amis defaultProps 兼容位）',
    reason: 'Vamis Progress.vue 未把该字段绑定到进度条元素，不建空属性。',
  },
  'threshold.*': {
    owner: 'threshold 数组元素内部字段（value/color 由 Progress.vue thresholds 读取）',
    reason: 'threshold 属性整体以 JSON custom 编辑，不建顶层重复键。',
  },
  'map.*': {
    owner: 'map 值段配置（数组元素或字符串色值，core progressMapColor）',
    reason: 'map 属性整体以 JSON custom 编辑。',
  },
}

export const PROGRESS_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'progress',
  properties: PROGRESS_PROPERTIES,
  styles: PROGRESS_STYLES,
  events: PROGRESS_EVENTS,
}
