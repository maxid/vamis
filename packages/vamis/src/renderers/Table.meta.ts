import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'
import {
  createDisplayProperties,
  type DisplayGroupSpec,
  type DisplayPropertySpec,
} from './text-display-properties'

export const TABLE_EVENT = {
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
  quickEditSubmit: 'quickEditSubmit',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type TableEventName = (typeof TABLE_EVENT)[keyof typeof TABLE_EVENT]

export const TABLE_PROPERTY_SPECS: readonly DisplayPropertySpec[] = [
  { name: 'title', zh: '标题', en: 'Title', valueType: 'string', edit: 'auto' },
  { name: 'columns', zh: '列配置', en: 'Columns', valueType: 'array', edit: 'custom' },
  { name: 'source', zh: '数据源', en: 'Data source', valueType: 'string', edit: 'auto' },
  { name: 'showHeader', zh: '显示表头', en: 'Show header', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'showFooter', zh: '显示表尾', en: 'Show footer', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'showIndex', zh: '显示序号', en: 'Show index', valueType: 'boolean', edit: 'auto' },
  { name: 'placeholder', zh: '空数据提示', en: 'Empty placeholder', valueType: 'string', edit: 'auto' },
  { name: 'selectable', zh: '可勾选行', en: 'Selectable rows', valueType: 'boolean', edit: 'auto' },
  { name: 'multiple', zh: '可多选', en: 'Multiple selection', valueType: 'boolean', edit: 'auto', defaultValue: true },
  { name: 'draggable', zh: '可拖拽排序', en: 'Draggable rows', valueType: 'boolean', edit: 'auto' },
  { name: 'resizable', zh: '列宽可调整', en: 'Resizable columns', valueType: 'boolean', edit: 'auto', defaultValue: true },
  {
    name: 'columnsTogglable',
    zh: '列显隐配置',
    en: 'Column toggler',
    valueType: 'string',
    edit: 'custom',
    accepts: [true, false],
    defaultValue: 'auto',
  },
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
  { name: 'bordered', zh: '表格边框', en: 'Bordered', valueType: 'boolean', edit: 'auto' },
  { name: 'footable', zh: '移动端底部展示', en: 'Footable', valueType: 'object', edit: 'custom' },
  { name: 'autoFillHeight', zh: '高度自适应', en: 'Auto fill height', valueType: 'object', edit: 'custom' },
  {
    name: 'lazyRenderAfter',
    zh: '懒渲染阈值',
    en: 'Lazy render threshold',
    valueType: 'number',
    edit: 'auto',
    defaultValue: 100,
    editorPrecision: 0,
  },
  { name: 'persistKey', zh: '持久化键', en: 'Persist key', valueType: 'string', edit: 'auto' },
  { name: 'checkOnItemClick', zh: '点击行勾选', en: 'Check on item click', valueType: 'boolean', edit: 'auto' },
  { name: 'hideCheckToggler', zh: '隐藏勾选框', en: 'Hide check toggler', valueType: 'boolean', edit: 'auto' },
  { name: 'itemCheckableOn', zh: '行可勾选条件', en: 'Row checkable condition', valueType: 'string', edit: 'auto' },
  { name: 'itemDraggableOn', zh: '行可拖拽条件', en: 'Row draggable condition', valueType: 'string', edit: 'auto' },
  {
    name: 'reUseRow',
    zh: '行复用策略',
    en: 'Row reuse strategy',
    valueType: 'string',
    edit: 'custom',
    accepts: [false],
  },
  { name: 'expandConfig', zh: '展开配置', en: 'Expand config', valueType: 'object', edit: 'custom' },
  {
    name: 'childrenColumnName',
    zh: '子行字段名',
    en: 'Children field name',
    valueType: 'string',
    edit: 'auto',
    defaultValue: 'children',
  },
  { name: 'deferApi', zh: '懒加载接口', en: 'Defer API', valueType: 'object', edit: 'custom' },
  { name: 'combineNum', zh: '自动合并列数', en: 'Auto combine columns', valueType: 'string', edit: 'custom' },
  {
    name: 'combineFromIndex',
    zh: '合并起始列',
    en: 'Combine from index',
    valueType: 'number',
    edit: 'auto',
    editorPrecision: 0,
  },
  { name: 'prefixRow', zh: '顶部总结行', en: 'Prefix summary rows', valueType: 'array', edit: 'custom' },
  { name: 'prefixRowClassName', zh: '顶部总结行类名', en: 'Prefix row class name', valueType: 'string', edit: 'auto' },
  {
    name: 'prefixRowClassNameExpr',
    zh: '顶部总结行类名表达式',
    en: 'Prefix row class expression',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'affixRow', zh: '底部总结行', en: 'Affix summary rows', valueType: 'array', edit: 'custom' },
  { name: 'affixRowClassName', zh: '底部总结行类名', en: 'Affix row class name', valueType: 'string', edit: 'auto' },
  {
    name: 'affixRowClassNameExpr',
    zh: '底部总结行类名表达式',
    en: 'Affix row class expression',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'affixHeader', zh: '固定表头', en: 'Affix header', valueType: 'boolean', edit: 'auto' },
  { name: 'affixFooter', zh: '固定底部', en: 'Affix footer', valueType: 'boolean', edit: 'auto' },
  { name: 'rowClassName', zh: '行类名', en: 'Row class name', valueType: 'string', edit: 'auto' },
  { name: 'rowClassNameExpr', zh: '行类名表达式', en: 'Row class expression', valueType: 'string', edit: 'auto' },
  { name: 'itemBadge', zh: '行角标', en: 'Row badge', valueType: 'object', edit: 'custom' },
  { name: 'itemActions', zh: '悬浮行操作', en: 'Row hover actions', valueType: 'array', edit: 'custom' },
  { name: 'itemAction', zh: '行点击动作', en: 'Row click action', valueType: 'object', edit: 'custom' },
  { name: 'hideQuickSaveBtn', zh: '隐藏快速保存栏', en: 'Hide quick save bar', valueType: 'boolean', edit: 'auto' },
  { name: 'header', zh: '顶部区域', en: 'Header region', valueType: 'schema', edit: 'custom' },
  { name: 'footer', zh: '底部区域', en: 'Footer region', valueType: 'schema', edit: 'custom' },
  { name: 'headerToolbar', zh: '顶部工具栏', en: 'Header toolbar', valueType: 'schema', edit: 'custom' },
  { name: 'footerToolbar', zh: '底部工具栏', en: 'Footer toolbar', valueType: 'schema', edit: 'custom' },
  { name: 'actions', zh: '操作按钮', en: 'Actions', valueType: 'schema', edit: 'custom' },
  { name: 'headingClassName', zh: '标题区类名', en: 'Heading class name', valueType: 'string', edit: 'auto' },
  { name: 'tableClassName', zh: '表格类名', en: 'Table class name', valueType: 'string', edit: 'auto' },
  { name: 'headerClassName', zh: '顶部区类名', en: 'Header class name', valueType: 'string', edit: 'auto' },
  { name: 'footerClassName', zh: '底部区类名', en: 'Footer class name', valueType: 'string', edit: 'auto' },
  { name: 'toolbarClassName', zh: '工具栏类名', en: 'Toolbar class name', valueType: 'string', edit: 'auto' },
  {
    name: 'headerToolbarClassName',
    zh: '顶部工具栏类名',
    en: 'Header toolbar class name',
    valueType: 'string',
    edit: 'auto',
  },
  {
    name: 'footerToolbarClassName',
    zh: '底部工具栏类名',
    en: 'Footer toolbar class name',
    valueType: 'string',
    edit: 'auto',
  },
  { name: 'name', zh: '名称', en: 'Name', valueType: 'string', edit: 'auto' },
  {
    name: 'popOverContainerSelector',
    zh: '弹层容器选择器',
    en: 'Overlay container selector',
    valueType: 'string',
    edit: 'auto',
  },
]

export const TABLE_PROPERTIES = createDisplayProperties('Table', TABLE_PROPERTY_SPECS)

export const TABLE_STYLES: readonly ComponentStyleContract[] = []

export const TABLE_GROUPS: Readonly<Record<string, DisplayGroupSpec>> = {
  basic: { zh: '基本', en: 'Basic' },
  display: { zh: '显示', en: 'Display' },
  selection: { zh: '选择', en: 'Selection' },
  behavior: { zh: '表格行为', en: 'Table behavior' },
  tree: { zh: '嵌套与懒加载', en: 'Tree & lazy load' },
  combine: { zh: '合并与总结行', en: 'Combine & summary' },
  rows: { zh: '行样式与操作', en: 'Row styles & actions' },
  regions: { zh: '区域与工具栏', en: 'Regions & toolbar' },
  classes: { zh: '类名', en: 'Class names' },
}

function schema(titleKey: string, fields: Record<string, { type?: string }>): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {}
  for (const [name, def] of Object.entries(fields)) {
    properties[name] = {
      ...(def.type ? { type: def.type } : {}),
      title: `Table.event.data.${name}`,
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
          title: 'Table.event.data.data',
          properties: {
            item: { type: 'object', title: 'Table.event.data.item' },
            index: { type: 'number', title: 'Table.event.data.index' },
            indexPath: { type: 'string', title: 'Table.event.data.indexPath' },
          },
        },
        context: {
          type: 'object',
          title: 'Table.event.data.context',
          properties: {
            nativeEvent: { type: 'object', title: 'Table.event.data.nativeEvent' },
          },
        },
      },
    },
  ]
}

export const TABLE_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: TABLE_EVENT.selectedChange,
    eventLabel: 'Table.event.selectedChange',
    description: 'Table.event.selectedChange.description',
    dataSchema: schema('Table.event.data.data', {
      selectedItems: { type: 'array' },
      selectedIndexes: { type: 'array' },
      unSelectedItems: { type: 'array' },
    }),
  },
  {
    eventName: TABLE_EVENT.columnSort,
    eventLabel: 'Table.event.columnSort',
    description: 'Table.event.columnSort.description',
    dataSchema: schema('Table.event.data.data', {
      orderBy: { type: 'string' },
      orderDir: { type: 'string' },
    }),
  },
  {
    eventName: TABLE_EVENT.columnSearch,
    eventLabel: 'Table.event.columnSearch',
    description: 'Table.event.columnSearch.description',
    dataSchema: schema('Table.event.data.data', {
      searchName: { type: 'string' },
      searchValue: { type: 'object' },
    }),
  },
  {
    eventName: TABLE_EVENT.columnFilter,
    eventLabel: 'Table.event.columnFilter',
    description: 'Table.event.columnFilter.description',
    dataSchema: schema('Table.event.data.data', {
      filterName: { type: 'string' },
      filterValue: {},
    }),
  },
  {
    eventName: TABLE_EVENT.columnToggled,
    eventLabel: 'Table.event.columnToggled',
    description: 'Table.event.columnToggled.description',
    dataSchema: schema('Table.event.data.data', {
      columns: { type: 'array' },
    }),
  },
  {
    eventName: TABLE_EVENT.orderChange,
    eventLabel: 'Table.event.orderChange',
    description: 'Table.event.orderChange.description',
    dataSchema: schema('Table.event.data.data', {
      movedItems: { type: 'array' },
    }),
  },
  {
    eventName: TABLE_EVENT.rowClick,
    eventLabel: 'Table.event.rowClick',
    description: 'Table.event.rowClick.description',
    dataSchema: rowEventSchema(),
  },
  {
    eventName: TABLE_EVENT.rowDbClick,
    eventLabel: 'Table.event.rowDbClick',
    description: 'Table.event.rowDbClick.description',
    dataSchema: rowEventSchema(),
  },
  {
    eventName: TABLE_EVENT.rowMouseEnter,
    eventLabel: 'Table.event.rowMouseEnter',
    description: 'Table.event.rowMouseEnter.description',
    dataSchema: rowEventSchema(),
  },
  {
    eventName: TABLE_EVENT.rowMouseLeave,
    eventLabel: 'Table.event.rowMouseLeave',
    description: 'Table.event.rowMouseLeave.description',
    dataSchema: rowEventSchema(),
  },
  {
    eventName: TABLE_EVENT.quickEdit,
    eventLabel: 'Table.event.quickEdit',
    description: 'Table.event.quickEdit.description',
    dataSchema: schema('Table.event.data.data', {
      item: { type: 'object' },
      index: { type: 'number' },
      indexPath: { type: 'string' },
      name: { type: 'string' },
      value: {},
    }),
  },
  {
    eventName: TABLE_EVENT.quickEditSubmit,
    eventLabel: 'Table.event.quickEditSubmit',
    description: 'Table.event.quickEditSubmit.description',
    dataSchema: schema('Table.event.data.data', {
      rows: { type: 'array' },
      rowsDiff: { type: 'array' },
      rowsOrigin: { type: 'array' },
      indexes: { type: 'array' },
    }),
  },
  ...createHostMouseEvents('Table'),
]

export const TABLE_ACTIONS: readonly ComponentActionContract[] = [
  { actionType: 'select', actionLabel: 'Table.action.select', description: 'Table.action.select.description' },
  { actionType: 'selectAll', actionLabel: 'Table.action.selectAll', description: 'Table.action.selectAll.description' },
  { actionType: 'clearAll', actionLabel: 'Table.action.clearAll', description: 'Table.action.clearAll.description' },
  { actionType: 'initDrag', actionLabel: 'Table.action.initDrag', description: 'Table.action.initDrag.description' },
  { actionType: 'cancelDrag', actionLabel: 'Table.action.cancelDrag', description: 'Table.action.cancelDrag.description' },
  {
    actionType: 'submitQuickEdit',
    actionLabel: 'Table.action.submitQuickEdit',
    description: 'Table.action.submitQuickEdit.description',
  },
  {
    actionType: 'toggleExpanded',
    actionLabel: 'Table.action.toggleExpanded',
    description: 'Table.action.toggleExpanded.description',
  },
  {
    actionType: 'setExpanded',
    actionLabel: 'Table.action.setExpanded',
    description: 'Table.action.setExpanded.description',
  },
  { actionType: 'setValue', actionLabel: 'Table.action.setValue', description: 'Table.action.setValue.description' },
]

export interface TableNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const TABLE_NON_PROPERTY_FIELDS: Record<string, TableNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS table（alias static-table）',
    reason: '节点 type 保持 table；static-table 经渲染器 alias 索引继承同一契约。',
  },
  id: {
    owner: 'SchemaRenderer nodeId / tableApi.id',
    reason: '通用节点标识，Table.vue 以 id||name 注册 scoped tableApi；id 本身归宿主节点 id。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass + Table.vue wrapClass resolveClassName',
    reason: '作者类名同时落外层节点与 .vamis-table-wrap；通用外观 className 槽位承载，不另立顶层契约属性。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle',
    reason: 'Table.vue 根不消费 schema.style；通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：Table.vue 未调用 useCustomStyle / CustomStyle',
    reason: 'TABLE_STYLES 显式 []，不伪造 themeCss 区域；模板样式由 tableClassName 等作者类名承载。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：Table.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + TABLE_EVENTS（12 个自派事件 + click/mouseenter/mouseleave 宿主鼠标）',
    reason:
      'Table.vue 经 createVamisEvent + runOnEvent 自派本表事件；click/mouseenter/mouseleave 由外层 .vamis-node 的 SchemaRenderer 派发，互不双派。',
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
    reason: '数据主入口是 source；data 是 table2Source 共享兜底，不单列为 table 专有编辑属性。',
  },
  'columns[].*': {
    owner:
      'table-column-properties.ts TABLE_COLUMN_FIELD_SPECS + TableColumnPlugin（__table-column 节点面板）+ list-items-editor 列列表编辑器',
    reason:
      '列字段属于共享列模型片段，由顶层 columns（array custom）承载；与 TableColumnPlugin 列节点面板职责分界：组件契约只接管 columns 顶层属性。',
  },
  'expandConfig.*': {
    owner: 'Table.vue expandConfig（first/all/none/accordion）',
    reason: '嵌套展开配置由顶层 expandConfig（object custom JSON）承载。',
  },
  'autoFillHeight.*': {
    owner: 'core tableAutoFillHeight（height/maxHeight）',
    reason: '嵌套高度配置由顶层 autoFillHeight（object custom JSON）承载。',
  },
  'footable.*': {
    owner: 'core tableFootable（expand/accordion）',
    reason: '嵌套移动端配置由顶层 footable（object custom JSON）承载。',
  },
  'prefixRow[].*': {
    owner: 'core tableSummaryRows / Table.vue summaryRows',
    reason: '总结行单元格配置由顶层 prefixRow（array custom JSON）承载。',
  },
  'affixRow[].*': {
    owner: 'core tableSummaryRows / Table.vue summaryRows',
    reason: '总结行单元格配置由顶层 affixRow（array custom JSON）承载。',
  },
  'itemBadge.*': {
    owner: 'Table.vue itemBadge → BadgeHost',
    reason: '角标详情由顶层 itemBadge（object custom JSON）承载。',
  },
  'itemActions[].*': {
    owner: 'Table.vue itemActions → SchemaRenderer（Action 宿主）',
    reason: '悬浮操作按钮由顶层 itemActions（array custom JSON）承载。',
  },
  'itemAction.*': {
    owner: 'Table.vue itemAction → runHostAction',
    reason: '整行动作由顶层 itemAction（object custom JSON）承载。',
  },
  'header.*': {
    owner: 'Table.vue headerNodes → SchemaRenderer',
    reason: '顶部区域子 Schema 由顶层 header（schema custom JSON）承载。',
  },
  'footer.*': {
    owner: 'Table.vue footerNodes → SchemaRenderer',
    reason: '底部区域子 Schema 由顶层 footer（schema custom JSON）承载。',
  },
  'headerToolbar[].*': {
    owner: 'Table.vue actionBarItems → SchemaRenderer',
    reason: '顶部工具栏子 Schema 由顶层 headerToolbar（schema custom JSON）承载。',
  },
  'footerToolbar[].*': {
    owner: 'Table.vue footerActionItems → SchemaRenderer',
    reason: '底部工具栏子 Schema 由顶层 footerToolbar（schema custom JSON）承载。',
  },
  'actions[].*': {
    owner: 'Table.vue actionBarItems / footerActionItems → SchemaRenderer（含 export-excel）',
    reason: '操作按钮子 Schema 由顶层 actions（schema custom JSON）承载。',
  },
  'deferApi.*': {
    owner: 'Table.vue loadDeferredRow → requestApi',
    reason: 'API 配置由顶层 deferApi（object custom api-config-control）承载。',
  },
}

export const TABLE_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'table',
  scenarioTypes: ['static-table'],
  properties: TABLE_PROPERTIES as ComponentContract['properties'],
  styles: TABLE_STYLES,
  events: TABLE_EVENTS,
  actions: TABLE_ACTIONS,
}
