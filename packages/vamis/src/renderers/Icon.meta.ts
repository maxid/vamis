import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { ICON_PROPERTIES } from './display-badge-properties'
export { ICON_PROPERTIES }

export const ICON_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type IconEventName = (typeof ICON_EVENT)[keyof typeof ICON_EVENT]

export const ICON_STYLES: readonly ComponentStyleContract[] = []

export const ICON_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Icon')

export interface IconNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const ICON_NON_PROPERTY_FIELDS: Record<string, IconNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS icon',
    reason: '节点 type 保持 icon。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Icon.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位',
    reason: 'Icon.vue 不向根元素绑 schema.className，通用类名落外层宿主节点。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle + 外观通用 style.* 槽位',
    reason: 'Icon.vue 不读取 schema.style，仍由外层节点/通用外观编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Icon.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'ICON_STYLES 显式 []，不伪造 themeCss 区域；尺寸/颜色由图标字体类与主题 token 消费。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Icon.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + ICON_EVENTS（3 个宿主鼠标事件）',
    reason: 'Icon.vue 无 runOnEvent；点击/移入/移出由外层 .vamis-node 派发，context.nativeEvent 为原生鼠标事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  'badge.*': {
    owner: 'badge 对象内部字段（BadgeHost / core utils/badge.ts）',
    reason: '角标内部配置由 badge 属性整体 custom 编辑，不建顶层重复键。',
  },
  'icon.*': {
    owner: 'icon 对象内部字段（IconCheckedSchema: type/icon/className 等）',
    reason: 'icon 属性经 customField 字符串入口编辑，对象当前值走只读源码卡不字符串化，内部键不建第二份顶层槽位。',
  },
  disabled: {
    owner: 'SchemaRenderer 透传 props.disabled',
    reason: 'Icon.vue 不消费 disabled 控制图标呈现，不虚报为图标属性。',
  },
}

export const ICON_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'icon',
  properties: ICON_PROPERTIES,
  styles: ICON_STYLES,
  events: ICON_EVENTS,
}
