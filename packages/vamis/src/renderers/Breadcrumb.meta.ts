import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const BREADCRUMB_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type BreadcrumbEventName = (typeof BREADCRUMB_EVENT)[keyof typeof BREADCRUMB_EVENT]

export interface BreadcrumbNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const BREADCRUMB_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'items', labelKey: 'Breadcrumb.property.items', valueType: 'array', edit: 'custom' },
  { name: 'links', labelKey: 'Breadcrumb.property.links', valueType: 'array', edit: 'custom' },
  { name: 'options', labelKey: 'Breadcrumb.property.options', valueType: 'array', edit: 'custom' },
  {
    name: 'source',
    labelKey: 'Breadcrumb.property.source',
    valueType: 'schema',
    edit: 'custom',
  },
  { name: 'separator', labelKey: 'Breadcrumb.property.separator', valueType: 'string', edit: 'auto' },
  { name: 'labelMaxLength', labelKey: 'Breadcrumb.property.labelMaxLength', valueType: 'number', edit: 'auto' },
  {
    name: 'tooltipPosition',
    labelKey: 'Breadcrumb.property.tooltipPosition',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Breadcrumb.property.tooltipPosition.option.top', value: 'top' },
      { labelKey: 'Breadcrumb.property.tooltipPosition.option.bottom', value: 'bottom' },
      { labelKey: 'Breadcrumb.property.tooltipPosition.option.left', value: 'left' },
      { labelKey: 'Breadcrumb.property.tooltipPosition.option.right', value: 'right' },
    ],
  },
  { name: 'itemClassName', labelKey: 'Breadcrumb.property.itemClassName', valueType: 'string', edit: 'auto' },
  { name: 'separatorClassName', labelKey: 'Breadcrumb.property.separatorClassName', valueType: 'string', edit: 'auto' },
  { name: 'dropdownClassName', labelKey: 'Breadcrumb.property.dropdownClassName', valueType: 'string', edit: 'auto' },
  { name: 'dropdownItemClassName', labelKey: 'Breadcrumb.property.dropdownItemClassName', valueType: 'string', edit: 'auto' },
  { name: 'popOverContainerSelector', labelKey: 'Breadcrumb.property.popOverContainerSelector', valueType: 'string', edit: 'auto' },
]

export const BREADCRUMB_STYLES = [] as const

export const BREADCRUMB_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Breadcrumb')

export const BREADCRUMB_NON_PROPERTY_FIELDS: Record<string, BreadcrumbNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS', reason: '节点 type 保持 breadcrumb。' },
  id: { owner: 'SchemaRenderer 外层 .vamis-node nodeId', reason: 'Breadcrumb 未挂 useCustomStyle，id 由外层宿主节点承载。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: 'Breadcrumb.vue 内层根 div.vamis-breadcrumb 未绑 schema.className，顶层类名落外层宿主节点；itemClassName 等专有类名已单列。' },
  style: { owner: 'styleToComponent:true → Breadcrumb.vue 内层根 div.vamis-breadcrumb（rootStyle / schema.style）', reason: 'renderer-defs 为 breadcrumb 设置 styleToComponent:true，SchemaRenderer 外层 nodeStyle 不再叠加 style，内联样式落内层根节点，外观 style.* 路径写回同一 schema.style。' },
  themeCss: { owner: '无运行时挂载：Breadcrumb.vue 未调用 useCustomStyle 或 CustomStyle', reason: 'BREADCRUMB_STYLES 显式为 []，不伪造 themeCss 区域。' },
  wrapperCustomStyle: { owner: '无运行时挂载：Breadcrumb.vue 未注入 wrapperCustomStyle CSS', reason: '不声明 selectors，原值透传保真。' },
  onEvent: { owner: '事件页 EventEditor + BREADCRUMB_CONTRACT.events', reason: 'Breadcrumb 无专有 runOnEvent/dispatch，外层 .vamis-node 派发 click/mouseenter/mouseleave；箭头点击 @click.stop 不触发宿主 click。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  mouseEnterDelay: { owner: 'Breadcrumb.vue tipConfig 固定 mouseEnterDelay:300（非 schema 字段）', reason: 'SFC 写死截断提示延迟 300ms，schema.mouseEnterDelay 不被读取，不伪造顶层属性。' },
  mouseLeaveDelay: { owner: 'Breadcrumb.vue tipConfig 固定 mouseLeaveDelay:300（非 schema 字段）', reason: 'SFC 写死截断提示离开延迟 300ms，不声明未消费顶层字段。' },
}

export const BREADCRUMB_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'breadcrumb',
  properties: BREADCRUMB_PROPERTIES,
  styles: BREADCRUMB_STYLES,
  events: BREADCRUMB_EVENTS,
}
