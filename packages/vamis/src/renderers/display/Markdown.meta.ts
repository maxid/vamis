import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { MARKDOWN_PROPERTY_SPECS, createDisplayProperties } from '../text-display-properties'

export const MARKDOWN_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type MarkdownEventName = (typeof MARKDOWN_EVENT)[keyof typeof MARKDOWN_EVENT]

export const MARKDOWN_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Markdown',
  MARKDOWN_PROPERTY_SPECS,
)

export const MARKDOWN_STYLES: readonly ComponentStyleContract[] = []

export const MARKDOWN_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Markdown')

export interface MarkdownNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const MARKDOWN_NON_PROPERTY_FIELDS: Record<string, MarkdownNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS markdown',
    reason: '节点 type 保持 markdown。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Markdown.vue 自身不读取 id。',
  },
  className: {
    owner: 'Markdown.vue 内层 div.vamis-markdown 与 SchemaRenderer 外层 nodeClass 同时消费 schema.className',
    reason: 'className 由外观通用槽位编辑；内层自己 resolveClassName，外层还会再次挂载通用节点类，不建重复属性。',
  },
  style: {
    owner: 'Markdown.vue rootStyle 与 SchemaRenderer 外层 nodeStyle 同时消费 schema.style',
    reason: '通用内联 style 由外观槽位编辑，内层计算 rootStyle 消费表达式，未伪造 themeCss。',
  },
  themeCss: {
    owner: '无运行时挂载：Markdown.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'MARKDOWN_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Markdown.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + MARKDOWN_EVENTS（3 个宿主鼠标事件）',
    reason: 'Markdown.vue 无 runOnEvent/dispatch 专有点位，点击/移入/移出由外层 .vamis-node 派发。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  trusted: {
    owner: '宿主 env.trusted（Markdown.vue 不读取 schema.trusted）',
    reason: 'HTML 透传由 options.html 控制，trusted 不是组件顶层属性；不虚报 schema.trusted。',
  },
}

export const MARKDOWN_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'markdown',
  properties: MARKDOWN_PROPERTIES,
  styles: MARKDOWN_STYLES,
  events: MARKDOWN_EVENTS,
}
