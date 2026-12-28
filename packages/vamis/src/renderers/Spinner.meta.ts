import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const SPINNER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type SpinnerEventName = (typeof SPINNER_EVENT)[keyof typeof SPINNER_EVENT]

export const SPINNER_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'show',
    labelKey: 'Spinner.property.show',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'showOn', labelKey: 'Spinner.property.showOn', valueType: 'string', edit: 'auto' },
  {
    name: 'size',
    labelKey: 'Spinner.property.size',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Spinner.property.size.option.sm', value: 'sm' },
      { labelKey: 'Spinner.property.size.option.lg', value: 'lg' },
    ],
  },
  { name: 'overlay', labelKey: 'Spinner.property.overlay', valueType: 'boolean', edit: 'auto' },
  { name: 'tip', labelKey: 'Spinner.property.tip', valueType: 'string', edit: 'auto' },
  {
    name: 'tipPlacement',
    labelKey: 'Spinner.property.tipPlacement',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Spinner.property.tipPlacement.option.top', value: 'top' },
      { labelKey: 'Spinner.property.tipPlacement.option.right', value: 'right' },
      { labelKey: 'Spinner.property.tipPlacement.option.bottom', value: 'bottom' },
      { labelKey: 'Spinner.property.tipPlacement.option.left', value: 'left' },
    ],
  },
  {
    name: 'delay',
    labelKey: 'Spinner.property.delay',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'icon', labelKey: 'Spinner.property.icon', valueType: 'string', edit: 'auto' },
  {
    name: 'spinnerClassName',
    labelKey: 'Spinner.property.spinnerClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'spinnerWrapClassName',
    labelKey: 'Spinner.property.spinnerWrapClassName',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'body', labelKey: 'Spinner.property.body', valueType: 'schema', edit: 'custom' },
  { name: 'loadingConfig', labelKey: 'Spinner.property.loadingConfig', valueType: 'object', edit: 'custom' },
]

export const SPINNER_STYLES: readonly ComponentStyleContract[] = []

export const SPINNER_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Spinner')

export interface SpinnerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const SPINNER_NON_PROPERTY_FIELDS: Record<string, SpinnerNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS spinner',
    reason: '节点 type 保持 spinner。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Spinner.vue 自身不读取 id。',
  },
  name: {
    owner: 'SchemaRenderer 数据域/组件名通道',
    reason: 'Spinner.vue 不读取 schema.name。',
  },
  className: {
    owner: 'Spinner.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: 'spinner 根与外层 .vamis-node 同时消费 className，由外观通用 className 槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'Spinner.vue 不读取 schema.style。',
  },
  themeCss: {
    owner: '无运行时挂载：Spinner.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'SPINNER_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Spinner.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + SPINNER_EVENTS（click/mouseenter/mouseleave）',
    reason: 'Spinner.vue 无 runOnEvent；三宿主鼠标由外层 .vamis-node 派发并带 context.nativeEvent，无专有事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关；Spinner 自身显隐由 show/showOn 控制。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式；Spinner 自身显隐由 showOn 控制。',
  },
  mode: {
    owner: 'Amis deprecated mode（Spinner.tsx 标注已废弃，无作用）',
    reason: 'Spinner.vue / core utils/spinner.ts 均未读取 schema.mode。',
  },
  data: {
    owner: 'SchemaRenderer 数据域（Spinner.vue 用 useData() 读取父数据域）',
    reason: 'Spinner.vue 不读取 schema.data 覆盖对象。',
  },
}

export const SPINNER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'spinner',
  properties: SPINNER_PROPERTIES,
  styles: SPINNER_STYLES,
  events: SPINNER_EVENTS,
}
