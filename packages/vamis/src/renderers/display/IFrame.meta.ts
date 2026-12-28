import type { ComponentContract, ComponentEventContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { IFRAME_PROPERTIES } from '../display-media-properties'
export { IFRAME_PROPERTIES }

export const IFRAME_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type IframeEventName = (typeof IFRAME_EVENT)[keyof typeof IFRAME_EVENT]

export const IFRAME_STYLES: readonly ComponentStyleContract[] = []

export const IFRAME_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Iframe')

export interface IframeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const IFRAME_NON_PROPERTY_FIELDS: Record<string, IframeNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS iframe',
    reason: '节点 type 保持 iframe。',
  },
  id: {
    owner: 'IFrame.vue scoped API name/id',
    reason: '节点 id 用于 reload 动作按 componentId 定位组件，由通用 id 承载。',
  },
  className: {
    owner: 'IFrame.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑（模板类名在运行时解析）。',
  },
  style: {
    owner: 'IFrame.vue iframeStyle 合并 schema.style 与 width/height',
    reason: '通用内联样式由外观通用槽位编辑；width/height 由契约属性进入尺寸计算。',
  },
  themeCss: {
    owner: '无运行时挂载：IFrame.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'IFRAME_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：IFrame.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + IFRAME_EVENTS（click/mouseenter/mouseleave 宿主鼠标）与 window message amis:* 动态事件',
    reason:
      '宿主三鼠标事件由外层 .vamis-node 派发并带 nativeEvent；iframe postMessage 的 amis:<type> 动态消息由 IFrame.vue onMessage 直接 runOnEvent，事件名由页面消息决定，不作为固定契约枚举。',
  },
  events: {
    owner: 'IFrame.vue onMessage 兼容读取 schema.events[type]（legacy 动作对象）',
    reason: '兼容 Amis events 属性；与 onEvent 同时配置均执行，且 onEvent prevented 时跳过 legacy。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  data: {
    owner: 'IFrame.vue postMessage init/update 与 onMessage 合并来源，非 Schema 配置属性',
    reason: '当前数据域由父级/数据域提供，不是作者配置的顶层属性。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：iframe 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  loading: {
    owner: 'Amis 文档目标能力，IFrame.vue 未读取 schema.loading',
    reason: '不虚报加载态配置。',
  },
  postMessage: {
    owner: 'Amis 文档目标能力，IFrame.vue 未读取 schema.postMessage',
    reason: 'iframe postMessage 仅由 init/update/receive 内部触发，不接受额外 schema 开关。',
  },
  'src.*': {
    owner: 'IFrame.vue src computed 读取 src 字符串或 src.url 对象字段；整体由顶层 src 配置',
    reason: '嵌套对象不拆成独立属性，src union 整体由 api-config-control 编辑。',
  },
  'style.*': {
    owner: 'IFrame.vue resolveInlineStyle(schema.style) 与通用内联样式槽位',
    reason: 'style 及其嵌套键归外观通用样式槽位，不拆顶层属性。',
  },
}

export const IFRAME_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'iframe',
  properties: IFRAME_PROPERTIES,
  styles: IFRAME_STYLES,
  events: IFRAME_EVENTS,
}
