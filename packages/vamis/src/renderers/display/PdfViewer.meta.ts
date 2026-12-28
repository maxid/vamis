import type { ComponentContract, ComponentEventContract, ComponentStyleContract } from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import { PDF_VIEWER_PROPERTIES } from '../display-media-properties'
export { PDF_VIEWER_PROPERTIES }

export const PDF_VIEWER_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type PdfViewerEventName = (typeof PDF_VIEWER_EVENT)[keyof typeof PDF_VIEWER_EVENT]

export const PDF_VIEWER_STYLES: readonly ComponentStyleContract[] = []

export const PDF_VIEWER_EVENTS: readonly ComponentEventContract[] = createHostMouseEvents('PdfViewer')

export interface PdfViewerNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const PDF_VIEWER_NON_PROPERTY_FIELDS: Record<string, PdfViewerNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS pdf-viewer',
    reason: '节点 type 保持 pdf-viewer（PdfViewer 与 office-viewer 是两个独立 canonical）。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，PdfViewer.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: 'PdfViewer.vue 根占位不消费 schema.className；通用节点 class 由外观槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'PdfViewer.vue 不消费 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：PdfViewer.vue / ViewerStub.vue 未调用 useCustomStyle',
    reason: 'PDF_VIEWER_STYLES 显式 []，不伪造样式区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：PdfViewer.vue / ViewerStub.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + PDF_VIEWER_EVENTS（click/mouseenter/mouseleave 宿主鼠标）',
    reason: 'PdfViewer.vue 无 runOnEvent 与专有事件；三事件由外层 .vamis-node 派发并带 context.nativeEvent。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  width: {
    owner: 'Amis 文档属性，PdfViewer.vue 占位预览未读取',
    reason: '真实 PDF 渲染未接入（占位预览），不虚报宽度接线。',
  },
  height: {
    owner: 'Amis 文档属性，PdfViewer.vue 占位预览未读取',
    reason: '真实 PDF 渲染未接入（占位预览），不虚报高度接线。',
  },
  background: {
    owner: 'Amis 文档属性，PdfViewer.vue 占位预览未读取',
    reason: '真实 PDF 渲染未接入（占位预览），不虚报背景色接线。',
  },
  value: {
    owner: '运行时 readSrc 仅读 src / url / name 数据域，不读 schema.value',
    reason: '不虚报回退值属性。',
  },
  api: {
    owner: '运行时未读取 schema.api：PDF 来源统一走 src',
    reason: '不虚报接口别名。',
  },
  data: {
    owner: 'PdfViewer.vue data 当前数据域（readSrc 按 name 取值）',
    reason: '当前数据域由父级提供，不是作者配置的顶层属性。',
  },
  defaultValue: {
    owner: '运行时未消费 schema.defaultValue：pdf-viewer 非表单值字段',
    reason: '不虚报默认值属性。',
  },
  'src.*': {
    owner: 'PdfViewer.vue prop.ts readSrc 支持 src 字符串或 src.url 对象字段，整体由顶层 src 配置',
    reason: 'src 整体作为 custom 文本字段维护，不拆对象字段为顶层属性。',
  },
}

export const PDF_VIEWER_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'pdf-viewer',
  properties: PDF_VIEWER_PROPERTIES,
  styles: PDF_VIEWER_STYLES,
  events: PDF_VIEWER_EVENTS,
}
