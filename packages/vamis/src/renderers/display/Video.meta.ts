import type { ComponentContract, ComponentEventContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { VIDEO_PROPERTIES } from '../display-media-properties'
export { VIDEO_PROPERTIES }

export const VIDEO_EVENT = {
  play: 'play',
  pause: 'pause',
  ended: 'ended',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type VideoEventName = (typeof VIDEO_EVENT)[keyof typeof VIDEO_EVENT]

export const VIDEO_STYLES: readonly ComponentStyleContract[] = []

const VIDEO_MEDIA_FIELDS = {
  currentTime: { type: 'number', title: 'Video.event.data.currentTime' },
  duration: { type: 'number', title: 'Video.event.data.duration' },
  src: { type: 'string', title: 'Video.event.data.src' },
}

function videoEventSchema(properties: Record<string, unknown>) {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Video.event.data.data',
          properties,
        },
      },
    },
  ]
}

export const VIDEO_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: VIDEO_EVENT.play,
    eventLabel: 'Video.event.play',
    description: 'Video.event.play.description',
    defaultShow: true,
    dataSchema: videoEventSchema(VIDEO_MEDIA_FIELDS),
  },
  {
    eventName: VIDEO_EVENT.pause,
    eventLabel: 'Video.event.pause',
    description: 'Video.event.pause.description',
    dataSchema: videoEventSchema(VIDEO_MEDIA_FIELDS),
  },
  {
    eventName: VIDEO_EVENT.ended,
    eventLabel: 'Video.event.ended',
    description: 'Video.event.ended.description',
    dataSchema: videoEventSchema({
      duration: { type: 'number', title: 'Video.event.data.duration' },
    }),
  },
  ...createHostMouseEvents('Video'),
]

export interface VideoNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const VIDEO_NON_PROPERTY_FIELDS: Record<string, VideoNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS video',
    reason: '节点 type 保持 video。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Video.vue 自身不读取 id。',
  },
  className: {
    owner: 'Video.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑（模板类名在运行时解析）。',
  },
  style: {
    owner: 'Video.vue rootStyle resolveInlineStyle(schema.style) 与 SchemaRenderer 外层 nodeStyle',
    reason: '通用内联样式由外观槽位编辑；不建顶层字符串属性。',
  },
  themeCss: {
    owner: '无运行时挂载：Video.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'VIDEO_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Video.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + VIDEO_EVENTS（play/pause/ended 自派 + click/mouseenter/mouseleave 宿主鼠标）',
    reason:
      'play/pause/ended 由 Video.vue 原生 video 事件回调 emit → runOnEvent（payload 为数据域 + currentTime/duration/src，无可 prevented 阻断的副作用）；宿主三鼠标事件由外层 .vamis-node 派发并带 context.nativeEvent。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  controls: {
    owner: 'Design 文档旧字段，Video.vue 自定义控制条始终渲染，不读取 schema.controls',
    reason: '不虚报原生 controls 开关。',
  },
  volume: {
    owner: 'Video.vue 内部 volume ref，不是 schema 属性',
    reason: '音量仅由控制条交互调整。',
  },
  currentTime: {
    owner: 'Video.vue 内部 currentTime ref，不是 schema 属性',
    reason: '播放进度由 video 元素驱动。',
  },
  duration: {
    owner: 'Video.vue 内部 duration ref，不是 schema 属性',
    reason: '时长来自 loadedmetadata。',
  },
  error: {
    owner: 'Video.vue 内部 error ref（loadFailed 提示），不是 schema 属性',
    reason: '错误提示由运行时状态决定。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：video 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  data: {
    owner: 'Video.vue props.data 当前数据域（模板解析与事件 payload 合并来源）',
    reason: '当前数据域由父级提供，不是作者配置的顶层属性。',
  },
  'frames.*': {
    owner: 'Video.vue frames 键为时间文本、值为帧图片地址，整体由顶层 frames（object custom JSON）编辑',
    reason: '嵌套帧项不升为顶层属性。',
  },
  'minPosterDimension.*': {
    owner: 'Video.vue minPosterDimension 读取 width/height 用于封面尺寸过小提示，整体由顶层 object custom JSON 编辑',
    reason: '嵌套尺寸键不升为顶层属性。',
  },
  'rates[].*': {
    owner: 'Video.vue rates 为数字数组，渲染倍速下拉，整体由顶层 rates（array custom JSON）编辑',
    reason: '数组数字项不拆为独立属性。',
  },
}

export const VIDEO_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'video',
  properties: VIDEO_PROPERTIES,
  styles: VIDEO_STYLES,
  events: VIDEO_EVENTS,
}
