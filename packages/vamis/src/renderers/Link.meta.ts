import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { LINK_PROPERTY_SPECS, createDisplayProperties } from './text-display-properties'

export const LINK_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type LinkEventName = (typeof LINK_EVENT)[keyof typeof LINK_EVENT]

export const LINK_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Link',
  LINK_PROPERTY_SPECS,
)

export const LINK_STYLES: readonly ComponentStyleContract[] = []

export const LINK_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Link')

export interface LinkNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const LINK_NON_PROPERTY_FIELDS: Record<string, LinkNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS link（表单静态 static-link 走 Static）',
    reason: '节点 type 保持 link。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Link.vue 自身不读取 id。',
  },
  className: {
    owner: 'Link.vue resolveClassName 与 SchemaRenderer 外层 nodeClass 同时消费 schema.className',
    reason: '链接根 a/span 用 linkClass 拼 className，外层 .vamis-node 也挂 nodeClass；由外观通用槽位编辑，不建重复属性。',
  },
  style: {
    owner: 'Link.vue 根 a/span 与 SchemaRenderer 外层 nodeStyle 同时消费 schema.style',
    reason: '通用 style 直接透传根链接，同时外层也读；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Link.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'LINK_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Link.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + LINK_EVENTS（3 个宿主鼠标事件）',
    reason: 'Link.vue 无 runOnEvent；点击/移入/移出由外层 .vamis-node 派发，点击同时走 env.tracker(linkTrackEvent)。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  label: {
    owner: '运行时未消费 schema.label：Link.vue 仅读取 schema.body 或 href/name 回退文本',
    reason: 'Amis 文档中的 body 可用；Vamis 源码不读顶层 label，不虚报属性。',
  },
  value: {
    owner: '运行时未消费 schema.value：链接文本回退来自 hrefRaw/name',
    reason: '不把 Schema 值当链接文案，源码只读 schema.href 与 data[name]。',
  },
  url: {
    owner: '运行时未消费 schema.url：Link.vue 只读 schema.href',
    reason: '不复制 Action 的 url 字段或伪造同义属性；href 是唯一链接地址字段。',
  },
  'badge.*': {
    owner: 'badge 对象内部字段（BadgeHost / core utils/badge.ts）',
    reason: '角标内部配置由 badge 对象整体 custom 编辑，不建顶层重复键。',
  },
}

export const LINK_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'link',
  properties: LINK_PROPERTIES,
  styles: LINK_STYLES,
  events: LINK_EVENTS,
}
