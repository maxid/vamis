import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const AVATAR_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type AvatarEventName = (typeof AVATAR_EVENT)[keyof typeof AVATAR_EVENT]

export const AVATAR_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'src', labelKey: 'Avatar.property.src', valueType: 'string', edit: 'auto' },
  { name: 'defaultAvatar', labelKey: 'Avatar.property.defaultAvatar', valueType: 'string', edit: 'auto' },
  { name: 'text', labelKey: 'Avatar.property.text', valueType: 'string', edit: 'auto' },
  { name: 'icon', labelKey: 'Avatar.property.icon', valueType: 'string', edit: 'auto' },
  { name: 'size', labelKey: 'Avatar.property.size', valueType: 'string', edit: 'custom' },
  {
    name: 'shape',
    labelKey: 'Avatar.property.shape',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Avatar.property.shape.option.circle', value: 'circle' },
      { labelKey: 'Avatar.property.shape.option.square', value: 'square' },
      { labelKey: 'Avatar.property.shape.option.rounded', value: 'rounded' },
    ],
  },
  {
    name: 'fit',
    labelKey: 'Avatar.property.fit',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Avatar.property.fit.option.contain', value: 'contain' },
      { labelKey: 'Avatar.property.fit.option.cover', value: 'cover' },
      { labelKey: 'Avatar.property.fit.option.fill', value: 'fill' },
      { labelKey: 'Avatar.property.fit.option.none', value: 'none' },
      { labelKey: 'Avatar.property.fit.option.scaleDown', value: 'scale-down' },
    ],
  },
  { name: 'gap', labelKey: 'Avatar.property.gap', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'alt', labelKey: 'Avatar.property.alt', valueType: 'string', edit: 'auto' },
  { name: 'draggable', labelKey: 'Avatar.property.draggable', valueType: 'boolean', edit: 'auto' },
  {
    name: 'crossOrigin',
    labelKey: 'Avatar.property.crossOrigin',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Avatar.property.crossOrigin.option.anonymous', value: 'anonymous' },
      { labelKey: 'Avatar.property.crossOrigin.option.useCredentials', value: 'use-credentials' },
    ],
  },
  { name: 'onError', labelKey: 'Avatar.property.onError', valueType: 'string', edit: 'custom' },
  { name: 'badge', labelKey: 'Avatar.property.badge', valueType: 'object', edit: 'custom' },
  { name: 'data', labelKey: 'Avatar.property.data', valueType: 'object', edit: 'custom' },
]

export const AVATAR_STYLES: readonly ComponentStyleContract[] = []

export const AVATAR_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Avatar')

export interface AvatarNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const AVATAR_NON_PROPERTY_FIELDS: Record<string, AvatarNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS avatar',
    reason: '节点 type 保持 avatar。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Avatar.vue 自身不读取 id。',
  },
  name: {
    owner: 'SchemaRenderer 数据域/组件名通道',
    reason: 'Avatar.vue 不读取 schema.name。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: 'Avatar.vue 根 span 固定类名，schema.className 由外层节点与外观通用槽位消费。',
  },
  style: {
    owner: 'Avatar.vue frameStyle 读取 style.background/backgroundColor/color 与 SchemaRenderer 外层 nodeStyle',
    reason: '通用内联样式由外观槽位编辑，根样式不另建第二份重复属性。',
  },
  themeCss: {
    owner: '无运行时挂载：Avatar.vue 与 BadgeHost.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'AVATAR_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Avatar.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + AVATAR_EVENTS（click/mouseenter/mouseleave）',
    reason: 'Avatar.vue 无 runOnEvent；宿主三鼠标由外层 .vamis-node 派发并带 context.nativeEvent，无专有事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  showtype: {
    owner: 'Amis Avatar 编辑器脚手架字段（showtype），Vamis Avatar.vue 不读取',
    reason: 'Vamis 内容优先级由 src > text > icon 运行时求解，不虚报独立属性。',
  },
  'badge.*': {
    owner: 'badge 对象内部字段（BadgeHost / core utils/badge.ts；canonical badge 契约）',
    reason: '头像面板 badge 属性整体以 JSON custom 编辑，内部路径归 badge canonical，不建顶层重复键。',
  },
}

export const AVATAR_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'avatar',
  properties: AVATAR_PROPERTIES,
  styles: AVATAR_STYLES,
  events: AVATAR_EVENTS,
}
