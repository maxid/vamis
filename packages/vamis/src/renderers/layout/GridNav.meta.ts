import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { GRID_NAV_PROPERTIES } from '../display-card-properties'
export { GRID_NAV_PROPERTIES }

export const GRID_NAV_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type GridNavEventName = (typeof GRID_NAV_EVENT)[keyof typeof GRID_NAV_EVENT]

export const GRID_NAV_STYLES: readonly ComponentStyleContract[] = []

export const GRID_NAV_EVENTS: readonly ComponentEventContract[] = [...createHostMouseEvents('GridNav')]

export interface GridNavNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const GRID_NAV_NON_PROPERTY_FIELDS: Record<string, GridNavNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS grid-nav',
    reason: '节点 type 保持 grid-nav。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，GridNav.vue 自身不读取 id。',
  },
  className: {
    owner: 'GridNav.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '运行时在根节点与 .vamis-node 同时消费模板类名；由外观通用 className 槽位编辑。',
  },
  style: {
    owner: 'GridNav.vue rootStyle resolveInlineStyle(schema.style) 合并 gutter 左内边距，同时 SchemaRenderer 外层 nodeStyle',
    reason: '通用内联样式由外观槽位编辑并作为根节点样式来源。',
  },
  themeCss: {
    owner: '无运行时挂载：GridNav.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'GRID_NAV_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：GridNav.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + GRID_NAV_EVENTS（3 宿主鼠标事件）',
    reason: 'GridNav.vue 的点击经 handleClick 执行项内 clickAction/link（runAction），不 runOnEvent；click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent。',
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
    owner: '运行时未消费 schema.defaultValue：grid-nav 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  'options[].*': {
    owner: 'GridNav.vue 项模板读取 options[i] 的 icon/text/badge/link/blank/clickAction/iconRatio/badge 等字段',
    reason: '宫格项数组作为顶层 options（array custom JSON）整体编辑，嵌套字段不升为顶层属性。',
  },
  'value[].*': {
    owner: 'GridNav.vue value 数组直接作为项列表（options 缺省时），项字段同 options[i]',
    reason: '静态数组作为顶层 value（array custom JSON）整体编辑。',
  },
}

export const GRID_NAV_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'grid-nav',
  properties: GRID_NAV_PROPERTIES,
  styles: GRID_NAV_STYLES,
  events: GRID_NAV_EVENTS,
}
