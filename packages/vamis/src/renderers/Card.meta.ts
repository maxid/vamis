import type { ComponentContract, ComponentEventContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { CARD_PROPERTIES } from './display-card-properties'
export { CARD_PROPERTIES }

export const CARD_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CardEventName = (typeof CARD_EVENT)[keyof typeof CARD_EVENT]

export const CARD_STYLES: readonly ComponentStyleContract[] = []

export const CARD_EVENTS: readonly ComponentEventContract[] = [...createHostMouseEvents('Card')]

export interface CardNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CARD_NON_PROPERTY_FIELDS: Record<string, CardNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS card',
    reason: '节点 type 保持 card。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Card.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass（Card.vue 根 div 固定 vamis-card，未消费 schema.className）',
    reason: '通用节点 class 由外观通用 className 槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'Card.vue 根节点不消费 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Card.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'CARD_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Card.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + CARD_EVENTS（click/mouseenter/mouseleave 宿主鼠标事件）',
    reason:
      'Card.vue 无 runOnEvent；点击卡片经 href/itemAction/checkOnItemClick 处理（itemAction 走 runHostAction）。三个 onEvent 事件由外层 .vamis-node 的 SchemaRenderer 派发并带 context.nativeEvent。',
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
    owner: '运行时未消费 schema.defaultValue：card 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  multiple: {
    owner: 'cardMultiple 仅存在于 core card.ts；Card.vue / card.ts 消费链未读取 schema.multiple',
    reason: '卡片多选由所在 Cards 的 multiple 管理，独立 Card 不消费该键。',
  },
  'header.*': {
    owner: 'card.ts cardHeader / headerOrRoot 读取 header 对象（title/subTitle/description/desc/avatar/avatarText/highlight/toolbar 及各类 className/placeholder 键）',
    reason: '嵌套头部配置由顶层 header（object custom JSON）的源码编辑承载，不拆成散落的伪顶层属性。',
  },
  'media.*': {
    owner: 'card.ts cardMedia / cardMediaPosition / cardMediaType / cardMediaUrl 读取 media.type/url/position/className/autoPlay/poster',
    reason: '媒体配置由顶层 media（object custom JSON）承载；顶层 mediaPosition 可覆盖位置。',
  },
  'body[].*': {
    owner: 'card.ts cardBodyNodes / cardFieldValueSchema；嵌套字段由 SchemaRenderer / popOverFieldSchema 渲染',
    reason: 'body 作为 Schema 集合由顶层 body（schema custom JSON）承载，内部字段不升为顶层属性。',
  },
}

export const CARD_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'card',
  properties: CARD_PROPERTIES,
  styles: CARD_STYLES,
  events: CARD_EVENTS,
}
