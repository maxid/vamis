import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { NUMBER_PROPERTIES } from '../display-badge-properties'
export { NUMBER_PROPERTIES }

export const NUMBER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type NumberEventName = (typeof NUMBER_EVENT)[keyof typeof NUMBER_EVENT]

export const NUMBER_STYLES: readonly ComponentStyleContract[] = []

export const NUMBER_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Number')

export interface NumberNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const NUMBER_NON_PROPERTY_FIELDS: Record<string, NumberNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS number（extras/rest.ts 复用 rest/StaticValue.vue）',
    reason: '节点 type 保持 number，StaticValue 以 type 分支渲染数字段。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，StaticValue.vue 自身不读取 id。',
  },
  className: {
    owner: 'StaticValue.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '数字根 span 与外层 .vamis-node 同时挂 className；由外观通用槽位编辑，不建重复属性。',
  },
  style: {
    owner: 'StaticValue.vue rootStyle resolveInlineStyle(schema.style) 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式作用于数字根 span，同时外层也读；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：StaticValue.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'NUMBER_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：StaticValue.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + NUMBER_EVENTS（3 个宿主鼠标事件）',
    reason: 'StaticValue.vue 无 runOnEvent；点击/移入/移出由外层 .vamis-node 派发，context.nativeEvent 为原生鼠标事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  source: {
    owner: '运行时未消费：StaticValue.vue 数字分支只经 readValue(value/name) 取值',
    reason: '不给数字分支虚报 source 数据源入口，原值透传。',
  },
  format: {
    owner: '运行时未消费：StaticValue.vue 数字分支不读 schema.format',
    reason: '数字格式由 precision/prefix/suffix/affix/percent/kilobitSeparator/unitOptions 控制。',
  },
  tpl: {
    owner: '运行时未消费：StaticValue.vue 数字分支不读 schema.tpl',
    reason: '种子表遗留字段，数字分支不套模板，原值透传。',
  },
  defaultValue: {
    owner: '运行时未消费：StaticValue.vue 数字分支不读 schema.defaultValue',
    reason: '缺省展示由 placeholder 属性控制，不复制第二套默认值。',
  },
}

export const NUMBER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'number',
  properties: NUMBER_PROPERTIES,
  styles: NUMBER_STYLES,
  events: NUMBER_EVENTS,
}
