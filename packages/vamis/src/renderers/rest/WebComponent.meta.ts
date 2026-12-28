import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents, valueEventDataSchema } from '../host-mouse-events'

export const WEB_COMPONENT_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
  change: 'change',
} as const

export type WebComponentEventName = (typeof WEB_COMPONENT_EVENT)[keyof typeof WEB_COMPONENT_EVENT]

export const WEB_COMPONENT_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'tag', labelKey: 'WebComponent.property.tag', valueType: 'string', edit: 'auto' },
  { name: 'props', labelKey: 'WebComponent.property.props', valueType: 'object', edit: 'custom' },
  { name: 'body', labelKey: 'WebComponent.property.body', valueType: 'schema', edit: 'custom' },
  { name: 'name', labelKey: 'WebComponent.property.name', valueType: 'string', edit: 'auto' },
]

export const WEB_COMPONENT_STYLES: readonly ComponentStyleContract[] = []

export const WEB_COMPONENT_EVENTS: readonly ComponentEventContract[] = [
  ...createHostMouseEvents('WebComponent'),
  {
    eventName: WEB_COMPONENT_EVENT.change,
    eventLabel: 'WebComponent.event.change',
    description: 'WebComponent.event.change.description',
    dataSchema: valueEventDataSchema('WebComponent', true),
  },
]

export interface WebComponentNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const WEB_COMPONENT_NON_PROPERTY_FIELDS: Record<string, WebComponentNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS web-component',
    reason: '节点 type 保持 web-component。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，WebComponent.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 nodeClass',
    reason: 'WebComponent.vue 不读取 schema.className；通用节点 class 由外观通用槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'WebComponent.vue 不读取 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：WebComponent.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'WEB_COMPONENT_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：WebComponent.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner:
      '事件页 EventEditor + WEB_COMPONENT_EVENTS（click/mouseenter/mouseleave 宿主鼠标 + change 自派）；WebComponent.vue syncListeners 还按 onEvent 的其他键监听同名 DOM CustomEvent',
    reason:
      '宿主三鼠标事件由外层 .vamis-node 派发（组件内不再重复监听，context.nativeEvent 为原生鼠标事件）；name 绑定或配置 onEvent.change 时监听元素 DOM change，经 rendererApi.dispatch 派发一次并带 context.nativeEvent；任意自定义 DOM 事件名来自 onEvent 键，属于动态桥接，不作为固定契约事件枚举。',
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
    owner: '运行时未消费 schema.defaultValue：web-component 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  data: {
    owner: 'WebComponent.vue props.data 当前数据域（props 字符串模板解析与事件载荷合并来源）',
    reason: '当前数据域由父级提供，不是作者配置的顶层属性。',
  },
  'props.*': {
    owner: 'webComponentProps 读取 props 对象逐键转 attribute，整体由顶层 props（object custom JSON）编辑',
    reason: '属性键动态来自宿主自定义元素，不拆为固定顶层属性。',
  },
  'body[].*': {
    owner: 'webComponentBody 作为子 Schema 数组渲染，整体由顶层 body（schema custom JSON）编辑',
    reason: '子节点数组不拆为顶层属性。',
  },
  emitEvent: {
    owner: 'WebComponent.vue 作为 Vamis 扩展监听宿主元素自定义 DOM 事件并桥接到 onEvent',
    reason: '是 Vamis 扩展行为，不是 schema 属性；不建伪属性。',
  },
  shadowRoot: {
    owner: 'Design 文档边界：slot/shadow 映射未实现（Amis 6.13 亦无）',
    reason: '不虚报未接入能力。',
  },
}

export const WEB_COMPONENT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'web-component',
  properties: WEB_COMPONENT_PROPERTIES,
  styles: WEB_COMPONENT_STYLES,
  events: WEB_COMPONENT_EVENTS,
}
