import type { ComponentContract, ComponentEventContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { LOG_PROPERTIES } from '../display-media-properties'
export { LOG_PROPERTIES }

export const LOG_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type LogEventName = (typeof LOG_EVENT)[keyof typeof LOG_EVENT]

export const LOG_STYLES: readonly ComponentStyleContract[] = []

export const LOG_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Log')

export interface LogNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const LOG_NON_PROPERTY_FIELDS: Record<string, LogNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS log',
    reason: '节点 type 保持 log。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Log.vue 自身不读取 id。',
  },
  className: {
    owner: 'Log.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑（模板类名在运行时解析）。',
  },
  style: {
    owner: 'Log.vue rootStyle 直接透传 schema.style，同时 SchemaRenderer 外层 nodeStyle',
    reason: '通用内联样式由外观槽位编辑，不建顶层字符串属性。',
  },
  themeCss: {
    owner: '无运行时挂载：Log.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'LOG_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Log.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + LOG_EVENTS（click/mouseenter/mouseleave 宿主鼠标）',
    reason:
      'Log.vue 无 runOnEvent 与专有事件；三事件由外层 .vamis-node 的 SchemaRenderer 派发并带 context.nativeEvent。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  interval: {
    owner: 'Amis/Vamis Log 无独立 interval 属性：Log.vue loadLogs 仅按 source 拉取一次流式响应',
    reason:
      '实时日志轮询由 Service 的 interval + concatDataFields 拼接日志到数据域，再把 source 设为变量表达式实现；不虚报 Log.interval。',
  },
  'source.interval': {
    owner: 'source 为 API 对象时 normalizeApi 可携带字段，但 Log.vue 不调度轮询',
    reason: 'source.interval 不产生定时器；轮询请使用 Service 组件（与 Amis 文档一致）。',
  },
  api: {
    owner: '运行时未读取 schema.api：日志来源统一走 source',
    reason: '不虚报 api 别名。',
  },
  value: {
    owner: '运行时未读取 schema.value：Log.vue 仅从 schema.source / 数据域解析日志',
    reason: '设计文档旧字段未在运行时消费；不虚报 value 属性。',
  },
  data: {
    owner: 'Log.vue props.data 当前数据域（source 变量解析与日志内容引用）',
    reason: '当前数据域由父级提供，不是作者配置的顶层属性。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：log 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  refresh: {
    owner: 'Log.vue 内部 refresh ref（操作栏停止/重新开始切换），不是 schema 属性',
    reason: '轮询/流式开关由操作栏或 source 变化控制。',
  },
  'operation[].*': {
    owner: 'Log.vue operation 数组逐项 in operations 判断 stop/restart/showLineNumber/clear/filter',
    reason: '操作项由顶层 operation（array custom JSON）整体编辑；未知值静默忽略。',
  },
}

export const LOG_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'log',
  properties: LOG_PROPERTIES,
  styles: LOG_STYLES,
  events: LOG_EVENTS,
}
