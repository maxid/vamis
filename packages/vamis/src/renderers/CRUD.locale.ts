import type { LocaleConfig } from '@maxid-open/vamis-core'
import { hostMouseEventLocalePair } from './host-mouse-events'

export const CRUD_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'CRUD.runtime.removeSelected': '移除 {{label}}',
    'CRUD.runtime.expandAll': '展开全部',
    'CRUD.runtime.loadMore': '点击加载更多',
    'CRUD.runtime.loading': '加载中...',
    'CRUD.runtime.noMore': '没有更多数据了',
    'CRUD.runtime.loadFailed': '加载失败',
    'CRUD.runtime.exportCsvFailed': '导出 CSV 失败',
    'CRUD.runtime.quickSaveItemApiRequired': '快速保存单条数据需要配置 quickSaveItemApi！',
    'CRUD.runtime.quickSaveApiRequired': '快速保存需要配置 quickSaveApi！',
  },
  'en-US': {
    'CRUD.runtime.removeSelected': 'Remove {{label}}',
    'CRUD.runtime.expandAll': 'Expand all',
    'CRUD.runtime.loadMore': 'Click to load more',
    'CRUD.runtime.loading': 'Loading...',
    'CRUD.runtime.noMore': 'No more data',
    'CRUD.runtime.loadFailed': 'Load failed',
    'CRUD.runtime.exportCsvFailed': 'Failed to export CSV',
    'CRUD.runtime.quickSaveItemApiRequired': 'quickSaveItemApi is required to save a single row!',
    'CRUD.runtime.quickSaveApiRequired': 'quickSaveApi is required for quick save!',
  },
}

const host = hostMouseEventLocalePair('CRUD')

const CRUD_PROPERTY_LOCALES: Record<string, { zh: string; en: string }> = {
  title: { zh: '标题', en: 'Title' },
  name: { zh: '名称', en: 'Name' },
  mode: { zh: '展示模式', en: 'Display mode' },
  'mode.option.table': { zh: '表格', en: 'Table' },
  'mode.option.cards': { zh: '卡片', en: 'Cards' },
  'mode.option.list': { zh: '列表', en: 'List' },
  columns: { zh: '列配置', en: 'Columns' },
  filter: { zh: '查询条件表单', en: 'Filter form' },
  filterTogglable: { zh: '查询条件可收起', en: 'Collapsible filter' },
  filterDefaultVisible: { zh: '默认展示查询条件', en: 'Show filter by default' },
  selectable: { zh: '开启选择', en: 'Selectable rows' },
  multiple: { zh: '开启多选', en: 'Multiple selection' },
  checkOnItemClick: { zh: '点击行勾选', en: 'Check on row click' },
  checkAll: { zh: '默认全选', en: 'Check all by default' },
  hideCheckToggler: { zh: '隐藏全选控件', en: 'Hide check toggler' },
  itemClassName: { zh: '列表项类名', en: 'Item class name' },
  syncLocation: { zh: '同步地址栏', en: 'Sync location' },
  primaryField: { zh: '指定主键', en: 'Primary field' },
  keepItemSelectionOnPageChange: { zh: '翻页保留选择', en: 'Keep selection across pages' },
  strictMode: { zh: '严格主键比较', en: 'Strict key comparison' },
  maxTagCount: { zh: '已选标签最大数量', en: 'Max selected tags' },
  overflowTagPopover: { zh: '已选溢出浮层', en: 'Selection overflow popover' },
  popOverContainerSelector: { zh: '弹层容器选择器', en: 'Overlay container selector' },
  childrenColumnName: { zh: '子行字段名', en: 'Children field name' },
  expandConfig: { zh: '展开配置', en: 'Expand config' },
  enlargeWithGallary: { zh: '聚合图片预览', en: 'Aggregate image gallery' },
  bulkActions: { zh: '批量操作', en: 'Bulk actions' },
  itemAction: { zh: '行点击动作', en: 'Row click action' },
  headerToolbar: { zh: '顶部工具栏', en: 'Header toolbar' },
  footerToolbar: { zh: '底部工具栏', en: 'Footer toolbar' },
  alwaysShowPagination: { zh: '总是展示分页', en: 'Always show pagination' },
  card: { zh: '卡片配置', en: 'Card schema' },
  listItem: { zh: '列表项配置', en: 'List item schema' },
  api: { zh: '数据拉取接口', en: 'Fetch API' },
  source: { zh: '静态数据源', en: 'Static data source' },
  quickSaveApi: { zh: '快速保存接口', en: 'Quick save API' },
  quickSaveItemApi: { zh: '快速保存单条接口', en: 'Quick save item API' },
  saveImmediately: { zh: '行修改即时保存', en: 'Save row edits immediately' },
  hideQuickSaveBtn: { zh: '隐藏快速保存提示', en: 'Hide quick save bar' },
  reload: { zh: '保存后刷新目标', en: 'Refresh target after save' },
  messages: { zh: '消息提示', en: 'Messages' },
  loadingConfig: { zh: '加载中配置', en: 'Loading config' },
  loadDataOnce: { zh: '一次性拉取数据', en: 'Load all data once' },
  loadDataOnceFetchOnFilter: { zh: '前端过滤时重新拉取', en: 'Refetch when filtering loaded data' },
  matchFunc: { zh: '自定义匹配函数', en: 'Custom match function' },
  perPage: { zh: '每页条数', en: 'Rows per page' },
  perPageAvailable: { zh: '可选每页条数', en: 'Available page sizes' },
  loadMoreProps: { zh: '加载更多配置', en: 'Load more config' },
  dataAppendTo: { zh: '加载更多追加位置', en: 'Load more append position' },
  'dataAppendTo.option.top': { zh: '顶部', en: 'Top' },
  'dataAppendTo.option.bottom': { zh: '底部', en: 'Bottom' },
  columnsTogglable: { zh: '列显隐配置', en: 'Column toggler' },
  headingClassName: { zh: '标题区类名', en: 'Heading class name' },
  tableClassName: { zh: '表格类名', en: 'Table class name' },
  headerClassName: { zh: '顶部区类名', en: 'Header class name' },
  footerClassName: { zh: '底部区类名', en: 'Footer class name' },
  toolbarClassName: { zh: '工具栏类名', en: 'Toolbar class name' },
  headerToolbarClassName: { zh: '顶部工具栏类名', en: 'Header toolbar class name' },
  footerToolbarClassName: { zh: '底部工具栏类名', en: 'Footer toolbar class name' },
  labelField: { zh: '标签字段', en: 'Label field' },
  valueField: { zh: '值字段', en: 'Value field' },
}

const CRUD_GROUP_LOCALES: Record<string, { zh: string; en: string }> = {
  basic: { zh: '常用设置', en: 'Common settings' },
  batch: { zh: '批量操作', en: 'Batch actions' },
  'api.config': { zh: '接口配置', en: 'API configuration' },
  'api.fetch': { zh: '拉取与分页', en: 'Fetch & pagination' },
  list: { zh: '列表', en: 'List' },
  toolbar: { zh: '工具栏', en: 'Toolbar' },
  classes: { zh: '区域样式', en: 'Region styles' },
  data: { zh: '数据映射', en: 'Data mapping' },
}

const CRUD_EVENT_LOCALES: Record<string, { zh: string; en: string }> = {
  'selectedChange': { zh: '选择表格项', en: 'Selection changed' },
  'selectedChange.description': {
    zh: '选择表格项变化时触发；event.data 含 selectedItems、selectedIndexes 与 unSelectedItems。',
    en: 'Triggered when row selection changes; event.data includes selectedItems, selectedIndexes and unSelectedItems.',
  },
  'columnToggled': { zh: '列显示变化', en: 'Column toggled' },
  'columnToggled.description': {
    zh: '切换列显隐时触发；event.data.columns 为当前显示的列配置。',
    en: 'Triggered when visible columns change; event.data.columns lists the visible columns.',
  },
  'rowClick': { zh: '行单击', en: 'Row click' },
  'rowClick.description': {
    zh: '单击表格行时触发；event.data 含 item、index、indexPath 并带原生鼠标事件。',
    en: 'Triggered when a row is clicked; event.data includes item, index, indexPath and carries the native mouse event.',
  },
  'quickSaveSucc': { zh: '快速保存成功', en: 'Quick save succeeded' },
  'quickSaveSucc.description': {
    zh: '批量快速保存成功后触发；event.data 含 rows、rowsDiff、indexes、rowsOrigin 与接口 result。',
    en: 'Triggered after batched quick save succeeds; event.data includes rows, rowsDiff, indexes, rowsOrigin and the API result.',
  },
  'quickSaveFail': { zh: '快速保存失败', en: 'Quick save failed' },
  'quickSaveFail.description': {
    zh: '批量快速保存失败后触发；event.data 含 error。',
    en: 'Triggered after batched quick save fails; event.data includes error.',
  },
  'quickSaveItemSucc': { zh: '行快速保存成功', en: 'Row quick save succeeded' },
  'quickSaveItemSucc.description': {
    zh: '单行快速保存成功后触发；event.data 含 item、modified、origin 与接口 result。',
    en: 'Triggered after a row quick save succeeds; event.data includes item, modified, origin and the API result.',
  },
  'quickSaveItemFail': { zh: '行快速保存失败', en: 'Row quick save failed' },
  'quickSaveItemFail.description': {
    zh: '单行快速保存失败后触发；event.data 含 error。',
    en: 'Triggered after a row quick save fails; event.data includes error.',
  },
}

const CRUD_DATA_LOCALES: Record<string, { zh: string; en: string }> = {
  data: { zh: '事件数据', en: 'Event data' },
  selectedItems: { zh: '已选择行', en: 'Selected rows' },
  selectedIndexes: { zh: '已选择行索引', en: 'Selected row paths' },
  unSelectedItems: { zh: '未选择行', en: 'Unselected rows' },
  columns: { zh: '当前显示列', en: 'Visible columns' },
  item: { zh: '行数据', en: 'Row item' },
  index: { zh: '行索引', en: 'Row index' },
  indexPath: { zh: '行索引路径', en: 'Row index path' },
  rows: { zh: '修改后的行集合', en: 'Modified rows' },
  rowsDiff: { zh: '行差异', en: 'Row diffs' },
  indexes: { zh: '修改行索引', en: 'Modified row indexes' },
  rowsOrigin: { zh: '原始行数据', en: 'Original rows' },
  unModifiedItems: { zh: '未修改行', en: 'Unmodified rows' },
  ids: { zh: '主键拼接', en: 'Joined primary keys' },
  result: { zh: '接口返回数据', en: 'API result' },
  modified: { zh: '修改的部分', en: 'Modified fields' },
  origin: { zh: '原始数据', en: 'Original data' },
  error: { zh: '错误原因', en: 'Error reason' },
}

const CRUD_ACTION_LOCALES: Record<string, { zh: string; en: string }> = {
  submitQuickEdit: { zh: '提交快速编辑', en: 'Submit quick edit' },
  'submitQuickEdit.description': {
    zh: '提交 CRUD 行内快速编辑的未保存修改。',
    en: 'Submit pending quick-edit changes in CRUD rows.',
  },
  discardQuickEdit: { zh: '放弃快速编辑', en: 'Discard quick edit' },
  'discardQuickEdit.description': {
    zh: '还原 CRUD 行内快速编辑的未提交修改。',
    en: 'Restore unsubmitted quick-edit changes in CRUD rows.',
  },
  cancelQuickEdit: { zh: '取消快速编辑', en: 'Cancel quick edit' },
  'cancelQuickEdit.description': {
    zh: '放弃快速编辑的别名动作。',
    en: 'Alias of discardQuickEdit.',
  },
}

function buildLocale(language: 'zh' | 'en', hostPack: LocaleConfig): LocaleConfig {
  const out: LocaleConfig = { ...hostPack }
  for (const [key, pair] of Object.entries(CRUD_PROPERTY_LOCALES)) {
    out[`CRUD.property.${key}`] = pair[language]
  }
  for (const [key, pair] of Object.entries(CRUD_GROUP_LOCALES)) {
    out[`CRUD.group.${key}`] = pair[language]
  }
  for (const [key, pair] of Object.entries(CRUD_EVENT_LOCALES)) {
    out[`CRUD.event.${key}`] = pair[language]
  }
  for (const [key, pair] of Object.entries(CRUD_DATA_LOCALES)) {
    out[`CRUD.event.data.${key}`] = pair[language]
  }
  for (const [key, pair] of Object.entries(CRUD_ACTION_LOCALES)) {
    out[`CRUD.action.${key}`] = pair[language]
  }
  out['CRUD.column.label'] = language === 'zh' ? '列名' : 'Column label'
  out['CRUD.column.name'] = language === 'zh' ? '字段名' : 'Field name'
  return out
}

export const CRUD_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...buildLocale('zh', host.zh),
    ...CRUD_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...buildLocale('en', host.en),
    ...CRUD_RUNTIME_LOCALES['en-US'],
  },
}
