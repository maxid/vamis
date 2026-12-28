import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { EACH_PROPERTIES } from './display-card-properties'
export { EACH_PROPERTIES }

export const EACH_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type EachEventName = (typeof EACH_EVENT)[keyof typeof EACH_EVENT]

export const EACH_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'baseControlClassName',
    labelKey: 'Each.style.baseControlClassName',
    states: ['default', 'hover', 'active'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [],
  },
]

export const EACH_EVENTS: readonly ComponentEventContract[] = [...createHostMouseEvents('Each')]

export interface EachNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const EACH_NON_PROPERTY_FIELDS: Record<string, EachNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS each',
    reason: '节点 type 保持 each。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，Each.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass（Each.vue 根 div 固定 vamis-each）',
    reason: '通用节点 class 由外观通用 className 槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'Each.vue 未消费 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: 'EACH_STYLES baseControlClassName 区域与 Each.vue useCustomStyle themeClass 注入',
    reason: 'themeCss 控制键由 contract-style 区域编辑，不建顶层字符串属性。',
  },
  wrapperCustomStyle: {
    owner: 'Each.vue 仅解构 useCustomStyle 的 themeClass，未把 wrapperClass 挂到 DOM',
    reason: 'wrapperCustomStyle 无真实挂载目标，契约 selectors 显式 []，不伪造 selector 槽位；原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + EACH_EVENTS（3 宿主鼠标事件）',
    reason: 'Each.vue 无 runOnEvent；click/mouseenter/mouseleave 由外层 .vamis-node 派发并带 context.nativeEvent。',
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
    owner: '运行时未消费 schema.defaultValue：each 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  inline: {
    owner: '种子目录中的 inline 在 Each.vue 模板中未被读取（根 div 固定块级）',
    reason: 'Vamis 运行时未消费，不虚报内联布局能力。',
  },
  'items[].*': {
    owner: 'each.ts eachItemNodes 以 items（或 body）作为循环模板，子节点字段归对应渲染器',
    reason: '模板作为顶层 items（schema custom JSON）整体编辑，嵌套字段不升为顶层属性。',
  },
  'body[].*': {
    owner: 'each.ts eachItemsRaw 的 body 别名（items 缺省时回溯 body）',
    reason: '模板别名作为顶层 body（schema custom JSON）整体编辑。',
  },
  'items.*': {
    owner: 'each.ts eachItemNodes 展开 items 模板并逐项注入 item/index 变量',
    reason: 'items 既可为节点数组也可为单节点，嵌套键属模板内部。',
  },
  'body.*': {
    owner: 'each.ts eachItemsRaw 的 body 别名分支',
    reason: 'body 既可为节点数组也可为单节点，嵌套键属模板内部。',
  },
}

export const EACH_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'each',
  properties: EACH_PROPERTIES,
  styles: EACH_STYLES,
  events: EACH_EVENTS,
}
