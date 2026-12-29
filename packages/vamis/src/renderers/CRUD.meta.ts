import type {
  ComponentActionContract,
  ComponentContract,
  ComponentEventContract,
  ComponentPropertyContract,
  ComponentStyleContract,
} from '../component-contract'
import { createHostMouseEvents } from './host-mouse-events'

export const CRUD_EVENT = {
  selectedChange: 'selectedChange',
  columnToggled: 'columnToggled',
  rowClick: 'rowClick',
  quickSaveSucc: 'quickSaveSucc',
  quickSaveFail: 'quickSaveFail',
  quickSaveItemSucc: 'quickSaveItemSucc',
  quickSaveItemFail: 'quickSaveItemFail',
  click: 'click',
  mouseenter: 'mouseenter',
  mouseleave: 'mouseleave',
} as const

export type CrudEventName = (typeof CRUD_EVENT)[keyof typeof CRUD_EVENT]

function prop(
  name: string,
  valueType: ComponentPropertyContract['valueType'],
  edit: ComponentPropertyContract['edit'],
  extra: Partial<ComponentPropertyContract> = {},
): ComponentPropertyContract {
  return { name, labelKey: `CRUD.property.${name}`, valueType, edit, ...extra }
}

export const CRUD_PROPERTIES: readonly ComponentPropertyContract[] = [
  prop('title', 'string', 'auto'),
  prop('name', 'string', 'auto'),
  prop('mode', 'string', 'auto', {
    defaultValue: 'table',
    options: [
      { labelKey: 'CRUD.property.mode.option.table', value: 'table' },
      { labelKey: 'CRUD.property.mode.option.cards', value: 'cards' },
      { labelKey: 'CRUD.property.mode.option.list', value: 'list' },
    ],
  }),
  prop('columns', 'array', 'custom'),
  prop('filter', 'schema', 'custom'),
  prop('filterTogglable', 'string', 'custom', { accepts: [true, false] }),
  prop('filterDefaultVisible', 'boolean', 'auto', { defaultValue: true }),
  prop('selectable', 'boolean', 'auto'),
  prop('multiple', 'boolean', 'auto', { defaultValue: true }),
  prop('checkOnItemClick', 'boolean', 'auto'),
  prop('checkAll', 'boolean', 'auto', { defaultValue: true }),
  prop('hideCheckToggler', 'boolean', 'auto'),
  prop('itemClassName', 'string', 'auto'),
  prop('syncLocation', 'boolean', 'auto'),
  prop('primaryField', 'string', 'auto', { defaultValue: 'id' }),
  prop('keepItemSelectionOnPageChange', 'boolean', 'auto'),
  prop('strictMode', 'boolean', 'auto'),
  prop('maxTagCount', 'number', 'auto', { editorPrecision: 0 }),
  prop('overflowTagPopover', 'object', 'custom'),
  prop('popOverContainerSelector', 'string', 'auto'),
  prop('childrenColumnName', 'string', 'auto', { defaultValue: 'children' }),
  prop('expandConfig', 'object', 'custom'),
  prop('enlargeWithGallary', 'boolean', 'auto', { defaultValue: true }),
  prop('bulkActions', 'array', 'custom'),
  prop('itemAction', 'object', 'custom'),
  prop('headerToolbar', 'schema', 'custom'),
  prop('footerToolbar', 'schema', 'custom'),
  prop('alwaysShowPagination', 'boolean', 'auto'),
  prop('card', 'object', 'custom'),
  prop('listItem', 'schema', 'custom'),
  prop('api', 'object', 'custom'),
  prop('source', 'string', 'auto'),
  prop('quickSaveApi', 'object', 'custom'),
  prop('quickSaveItemApi', 'object', 'custom'),
  prop('saveImmediately', 'boolean', 'auto'),
  prop('hideQuickSaveBtn', 'boolean', 'auto'),
  prop('reload', 'string', 'auto'),
  prop('messages', 'object', 'custom'),
  prop('loadingConfig', 'object', 'custom'),
  prop('loadDataOnce', 'boolean', 'auto'),
  prop('loadDataOnceFetchOnFilter', 'boolean', 'auto', { defaultValue: true }),
  prop('matchFunc', 'string', 'auto'),
  prop('perPage', 'number', 'auto', { defaultValue: 10, editorPrecision: 0 }),
  prop('perPageAvailable', 'array', 'custom'),
  prop('loadMoreProps', 'object', 'custom'),
  prop('dataAppendTo', 'string', 'auto', {
    defaultValue: 'bottom',
    options: [
      { labelKey: 'CRUD.property.dataAppendTo.option.top', value: 'top' },
      { labelKey: 'CRUD.property.dataAppendTo.option.bottom', value: 'bottom' },
    ],
  }),
  prop('columnsTogglable', 'string', 'custom', { accepts: [true, false], defaultValue: 'auto' }),
  prop('headingClassName', 'string', 'auto'),
  prop('tableClassName', 'string', 'auto'),
  prop('headerClassName', 'string', 'auto'),
  prop('footerClassName', 'string', 'auto'),
  prop('toolbarClassName', 'string', 'auto'),
  prop('headerToolbarClassName', 'string', 'auto'),
  prop('footerToolbarClassName', 'string', 'auto'),
  prop('labelField', 'string', 'auto'),
  prop('valueField', 'string', 'auto'),
]

export const CRUD_STYLES: readonly ComponentStyleContract[] = []

function dataSchema(fields: Record<string, { type?: string }>): Array<Record<string, unknown>> {
  const properties: Record<string, unknown> = {}
  for (const [name, def] of Object.entries(fields)) {
    properties[name] = {
      ...(def.type ? { type: def.type } : {}),
      title: `CRUD.event.data.${name}`,
    }
  }
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'CRUD.event.data.data',
          properties,
        },
      },
    },
  ]
}

function rowClickSchema(): Array<Record<string, unknown>> {
  return [
    {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          title: 'CRUD.event.data.data',
          properties: {
            item: { type: 'object', title: 'CRUD.event.data.item' },
            index: { type: 'number', title: 'CRUD.event.data.index' },
            indexPath: { type: 'string', title: 'CRUD.event.data.indexPath' },
          },
        },
        context: {
          type: 'object',
          title: 'CRUD.event.data.context',
          properties: {
            nativeEvent: { type: 'object', title: 'CRUD.event.data.nativeEvent' },
          },
        },
      },
    },
  ]
}

export const CRUD_EVENTS: readonly ComponentEventContract[] = [
  {
    eventName: CRUD_EVENT.selectedChange,
    eventLabel: 'CRUD.event.selectedChange',
    description: 'CRUD.event.selectedChange.description',
    dataSchema: dataSchema({
      selectedItems: { type: 'array' },
      selectedIndexes: { type: 'array' },
      unSelectedItems: { type: 'array' },
    }),
  },
  {
    eventName: CRUD_EVENT.columnToggled,
    eventLabel: 'CRUD.event.columnToggled',
    description: 'CRUD.event.columnToggled.description',
    dataSchema: dataSchema({ columns: { type: 'array' } }),
  },
  {
    eventName: CRUD_EVENT.rowClick,
    eventLabel: 'CRUD.event.rowClick',
    description: 'CRUD.event.rowClick.description',
    dataSchema: rowClickSchema(),
  },
  {
    eventName: CRUD_EVENT.quickSaveSucc,
    eventLabel: 'CRUD.event.quickSaveSucc',
    description: 'CRUD.event.quickSaveSucc.description',
    dataSchema: dataSchema({
      rows: { type: 'array' },
      rowsDiff: { type: 'array' },
      indexes: { type: 'array' },
      rowsOrigin: { type: 'array' },
      unModifiedItems: { type: 'array' },
      ids: { type: 'string' },
      result: {},
    }),
  },
  {
    eventName: CRUD_EVENT.quickSaveFail,
    eventLabel: 'CRUD.event.quickSaveFail',
    description: 'CRUD.event.quickSaveFail.description',
    dataSchema: dataSchema({ error: {} }),
  },
  {
    eventName: CRUD_EVENT.quickSaveItemSucc,
    eventLabel: 'CRUD.event.quickSaveItemSucc',
    description: 'CRUD.event.quickSaveItemSucc.description',
    dataSchema: dataSchema({
      item: { type: 'object' },
      modified: { type: 'object' },
      origin: { type: 'object' },
      result: {},
    }),
  },
  {
    eventName: CRUD_EVENT.quickSaveItemFail,
    eventLabel: 'CRUD.event.quickSaveItemFail',
    description: 'CRUD.event.quickSaveItemFail.description',
    dataSchema: dataSchema({ error: {} }),
  },
  ...createHostMouseEvents('CRUD'),
]

export const CRUD_ACTIONS: readonly ComponentActionContract[] = [
  {
    actionType: 'submitQuickEdit',
    actionLabel: 'CRUD.action.submitQuickEdit',
    description: 'CRUD.action.submitQuickEdit.description',
  },
  {
    actionType: 'discardQuickEdit',
    actionLabel: 'CRUD.action.discardQuickEdit',
    description: 'CRUD.action.discardQuickEdit.description',
  },
  {
    actionType: 'cancelQuickEdit',
    actionLabel: 'CRUD.action.cancelQuickEdit',
    description: 'CRUD.action.cancelQuickEdit.description',
  },
]

export interface CrudNonPropertyFieldMeta {
  owner: string
  reason: string
}

export const CRUD_NON_PROPERTY_FIELDS: Record<string, CrudNonPropertyFieldMeta> = {
  type: {
    owner: 'SchemaRenderer / RENDERER_DEFS crud',
    reason: '节点 type 保持 crud；crud2 是独立手写渲染器，不属于本 canonic 的场景类型。',
  },
  id: {
    owner: 'SchemaRenderer nodeId / CRUD.vue crudApi.id',
    reason: '通用节点标识与动作 componentId 定位；CRUD.vue 以 id||name 注册 scoped API。',
  },
  className: {
    owner: 'SchemaRenderer 外层 .vamis-node nodeClass（CRUD.vue 根 .vamis-crud 不读 schema.className）',
    reason: '通用外观 className 槽位编辑，不另立顶层契约属性。',
  },
  style: {
    owner: 'SchemaRenderer 外层 nodeStyle（CRUD.vue 未消费 schema.style）',
    reason: '通用内联样式由外观槽位编辑。',
  },
  themeCss: {
    owner: '无运行时挂载：CRUD.vue 未调用 useCustomStyle/CustomStyle',
    reason: 'CRUD_STYLES 显式 []，不伪造 themeCss 区域；作者类名由 headingClassName/tableClassName 等顶层属性承载。',
  },
  wrapperCustomStyle: {
    owner: '无运行时挂载：CRUD.vue 未调用 useCustomStyle',
    reason: '不声明 selectors，原值透传保真。',
  },
  onEvent: {
    owner: '事件页 EventEditor + CRUD_EVENTS（selectedChange/columnToggled/rowClick/quickSave* + 3 宿主鼠标）',
    reason:
      '未迁移拖拽排序（drag-toggler 关闭、orderChange 不从契约宣称）；卡片模式仍把 selected/rowClick/orderChange 透传给内层 Cards，selectedChange 由 CRUD 自身在任意模式真实派发。',
  },
  visible: {
    owner: '属性页其他页公共状态组 stateGroup + SchemaRenderer visible',
    reason: '公共状态组提供可见开关。',
  },
  visibleOn: {
    owner: '属性页其他页公共状态组 stateGroup + SchemaRenderer isVisible',
    reason: '公共状态组提供条件显示表达式。',
  },
  data: {
    owner: 'core crudHost resolveTableSource 的静态数组兜底',
    reason: '数据主入口是 api/source；data 仅作本地静态数组兜底，不单列为 CRUD 专有编辑属性。',
  },
  value: {
    owner: 'Picker.vue 注入的已选值协议 + CRUD.vue seedSelectionFromValue',
    reason: '编辑器内部选择器回填协议（Picker 写入 value），不是作者态 CRUD 专有属性。',
  },
  pickerMode: {
    owner: 'Picker.vue 注入 pickerMode + CRUD.vue 选择行为开关',
    reason: '选择器组件间协议字段，作者不直接配置，由 Picker 注入。',
  },
  __pickerOnSelect: {
    owner: 'Picker.vue 注入回调 + CRUD.vue notifyPickerSelection',
    reason: '函数型内部回调，不可 JSON 序列化，不进入契约属性。',
  },
  'columns[].*': {
    owner: 'table-column-properties.ts TABLE_COLUMN_FIELD_SPECS + TableColumnPlugin + CRUD 列列表编辑器',
    reason: '列字段属于共享列模型片段，由顶层 columns（array custom）承载。',
  },
  'filter.*': {
    owner: 'CRUD.vue filterFormSchema → SchemaRenderer（Form）',
    reason: '过滤器表单子 Schema 由顶层 filter（schema custom JSON）承载。',
  },
  'card.*': {
    owner: 'CRUD.vue cards mode → Cards / Card',
    reason: '卡片配置由顶层 card（object custom JSON）承载。',
  },
  'listItem.*': {
    owner: 'CRUD.vue list mode → List',
    reason: '列表项配置由顶层 listItem（schema custom JSON）承载。',
  },
  'bulkActions[].*': {
    owner: 'CRUD.vue bulkActionSchema → SchemaRenderer（Action）',
    reason: '批量操作按钮数组由顶层 bulkActions（array custom JSON）承载。',
  },
  'itemAction.*': {
    owner: 'CRUD.vue onCrudRowClick → runHostAction',
    reason: '整行点击动作由顶层 itemAction（object custom JSON）承载。',
  },
  'headerToolbar[].*': {
    owner: 'CRUD.vue toolbarNode → SchemaRenderer / 内置关键字',
    reason: '顶部工具栏子 Schema 由顶层 headerToolbar（schema custom JSON）承载。',
  },
  'footerToolbar[].*': {
    owner: 'CRUD.vue footerNodeSchema → SchemaRenderer / 内置关键字',
    reason: '底部工具栏子 Schema 由顶层 footerToolbar（schema custom JSON）承载。',
  },
  'expandConfig.*': {
    owner: 'CRUD.vue expandConfig（expand/expandAll/accordion）',
    reason: '嵌套展开配置由顶层 expandConfig（object custom JSON）承载。',
  },
  'overflowTagPopover.*': {
    owner: 'CRUD.vue selectionOverflowTooltip → VamisTooltipLayer',
    reason: '已选标签溢出浮层配置由顶层 overflowTagPopover（object custom JSON）承载。',
  },
  'messages.*': {
    owner: 'CRUD.vue crudMessage（quickSaveSuccess/quickSaveFailed/saveSuccess/saveFailed）',
    reason: '提示文案映射由顶层 messages（object custom JSON）承载，业务字符串不翻译。',
  },
  'loadingConfig.*': {
    owner: 'CRUD.vue spinnerSchema → Spinner（loadingConfig 契约）',
    reason: '加载中配置由顶层 loadingConfig（object custom JSON）承载。',
  },
  'loadMoreProps.*': {
    owner: 'CRUD.vue loadMoreProps（contentText/showIcon/showText/dataAppendTo）',
    reason: '加载更多配置由顶层 loadMoreProps（object custom JSON）承载。',
  },
  'api.*': {
    owner: 'CRUD.vue reload/loadMore → requestApi',
    reason: 'API 配置统一由顶层 api（object custom api-config-control）承载。',
  },
  'quickSaveApi.*': {
    owner: 'CRUD.vue submitQuickEdit → requestApi',
    reason: 'API 配置统一由顶层 quickSaveApi（object custom api-config-control）承载。',
  },
  'quickSaveItemApi.*': {
    owner: 'CRUD.vue saveQuickItem → requestApi',
    reason: 'API 配置统一由顶层 quickSaveItemApi（object custom api-config-control）承载。',
  },
  autoGenerateFilter: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '查询区自动生成尚未实现，不虚报能力。',
  },
  initFetch: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: 'CRUD 挂载时有 api 即拉取，无 initFetch 开关。',
  },
  initFetchOn: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '未实现初始化请求条件。',
  },
  interval: {
    owner: 'CRUD.vue fetchData / schedulePolling',
    reason: '成功后链式 setTimeout 自动轮询，间隔夹紧 Math.max(interval, 1000)，非正数或非法值不轮询。',
  },
  silentPolling: {
    owner: 'CRUD.vue fetchData silent 参数',
    reason: '轮询静默拉取不置 store.fetching，不闪 loading 遮罩，原地更新列表数据。',
  },
  stopAutoRefreshWhen: {
    owner: 'CRUD.vue shouldStopPolling → evalExpression',
    reason: '表达式为真时暂停自动轮询调度。',
  },
  stopAutoRefreshWhenModalIsOpen: {
    owner: 'CRUD.vue overlay.state 监听 + shouldStopPolling',
    reason: 'dialog/drawer 弹层打开时清除轮询 timer 并暂停，全部关闭后按间隔恢复轮询。',
  },
  draggable: {
    owner: 'Amis 文档属性；CRUD.vue 未消费（行拖拽排序 backlog #41）',
    reason: '行拖拽排序未实现，orderChange 不进入契约事件。',
  },
  resizable: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '列宽拖拽未实现。',
  },
  itemDraggableOn: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '行拖拽排序未实现。',
  },
  saveOrderApi: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '行拖拽排序未实现。',
  },
  orderBy: {
    owner: 'Amis 文档属性；CRUD.vue 未从 schema 读默认排序',
    reason: '排序仅由列点击写入 store.query。',
  },
  orderDir: {
    owner: 'Amis 文档属性；CRUD.vue 未从 schema 读默认排序',
    reason: '排序仅由列点击写入 store.query。',
  },
  defaultParams: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '默认查询参数未实现，使用 filter 表单值。',
  },
  pageField: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '分页参数固定 page/perPage。',
  },
  perPageField: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '分页参数固定 page/perPage。',
  },
  totalField: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '响应解析固定使用 core parseListPayload。',
  },
  pageDirectionField: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '未实现分页方向字段。',
  },
  orderField: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '行拖拽排序未实现。',
  },
  affixHeader: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '表头吸顶未实现。',
  },
  affixFooter: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '底栏吸底未实现。',
  },
  itemActions: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '悬浮行操作未实现。',
  },
  labelTpl: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '已选标签固定使用 labelField/valueField。',
  },
  maxKeepItemSelectionLength: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '未实现选择上限。',
  },
  maxItemSelectionLength: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '未实现选择上限。',
  },
  autoFillHeight: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '未实现高度自适应。',
  },
  canAccessSuperData: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '未实现上层数据继承开关。',
  },
  parsePrimitiveQuery: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: 'URL query 解析固定按字符串处理。',
  },
  autoJumpToTopOnPagerChange: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '翻页不自动回顶。',
  },
  syncResponse2Query: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '响应数据不回填过滤表单。',
  },
  resetPageAfterAjaxItemAction: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '行内 ajax 动作后不自动重置页码。',
  },
  deferApi: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: '嵌套懒加载未实现。',
  },
  placeholder: {
    owner: 'Amis 文档属性；CRUD.vue 空态固定使用 placeholder.noData',
    reason: '空数据提示不支持自定义占位。',
  },
  header: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: 'CRUD 仅支持 title / headerToolbar，不渲染 header 区域。',
  },
  footer: {
    owner: 'Amis 文档属性；CRUD.vue 未消费',
    reason: 'CRUD 仅支持 footerToolbar，不渲染 footer 区域。',
  },
  rowSelection: {
    owner: 'CRUD2.vue 消费；CRUD.vue 未消费',
    reason: '属于独立渲染器 crud2，不在 crud canonical 范围。',
  },
  pickerSchema: {
    owner: 'Picker.vue 注入 CRUD 的容器属性，CRUD.vue 未消费',
    reason: '属于 Picker 自身模式配置，非 CRUD 属性。',
  },
}

export const CRUD_CONTRACT: ComponentContract = {
  protocol: 1,
  type: 'crud',
  properties: CRUD_PROPERTIES,
  styles: CRUD_STYLES,
  events: CRUD_EVENTS,
  actions: CRUD_ACTIONS,
}
