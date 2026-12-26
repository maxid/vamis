import type { ComponentContract, ComponentEventContract, ComponentPropertyContract } from '../component-contract'
import { createButtonCollectionProperties } from './ButtonGroup.meta'
import { createFormItemProperties } from './FormItem.meta'
import { createHostMouseEvents } from './host-mouse-events'

export const BUTTON_TOOLBAR_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ButtonToolbarEventName = (typeof BUTTON_TOOLBAR_EVENT)[keyof typeof BUTTON_TOOLBAR_EVENT]

export interface ButtonToolbarNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const BUTTON_TOOLBAR_PROPERTIES: readonly ComponentPropertyContract[] = [
  ...createButtonCollectionProperties('ButtonToolbar'),
  ...createFormItemProperties({ exclude: ['placeholder', 'visible', 'visibleOn'] }),
]

export const BUTTON_TOOLBAR_STYLES = [] as const

export const BUTTON_TOOLBAR_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('ButtonToolbar')

export const BUTTON_TOOLBAR_NON_PROPERTY_FIELDS: Record<string, ButtonToolbarNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（button-toolbar，isFormItem:true）', reason: 'isFormItem 标记让 SchemaRenderer/FormItem 应用表单项外壳语义，组件本身由 ButtonToolbar.vue 内挂 FormItem。' },
  id: { owner: 'SchemaRenderer nodeId 与 FormItem descriptionStyleId `${id}-item`', reason: '节点 id 由通用管道与 FormItem 外壳样式 id 使用。' },
  placeholder: { owner: '未消费（FormItem 输入占位属性）', reason: 'ButtonToolbar 无输入占位文本，FormItem.vue 也不渲染 placeholder，从 G4 片段显式排除。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass 与 FormItem 外壳 class 通道 + 外观通用 className 槽位', reason: '通用节点类名走外观通用槽位，不重复声明在契约属性中。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle + 外观通用 style.* 槽位', reason: 'ButtonToolbar.vue 未设 styleToComponent，内联 style 落外层 .vamis-node。' },
  themeCss: { owner: 'ButtonToolbar 无自身 useCustomStyle（styles: []）；FormItem 外壳 descriptionClassName 区域归 G4 FormItem', reason: 'ButtonToolbar.vue 自身不挂载主题样式，不伪造 ButtonToolbar 专有 themeCss 区域；descriptionClassName 字符串类名已通过 G4 属性声明。' },
  wrapperCustomStyle: { owner: '无 ButtonToolbar 自有 wrapperCustomStyle 注入', reason: '原值透传保真，不声明伪造 selector。' },
  onEvent: { owner: '事件页 EventEditor + BUTTON_TOOLBAR_CONTRACT.events', reason: 'ButtonToolbar.vue 无专有 dispatch/runOnEvent，外层 .vamis-node 派发宿主鼠标事件。' },
}

export const BUTTON_TOOLBAR_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'button-toolbar',
  properties: BUTTON_TOOLBAR_PROPERTIES,
  styles: BUTTON_TOOLBAR_STYLES,
  events: BUTTON_TOOLBAR_EVENTS,
}
