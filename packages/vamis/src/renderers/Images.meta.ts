import type { ComponentContract, ComponentEventContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { IMAGES_PROPERTIES } from './display-media-properties'
export { IMAGES_PROPERTIES }

export const IMAGES_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ImagesEventName = (typeof IMAGES_EVENT)[keyof typeof IMAGES_EVENT]

export const IMAGES_STYLES: readonly ComponentStyleContract[] = []

export const IMAGES_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Images')

export interface ImagesNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const IMAGES_NON_PROPERTY_FIELDS: Record<string, ImagesNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS images',
    reason: '节点 type 保持 images（static-images 属渲染器注册边界）。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Images.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'Images.vue 根不直接消费 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Images.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'IMAGES_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Images.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + IMAGES_EVENTS（click/mouseenter/mouseleave 宿主鼠标）',
    reason:
      'Images.vue 无 runOnEvent；三事件由外层 .vamis-node 的 SchemaRenderer 派发并带 context.nativeEvent（缩略图模式子 Image 自身的放大点击不改变该事件集合）。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  list: {
    owner: '运行时 imagesList 不读取 schema.list：仅 source 变量 / value / name / options',
    reason: '不虚报 list 别名；种子自述的 list 未接入运行时。',
  },
  currentIndex: {
    owner: 'Images.vue displayMode:full 使用组件内部 currentIndex ref',
    reason: '当前索引不是受控 schema 配置，不从初始值注入。',
  },
  showDimensions: {
    owner: 'Amis 类型声明中的可选字段，Images.vue 未读取',
    reason: '不虚报尺寸显示开关。',
  },
  enlargetWithImages: {
    owner: 'Amis 类型声明拼写项，Images.vue 未读取',
    reason: '放大图集开关由契约 enlargeWithGallary 承担。',
  },
  enlargeTitle: {
    owner: 'Images.vue / imagesGalleryItems 读取的是列表项 item.enlargeTitle，不是根级字段',
    reason: '根级 enlargeTitle 不生效；图集项内部标题由数据源提供。',
  },
  enlargeCaption: {
    owner: 'Images.vue / imagesGalleryItems 读取的是列表项 item.enlargeCaption，不是根级字段',
    reason: '根级 enlargeCaption 不生效；图集项内部描述由数据源提供。',
  },
  data: {
    owner: 'Images.vue useData 视图数据 / props.data',
    reason: '当前数据域由父级提供，不是作者配置的顶层属性。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：images 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  'options[].*': {
    owner: 'Images.vue imagesList 读取 options 数组（静态图片项支持字符串或 {image,src,title,description,...}）',
    reason: '选项项由顶层 options（array custom JSON）整体编辑，嵌套键不升为顶层属性。',
  },
  'fontStyle.*': {
    owner: 'Images.vue 读取 fontStyle 对象并透传子 Image 作为内联文字样式',
    reason: '字体样式对象由顶层 fontStyle（object custom JSON）整体维护。',
  },
  'toolbarActions[].*': {
    owner: 'Images.vue 将 toolbarActions 透传给子 Image / ImageGallery 工具栏',
    reason: '工具栏项由顶层 toolbarActions（array custom JSON）整体编辑。',
  },
  'sortType.*': {
    owner: 'Images.vue sortType 字符串（8 种固定排版与 even-R-C 表达式）影响排版与截断数量',
    reason: 'sortType 为标量字符串属性，无嵌套配置对象。',
  },
}

export const IMAGES_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'images',
  properties: IMAGES_PROPERTIES,
  styles: IMAGES_STYLES,
  events: IMAGES_EVENTS,
}
