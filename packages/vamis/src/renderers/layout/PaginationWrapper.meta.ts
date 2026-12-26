import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const PAGINATION_WRAPPER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type PaginationWrapperEventName = (typeof PAGINATION_WRAPPER_EVENT)[keyof typeof PAGINATION_WRAPPER_EVENT]

export interface PaginationWrapperNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const PAGINATION_WRAPPER_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'body',
    labelKey: 'PaginationWrapper.property.body',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'perPage',
    labelKey: 'PaginationWrapper.property.perPage',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'position',
    labelKey: 'PaginationWrapper.property.position',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'PaginationWrapper.property.position.option.top', value: 'top' },
      { labelKey: 'PaginationWrapper.property.position.option.bottom', value: 'bottom' },
      { labelKey: 'PaginationWrapper.property.position.option.none', value: 'none' },
    ],
  },
  {
    name: 'inputName',
    labelKey: 'PaginationWrapper.property.inputName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'outputName',
    labelKey: 'PaginationWrapper.property.outputName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'showPageInput',
    labelKey: 'PaginationWrapper.property.showPageInput',
    valueType: 'boolean',
    edit: 'auto',
  },
  {
    name: 'maxButtons',
    labelKey: 'PaginationWrapper.property.maxButtons',
    valueType: 'number',
    edit: 'auto',
  },
  {
    name: 'mode',
    labelKey: 'PaginationWrapper.property.mode',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'PaginationWrapper.property.mode.option.normal', value: 'normal' },
      { labelKey: 'PaginationWrapper.property.mode.option.simple', value: 'simple' },
    ],
  },
  {
    name: 'ellipsisPageGap',
    labelKey: 'PaginationWrapper.property.ellipsisPageGap',
    valueType: 'number',
    edit: 'auto',
  },
]

export const PAGINATION_WRAPPER_STYLES: readonly ComponentStyleContract[] = []

export const PAGINATION_WRAPPER_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('PaginationWrapper')

export const PAGINATION_WRAPPER_NON_PROPERTY_FIELDS: Record<string, PaginationWrapperNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical pagination-wrapper）', reason: '节点渲染类型标识由节点类型负责。' },
  id: { owner: 'SchemaRenderer nodeId（PaginationWrapper.vue 无 useCustomStyle）', reason: '节点 id 由通用节点管道维护；本组件不生成 themeCss 类名或 <style>。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: '顶层 className 落外层宿主 div.vamis-node；根 div[data-vamis-pagination-wrapper] 不绑定 schema.className。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle', reason: 'renderer-defs 未给 pagination-wrapper 设 styleToComponent，内联 style 由 SchemaRenderer 应用到外层宿主节点，通用外观 style.* 槽位编辑。' },
  themeCss: { owner: '无运行时挂载：PaginationWrapper.vue 未调用 useCustomStyle 或 <CustomStyle>', reason: 'PAGINATION_WRAPPER_STYLES 显式为 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：PaginationWrapper.vue 未注入 wrapperCustomStyle CSS，也未挂载 wrapperClass', reason: '不声明 selectors，原 wrapperCustomStyle 值随 Schema 透传深等保真。' },
  onEvent: { owner: '事件页 EventEditor + PAGINATION_WRAPPER_CONTRACT.events', reason: '分页容器自身无专有 dispatchEvent；监听与动作配置归事件页与宿主事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关并控制外层节点显隐。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  disabled: { owner: 'SchemaRenderer disabled 计算（PaginationWrapper.vue 仅声明 schema prop，不读 disabled）', reason: '组件不消费 disabled，且 pagination-wrapper 不在 DISABLED_PANEL_TYPES，不伪造顶层 disabled 开关。' },
}

export const PAGINATION_WRAPPER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'pagination-wrapper',
  properties: PAGINATION_WRAPPER_PROPERTIES,
  styles: PAGINATION_WRAPPER_STYLES,
  events: PAGINATION_WRAPPER_EVENTS,
}
