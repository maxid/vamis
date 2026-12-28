import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { COLOR_PROPERTIES } from '../display-badge-properties'
export { COLOR_PROPERTIES }

export const COLOR_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ColorEventName = (typeof COLOR_EVENT)[keyof typeof COLOR_EVENT]

export const COLOR_STYLES: readonly ComponentStyleContract[] = []

export const COLOR_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Color')

export interface ColorNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const COLOR_NON_PROPERTY_FIELDS: Record<string, ColorNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS color（extras/rest.ts 复用 rest/StaticValue.vue）',
    reason: '节点 type 保持 color，StaticValue 以 type 分支渲染颜色段。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，StaticValue.vue 自身不读取 id。',
  },
  className: {
    owner: 'StaticValue.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '颜色根 span 与外层 .vamis-node 同时挂 className；由外观通用槽位编辑，不建重复属性。',
  },
  style: {
    owner: 'StaticValue.vue rootStyle resolveInlineStyle(schema.style) 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式作用于颜色根 span，同时外层也读；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：StaticValue.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'COLOR_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：StaticValue.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + COLOR_EVENTS（3 个宿主鼠标事件）',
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
    owner: '运行时未消费：StaticValue.vue 颜色分支只经 readValue(value/name) 取值',
    reason: '不给颜色分支虚报 source 数据源入口，原值透传。',
  },
  placeholder: {
    owner: '运行时未消费：StaticValue.vue 颜色分支无占位提示',
    reason: '颜色空值渲染空 span（保留无填充色块），不把占位键当颜色属性。',
  },
  tpl: {
    owner: '运行时未消费：StaticValue.vue 颜色分支不读 schema.tpl',
    reason: '种子表中的 format/tpl/kilobitSeparator 为通用静态文本遗留字段，颜色分支不使用。',
  },
  format: {
    owner: '运行时未消费：StaticValue.vue 颜色分支不读 schema.format',
    reason: 'HEX/rgb/hsl 原样显示，不做格式转换。',
  },
  kilobitSeparator: {
    owner: '运行时未消费：颜色分支不涉及数字千分位',
    reason: '种子表兼容字段，不虚报为颜色属性。',
  },
  defaultValue: {
    owner: '运行时未消费：StaticValue.vue 颜色分支不读 schema.defaultValue',
    reason: '颜色缺省由 defaultColor 属性负责，不复制第二套默认值。',
  },
}

export const COLOR_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'color',
  properties: COLOR_PROPERTIES,
  styles: COLOR_STYLES,
  events: COLOR_EVENTS,
}
