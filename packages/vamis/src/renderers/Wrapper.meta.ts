import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const WRAPPER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type WrapperEventName = (typeof WRAPPER_EVENT)[keyof typeof WRAPPER_EVENT]

export interface WrapperNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const WRAPPER_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'size',
    labelKey: 'Wrapper.property.size',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Wrapper.property.size.option.xs', value: 'xs' },
      { labelKey: 'Wrapper.property.size.option.sm', value: 'sm' },
      { labelKey: 'Wrapper.property.size.option.md', value: 'md' },
      { labelKey: 'Wrapper.property.size.option.lg', value: 'lg' },
      { labelKey: 'Wrapper.property.size.option.xl', value: 'xl' },
      { labelKey: 'Wrapper.property.size.option.none', value: 'none' },
    ],
  },
  {
    name: 'body',
    labelKey: 'Wrapper.property.body',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'innerClassName',
    labelKey: 'Wrapper.property.innerClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'wrap',
    labelKey: 'Wrapper.property.wrap',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
]

export const WRAPPER_NON_PROPERTY_FIELDS: Record<string, WrapperNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical wrapper）', reason: '节点渲染类型标识由节点类型负责。' },
  id: { owner: 'SchemaRenderer nodeId', reason: '节点 id 由通用节点管道维护；Wrapper 无 CustomStyle 样式注入。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass（根）', reason: '顶层 className 落在外层宿主 div.vamis-node；内层 div[data-vamis-wrapper] 的类由 innerClassName 承担。' },
  style: { owner: 'SchemaRenderer 外层 nodeStyle 与 Wrapper.vue innerStyle（内层 div 同时合并 resolveInlineStyle(schema.style)）', reason: 'schema.style 是对象/表达式，运行时同时作用于外层宿主与内层 wrapper div；通用外观槽位提供宽高/背景/文字色编辑。' },
  themeCss: { owner: '无运行时挂载：Wrapper.vue 未调用 useCustomStyle 或 <CustomStyle>（Amis Wrapper 无 themeCss 键）', reason: '按真实挂载原则 WRAPPER_STYLES 显式为 []，不声明 themeCss 区域也不补伪管道。' },
  wrapperCustomStyle: { owner: '无运行时挂载：Wrapper.vue 未注入 wrapperCustomStyle CSS，也未挂载 wrapperClass', reason: 'WRAPPER_STYLES 为空故不声明 selectors，wrapperCustomStyle 原值随 Schema 透传保真。' },
  onEvent: { owner: '事件页 EventEditor + WRAPPER_CONTRACT.events', reason: '事件监听与动作配置归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关并控制节点显隐。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件输入。' },
  disabled: { owner: 'SchemaRenderer disabled prop 计算并传入 Wrapper.vue，Wrapper.vue 透传给 body 子 SchemaRenderer', reason: 'disabled 是通用节点状态与 props 透传链，不在 Wrapper 契约重复建顶层属性。' },
}

export const WRAPPER_STYLES: readonly ComponentStyleContract[] = []

export const WRAPPER_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Wrapper')

export const WRAPPER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'wrapper',
  properties: WRAPPER_PROPERTIES,
  styles: WRAPPER_STYLES,
  events: WRAPPER_EVENTS,
}
