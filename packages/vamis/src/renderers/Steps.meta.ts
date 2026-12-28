import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { STEPS_PROPERTIES } from './display-chart-properties'
export { STEPS_PROPERTIES }

export const STEPS_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type StepsEventName = (typeof STEPS_EVENT)[keyof typeof STEPS_EVENT]

export const STEPS_STYLES: readonly ComponentStyleContract[] = []

export const STEPS_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Steps')

export interface StepsNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const STEPS_NON_PROPERTY_FIELDS: Record<string, StepsNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS steps',
    reason: '节点 type 保持 steps。',
  },
  id: {
    owner: 'Steps.vue scoped API 注册与 SchemaRenderer nodeId',
    reason: '通用节点标识，仅用于 API 注册，不进入业务属性。',
  },
  className: {
    owner: 'Steps.vue rootClass 合并 schema.className 与 SchemaRenderer 外层 nodeClass',
    reason: '根 ul 与外层 .vamis-node 同时挂 className；由外观通用槽位编辑，不建重复属性。',
  },
  style: {
    owner: 'Steps.vue ul :style="schema.style" 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式同时落根 ul 与外层节点；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Steps.vue 未调用 useCustomStyle',
    reason: 'STEPS_STYLES 显式 []，不伪造 themeCss 区域；步骤颜色通过 className 属性族控制。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Steps.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + STEPS_EVENTS（3 个宿主鼠标事件）',
    reason:
      'Steps.vue 无 runOnEvent，运行时无专有事件；click/mouseenter/mouseleave 由外层 .vamis-node 派发，context.nativeEvent 为原生鼠标事件。',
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
    owner: '运行时未消费 schema.defaultValue：Steps.vue 仅以 value/name/data 解析当前步骤',
    reason: '默认值来源由 value / name 表达，不虚报 defaultValue 属性。',
  },
  current: {
    owner: 'Amis seeds 声明 current 同 value；Steps.vue 只读 schema.value',
    reason: '运行时不读取 schema.current，统一用 value 编辑当前步骤。',
  },
  'steps.*': {
    owner: 'steps 数组元素（title/subTitle/description/icon/value/status/className）由 Steps.vue resolvedSteps 消费',
    reason: '步骤数组整体 JSON custom 编辑，不拆嵌套键。',
  },
  'options.*': {
    owner: 'options 是 effective.value.options 的 steps 别名',
    reason: '作为 array custom 编辑，不拆嵌套键。',
  },
  'status.*': {
    owner: 'status 对象（步骤 value -> 状态映射）由 Steps.vue 消费',
    reason: 'status 可为字符串或对象映射，经 sentinel 编辑保持对象形态，不拆顶层键。',
  },
}

export const STEPS_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'steps',
  properties: STEPS_PROPERTIES,
  styles: STEPS_STYLES,
  events: STEPS_EVENTS,
}
