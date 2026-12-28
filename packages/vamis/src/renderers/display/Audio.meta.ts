import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const AUDIO_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type AudioEventName = (typeof AUDIO_EVENT)[keyof typeof AUDIO_EVENT]

export const AUDIO_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'src', labelKey: 'Audio.property.src', valueType: 'string', edit: 'custom' },
  { name: 'autoPlay', labelKey: 'Audio.property.autoPlay', valueType: 'boolean', edit: 'auto' },
  { name: 'loop', labelKey: 'Audio.property.loop', valueType: 'boolean', edit: 'auto' },
  {
    name: 'inline',
    labelKey: 'Audio.property.inline',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
  { name: 'rates', labelKey: 'Audio.property.rates', valueType: 'array', edit: 'custom' },
  { name: 'controls', labelKey: 'Audio.property.controls', valueType: 'array', edit: 'custom' },
  {
    name: 'progressInterval',
    labelKey: 'Audio.property.progressInterval',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 1000,
    editorPrecision: 0,
  },
]

export const AUDIO_STYLES: readonly ComponentStyleContract[] = []

export const AUDIO_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Audio')

export interface AudioNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const AUDIO_NON_PROPERTY_FIELDS: Record<string, AudioNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS audio',
    reason: '节点 type 保持 audio。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Audio.vue 自身不读取 id。',
  },
  className: {
    owner: 'Audio.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑（模板类名在运行时解析）。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: '通用内联样式由外观槽位编辑，Audio.vue 自身不读取 schema.style。',
  },
  themeCss: {
    owner: '无运行时挂载：Audio.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'AUDIO_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Audio.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + AUDIO_EVENTS（click/mouseenter/mouseleave 宿主鼠标）',
    reason:
      'Audio.vue 无 runOnEvent 与专有播放事件；三事件由外层 .vamis-node 的 SchemaRenderer 派发并带 context.nativeEvent。',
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
    owner: '运行时未消费 schema.defaultValue：audio 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  data: {
    owner: 'Audio.vue props.data 当前数据域（src 模板解析来源）',
    reason: '当前数据域由父级提供，不是作者配置的顶层属性。',
  },
  muted: {
    owner: 'Audio.vue 内部 muted ref，不是 schema 属性',
    reason: '静音仅由控制条交互切换；运行时未读取 schema.muted。',
  },
  playbackRate: {
    owner: 'Audio.vue 内部 rate ref（默认 1），不是 schema 属性',
    reason: 'Amis defaultProps 的 playbackRate 未在 Audio.vue 消费；倍速由控制条选择。',
  },
  volume: {
    owner: 'Audio.vue 内部 volume ref（默认 0.8），不是 schema 属性',
    reason: '音量仅由控制条交互调整。',
  },
  currentTime: {
    owner: 'Audio.vue 内部 played ref（0–1 比例），不是 schema 属性',
    reason: '播放进度由 audio 元素驱动。',
  },
  duration: {
    owner: 'Audio.vue 内部 durationSeconds ref，不是 schema 属性',
    reason: '时长来自 media 元数据。',
  },
  playing: {
    owner: 'Audio.vue 内部 playing ref，不是 schema 属性',
    reason: '播放状态由播放按钮与 audio 事件维护。',
  },
  'rates[].*': {
    owner: 'Audio.vue rates 为数字数组，整体由顶层 rates（array custom JSON）编辑',
    reason: '数组数字项不拆为独立属性。',
  },
  'controls[].*': {
    owner: 'Audio.vue controls 为枚举字符串数组（rates/play/time/process/volume），整体由顶层 controls（array custom JSON）编辑',
    reason: '数组项不拆为独立属性。',
  },
}

export const AUDIO_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'audio',
  properties: AUDIO_PROPERTIES,
  styles: AUDIO_STYLES,
  events: AUDIO_EVENTS,
}
