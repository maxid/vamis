import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'

export const SWITCH_CONTAINER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type SwitchContainerEventName = (typeof SWITCH_CONTAINER_EVENT)[keyof typeof SWITCH_CONTAINER_EVENT]

export interface SwitchContainerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const SWITCH_CONTAINER_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'items',
    labelKey: 'SwitchContainer.property.items',
    valueType: 'array',
    edit: 'custom',
  },
]

export const SWITCH_CONTAINER_NON_PROPERTY_FIELDS: Record<string, SwitchContainerNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical switch-container）', reason: '节点渲染类型标识由节点类型负责。' },
  id: { owner: 'SchemaRenderer nodeId 与 useCustomStyle 样式 ID', reason: '节点 id 决定 themeCss/wrapperCustomStyle 类名后缀与样式注入 id。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass', reason: '顶层 className 落外层宿主 div.vamis-node；SwitchContainer.vue 内层根 div 固定 w-full min-w-0 加主题类。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle（resolveInlineStyle）', reason: '内联 style 由 SchemaRenderer 应用到外层宿主节点，通用外观槽位提供宽高/背景/文字色编辑。' },
  themeCss: { owner: 'SWITCH_CONTAINER_STYLES baseControlClassName 区域与 SwitchContainer useCustomStyle 注入', reason: 'themeCss 控制键由对应 contract-style 区域编辑，不建顶层字符串属性。' },
  wrapperCustomStyle: { owner: 'SwitchContainer useCustomStyle wrapperClass 挂 [data-vamis-switch-container] 根 div + CSS 注入', reason: 'wrapperCustomStyle 由契约 selector 槽位编辑，未知选择器块随 Schema 深等保真。' },
  onEvent: { owner: '事件页 EventEditor + SWITCH_CONTAINER_CONTRACT.events', reason: '事件监听与动作配置归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible；items[i].visible 由 core isVisible 过滤', reason: '根 visible 归公共状态组；状态项内嵌 visible 属状态项配置。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible；items[i].visibleOn 由 switchContainerActive 首个命中', reason: '根 visibleOn 归公共状态组；每个状态的 visibleOn 在 items[i] 内嵌项中，由运行时首个命中逻辑消费。' },
  disabled: { owner: 'SchemaRenderer disabled prop → SwitchContainer.vue props.disabled → 当前状态 body 子 SchemaRenderer 透传', reason: 'disabled 由通用节点计算并作为 prop 透传给子节点，不重复建契约业务属性。' },
  activeIndex: { owner: 'core switchContainerActive 可选第三参 activeIndex（默认 -1）', reason: 'SwitchContainer.vue 仅以 (schema, data) 两参调用 switchContainerActive，不读取 schema.activeIndex，不伪造该属性。' },
}

export const SWITCH_CONTAINER_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'baseControlClassName',
    labelKey: 'SwitchContainer.style.baseControlClassName',
    states: ['default', 'hover', 'active'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'SwitchContainer.style.selector.root', selector: 'root', isRoot: true },
      { labelKey: 'SwitchContainer.style.selector.child', selector: '.vamis-node' },
      { labelKey: 'SwitchContainer.style.selector.body', selector: '.vamis-switch-container__body' },
    ],
  },
]

export const SWITCH_CONTAINER_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('SwitchContainer')

export const SWITCH_CONTAINER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'switch-container',
  properties: SWITCH_CONTAINER_PROPERTIES,
  styles: SWITCH_CONTAINER_STYLES,
  events: SWITCH_CONTAINER_EVENTS,
}
