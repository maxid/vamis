import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { SLIDER_PROPERTIES } from '../display-chart-properties'
export { SLIDER_PROPERTIES }

export const SLIDER_EVENT = {
  leftShow: 'leftShow',
  leftHide: 'leftHide',
  rightShow: 'rightShow',
  rightHide: 'rightHide',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type SliderEventName = (typeof SLIDER_EVENT)[keyof typeof SLIDER_EVENT]

export const SLIDER_STYLES: readonly ComponentStyleContract[] = []

function sliderDataSchema() {
  return [
    {
      type: 'object',
      properties: {
        data: { type: 'object', title: 'Slider.event.data.data' },
      },
    },
  ]
}

export const SLIDER_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: SLIDER_EVENT.leftShow,
    eventLabel: 'Slider.event.leftShow',
    description: 'Slider.event.leftShow.description',
    dataSchema: sliderDataSchema(),
  },
  {
    eventName: SLIDER_EVENT.leftHide,
    eventLabel: 'Slider.event.leftHide',
    description: 'Slider.event.leftHide.description',
    dataSchema: sliderDataSchema(),
  },
  {
    eventName: SLIDER_EVENT.rightShow,
    eventLabel: 'Slider.event.rightShow',
    description: 'Slider.event.rightShow.description',
    dataSchema: sliderDataSchema(),
  },
  {
    eventName: SLIDER_EVENT.rightHide,
    eventLabel: 'Slider.event.rightHide',
    description: 'Slider.event.rightHide.description',
    dataSchema: sliderDataSchema(),
  },
  ...createHostMouseEvents('Slider'),
]

export interface SliderNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const SLIDER_NON_PROPERTY_FIELDS: Record<string, SliderNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS slider',
    reason: '节点 type 保持 slider。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Slider.vue 自身不读取 id。',
  },
  className: {
    owner: 'Slider.vue root :class="schema.className" 与 SchemaRenderer 外层 nodeClass',
    reason: '根 div 与外层 .vamis-node 同时挂 className；由外观通用槽位编辑。',
  },
  style: {
    owner: 'Slider.vue root :style="schema.style" 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式同时落根 div 与外层节点；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Slider.vue 未调用 useCustomStyle',
    reason: 'SLIDER_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Slider.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + SLIDER_EVENTS（leftShow/leftHide/rightShow/rightHide + 3 宿主鼠标）',
    reason:
      '4 个专有事件由 applyWidths/emit 调用 runOnEvent 派发（payload 为当前数据域、无 nativeEvent）；click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent。',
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
    owner: '运行时未消费 schema.defaultValue：slider 为滚动/滑动容器而非表单值',
    reason: '不虚报默认值属性。',
  },
  'body.*': {
    owner: 'body SchemaNode 由 schemaNodes → SchemaRenderer 渲染',
    reason: '复杂 Schema 以 custom 只读卡展示源码入口，不字符串化。',
  },
  'left.*': {
    owner: 'left SchemaNode 由 schemaNodes → SchemaRenderer 渲染',
    reason: '复杂 Schema 以 custom 只读卡展示源码入口，不字符串化。',
  },
  'right.*': {
    owner: 'right SchemaNode 由 schemaNodes → SchemaRenderer 渲染',
    reason: '复杂 Schema 以 custom 只读卡展示源码入口，不字符串化。',
  },
}

export const SLIDER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'slider',
  properties: SLIDER_PROPERTIES,
  styles: SLIDER_STYLES,
  events: SLIDER_EVENTS,
}
