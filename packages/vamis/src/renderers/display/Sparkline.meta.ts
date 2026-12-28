import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { SPARKLINE_PROPERTIES } from '../display-chart-properties'
export { SPARKLINE_PROPERTIES }

export const SPARKLINE_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type SparklineEventName = (typeof SPARKLINE_EVENT)[keyof typeof SPARKLINE_EVENT]

export const SPARKLINE_STYLES: readonly ComponentStyleContract[] = []

export const SPARKLINE_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Sparkline')

export interface SparklineNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const SPARKLINE_NON_PROPERTY_FIELDS: Record<string, SparklineNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS sparkline',
    reason: '节点 type 保持 sparkline。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Sparkline.vue 自身不读取 id。',
  },
  className: {
    owner: 'Sparkline.vue root :class 合并 schema.className 与 SchemaRenderer 外层 nodeClass',
    reason: '根 div 与外层 .vamis-node 同时挂 className；由外观通用槽位编辑。',
  },
  style: {
    owner: 'Sparkline.vue root :style="schema.style" 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式同时落根 div 与外层节点；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Sparkline.vue 未调用 useCustomStyle（Amis CustomStyle 未移植）',
    reason: 'SPARKLINE_STYLES 显式 []，不声明 Amis baseControlClassName 伪区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Sparkline.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + SPARKLINE_EVENTS（click/mouseenter/mouseleave）',
    reason:
      'click 由 Sparkline.vue 根节点 onClick 派发并带 context.nativeEvent（prevented 阻止 clickAction），mouseenter/mouseleave 由外层 .vamis-node 派发。',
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
    owner: '运行时未消费 schema.defaultValue：Sparkline 经 readRaw(value/source/name) 取数',
    reason: '不虚报默认值属性。',
  },
  'value.*': {
    owner: 'value 数据点元素（number 或 {value,label}）由 Sparkline.vue normalizeValue 消费',
    reason: '数据点数组整体 JSON custom 编辑，不拆嵌套键。',
  },
  'clickAction.*': {
    owner: 'clickAction 动作对象经 runAction 消费',
    reason: '复杂动作配置以 custom 只读卡展示源码入口，不字符串化。',
  },
}

export const SPARKLINE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'sparkline',
  properties: SPARKLINE_PROPERTIES,
  styles: SPARKLINE_STYLES,
  events: SPARKLINE_EVENTS,
}
