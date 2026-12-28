import type { ComponentContract, ComponentEventContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { OFFICE_VIEWER_PROPERTIES } from '../display-media-properties'
export { OFFICE_VIEWER_PROPERTIES }

export const OFFICE_VIEWER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type OfficeViewerEventName = (typeof OFFICE_VIEWER_EVENT)[keyof typeof OFFICE_VIEWER_EVENT]

export const OFFICE_VIEWER_STYLES: readonly ComponentStyleContract[] = []

export const OFFICE_VIEWER_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('OfficeViewer')

export interface OfficeViewerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const OFFICE_VIEWER_NON_PROPERTY_FIELDS: Record<string, OfficeViewerNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS office-viewer（Word 与 Excel 两行共享此唯一 canonical type）',
    reason: 'Word 文档与 Excel 文档都使用 type office-viewer；office-viewer-excel 只是文档页名，不产生第二个契约键。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，OfficeViewer.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: 'OfficeViewer.vue 根占位不消费 schema.className；通用节点 class 由外观槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'OfficeViewer.vue 不消费 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：OfficeViewer.vue / ViewerStub.vue 未调用 useCustomStyle',
    reason: 'OFFICE_VIEWER_STYLES 显式 []，不伪造样式区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：OfficeViewer.vue / ViewerStub.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + OFFICE_VIEWER_EVENTS（click/mouseenter/mouseleave 宿主鼠标）',
    reason: 'OfficeViewer.vue 无 runOnEvent 与专有事件；三事件由外层 .vamis-node 派发并带 context.nativeEvent。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  display: {
    owner: 'Amis 类型声明 display，Vamis OfficeViewer.vue 占位预览未读取',
    reason: '不虚报展示模式；真实文档预览尚未接入。',
  },
  scenarioType: {
    owner: 'Word (#126) 与 Excel (#127) 均落 type office-viewer；场景差异由 src 后缀与 wordOptions/excelOptions 字段表达',
    reason: '同一 canonical 不存在独立 scenarioTypes/别名，禁止建两个契约键互相覆盖。',
  },
  value: {
    owner: '运行时 readSrc 仅读 src / url / name 数据域，不读 schema.value',
    reason: '不虚报回退值属性。',
  },
  data: {
    owner: 'OfficeViewer.vue data 当前数据域（readSrc 按 name 取值）',
    reason: '当前数据域由父级提供，不是作者配置的顶层属性。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：office-viewer 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  'wordOptions.*': {
    owner: 'OfficeViewer.vue 占位预览当前不解析文档，wordOptions 仅作为场景配置整体保留（object custom JSON）',
    reason: '不拆文档渲染器内部选项为顶层属性；真实 Word 渲染接入时仍由 wordOptions 整体承载。',
  },
  'excelOptions.*': {
    owner: 'OfficeViewer.vue 占位预览当前不解析文档，excelOptions 仅作为场景配置整体保留（object custom JSON）',
    reason: '不拆 Excel 渲染选项为顶层属性；真实 Excel 渲染接入时仍由 excelOptions 整体承载。',
  },
}

export const OFFICE_VIEWER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'office-viewer',
  properties: OFFICE_VIEWER_PROPERTIES,
  styles: OFFICE_VIEWER_STYLES,
  events: OFFICE_VIEWER_EVENTS,
}
