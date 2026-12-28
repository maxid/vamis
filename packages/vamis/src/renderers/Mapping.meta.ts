import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { MAPPING_PROPERTY_SPECS, createDisplayProperties } from './text-display-properties'

export const MAPPING_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type MappingEventName = (typeof MAPPING_EVENT)[keyof typeof MAPPING_EVENT]

export const MAPPING_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Mapping',
  MAPPING_PROPERTY_SPECS,
)

export const MAPPING_STYLES: readonly ComponentStyleContract[] = []

export const MAPPING_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Mapping')

export interface MappingNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const MAPPING_NON_PROPERTY_FIELDS: Record<string, MappingNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS mapping（alias map）',
    reason: '节点 type 保持 mapping / map；顶层 schema.type 只在内部嵌套 labelSchema 分支判断，不是宿主属性。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Mapping.vue 自身不读取 id。',
  },
  className: {
    owner: 'Mapping.vue 根 span.vamis-mapping 与 SchemaRenderer 外层 nodeClass 同时消费 schema.className',
    reason: '外层类名由外观通用槽位编辑；Mapping 组件自身 resolveClassName 也消费，不建重复属性。',
  },
  style: {
    owner: 'Mapping.vue 根 span 与 SchemaRenderer 外层 nodeStyle 同时消费 schema.style',
    reason: '通用内联 style 由外观通用槽位编辑，未调用 useCustomStyle。',
  },
  themeCss: {
    owner: '无运行时挂载：Mapping.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'MAPPING_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Mapping.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + MAPPING_EVENTS（3 个宿主鼠标事件）',
    reason: 'Mapping.vue 无 runOnEvent；点击/移入/移出由外层 .vamis-node 派发。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  mapping: {
    owner: 'legacy 别名：Mapping.vue 读取 schema.map ?? schema.mapping',
    reason: '与 map 同义，面板只暴露 map 以避免重复能力；原 mapping 值透传保真。',
  },
  label: {
    owner: '运行时未消费顶层 schema.label；仅对象 label 的 label 字段用于展示',
    reason: 'Mapping.vue 不把顶层 schema.label 当可配置项，不虚报。',
  },
  tpl: {
    owner: '运行时未消费顶层 schema.tpl；labelSchema 会为映射项生成 type:tpl',
    reason: '顶层 tpl 不参与 Mapping 宿主渲染，不虚报属性。',
  },
}

export const MAPPING_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'mapping',
  properties: MAPPING_PROPERTIES,
  styles: MAPPING_STYLES,
  events: MAPPING_EVENTS,
}
