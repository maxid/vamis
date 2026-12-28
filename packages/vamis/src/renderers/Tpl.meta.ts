import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import { TPL_PROPERTY_SPECS, createDisplayProperties } from './text-display-properties'

export const TPL_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type TplEventName = (typeof TPL_EVENT)[keyof typeof TPL_EVENT]

export const TPL_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Tpl',
  TPL_PROPERTY_SPECS,
)

export const TPL_STYLES: readonly ComponentStyleContract[] = []

export const TPL_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Tpl')

export interface TplNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TPL_NON_PROPERTY_FIELDS: Record<string, TplNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS tpl（alias html、plain）',
    reason: '节点 type 保持 tpl / html / plain；不另建 html 契约键或改写业务 type。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Tpl.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位',
    reason: 'Tpl.vue 根组件 class 固定 vamis-html，未绑 schema.className；通用类名落外层宿主节点。',
  },
  style: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeStyle',
    reason: 'Tpl.vue 未绑 schema.style，通用内联样式落外层宿主节点，由外观通用槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Tpl.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'TPL_STYLES 显式 []；不把 Amis baseControlClassName 当成本地可编辑区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Tpl.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + TPL_EVENTS（3 个宿主鼠标事件）',
    reason: 'Tpl.vue 无 runOnEvent；点击/移入/移出由 SchemaRenderer 外层 .vamis-node 派发，html alias 通过 scenarioTypes 继承同一契约事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  disabled: {
    owner: 'Tpl.vue 仅声明 disabled prop 以避免 fallthrough，不参与渲染分支',
    reason: 'Tpl 没有禁用外观，schema.disabled 不改变 tpl 输出；不虚报为业务属性。',
  },
  placeholder: {
    owner: 'type=plain 的 tplPlainPlaceholder（不在本批 tpl/html 行范围）',
    reason: '仅 plain 回退占位读取 schema.placeholder；tpl/html 输出不读取，不混入本单元属性。',
  },
  'popOver.trigger': {
    owner: 'popOver 对象内部字段（core popOverTrigger）',
    reason: 'PopOverHost 只从 popOver.trigger 读取触发方式，顶层 trigger 不属于 Tpl。',
  },
  'popOver.showIcon': {
    owner: 'popOver 对象内部字段（core popOverShowIcon）',
    reason: '放大镜开关只读 popOver.showIcon，不伪造顶层属性。',
  },
  'popOver.title': {
    owner: 'popOver 对象内部字段（core popOverTitle）',
    reason: '浮层标题读 popOver.title，顶层 title 属于宿主业务内容而非浮层。',
  },
  'popOver.body': {
    owner: 'popOver 对象内部字段（core popOverBodyNode）',
    reason: '浮层正文读 popOver.body/tpl；与 Tpl 自身 html/tpl/text 输入不同。',
  },
  'popOver.position': {
    owner: 'popOver 对象内部字段（core popOverPosition）',
    reason: '浮层位置只在 popOver.position 内配置。',
  },
  'popOver.mode': {
    owner: 'popOver 对象内部字段（core popOverMode）',
    reason: 'popOver/dialog/drawer 模式只读 popOver.mode。',
  },
  'popOver.offset': {
    owner: 'popOver 对象内部字段（core popOverOffset）',
    reason: '浮层偏移读 popOver.offset，不是顶层 offset。',
  },
  'badge.*': {
    owner: 'badge 对象内部字段（core utils/badge.ts）',
    reason: 'mode/text/position/level/size/offset/animation 等嵌套在 badge 对象中，已由 badge 属性整体 custom 编辑，不建第二份顶层键。',
  },
}

export const TPL_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'tpl',
  scenarioTypes: ['html'],
  properties: TPL_PROPERTIES,
  styles: TPL_STYLES,
  events: TPL_EVENTS,
}
