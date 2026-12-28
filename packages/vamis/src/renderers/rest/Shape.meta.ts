import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { SHAPE_PROPERTIES } from '../display-chart-properties'
export { SHAPE_PROPERTIES }

export const SHAPE_EVENT = {
  click: 'click',
} as const

export type ShapeEventName = (typeof SHAPE_EVENT)[keyof typeof SHAPE_EVENT]

export const SHAPE_STYLES: readonly ComponentStyleContract[] = []

function shapeClickDataSchema() {
  return [
    {
      type: 'object',
      properties: {
        data: { type: 'object', title: 'Shape.event.data.data' },
        context: {
          type: 'object',
          title: 'Shape.event.data.context',
          properties: {
            nativeEvent: { type: 'object', title: 'Shape.event.data.nativeEvent' },
          },
        },
      },
    },
  ]
}

export const SHAPE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: SHAPE_EVENT.click,
    eventLabel: 'Shape.event.click',
    description: 'Shape.event.click.description',
    defaultShow: true,
    dataSchema: shapeClickDataSchema(),
  },
]

export interface ShapeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const SHAPE_NON_PROPERTY_FIELDS: Record<string, ShapeNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS shape（wrap:false）',
    reason: '节点 type 保持 shape。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Shape.vue 自身不读取 id。',
  },
  className: {
    owner: 'Shape.vue rootClass resolveClassName(schema.className)',
    reason: 'wrap:false 直接渲染根 div，className 由 Shape.vue 自身消费；由外观通用槽位编辑。',
  },
  style: {
    owner: 'Shape.vue rootStyle 合并固定宽高与 resolveInlineStyle(schema.style)',
    reason: 'wrap:false 根 div 直接消费 style；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Shape.vue 未调用 useCustomStyle',
    reason: 'SHAPE_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Shape.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + SHAPE_EVENTS（click 自派）',
    reason:
      'click 由 Shape.vue onClick 派发，payload 为当前数据域并带 context.nativeEvent；wrap:false 运行时无宿主外层包裹，故不声明宿主鼠标事件。',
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
    owner: '运行时未消费 schema.defaultValue：width/height/color 等由自身字段控制',
    reason: '不虚报默认值属性。',
  },
  shape: {
    owner: 'Amis seeds 声明 shape 为 shapeType 别名；Shape.vue 只读 schema.shapeType',
    reason: '运行时不读取 schema.shape，统一用 shapeType 编辑形状。',
  },
  'paths.*': {
    owner: 'paths 数组在 shapePaths custom 模式作为 SVG path 字符串数组消费',
    reason: '整体 JSON custom 编辑，不拆嵌套键。',
  },
}

export const SHAPE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'shape',
  properties: SHAPE_PROPERTIES,
  styles: SHAPE_STYLES,
  events: SHAPE_EVENTS,
}
