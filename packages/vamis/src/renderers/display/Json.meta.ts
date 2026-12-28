import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { JSON_PROPERTY_SPECS, createDisplayProperties } from '../text-display-properties'

export const JSON_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type JsonEventName = (typeof JSON_EVENT)[keyof typeof JSON_EVENT]

export const JSON_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Json',
  JSON_PROPERTY_SPECS,
)

export const JSON_STYLES: readonly ComponentStyleContract[] = []

export const JSON_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Json')

export interface JsonNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const JSON_NON_PROPERTY_FIELDS: Record<string, JsonNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS json（静态 alias static-json 走 Static）',
    reason: '节点 type 保持 json，不参与展示配置。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Json.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位',
    reason: 'Json.vue 根 div.vamis-json 未绑 schema.className，通用类名落外层宿主节点。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle',
    reason: 'Json.vue 根 div.vamis-json 未绑 schema.style，通用内联样式落外层宿主节点，由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Json.vue / JsonNode.vue 未调用 useCustomStyle 或 CustomStyle',
    reason: 'JSON_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Json.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + JSON_EVENTS（3 个宿主鼠标事件）',
    reason: 'Json.vue 无 runOnEvent；mutable 编辑经 useFieldValue.setValue 写值，不派 schema 事件；点击/移入/移出由外层 .vamis-node 派发。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  jsonTheme: {
    owner: '运行时未消费：Json.vue 未读取 schema.jsonTheme',
    reason: 'Amis 文档列出的 jsonTheme 在 Vamis 未接入；不虚报属性或主题选项。',
  },
  iconStyle: {
    owner: '运行时未消费：JsonNode 不读 schema.iconStyle（内部固定方形 +/- 图标）',
    reason: 'Amis react-json-view 的 iconStyle 在 Vamis 未实现，不伪造属性。',
  },
  hideRoot: {
    owner: '运行时未消费：JSON 根节点固定渲染',
    reason: 'Amis 内部字段未在 Vamis 消费，不列属性。',
  },
  change: {
    owner: 'mutable 写值走 useFieldValue.setValue(..., "input")，不是组件 onEvent 事件',
    reason: '没有 dispatchEvent/runOnEvent 派发点，不将该内部写入伪造成事件契约。',
  },
}

export const JSON_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'json',
  properties: JSON_PROPERTIES,
  styles: JSON_STYLES,
  events: JSON_EVENTS,
}
