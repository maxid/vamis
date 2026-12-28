import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { CAROUSEL_PROPERTIES } from '../display-card-properties'
export { CAROUSEL_PROPERTIES }

export const CAROUSEL_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CarouselEventName = (typeof CAROUSEL_EVENT)[keyof typeof CAROUSEL_EVENT]

export const CAROUSEL_STYLES: readonly ComponentStyleContract[] = []

function carouselChangeSchema() {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Carousel.event.data.data',
          properties: {
            activeIndex: { type: 'number', title: 'Carousel.event.data.activeIndex' },
            prevIndex: { type: 'number', title: 'Carousel.event.data.prevIndex' },
          },
        },
      },
    },
  ]
}

export const CAROUSEL_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CAROUSEL_EVENT.change,
    eventLabel: 'Carousel.event.change',
    description: 'Carousel.event.change.description',
    defaultShow: true,
    dataSchema: carouselChangeSchema(),
  },
  ...createHostMouseEvents('Carousel'),
]

export const CAROUSEL_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'next',
    actionLabel: 'Carousel.action.next',
    description: 'Carousel.action.next.description',
  },
  {
    actionType: 'prev',
    actionLabel: 'Carousel.action.prev',
    description: 'Carousel.action.prev.description',
  },
  {
    actionType: 'goto-image',
    actionLabel: 'Carousel.action.goto-image',
    description: 'Carousel.action.goto-image.description',
  },
]

export interface CarouselNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CAROUSEL_NON_PROPERTY_FIELDS: Record<string, CarouselNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS carousel',
    reason: '节点 type 保持 carousel。',
  },
  id: {
    owner: 'SchemaRenderer nodeId / Carousel.vue scoped api.id',
    reason: '组件 id 用于 next/prev/goto-image 动作定位，由节点通用 id 承载。',
  },
  className: {
    owner: 'Carousel.vue rootClass resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '通用节点 class 由外观通用 className 槽位编辑（模板类名在运行时解析）。',
  },
  style: {
    owner: 'Carousel.vue rootStyle 合并 schema.style 与 width/height，同时 SchemaRenderer 外层 nodeStyle',
    reason: '通用内联样式由外观槽位编辑；width/height 属性优先合并进根尺寸。',
  },
  themeCss: {
    owner: '无运行时挂载：Carousel.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'CAROUSEL_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Carousel.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + CAROUSEL_EVENTS（change 自派 + 3 宿主鼠标）',
    reason: 'change 由 emitChange 在切换前 runOnEvent 派发（payload 含 activeIndex/prevIndex）；click/mouseenter/mouseleave 由外层 .vamis-node 派发。',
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
    owner: '运行时未消费 schema.defaultValue：carousel 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  'options[].*': {
    owner: 'Carousel.vue items/itemSchemaFor/optionRest 从 options 数组读取 image/html/item/itemSchema 等字段',
    reason: '轮播项作为顶层 options（array custom JSON）整体编辑；嵌套项字段不升为顶层属性。',
  },
  'itemSchema.*': {
    owner: 'Carousel.vue itemSchemaFor 读取 schema.itemSchema 作为每项渲染模板（SchemaNode）',
    reason: '模板作为顶层 itemSchema（schema custom 只读源码卡）整体维护。',
  },
  'icons.*': {
    owner: 'Carousel.vue 模板读取 schema.icons.prev / schema.icons.next 渲染自定义箭头 Schema',
    reason: '嵌套箭头 Schema 由顶层 icons（object custom JSON）承载。',
  },
  'multiple.count': {
    owner: 'Carousel.vue multipleCount 读取 schema.multiple.count（≥2 进入多图窗口模式）',
    reason: '多图配置由顶层 multiple（object custom JSON）承载，不拆分嵌套键。',
  },
}

export const CAROUSEL_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'carousel',
  properties: CAROUSEL_PROPERTIES,
  styles: CAROUSEL_STYLES,
  events: CAROUSEL_EVENTS,
  actions: CAROUSEL_ACTIONS,
}
