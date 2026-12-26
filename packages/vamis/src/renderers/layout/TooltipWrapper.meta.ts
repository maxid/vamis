import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const TOOLTIP_WRAPPER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type TooltipWrapperEventName = (typeof TOOLTIP_WRAPPER_EVENT)[keyof typeof TOOLTIP_WRAPPER_EVENT]

export interface TooltipWrapperNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TOOLTIP_WRAPPER_PROPERTIES: readonly ComponentPropertyContract[] = [
  { name: 'body', labelKey: 'TooltipWrapper.property.body', valueType: 'schema', edit: 'custom' },
  { name: 'content', labelKey: 'TooltipWrapper.property.content', valueType: 'schema', edit: 'custom' },
  { name: 'tooltip', labelKey: 'TooltipWrapper.property.tooltip', valueType: 'schema', edit: 'custom' },
  { name: 'title', labelKey: 'TooltipWrapper.property.title', valueType: 'schema', edit: 'custom' },
  {
    name: 'placement',
    labelKey: 'TooltipWrapper.property.placement',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'TooltipWrapper.property.placement.option.top', value: 'top' },
      { labelKey: 'TooltipWrapper.property.placement.option.bottom', value: 'bottom' },
      { labelKey: 'TooltipWrapper.property.placement.option.left', value: 'left' },
      { labelKey: 'TooltipWrapper.property.placement.option.right', value: 'right' },
    ],
  },
  { name: 'trigger', labelKey: 'TooltipWrapper.property.trigger', valueType: 'schema', edit: 'custom' },
  { name: 'inline', labelKey: 'TooltipWrapper.property.inline', valueType: 'boolean', edit: 'auto' },
  { name: 'wrapperComponent', labelKey: 'TooltipWrapper.property.wrapperComponent', valueType: 'string', edit: 'auto' },
  {
    name: 'tooltipTheme',
    labelKey: 'TooltipWrapper.property.tooltipTheme',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'TooltipWrapper.property.tooltipTheme.option.light', value: 'light' },
      { labelKey: 'TooltipWrapper.property.tooltipTheme.option.dark', value: 'dark' },
    ],
  },
  { name: 'tooltipStyle', labelKey: 'TooltipWrapper.property.tooltipStyle', valueType: 'object', edit: 'custom' },
  { name: 'offset', labelKey: 'TooltipWrapper.property.offset', valueType: 'array', edit: 'custom' },
  { name: 'showArrow', labelKey: 'TooltipWrapper.property.showArrow', valueType: 'boolean', edit: 'auto' },
  { name: 'mouseEnterDelay', labelKey: 'TooltipWrapper.property.mouseEnterDelay', valueType: 'number', edit: 'auto' },
  { name: 'mouseLeaveDelay', labelKey: 'TooltipWrapper.property.mouseLeaveDelay', valueType: 'number', edit: 'auto' },
  { name: 'enterable', labelKey: 'TooltipWrapper.property.enterable', valueType: 'boolean', edit: 'auto' },
  { name: 'rootClose', labelKey: 'TooltipWrapper.property.rootClose', valueType: 'boolean', edit: 'auto' },
  { name: 'disabled', labelKey: 'TooltipWrapper.property.disabled', valueType: 'boolean', edit: 'auto' },
  { name: 'popOverContainerSelector', labelKey: 'TooltipWrapper.property.popOverContainerSelector', valueType: 'string', edit: 'auto' },
  { name: 'tooltipClassName', labelKey: 'TooltipWrapper.property.tooltipClassName', valueType: 'string', edit: 'auto' },
  { name: 'tooltipArrowClassName', labelKey: 'TooltipWrapper.property.tooltipArrowClassName', valueType: 'string', edit: 'auto' },
  { name: 'tooltipBodyClassName', labelKey: 'TooltipWrapper.property.tooltipBodyClassName', valueType: 'string', edit: 'auto' },
]

export const TOOLTIP_WRAPPER_STYLES = [] as const

export const TOOLTIP_WRAPPER_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('TooltipWrapper')

export const TOOLTIP_WRAPPER_NON_PROPERTY_FIELDS: Record<string, TooltipWrapperNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（tooltip-wrapper，静态 alias tooltip）', reason: 'alias tooltip 索引同一属性契约，但事件保持 generic 回退不误继承专有场景。' },
  id: { owner: 'SchemaRenderer 外层 .vamis-node nodeId', reason: 'Vamis TooltipWrapper 无 useCustomStyle 样式 id 后缀。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位', reason: '内层包裹标签未绑 schema.className，且 tooltipLayerSchema 刻意剥离宿主 className 不传浮层。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle + 外观通用 style.* 槽位', reason: '宿主 style 落外层 .vamis-node；浮层内联样式走契约属性 tooltipStyle。' },
  themeCss: { owner: '未挂载（Amis TooltipWrapper 有 baseControlClassName/tooltipControlClassName CustomStyle，Vamis TooltipWrapper.vue 未调用 useCustomStyle）', reason: '契约 styles 显式 []，不伪造 Amis 侧主题区域；tooltipStyle/tooltipClassName 等直接样式类属性已入 properties。' },
  wrapperCustomStyle: { owner: '无运行时挂载（Vamis TooltipWrapper.vue 未注入 wrapperCustomStyle）', reason: '不声明 selectors，原值随 Schema 透传保真。' },
  onEvent: { owner: '事件页 EventEditor + TOOLTIP_WRAPPER_CONTRACT.events（3 个宿主鼠标事件）', reason: 'SFC 只处理本地浮层显隐不 runOnEvent/dispatch 专有事件；外层 .vamis-node 派发宿主 click/mouseenter/mouseleave。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
}

export const TOOLTIP_WRAPPER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'tooltip-wrapper',
  properties: TOOLTIP_WRAPPER_PROPERTIES,
  styles: TOOLTIP_WRAPPER_STYLES,
  events: TOOLTIP_WRAPPER_EVENTS,
}
