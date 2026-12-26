import type { ComponentContract, ComponentEventContract, ComponentPropertyContract, ComponentStyleContract } from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const CONTAINER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type ContainerEventName = (typeof CONTAINER_EVENT)[keyof typeof CONTAINER_EVENT]

export interface ContainerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CONTAINER_PROPERTIES: readonly ComponentPropertyContract[] = [
  {
    name: 'wrapperComponent',
    labelKey: 'Container.property.wrapperComponent',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'body',
    labelKey: 'Container.property.body',
    valueType: 'schema',
    edit: 'custom',
  },
  {
    name: 'bodyClassName',
    labelKey: 'Container.property.bodyClassName',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'wrapperBody',
    labelKey: 'Container.property.wrapperBody',
    valueType: 'boolean',
    edit: 'auto',
    defaultValue: true,
  },
]

export const CONTAINER_NON_PROPERTY_FIELDS: Record<string, ContainerNonPropertyFieldMeta> = {
  type: { owner: 'SchemaRenderer / RENDERER_DEFS（canonical container）', reason: '节点渲染类型标识由节点类型负责，不作为业务属性文本编辑。' },
  id: { owner: 'SchemaRenderer nodeId 与 useCustomStyle 样式 ID', reason: '节点 id 决定 themeCss/wrapperCustomStyle 类名后缀与样式注入 id，由通用节点管道维护。' },
  className: { owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观页 CSS 类名组 className', reason: '顶层 className 落在宿主包裹 div.vamis-node 而非 themeCss 键，由外观通用类名槽位编辑。' },
  style: { owner: 'SchemaRenderer 外层 .vamis-node nodeStyle（resolveInlineStyle）', reason: '内联 style 由 SchemaRenderer 解析应用到外层节点，通用外观槽位提供宽高/背景/文字色编辑。' },
  themeCss: { owner: 'CONTAINER_STYLES baseControlClassName 区域与 useCustomStyle 注入', reason: 'themeCss 控制键由对应 contract-style 区域编辑，不建顶层字符串属性。' },
  wrapperCustomStyle: { owner: 'Container useCustomStyle wrapperClass 挂载（默认 body div，wrapperBody:false 或自定义标签时外壳）与 CustomStyle CSS 注入', reason: 'wrapperCustomStyle 由外观契约样式选择器槽位编辑，保真透传不重复建对象属性。' },
  onEvent: { owner: '事件页 EventEditor + CONTAINER_CONTRACT.events', reason: '事件监听与动作配置归事件页与事件契约，不在属性页重复编辑。' },
  visible: { owner: '属性页公共状态组 stateGroup + SchemaRenderer visible 计算', reason: '公共状态组已提供 visible（含 pipeIn/pipeOut）并控制宿主节点显隐。' },
  visibleOn: { owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible 公式', reason: '公共状态组已提供 visibleOn 条件表达式输入。' },
  disabled: { owner: 'SchemaRenderer disabled 计算与状态禁用类/子树语义', reason: 'Container.vue 不消费 disabled 业务属性，公共状态组也不暴露容器 disabled 开关。' },
  size: { owner: '编辑器物料 palette 布局提示字段（Container.vue 不读取 schema.size）', reason: 'palette 部分容器 snippet 携带 size，但 Vamis Container 运行时不消费 size，按未消费字段不伪造能力原则排除并记录。' },
}

export const CONTAINER_STYLES: readonly ComponentStyleContract[] = [
  {
    className: 'baseControlClassName',
    labelKey: 'Container.style.baseControlClassName',
    states: ['default', 'hover', 'active'],
    capabilities: ['font', 'background', 'border', 'radius', 'padding', 'margin'],
    selectors: [
      { labelKey: 'Container.style.selector.root', selector: 'root', isRoot: true },
      { labelKey: 'Container.style.selector.child', selector: '.vamis-node' },
    ],
  },
]

export const CONTAINER_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Container')

export const CONTAINER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'container',
  properties: CONTAINER_PROPERTIES,
  styles: CONTAINER_STYLES,
  events: CONTAINER_EVENTS,
}
