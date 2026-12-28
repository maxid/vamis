import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const ALERT_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
  close: 'close',
} as const

export type AlertEventName = (typeof ALERT_EVENT)[keyof typeof ALERT_EVENT]

export const ALERT_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'level',
    labelKey: 'Alert.property.level',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Alert.property.level.option.info', value: 'info' },
      { labelKey: 'Alert.property.level.option.success', value: 'success' },
      { labelKey: 'Alert.property.level.option.warning', value: 'warning' },
      { labelKey: 'Alert.property.level.option.danger', value: 'danger' },
    ],
  },
  { name: 'body', labelKey: 'Alert.property.body', valueType: 'schema', edit: 'custom' },
  { name: 'title', labelKey: 'Alert.property.title', valueType: 'schema', edit: 'custom' },
  { name: 'msg', labelKey: 'Alert.property.msg', valueType: 'string', edit: 'auto' },
  { name: 'tpl', labelKey: 'Alert.property.tpl', valueType: 'string', edit: 'auto' },
  { name: 'showIcon', labelKey: 'Alert.property.showIcon', valueType: 'boolean', edit: 'auto' },
  { name: 'icon', labelKey: 'Alert.property.icon', valueType: 'string', edit: 'auto' },
  { name: 'iconClassName', labelKey: 'Alert.property.iconClassName', valueType: 'string', edit: 'auto' },
  { name: 'showCloseButton', labelKey: 'Alert.property.showCloseButton', valueType: 'boolean', edit: 'auto' },
  {
    name: 'closeButtonClassName',
    labelKey: 'Alert.property.closeButtonClassName',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'actions', labelKey: 'Alert.property.actions', valueType: 'array', edit: 'custom' },
  { name: 'data', labelKey: 'Alert.property.data', valueType: 'object', edit: 'custom' },
]

export const ALERT_STYLES: readonly ComponentStyleContract[] = []

export const ALERT_EVENTS: readonly ComponentEventContract[] = [
  ...createHostMouseEvents('Alert'),
  {
    eventName: ALERT_EVENT.close,
    eventLabel: 'Alert.event.close',
    description: 'Alert.event.close.description',
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: { type: 'object', title: 'Alert.event.data.data' },
        },
      },
    ],
  },
]

export interface AlertNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const ALERT_NON_PROPERTY_FIELDS: Record<string, AlertNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS alert',
    reason: '节点 type 保持 alert。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Alert.vue 自身不读取 id。',
  },
  name: {
    owner: 'SchemaRenderer 数据域/组件名通道',
    reason: 'Alert.vue 不读取 schema.name。',
  },
  className: {
    owner: 'Alert.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '根 Alert 与外层 .vamis-node 同时挂 className，由外观通用 className 槽位编辑，不建重复属性。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'Alert.vue 不读取 schema.style，通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Alert.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'ALERT_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Alert.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + ALERT_EVENTS（click/mouseenter/mouseleave/close）',
    reason: '宿主三鼠标由外层 .vamis-node 派发；close 由 Alert.vue rendererApi.dispatch 派发当前数据域，无 nativeEvent。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  onClose: {
    owner: 'ALERT_EVENTS.close（Amis 回调式 onClose 在 Vamis 统一为 close 事件）',
    reason: 'Alert.vue 不读取 schema.onClose 回调。',
  },
}

export const ALERT_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'alert',
  properties: ALERT_PROPERTIES,
  styles: ALERT_STYLES,
  events: ALERT_EVENTS,
}
