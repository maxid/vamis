import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { REMARK_PROPERTY_SPECS, createDisplayProperties } from '../text-display-properties'

export const REMARK_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type RemarkEventName = (typeof REMARK_EVENT)[keyof typeof REMARK_EVENT]

export const REMARK_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Remark',
  REMARK_PROPERTY_SPECS,
)

export const REMARK_STYLES: readonly ComponentStyleContract[] = []

export const REMARK_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Remark')

export interface RemarkNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const REMARK_NON_PROPERTY_FIELDS: Record<string, RemarkNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS remark',
    reason: '节点 type 保持 remark。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Remark.vue 自身不读取 id。',
  },
  className: {
    owner: 'Remark.vue remarkHostClassName（tooltip.className ?? schema.className）与 SchemaRenderer 外层 nodeClass',
    reason: '通用外观 className 槽位编辑 schema.className；tooltip 对象内 className 属嵌套覆盖，原值透传。',
  },
  style: {
    owner: 'Remark.vue hostStyle resolveInlineStyle(schema.style) 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式作用于触发根 div；通用外观 style.* 槽位编辑同一 schema.style。',
  },
  themeCss: {
    owner: '无运行时挂载：Remark.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'REMARK_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Remark.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + REMARK_EVENTS（3 个宿主鼠标事件）',
    reason: 'Remark.vue 无 runOnEvent；点击触发自身浮层时事件仍冒泡到外层 .vamis-node，宿主鼠标事件保持真实原生 payload。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  disabled: {
    owner: 'Remark.vue 声明 disabled prop 仅用于 inheritAttrs:false 的 props 声明',
    reason: '源码中 disabled 不改变浮层或 trigger 分支，不虚报为业务属性。',
  },
  'tooltip.*': {
    owner: 'tooltip 对象内部覆盖字段（icon/label/shape/placement/trigger/rootClose/delay/className/tooltipClassName 等）',
    reason: 'remark.ts 的 overlay 优先后仍由 tooltip 属性整体 custom 编辑，不建第二份顶层键。',
  },
  'delay.show': {
    owner: 'delay 对象内部字段（remark.ts delayShowHide）',
    reason: 'show/hide 成对字段嵌套在 delay 中，delay 属性整体 custom 编辑。',
  },
  'delay.hide': {
    owner: 'delay 对象内部字段（remark.ts delayShowHide）',
    reason: 'show/hide 成对字段嵌套在 delay 中，delay 属性整体 custom 编辑。',
  },
  mouseEnterDelayRaw: {
    owner: '运行时未消费 schema.mouseEnterDelayRaw',
    reason: '实际读取 schema.mouseEnterDelay，不虚报。',
  },
  'offset.0': {
    owner: 'offset 数组元素（core tooltipOffset）',
    reason: 'offset 属性以数组整体 custom 编辑。',
  },
}

export const REMARK_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'remark',
  properties: REMARK_PROPERTIES,
  styles: REMARK_STYLES,
  events: REMARK_EVENTS,
}
