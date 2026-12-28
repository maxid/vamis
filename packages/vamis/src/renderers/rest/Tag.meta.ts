import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { TAG_PROPERTIES } from '../display-badge-properties'
export { TAG_PROPERTIES }

export const TAG_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
  close: 'close',
} as const

export type TagEventName = (typeof TAG_EVENT)[keyof typeof TAG_EVENT]

export const TAG_STYLES: readonly ComponentStyleContract[] = []

function tagEventDataSchema(): readonly Record<string, unknown>[] {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Tag.event.data.data',
          properties: {
            label: { title: 'Tag.event.data.label' },
          },
        },
        context: {
          type: 'object',
          title: 'Tag.event.data.context',
          properties: {
            nativeEvent: { type: 'object', title: 'Tag.event.data.nativeEvent' },
          },
        },
      },
    },
  ]
}

const HOST_TAG_EVENTS = createHostMouseEvents('Tag').map((event) => ({
  ...event,
  dataSchema: tagEventDataSchema(),
}))

export const TAG_EVENTS: readonly ComponentEventContract[] = [
  ...HOST_TAG_EVENTS,
  {
    eventName: TAG_EVENT.close,
    eventLabel: 'Tag.event.close',
    description: 'Tag.event.close.description',
    dataSchema: tagEventDataSchema(),
  },
]

export interface TagNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TAG_NON_PROPERTY_FIELDS: Record<string, TagNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS tag',
    reason: '节点 type 保持 tag。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Tag.vue 自身不读取 id。',
  },
  className: {
    owner: 'Tag.vue className resolveClassName(schema.className) 与 SchemaRenderer 外层 nodeClass',
    reason: '标签根 span 与外层 .vamis-node 同时挂 className；由外观通用槽位编辑，不建重复属性。',
  },
  style: {
    owner: 'Tag.vue tagStyle 合并 schema.style 与 SchemaRenderer 外层 nodeStyle',
    reason: '内联样式同时落标签根 span 和外层节点；由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Tag.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'TAG_STYLES 显式 []，不伪造 themeCss 区域；状态色由 color/displayMode 与主题 token 类消费。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Tag.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + TAG_EVENTS（click/mouseenter/mouseleave/close）',
    reason: 'Tag.vue emitTagEvent 经 runOnEvent 自行派发 click/mouseenter/mouseleave/close；SchemaRenderer 的 SELF_CLICK_TYPES/SELF_POINTER_TYPES 含 tag，外层不再重复派发宿主鼠标事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  tags: {
    owner: '运行时未消费 schema.tags：Tag.vue 只渲染单个 label/value',
    reason: '多标签数组不是 Vamis Tag 渲染器能力，不虚报属性。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：Tag.vue 只读 value/name/label',
    reason: '不把默认值属性混入标签取值链。',
  },
}

export const TAG_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'tag',
  properties: TAG_PROPERTIES,
  styles: TAG_STYLES,
  events: TAG_EVENTS,
}
