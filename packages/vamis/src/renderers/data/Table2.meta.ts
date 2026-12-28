import type {
  ComponentActionContract,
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

export const TABLE2_EVENT = {
  selectedChange: 'selectedChange',
  columnSort: 'columnSort',
  columnSearch: 'columnSearch',
  columnFilter: 'columnFilter',
  columnToggled: 'columnToggled',
  orderChange: 'orderChange',
  rowClick: 'rowClick',
  rowDbClick: 'rowDbClick',
  rowMouseEnter: 'rowMouseEnter',
  rowMouseLeave: 'rowMouseLeave',
  quickEdit: 'quickEdit',
  quickSaveSubmitted: 'quickSaveSubmitted',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type Table2EventName = (typeof TABLE2_EVENT)[keyof typeof TABLE2_EVENT]

export const TABLE2_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'title', zh: '标题', en: 'Title', valueType: 'schema', edit: 'custom' },
  { name: 'footer', zh: '表尾', en: 'Footer', valueType: 'schema', edit: 'custom' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  { name: 'columns', zh: '列配置', en: 'Columns', valueType: 'array', edit: 'custom' },
  {
    name: 'columnsTogglable',
    zh: '列显隐配置',
    en: 'Column toggler',
    valueType: 'string',
    edit: 'custom',
    accepts: [true, false],
    defaultValue: 'auto',
  },
  { name: 'placeholder', zh: '空数据提示', en: 'Empty placeholder', valueType: 'schema', edit: 'custom' },
  { name: 'showHeader', zh: '显示表头', en: 'Show header', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'bordered', zh: '单元格边框', en: 'Bordered', valueType: 'boolean', edit: 'auto' },
  {
    name: 'size',
    zh: '尺寸',
    en: 'Size',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'default',
    options: [
      { value: 'large', zh: '大', en: 'Large' },
      { value: 'default', zh: '默认', en: 'Default' },
      { value: 'small', zh: '小', en: 'Small' },
    ],
  },
  { name: 'loading', zh: '加载中', en: 'Loading', valueType: 'schema', edit: 'custom', accepts: [true, false] },
  { name: 'resizable', zh: '列宽可调整', en: 'Resizable columns', valueType: 'boolean', edit: 'auto' },
  { name: 'sticky', zh: '粘性表头', en: 'Sticky header', valueType: 'boolean', edit: 'auto' },
  { name: 'scroll', zh: '滚动配置', en: 'Scroll config', valueType: 'object', edit: 'custom' },
  {
    name: 'tableLayout',
    zh: '表格布局',
    en: 'Table layout',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'auto',
    options: [
      { value: 'auto', zh: '自动', en: 'Auto' },
      { value: 'fixed', zh: '固定', en: 'Fixed' },
    ],
  },
  { name: 'draggable', zh: '可拖拽排序', en: 'Draggable rows', valueType: 'boolean', edit: 'auto' },
  { name: 'itemDraggableOn', zh: '行可拖拽条件', en: 'Row draggable condition', valueType: 'string', edit: 'auto' },
  { name: 'rowSelection', zh: '行选择配置', en: 'Row selection config', valueType: 'object', edit: 'custom' },
  { name: 'selectable', zh: '可勾选行', en: 'Selectable rows', valueType: 'boolean', edit: 'auto' },
  { name: 'multiple', zh: '可多选', en: 'Multiple selection', valueType: 'boolean', edit: 'auto' },
  {
    name: 'maxKeepItemSelectionLength',
    zh: '最多选择条数',
    en: 'Max selectable rows',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'primaryField', zh: '主键字段', en: 'Primary field', valueType: 'string', edit: 'auto' },
  { name: 'keyField', zh: '行主键字段', en: 'Key field', valueType: 'string', edit: 'auto' },
  {
    name: 'childrenColumnName',
    zh: '子行字段名',
    en: 'Children field name',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'children',
  },
  { name: 'indentSize', zh: '树形缩进', en: 'Tree indent', valueType: 'number', edit: 'auto', defaultValue: 15, editorPrecision: 0 },
  { name: 'expandable', zh: '展开行配置', en: 'Expandable config', valueType: 'object', edit: 'custom' },
  { name: 'rowClassName', zh: '行类名', en: 'Row class name', valueType: 'string', edit: 'auto' },
  { name: 'rowClassNameExpr', zh: '行类名表达式', en: 'Row class expression', valueType: 'string', edit: 'auto' },
  { name: 'headingClassName', zh: '标题区类名', en: 'Heading class name', valueType: 'string', edit: 'auto' },
  { name: 'itemBadge', zh: '行角标', en: 'Row badge', valueType: 'object', edit: 'custom' },
  { name: 'showBadge', zh: '显示行角标', en: 'Show row badge', valueType: 'boolean', edit: 'auto' },
  { name: 'itemActions', zh: '悬浮行操作', en: 'Row hover actions', valueType: 'array', edit: 'custom' },
  { name: 'actions', zh: '操作按钮', en: 'Actions', valueType: 'array', edit: 'custom' },
  {
    name: 'lineHeight',
    zh: '行高',
    en: 'Line height',
    valueType: 'string',
    edit: 'auto',
    options: [
      { value: 'large', zh: '大', en: 'Large' },
      { value: 'middle', zh: '中', en: 'Middle' },
    ],
  },
  { name: 'perPage', zh: '每页条数', en: 'Rows per page', valueType: 'number', edit: 'auto', editorPrecision: 0 },
  { name: 'headSummary', zh: '顶部总结栏', en: 'Head summary', valueType: 'array', edit: 'custom' },
  { name: 'footSummary', zh: '尾部总结栏', en: 'Foot summary', valueType: 'array', edit: 'custom' },
  { name: 'quickSaveApi', zh: '批量保存接口', en: 'Quick save API', valueType: 'object', edit: 'custom' },
  { name: 'quickSaveItemApi', zh: '即时保存接口', en: 'Quick save item API', valueType: 'object', edit: 'custom' },
  { name: 'saveImmediately', zh: '即时保存', en: 'Save immediately', valueType: 'boolean', edit: 'auto' },
  { name: 'hideQuickSaveBtn', zh: '隐藏快速保存栏', en: 'Hide quick save bar', valueType: 'boolean', edit: 'auto' },
  { name: 'reload', zh: '重新加载目标', en: 'Reload target', valueType: 'string', edit: 'auto' },
  { name: 'messages', zh: '接口消息配置', en: 'API message config', valueType: 'object', edit: 'custom' },
  { name: 'name', zh: '名称', en: 'Name', valueType: 'string', edit: 'auto' },
]

export const TABLE2_PROPERTIES = createDisplayProperties('Table2', TABLE2_PROPERTY_SPECS)

export const TABLE2_STYLES: readonly ComponentStyleContract[] = []

export const TABLE2_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '基本', en: 'Basic' },
  layout: { zh: '布局与显示', en: 'Layout & display' },
  selection: { zh: '选择', en: 'Selection' },
  expand: { zh: '展开与树形', en: 'Expand & tree' },
  rows: { zh: '行与操作', en: 'Rows & actions' },
  summary: { zh: '总结栏', en: 'Summary' },
  quickEdit: { zh: '快速编辑', en: 'Quick edit' },
  classes: { zh: '类名', en: 'Class names' },
}

function schema(titleKey: string, fields: Record<string, { type?: string }>): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {}
  for (const [name, def] of Object.entries(fields)) {
    properties[name] = {
      ...(def.type ? { type: def.type } : {}),
      title: `Table2.event.data.${name}`,
    }
  }
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: titleKey,
          properties,
        },
      },
    },
  ]
}

function rowEventSchema(): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'Table2.event.data.data',
          properties: {
            item: { type: 'object', title: 'Table2.event.data.item' },
            index: { type: 'number', title: 'Table2.event.data.index' },
            indexPath: { type: 'string', title: 'Table2.event.data.indexPath' },
          },
        },
        context: {
          type: 'object',
          title: 'Table2.event.data.context',
          properties: {
            nativeEvent: { type: 'object', title: 'Table2.event.data.nativeEvent' },
          },
        },
      },
    },
  ]
}

export const TABLE2_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: TABLE2_EVENT.selectedChange,
    eventLabel: 'Table2.event.selectedChange',
    description: 'Table2.event.selectedChange.description',
    dataSchema: schema('Table2.event.data.data', {
      selectedItems: { type: 'array' },
      unSelectedItems: { type: 'array' },
    }),
  },
  {
    eventName: TABLE2_EVENT.columnSort,
    eventLabel: 'Table2.event.columnSort',
    description: 'Table2.event.columnSort.description',
    dataSchema: schema('Table2.event.data.data', {
      orderBy: { type: 'string' },
      orderDir: { type: 'string' },
    }),
  },
  {
    eventName: TABLE2_EVENT.columnSearch,
    eventLabel: 'Table2.event.columnSearch',
    description: 'Table2.event.columnSearch.description',
    dataSchema: schema('Table2.event.data.data', {
      searchName: { type: 'string' },
      searchValue: { type: 'object' },
    }),
  },
  {
    eventName: TABLE2_EVENT.columnFilter,
    eventLabel: 'Table2.event.columnFilter',
    description: 'Table2.event.columnFilter.description',
    dataSchema: schema('Table2.event.data.data', {
      filterName: { type: 'string' },
      filterValue: {},
    }),
  },
  {
    eventName: TABLE2_EVENT.columnToggled,
    eventLabel: 'Table2.event.columnToggled',
    description: 'Table2.event.columnToggled.description',
    dataSchema: schema('Table2.event.data.data', {
      columns: { type: 'array' },
    }),
  },
  {
    eventName: TABLE2_EVENT.orderChange,
    eventLabel: 'Table2.event.orderChange',
    description: 'Table2.event.orderChange.description',
    dataSchema: schema('Table2.event.data.data', {
      movedItems: { type: 'array' },
    }),
  },
  {
    eventName: TABLE2_EVENT.rowClick,
    eventLabel: 'Table2.event.rowClick',
    description: 'Table2.event.rowClick.description',
    dataSchema: rowEventSchema(),
  },
  {
    eventName: TABLE2_EVENT.rowDbClick,
    eventLabel: 'Table2.event.rowDbClick',
    description: 'Table2.event.rowDbClick.description',
    dataSchema: rowEventSchema(),
  },
  {
    eventName: TABLE2_EVENT.rowMouseEnter,
    eventLabel: 'Table2.event.rowMouseEnter',
    description: 'Table2.event.rowMouseEnter.description',
    dataSchema: rowEventSchema(),
  },
  {
    eventName: TABLE2_EVENT.rowMouseLeave,
    eventLabel: 'Table2.event.rowMouseLeave',
    description: 'Table2.event.rowMouseLeave.description',
    dataSchema: rowEventSchema(),
  },
  {
    eventName: TABLE2_EVENT.quickEdit,
    eventLabel: 'Table2.event.quickEdit',
    description: 'Table2.event.quickEdit.description',
    dataSchema: schema('Table2.event.data.data', {
      item: { type: 'object' },
      index: { type: 'number' },
      indexPath: { type: 'string' },
      name: { type: 'string' },
      value: {},
    }),
  },
  {
    eventName: TABLE2_EVENT.quickSaveSubmitted,
    eventLabel: 'Table2.event.quickSaveSubmitted',
    description: 'Table2.event.quickSaveSubmitted.description',
    dataSchema: schema('Table2.event.data.data', {
      rows: { type: 'array' },
      rowsDiff: { type: 'array' },
      rowsOrigin: { type: 'array' },
      indexes: { type: 'array' },
      ids: { type: 'string' },
      item: { type: 'object' },
      modified: { type: 'object' },
      origin: { type: 'object' },
    }),
  },
  ...createHostMouseEvents('Table2'),
]

export const TABLE2_ACTIONS: readonly ComponentActionContract[] = [
  { actionType: 'select', actionLabel: 'Table2.action.select', description: 'Table2.action.select.description' },
  { actionType: 'selectAll', actionLabel: 'Table2.action.selectAll', description: 'Table2.action.selectAll.description' },
  { actionType: 'clearAll', actionLabel: 'Table2.action.clearAll', description: 'Table2.action.clearAll.description' },
  { actionType: 'expand', actionLabel: 'Table2.action.expand', description: 'Table2.action.expand.description' },
  { actionType: 'initDrag', actionLabel: 'Table2.action.initDrag', description: 'Table2.action.initDrag.description' },
  {
    actionType: 'submitQuickEdit',
    actionLabel: 'Table2.action.submitQuickEdit',
    description: 'Table2.action.submitQuickEdit.description',
  },
  { actionType: 'setValue', actionLabel: 'Table2.action.setValue', description: 'Table2.action.setValue.description' },
]

export interface Table2NonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TABLE2_NON_PROPERTY_FIELDS: Record<string, Table2NonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS table2',
    reason: '节点 type 保持 table2。',
  },
  id: {
    owner: 'SchemaRenderer nodeId / tableApi.id',
    reason: '通用节点标识，Table2.vue 以 id||name 注册 scoped tableApi。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass',
    reason: 'Table2.vue 根不消费 schema.className；通用外观 className 槽位编辑。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'Table2.vue 根不消费 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Table2.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'TABLE2_STYLES 显式 []，不伪造 themeCss 区域。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Table2.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + TABLE2_EVENTS（12 个自派事件 + click/mouseenter/mouseleave 宿主鼠标）',
    reason:
      'Table2.vue 经 createVamisEvent + runOnEvent 自派本表事件；click/mouseenter/mouseleave 由外层 .vamis-node 的 SchemaRenderer 派发，互不双派。',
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
    owner: 'core table2Source 的静态 rows 兜底（未写 source/items 时读取 schema.data）',
    reason: '数据主入口是 source；data 是 table2Source 共享兜底，不单列为 table2 专有编辑属性。',
  },
  valueField: {
    owner: 'Amis Table2Schema 遗留种子 valueField；Table2.vue / core table2Source 未读取',
    reason: '运行时没有 valueField 消费，不声明可写属性。',
  },
  itemCheckableOn: {
    owner: 'Amis Table2 文档属性；Vamis Table2.vue 未读取（行可禁用走 rowSelection.disableOn / maxKeepItemSelectionLength）',
    reason: '运行时没有 itemCheckableOn 消费，不伪造属性。',
  },
  checkOnItemClick: {
    owner: 'Amis Table2 文档属性；Vamis Table2.vue 未读取（整行选择走 rowSelection.rowClick）',
    reason: '运行时没有 checkOnItemClick 消费，不伪造属性。',
  },
  autoFillHeight: {
    owner: 'Amis Table2 文档属性；Vamis Table2.vue 未读取',
    reason: '运行时没有 autoFillHeight 消费，不伪造属性。',
  },
  lazyRenderAfter: {
    owner: 'Amis Table2 文档属性；Vamis Table2.vue 未读取',
    reason: '运行时没有 lazyRenderAfter 消费，不伪造属性。',
  },
  prefixRow: {
    owner: 'Amis Table2 文档属性；Vamis Table2.vue 未读取（总结栏走 headSummary / footSummary）',
    reason: '运行时没有 prefixRow 消费，不伪造属性。',
  },
  affixRow: {
    owner: 'Amis Table2 文档属性；Vamis Table2.vue 未读取（总结栏走 headSummary / footSummary）',
    reason: '运行时没有 affixRow 消费，不伪造属性。',
  },
  persistKey: {
    owner: 'Amis Table2 文档属性；Vamis Table2.vue 未读取',
    reason: '运行时没有 persistKey 消费，不伪造属性。',
  },
  footerClassName: {
    owner: 'Amis Table2 文档属性；Vamis Table2.vue 未读取',
    reason: '运行时没有 footerClassName 消费，不伪造属性。',
  },
  toolbarClassName: {
    owner: 'Amis Table2 文档属性；Vamis Table2.vue 未读取',
    reason: '运行时没有 toolbarClassName 消费，不伪造属性。',
  },
  keepItemSelectionOnPageChange: {
    owner: 'Amis BaseTableSchema2 文档属性；Vamis Table2.vue 未读取（翻页改 page 时保留本地 selectedKeys）',
    reason: '运行时没有独立开关消费，不伪造属性。',
  },
  popOverContainer: {
    owner: 'Amis BaseTableSchema2 文档属性；Vamis Table2.vue 使用 popOverContainerSelector',
    reason: '运行时消费的是通用 popOverContainerSelector 选择器。',
  },
  'columns[].*': {
    owner:
      'table-column-properties.ts TABLE_COLUMN_FIELD_SPECS + TableColumnPlugin（__table-column 节点面板）+ list-items-editor 列列表编辑器',
    reason:
      '列字段属于共享列模型片段，由顶层 columns（array custom）承载；与 TableColumnPlugin 列节点面板职责分界。',
  },
  'rowSelection.*': {
    owner: 'Table2.vue / core table2SelectionType / table2Selections / table2InitialSelectedKeys',
    reason:
      '嵌套行选择配置（type/keyField/disableOn/selections/selectedRowKeys/selectedRowKeysExpr/rowClick/columnWidth）由顶层 rowSelection（object custom JSON）承载。',
  },
  'expandable.*': {
    owner: 'Table2.vue / core table2ExpandableBody / table2InitialExpandedKeys / table2ExpandPosition',
    reason:
      '嵌套展开配置（position/expandableOn/keyField/expandedRowKeys/expandedRowKeysExpr/expandedRowClassNameExpr/body/columnWidth）由顶层 expandable（object custom JSON）承载。',
  },
  'scroll.*': {
    owner: 'Table2.vue scrollX/scrollY（x / y）',
    reason: '滚动配置由顶层 scroll（object custom JSON）承载。',
  },
  'messages.*': {
    owner: 'Table2.vue messageText（quickSaveSuccess/quickSaveFailed/saveSuccess/saveFailed）',
    reason: '接口消息覆盖配置由顶层 messages（object custom JSON）承载，优先于内建文案。',
  },
  'headSummary[].*': {
    owner: 'Table2.vue buildSummaryRows（colSpan/fixed/cellClassName/text/tpl 等）',
    reason: '总结栏单元格配置由顶层 headSummary（array custom JSON）承载。',
  },
  'footSummary[].*': {
    owner: 'Table2.vue buildSummaryRows（colSpan/fixed/cellClassName/text/tpl 等）',
    reason: '总结栏单元格配置由顶层 footSummary（array custom JSON）承载。',
  },
  'itemBadge.*': {
    owner: 'Table2.vue itemBadge → BadgeHost',
    reason: '角标详情由顶层 itemBadge（object custom JSON）承载。',
  },
  'itemActions[].*': {
    owner: 'Table2.vue itemActions → SchemaRenderer（Action 宿主）',
    reason: '悬浮操作按钮由顶层 itemActions（array custom JSON）承载。',
  },
  'actions[].*': {
    owner: 'Table2.vue actionList → SchemaRenderer',
    reason: '操作按钮子 Schema 由顶层 actions（array custom JSON）承载。',
  },
  'quickSaveApi.*': {
    owner: 'Table2.vue submitQuickEdit → crudQuickSaveData / requestApi',
    reason: '批量保存接口由顶层 quickSaveApi（object custom api-config-control）承载。',
  },
  'quickSaveItemApi.*': {
    owner: 'Table2.vue saveImmediate → crudQuickSaveItemData / requestApi',
    reason: '即时保存接口由顶层 quickSaveItemApi（object custom api-config-control）承载。',
  },
}

export const TABLE2_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'table2',
  properties: TABLE2_PROPERTIES as ComponentContract['properties'],
  styles: TABLE2_STYLES,
  events: TABLE2_EVENTS,
  actions: TABLE2_ACTIONS,
}
