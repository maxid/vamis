import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const FLEX_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type FlexEventName = (typeof FLEX_EVENT)[keyof typeof FLEX_EVENT]

export interface FlexNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const FLEX_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'direction',
    labelKey: 'Flex.property.direction',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Flex.property.direction.option.row', value: 'row' },
      { labelKey: 'Flex.property.direction.option.column', value: 'column' },
      { labelKey: 'Flex.property.direction.option.row-reverse', value: 'row-reverse' },
      { labelKey: 'Flex.property.direction.option.column-reverse', value: 'column-reverse' },
    ],
  },
  {
    name: 'justify',
    labelKey: 'Flex.property.justify',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Flex.property.justify.option.start', value: 'start' },
      { labelKey: 'Flex.property.justify.option.flex-start', value: 'flex-start' },
      { labelKey: 'Flex.property.justify.option.center', value: 'center' },
      { labelKey: 'Flex.property.justify.option.end', value: 'end' },
      { labelKey: 'Flex.property.justify.option.flex-end', value: 'flex-end' },
      { labelKey: 'Flex.property.justify.option.space-around', value: 'space-around' },
      { labelKey: 'Flex.property.justify.option.space-between', value: 'space-between' },
      { labelKey: 'Flex.property.justify.option.space-evenly', value: 'space-evenly' },
    ],
  },
  {
    name: 'alignItems',
    labelKey: 'Flex.property.alignItems',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Flex.property.alignItems.option.stretch', value: 'stretch' },
      { labelKey: 'Flex.property.alignItems.option.start', value: 'start' },
      { labelKey: 'Flex.property.alignItems.option.flex-start', value: 'flex-start' },
      { labelKey: 'Flex.property.alignItems.option.flex-end', value: 'flex-end' },
      { labelKey: 'Flex.property.alignItems.option.end', value: 'end' },
      { labelKey: 'Flex.property.alignItems.option.center', value: 'center' },
      { labelKey: 'Flex.property.alignItems.option.baseline', value: 'baseline' },
    ],
  },
  {
    name: 'items',
    labelKey: 'Flex.property.items',
    valueType: 'array',
    edit: 'custom',
  },
  {
    name: 'body',
    labelKey: 'Flex.property.body',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'mobile',
    labelKey: 'Flex.property.mobile',
    valueType: 'object',
    edit: 'custom',
  },
  {
    name: 'alignContent',
    labelKey: 'Flex.property.alignContent',
    valueType: 'string',
    edit: 'auto',
    options: [
      { labelKey: 'Flex.property.alignContent.option.normal', value: 'normal' },
      { labelKey: 'Flex.property.alignContent.option.stretch', value: 'stretch' },
      { labelKey: 'Flex.property.alignContent.option.flex-start', value: 'flex-start' },
      { labelKey: 'Flex.property.alignContent.option.flex-end', value: 'flex-end' },
      { labelKey: 'Flex.property.alignContent.option.center', value: 'center' },
      { labelKey: 'Flex.property.alignContent.option.space-between', value: 'space-between' },
      { labelKey: 'Flex.property.alignContent.option.space-around', value: 'space-around' },
      { labelKey: 'Flex.property.alignContent.option.space-evenly', value: 'space-evenly' },
    ],
  },
]

export const FLEX_NON_PROPERTY_FIELDS: Record<string, FlexNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical flex）', reason: '节点渲染类型标识由节点类型负责，不作为业务属性编辑。' },
  id: { owner: 'SchemaRenderer nodeId 与 useCustomStyle 样式 ID', reason: '节点 id 决定 themeCss/wrapperCustomStyle 类名后缀与样式注入 id。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 控件', reason: '顶层 className 落在外层宿主 div.vamis-node 而非 themeCss 键，外观通用槽位已提供编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle（Flex.vue 内层 layoutStyle 由 flexLayoutStyle 计算）', reason: 'schema.style 由 SchemaRenderer 应用到外层 .vamis-node，Flex.vue 内层 flex 布局样式由 direction/justify/alignItems/alignContent 驱动。' },
  themeCss: { owner: 'FLEX_STYLES baseControlClassName 区域与 useCustomStyle 注入', reason: 'themeCss 控制键由对应 contract-style 区域编辑，不建顶层对象属性。' },
  wrapperCustomStyle: { owner: 'Flex useCustomStyle wrapperClass 挂内层 flex 根 div + useCustomStyleEffect CSS 注入', reason: 'wrapperCustomStyle 由契约样式 selector 槽位编辑并随 schema 深等透传。' },
  onEvent: { owner: '事件页 EventEditor + FLEX_CONTRACT.events', reason: '事件监听与动作列表归事件页与事件契约。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible', reason: '公共状态组提供 visible 开关（含 pipeIn/pipeOut）并控制节点显隐。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible', reason: '公共状态组提供 visibleOn 条件表达式输入。' },
  disabled: { owner: 'SchemaRenderer disabled 计算（Flex.vue 不读取 disabled prop）', reason: 'Flex.vue 不消费 disabled 业务属性，公共状态组也不暴露 flex disabled 开关。' },
}

export const FLEX_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'baseControlClassName',
    labelKey: 'Flex.style.baseControlClassName',
    states: ['default', 'hover', 'active'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'Flex.style.selector.root', selector: 'root', isRoot: true },
      { labelKey: 'Flex.style.selector.child', selector: '.vamis-node' },
    ],
  },
]

export const FLEX_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Flex')

export const FLEX_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'flex',
  properties: FLEX_PROPERTIES,
  styles: FLEX_STYLES,
  events: FLEX_EVENTS,
}
