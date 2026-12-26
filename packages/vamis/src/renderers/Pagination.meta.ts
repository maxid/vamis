import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const PAGINATION_EVENT = {
  change: 'change',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type PaginationEventName = (typeof PAGINATION_EVENT)[keyof typeof PAGINATION_EVENT]

export interface PaginationNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const PAGINATION_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'mode',
    labelKey: 'Pagination.property.mode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Pagination.property.mode.option.normal', value: 'normal' },
      { labelKey: 'Pagination.property.mode.option.simple', value: 'simple' },
    ],
  },
  {
    name: 'size',
    labelKey: 'Pagination.property.size',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Pagination.property.size.option.sm', value: 'sm' },
      { labelKey: 'Pagination.property.size.option.md', value: 'md' },
    ],
  },
  {
    name: 'perPage',
    labelKey: 'Pagination.property.perPage',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'total',
    labelKey: 'Pagination.property.total',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'lastPage',
    labelKey: 'Pagination.property.lastPage',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'activePage',
    labelKey: 'Pagination.property.activePage',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'value',
    labelKey: 'Pagination.property.value',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'showPerPage',
    labelKey: 'Pagination.property.showPerPage',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'showPageInput',
    labelKey: 'Pagination.property.showPageInput',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'hasNext',
    labelKey: 'Pagination.property.hasNext',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'layout',
    labelKey: 'Pagination.property.layout',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'perPageAvailable',
    labelKey: 'Pagination.property.perPageAvailable',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'disabled',
    labelKey: 'Pagination.property.disabled',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'mobileUI',
    labelKey: 'Pagination.property.mobileUI',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'maxButtons',
    labelKey: 'Pagination.property.maxButtons',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'ellipsisPageGap',
    labelKey: 'Pagination.property.ellipsisPageGap',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'name',
    labelKey: 'Pagination.property.name',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'popOverContainerSelector',
    labelKey: 'Pagination.property.popOverContainerSelector',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'buttonType',
    labelKey: 'Pagination.property.buttonType',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Pagination.property.buttonType.option.icon', value: 'icon' },
      { labelKey: 'Pagination.property.buttonType.option.text', value: 'text' },
    ],
  },
]

export const PAGINATION_STYLES: readonly ComponentStyleContract[] = []

export const PAGINATION_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: PAGINATION_EVENT.change,
    eventLabel: 'Pagination.event.change',
    description: 'Pagination.event.change.description',
    defaultShow: true,
    dataSchema: [
      {
        type: 'object',
        properties: {
          data: {
            type: 'object',
            title: 'Pagination.event.data.data',
            properties: {
              page: { type: 'number', title: 'Pagination.event.data.page' },
              perPage: { type: 'number', title: 'Pagination.event.data.perPage' },
              dir: { type: 'string', title: 'Pagination.event.data.dir' },
            },
          },
        },
      },
    ],
  },
  ...createHostMouseEvents('Pagination'),
]

export const PAGINATION_NON_PROPERTY_FIELDS: Record<string, PaginationNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical pagination，静态 alias pager 索引同一契约）', reason: '节点 type 不改写；pager 只是 RENDERER_DEFS 静态别名而非独立 canonical。' },
  id: { owner: 'SchemaRenderer nodeId（Pagination.vue 无 useCustomStyle）', reason: '节点 id 由通用节点管道维护；本组件不注入 themeCss <style>。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: '顶层 className 由外层宿主 div.vamis-node 承载；内层 div[data-vamis-pagination] 不绑 schema.className。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: 'renderer-defs 的 pagination 未设 styleToComponent，内联 style 落外层宿主节点，通用外观 style.* 槽位编辑。' },
  themeCss: { owner: '无运行时挂载：Pagination.vue 未调用 useCustomStyle 或 <CustomStyle>', reason: 'PAGINATION_STYLES 显式为 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：Pagination.vue 未注入 wrapperCustomStyle CSS', reason: '不声明 selectors，原值随 Schema 透传保真。' },
  onEvent: { owner: '事件页 EventEditor + PAGINATION_CONTRACT.events', reason: 'change 由 runOnEvent 派发，宿主鼠标事件由 SchemaRenderer 派发；监听与动作归事件页。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  disabledOn: { owner: 'core expr isDisabled 的表达式状态通道（SchemaRenderer / Pagination.vue locked）', reason: 'disabledOn 是表达式状态字段，由核心状态表达式链消费，不与顶层 disabled 布尔开关混在一个文本控件里。' },
}

export const PAGINATION_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'pagination',
  properties: PAGINATION_PROPERTIES,
  styles: PAGINATION_STYLES,
  events: PAGINATION_EVENTS,
}
