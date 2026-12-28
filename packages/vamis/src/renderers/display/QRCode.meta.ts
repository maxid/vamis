import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { QRCODE_PROPERTIES } from '../display-badge-properties'
export { QRCODE_PROPERTIES }

export const QRCODE_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type QRCodeEventName = (typeof QRCODE_EVENT)[keyof typeof QRCODE_EVENT]

export const QRCODE_STYLES: readonly ComponentStyleContract[] = []

export const QRCODE_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('QRCode')

export interface QRCodeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const QRCODE_NON_PROPERTY_FIELDS: Record<string, QRCodeNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS qrcode（alias qr-code 经 scenarioTypes 继承）',
    reason: '节点 type 保持 qrcode。',
  },
  id: {
    owner: 'QRCode.vue componentApi 注册名（id 或 name）+ SchemaRenderer 外层 nodeId',
    reason: 'id 用于 scoped 组件定位，不参与显示属性编辑。',
  },
  className: {
    owner: 'QRCode.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '二维码根 div 与外层 .vamis-node 同时挂 className；二维码内部 canvas/svg 类名另由 qrcodeClassName 控制。',
  },
  style: {
    owner: 'QRCode.vue rootStyle resolveInlineStyle(schema.style) 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式同时落根 div 与外层节点；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：QRCode.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'QRCODE_STYLES 显式 []，不伪造 themeCss 区域；颜色/尺寸由 foregroundColor/backgroundColor/codeSize 与码眼码点属性控制。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：QRCode.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + QRCODE_EVENTS（3 个宿主鼠标事件）',
    reason: 'QRCode.vue 无 runOnEvent；点击/移入/移出由外层 .vamis-node 派发。scoped doAction saveAs 属于组件动作，不属于 onEvent 事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  qrcode: {
    owner: '运行时未消费 schema.qrcode：QRCode.vue 经 readRaw 只读 value/source/name',
    reason: '不把旧文档字段当第二取值入口，原值透传。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：QRCode.vue 取值链为 value/source/name',
    reason: 'Amis 的 defaultValue 表达式回退不在 Vamis 取值链中，不虚报属性。',
  },
  'imageSettings.*': {
    owner: 'imageSettings 对象内部字段（src/width/height/x/y）',
    reason: 'imageSettings 属性整体以 JSON custom 编辑，不建顶层重复键。',
  },
}

export const QRCODE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'qrcode',
  scenarioTypes: ['qr-code'],
  properties: QRCODE_PROPERTIES,
  styles: QRCODE_STYLES,
  events: QRCODE_EVENTS,
}
