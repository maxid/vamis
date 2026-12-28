import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents, valueEventDataSchema } from './host-mouse-events'
import { SEARCH_BOX_PROPERTY_SPECS, createDisplayProperties } from './text-display-properties'

export const SEARCH_BOX_EVENT = {
  search: 'search',
  change: 'change',
  focus: 'focus',
  blur: 'blur',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type SearchBoxEventName = (typeof SEARCH_BOX_EVENT)[keyof typeof SEARCH_BOX_EVENT]

export const SEARCH_BOX_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'SearchBox',
  SEARCH_BOX_PROPERTY_SPECS,
)

export const SEARCH_BOX_STYLES: readonly ComponentStyleContract[] = []

export const SEARCH_BOX_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: SEARCH_BOX_EVENT.search,
    eventLabel: 'SearchBox.event.search',
    description: 'SearchBox.event.search.description',
    defaultShow: true,
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'SearchBox.event.data.data',
            description: 'SearchBox.event.data.searchDescription',
          },
        },
      },
    ],
  },
  {
    eventName: SEARCH_BOX_EVENT.change,
    eventLabel: 'SearchBox.event.change',
    description: 'SearchBox.event.change.description',
    dataSchema: valueEventDataSchema('SearchBox', true),
  },
  {
    eventName: SEARCH_BOX_EVENT.focus,
    eventLabel: 'SearchBox.event.focus',
    description: 'SearchBox.event.focus.description',
    dataSchema: valueEventDataSchema('SearchBox', true),
  },
  {
    eventName: SEARCH_BOX_EVENT.blur,
    eventLabel: 'SearchBox.event.blur',
    description: 'SearchBox.event.blur.description',
    dataSchema: valueEventDataSchema('SearchBox', true),
  },
  ...createHostMouseEvents('SearchBox'),
]

export interface SearchBoxNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const SEARCH_BOX_NON_PROPERTY_FIELDS: Record<string, SearchBoxNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS search-box',
    reason: '节点 type 保持 search-box。',
  },
  id: {
    owner: 'SearchBox.vue componentApi.id / scoped.register（schema.id）',
    reason: '组件 ID 是操作目标定位标识（clear / setValue 动作），由节点通用 id 承载，不作为业务属性。',
  },
  className: {
    owner: 'SearchBox.vue rootClass 与 SchemaRenderer 外层 nodeClass',
    reason: 'history 开启时外层历史容器消费 schema.className，普通模式 rootClass 也消费；由外观通用 className 槽位编辑。',
  },
  style: {
    owner: 'SearchBox.vue rootStyle 与 SchemaRenderer 外层 nodeStyle',
    reason: '通用内联 style 由外观通用槽位编辑，未调用 useCustomStyle。',
  },
  themeCss: {
    owner: '无运行时挂载：SearchBox.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'SEARCH_BOX_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：SearchBox.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + SEARCH_BOX_EVENTS（search/change/focus/blur + 3 宿主鼠标）',
    reason: 'SearchBox.vue 通过 runOnEvent 真实派发 search/change/focus/blur；外层 .vamis-node 另派宿主鼠标事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  disabled: {
    owner: '属性页公共状态组 stateGroup（DISABLED_PANEL_TYPES 含 search-box）+ SearchBox.vue props.disabled/schema.disabled',
    reason: '公共状态组提供禁用开关，运行时 props.disabled 与 schema.disabled 共同决定禁用；不重复建契约属性。',
  },
  loadingConfig: {
    owner: '运行时未消费：SearchBox.vue 不读取 schema.loadingConfig',
    reason: 'Vamis 搜索按钮加载态直接由 loading/loadingOn 驱动 Spinner，不接 loadingConfig 对象。',
  },
  historyKey: {
    owner: 'history.key（历史配置对象内部字段）',
    reason: 'localStorage 键嵌套在 history 中，由 history 属性整体 custom 编辑。',
  },
  historyLimit: {
    owner: 'history.limit（历史配置对象内部字段）',
    reason: '历史条数上限嵌套在 history 中，不建顶层重复字段。',
  },
  historyDropdownClassName: {
    owner: 'history.dropdownClassName（历史配置对象内部字段）',
    reason: '下拉类名嵌套在 history 中，不建顶层重复字段。',
  },
}

export const SEARCH_BOX_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'search-box',
  properties: SEARCH_BOX_PROPERTIES,
  styles: SEARCH_BOX_STYLES,
  events: SEARCH_BOX_EVENTS,
}
