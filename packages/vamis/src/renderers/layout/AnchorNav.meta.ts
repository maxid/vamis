import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const ANCHOR_NAV_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type AnchorNavEventName = (typeof ANCHOR_NAV_EVENT)[keyof typeof ANCHOR_NAV_EVENT]

export interface AnchorNavNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const ANCHOR_NAV_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'links', labelKey: 'AnchorNav.property.links', valueType: 'array', edit: 'custom' },
  {
    name: 'direction',
    labelKey: 'AnchorNav.property.direction',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'AnchorNav.property.direction.option.vertical', value: 'vertical' },
      { labelKey: 'AnchorNav.property.direction.option.horizontal', value: 'horizontal' },
    ],
  },
  { name: 'active', labelKey: 'AnchorNav.property.active', valueType: 'string', edit: 'custom' },
  { name: 'linkClassName', labelKey: 'AnchorNav.property.linkClassName', valueType: 'string', edit: 'auto' },
  { name: 'sectionClassName', labelKey: 'AnchorNav.property.sectionClassName', valueType: 'string', edit: 'auto' },
]

export const ANCHOR_NAV_STYLES = [] as const

export const ANCHOR_NAV_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('AnchorNav')

export const ANCHOR_NAV_NON_PROPERTY_FIELDS: Record<string, AnchorNavNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS', reason: '节点 type 保持 anchor-nav。' },
  id: { owner: 'SchemaRenderer 外层 .vamis-node nodeId', reason: 'AnchorNav 未挂 useCustomStyle。' },
  body: { owner: 'links[i].body（core anchorNavSections 只读取 schema.links）', reason: '区块内容由每个锚点 link.body 渲染，AnchorNav 顶层 body 不被读取，不伪造顶层内容槽位。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: 'AnchorNav.vue 内层根只绑定 vamis-anchor-nav 与方向类，顶层 className 落外层宿主节点。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle + 外观通用 style.* 槽位', reason: '未设 styleToComponent，内联 style 落外层 .vamis-node。' },
  themeCss: { owner: '无运行时挂载：AnchorNav.vue 未调用 useCustomStyle 或 CustomStyle', reason: 'ANCHOR_NAV_STYLES 显式为 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：AnchorNav.vue 未注入 wrapperCustomStyle CSS', reason: '不声明 selectors，原值透传保真。' },
  onEvent: { owner: '事件页 EventEditor + ANCHOR_NAV_CONTRACT.events', reason: 'AnchorNav 无专有 dispatch/runOnEvent；点击 li 冒泡至外层 .vamis-node 触发一次宿主 click。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入；link.visibleOn 由 anchorNavSections 逐项 isVisible 过滤。' },
}

export const ANCHOR_NAV_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'anchor-nav',
  properties: ANCHOR_NAV_PROPERTIES,
  styles: ANCHOR_NAV_STYLES,
  events: ANCHOR_NAV_EVENTS,
}
