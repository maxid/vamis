import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { IMAGE_PROPERTIES } from './display-media-properties'
export { IMAGE_PROPERTIES }

export const IMAGE_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ImageEventName = (typeof IMAGE_EVENT)[keyof typeof IMAGE_EVENT]

export const IMAGE_STYLES: readonly ComponentStyleContract[] = []

export const IMAGE_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Image')

export const IMAGE_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'preview',
    actionLabel: 'Image.action.preview',
    description: 'Image.action.preview.description',
  },
  {
    actionType: 'zoom',
    actionLabel: 'Image.action.zoom',
    description: 'Image.action.zoom.description',
  },
]

export interface ImageNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const IMAGE_NON_PROPERTY_FIELDS: Record<string, ImageNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS image',
    reason: '节点 type 保持 image（静态表单别名 static-image 属渲染器注册边界）。',
  },
  id: {
    owner: 'Image.vue scoped API（仅 schema.id 存在时注册 doAction）',
    reason: '节点 id 是 preview/zoom 专有动作按 componentId 定位的前提。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: '通用内联样式由外观槽位编辑；Image.vue 根不直接消费 schema.style。',
  },
  themeCss: {
    owner: '无运行时挂载：Image.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'IMAGE_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Image.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + IMAGE_EVENTS（click/mouseenter/mouseleave）与 IMAGE_ACTIONS（preview/zoom）',
    reason:
      'click 由 Image.vue onClick 自行 runOnEvent（SELF_CLICK_TYPES 阻止宿主再派，payload 为数据域 + context.nativeEvent）；mouseenter/mouseleave 由外层 .vamis-node 派发。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  sortType: {
    owner: 'Images.vue itemSchema 向子 Image 注入 sortType（图集排版时隐藏标题/描述信息）',
    reason: 'Image 自身不以外层 sortType 配置展示排版；排版由 Images.sortType 属性负责。',
  },
  imageControlClassName: {
    owner: 'Amis themeable 内部类名入参，Vamis Image.vue 读取 schema.imageControlClassName',
    reason: '对齐 Amis 主题内部插槽，不是作者可见文档属性，不扩张到编辑器契约。',
  },
  imageContentClassName: {
    owner: 'Amis themeable 内部类名入参，Vamis Image.vue 读取 schema.imageContentClassName',
    reason: '对齐 Amis 主题内部插槽，由主题系统而非面板属性维护。',
  },
  titleControlClassName: {
    owner: 'Amis themeable 内部类名入参，Vamis Image.vue 读取 schema.titleControlClassName',
    reason: '对齐 Amis 主题内部插槽，由主题系统而非面板属性维护。',
  },
  desControlClassName: {
    owner: 'Amis themeable 内部类名入参，Vamis Image.vue 读取 schema.desControlClassName',
    reason: '对齐 Amis 主题内部插槽，由主题系统而非面板属性维护。',
  },
  iconControlClassName: {
    owner: 'Amis themeable 内部类名入参，Vamis Image.vue 读取 schema.iconControlClassName',
    reason: '对齐 Amis 主题内部插槽，由主题系统而非面板属性维护。',
  },
  data: {
    owner: 'Image.vue data computed 取 props.data / useData 视图数据',
    reason: '当前数据域由父级/表单提供，不是作者配置的顶层属性。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：image 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  'toolbarActions[].*': {
    owner: 'Image.vue 经 imageToolbarActions 读取 toolbarActions 数组项 key/label/icon/iconClassName/disabled',
    reason: '工具栏项由顶层 toolbarActions（array custom JSON）整体编辑，嵌套键不升为顶层属性。',
  },
  'fontStyle.*': {
    owner: 'Image.vue 读取 fontStyle 对象作为内联文字样式',
    reason: '字体样式对象由顶层 fontStyle（object custom JSON）整体维护。',
  },
  'clickAction.*': {
    owner: 'Image.vue onClick 经 runAction 执行完整 clickAction 动作对象',
    reason: '动作配置由顶层 clickAction（只读源码卡）承载，不拆散动作字段。',
  },
}

export const IMAGE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'image',
  properties: IMAGE_PROPERTIES,
  styles: IMAGE_STYLES,
  events: IMAGE_EVENTS,
  actions: IMAGE_ACTIONS,
}
