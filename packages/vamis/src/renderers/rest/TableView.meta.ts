import type {
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../../component-contract'
import { createHostMouseEvents } from '../host-mouse-events'
import {
  createDisplayProperties,
  type DisplayGroupSpec,
  type DisplayPropertySpec,
} from '../text-display-properties'

export const TABLE_VIEW_EVENT = {
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type TableViewEventName = (typeof TABLE_VIEW_EVENT)[keyof typeof TABLE_VIEW_EVENT]

export const TABLE_VIEW_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'width', zh: '表格宽度', en: 'Table width', valueType: 'string', edit: 'custom' },
  { name: 'padding', zh: '单元格内边距', en: 'Cell padding', valueType: 'string', edit: 'custom' },
  { name: 'border', zh: '显示边框', en: 'Bordered', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'borderColor', zh: '边框颜色', en: 'Border color', valueType: 'string', edit: 'auto' },
  { name: 'caption', zh: '标题文本', en: 'Caption', valueType: 'string', edit: 'auto', accepts: [false] },
  {
    name: 'captionSide',
    zh: '标题位置',
    en: 'Caption side',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'top',
    options: [
      { value: 'top', zh: '上方', en: 'Top' },
      { value: 'bottom', zh: '下方', en: 'Bottom' },
    ],
  },
  { name: 'trs', zh: '行定义', en: 'Rows', valueType: 'array', edit: 'custom' },
  { name: 'cols', zh: '列样式定义', en: 'Column styles', valueType: 'array', edit: 'custom' },
]

export const TABLE_VIEW_PROPERTIES = createDisplayProperties('TableView', TABLE_VIEW_PROPERTY_SPECS)

export const TABLE_VIEW_STYLES: readonly ComponentStyleContract[] = []

export const TABLE_VIEW_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '基本', en: 'Basic' },
  caption: { zh: '标题', en: 'Caption' },
  structure: { zh: '行与列', en: 'Rows & columns' },
}

export const TABLE_VIEW_EVENTS: readonly ComponentEventContract[] = [...createHostMouseEvents('TableView')]

export interface TableViewNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TABLE_VIEW_NON_PROPERTY_FIELDS: Record<string, TableViewNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS table-view',
    reason: '节点 type 保持 table-view。',
  },
  id: {
    owner: 'SchemaRenderer nodeId',
    reason: '通用节点标识，TableView.vue 自身不读取 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: 'TableView.vue 根 table 不消费 schema.className；通用外观 className 槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'TableView.vue 根不消费 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：TableView.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'TABLE_VIEW_STYLES 显式 []，不伪造 themeCss 区域（Amis 的 baseControlClassName 未在 Vamis 挂载）。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：TableView.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + TABLE_VIEW_EVENTS（click/mouseenter/mouseleave 宿主鼠标）',
    reason: 'TableView.vue 无 runOnEvent；三个 onEvent 事件由外层 .vamis-node 的 SchemaRenderer 派发并带 context.nativeEvent。',
  },
  visible: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  data: {
    owner: 'TableView.vue 不读取 schema.data；cell.body 子 Schema 直接使用父级数据域',
    reason: '静态表格结构由 cols/trs 描述，data 不是 table-view 的顶层数据属性。',
  },
  'trs[].*': {
    owner: 'core tableViewRows / tableViewTrStyle（height/background/tds/visibleOn）',
    reason:
      '行配置由顶层 trs（array custom JSON）承载：height/background/tds/visibleOn 见 table-column-properties.ts TABLE_VIEW_ROW_CAPACITIES。',
  },
  'trs[].tds[].*': {
    owner:
      'core tableViewRows / tableViewTdStyle / tableViewSpan（background/color/bold/width/padding/align/valign/colspan/rowspan/body/style/className/visibleOn）',
    reason:
      '单元格配置由 trs[].tds 承载，能力清单见 table-column-properties.ts TABLE_VIEW_CELL_CAPACITIES；cell.body 是 SchemaNode，交 SchemaRenderer 渲染。',
  },
  'cols[].*': {
    owner: 'core tableViewCols（span/style）',
    reason: '列样式配置由 cols（array custom JSON）承载，能力清单见 table-column-properties.ts TABLE_VIEW_COLUMN_CAPACITIES。',
  },
}

export const TABLE_VIEW_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'table-view',
  properties: TABLE_VIEW_PROPERTIES as ComponentContract['properties'],
  styles: TABLE_VIEW_STYLES,
  events: TABLE_VIEW_EVENTS,
  actions: [],
}
