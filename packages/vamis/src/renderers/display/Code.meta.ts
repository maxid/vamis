import type {
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { CODE_PROPERTY_SPECS, createDisplayProperties } from '../text-display-properties'

export const CODE_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CodeEventName = (typeof CODE_EVENT)[keyof typeof CODE_EVENT]

export const CODE_PROPERTIES: readonly ComponentPropertyContract[] = createDisplayProperties(
  'Code',
  CODE_PROPERTY_SPECS,
)

export const CODE_STYLES: readonly ComponentStyleContract[] = []

export const CODE_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('Code')

export interface CodeNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CODE_NON_PROPERTY_FIELDS: Record<string, CodeNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS code',
    reason: '节点 type 保持 code，不参与内容编辑。',
  },
  id: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeId',
    reason: '通用节点标识，Code.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass + 外观通用 className 槽位',
    reason: 'Code.vue 根 div.vamis-code 未绑 schema.className，通用类名落外层宿主节点。',
  },
  style: {
    owner: 'Code.vue boxStyle 与 SchemaRenderer 外层 nodeStyle 同时消费 schema.style',
    reason: '代码盒通过 boxStyle 读取 style，同时通用 nodeStyle 落外层；由外观通用 style.* 槽位编辑，不建重复属性。',
  },
  themeCss: {
    owner: '无运行时挂载：Code.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'CODE_STYLES 显式 []，不伪造 themeCss 区域；深色主题由 editorTheme 与文档 .dark 类同步。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Code.vue 未注入 wrapperCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + CODE_EVENTS（3 个宿主鼠标事件）',
    reason: 'Code.vue 无 runOnEvent/dispatch 专有点位，点击/移入/移出由外层 .vamis-node 派发，context.nativeEvent 为原生鼠标事件。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  wrapperComponent: {
    owner: '运行时未消费：Code.vue 固定以 Monaco 容器 div.vamis-code 渲染',
    reason: 'Amis Code 的 pre/code 标签选择在 Vamis 只读 Monaco 壳中无对应分支，不伪造属性。',
  },
  options: {
    owner: '非目标：展示用只读 Monaco 不接 Monaco editor options 对象',
    reason: '设计文档明确 Code 不收 options；编辑能力归属 editor 表单项，不并入本契约。',
  },
  tagSize: {
    owner: 'Amis 文档笔误；Amis Code.tsx 与 Vamis Code.vue 真实字段均为 tabSize',
    reason: '不复制上游文档错误字段，保留 tabSize。',
  },
  theme: {
    owner: '运行时未消费 schema.theme；Code.vue 读取 .dark 类与 editorTheme',
    reason: '深色主题由文档根元素 dark 类驱动，schema.theme 不参与，不虚报属性。',
  },
}

export const CODE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'code',
  properties: CODE_PROPERTIES,
  styles: CODE_STYLES,
  events: CODE_EVENTS,
}
