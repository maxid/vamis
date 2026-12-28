import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { BARCODE_PROPERTIES } from '../display-badge-properties'
export { BARCODE_PROPERTIES }

export const BARCODE_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type BarCodeEventName = (typeof BARCODE_EVENT)[keyof typeof BARCODE_EVENT]

export const BARCODE_STYLES: readonly ComponentStyleContract[] = []

export const BARCODE_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('BarCode')

export interface BarCodeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const BARCODE_NON_PROPERTY_FIELDS: Record<string, BarCodeNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS barcode',
    reason: '节点 type 保持 barcode。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，BarCode.vue 自身不读取 id。',
  },
  className: {
    owner: 'BarCode.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '条码根 div 与外层 .vamis-node 同时挂 className；由外观通用槽位编辑。',
  },
  style: {
    owner: 'BarCode.vue rootStyle resolveInlineStyle(schema.style) 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式同时落根 div 与外层节点；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：BarCode.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'BARCODE_STYLES 显式 []，不伪造 themeCss 区域；颜色/尺寸/文本由 options 对象控制。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：BarCode.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + BARCODE_EVENTS（3 个宿主鼠标事件）',
    reason: 'BarCode.vue 无 runOnEvent；点击/移入/移出由外层 .vamis-node 派发，context.nativeEvent 为原生鼠标事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  width: {
    owner: '运行时未消费顶层 schema.width：BarCode.vue 只读 options.width',
    reason: 'Amis 声明了顶层 width/height 但实现只把 options 传给条码组件；不虚报顶层属性，宽度在 options 内编辑。',
  },
  height: {
    owner: '运行时未消费顶层 schema.height：BarCode.vue 只读 options.height',
    reason: '同上，高度在 options 内编辑。',
  },
  placeholder: {
    owner: '运行时未消费 schema.placeholder：BarCode.vue 空值不渲染占位',
    reason: '不虚报占位属性。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：BarCode.vue 取值链为 value/source/name',
    reason: '不虚报默认值属性。',
  },
  'options.*': {
    owner: 'options 对象内部字段（format/width/height/lineColor/background/displayValue/fontSize/textMargin/margin*/font/textAlign/textPosition/fontOptions/text）',
    reason: 'options 属性整体以 JSON custom 编辑，不建顶层重复键。',
  },
}

export const BARCODE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'barcode',
  properties: BARCODE_PROPERTIES,
  styles: BARCODE_STYLES,
  events: BARCODE_EVENTS,
}
