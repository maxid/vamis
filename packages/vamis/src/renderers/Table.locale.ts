import type { LocaleConfig } from '@maxid-open/vamis-core'
import { createTableColumnLocalePair } from './table-column-properties'
import { TABLE_GROUPS, TABLE_PROPERTY_SPECS } from './Table.meta'
import { createDisplayLocalePair } from './text-display-properties'

/** Table 运行时内置文案（SFC setup 注册；cover:false 不覆盖宿主预置）。 */
export const TABLE_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Table.runtime.loadFailed': '加载失败',
    'Table.runtime.deferLoadFailedRetry': '加载失败，点击重试（{{error}}）',
    'Table.runtime.retry': '重试',
    'Table.runtime.indexColumn': '序号',
    'Table.runtime.expandAll': '展开全部',
    'Table.runtime.sortColumn': '排序{{col}}',
    'Table.runtime.searchColumn': '搜索{{label}}',
    'Table.runtime.filterColumn': '筛选{{label}}',
    'Table.runtime.columnDisplay': '列显示',
    'Table.runtime.columnDisplayTip': '点击选择显示列',
  },
  'en-US': {
    'Table.runtime.loadFailed': 'Load failed',
    'Table.runtime.deferLoadFailedRetry': 'Load failed, click to retry ({{error}})',
    'Table.runtime.retry': 'Retry',
    'Table.runtime.indexColumn': 'Index',
    'Table.runtime.expandAll': 'Expand all',
    'Table.runtime.sortColumn': 'Sort {{col}}',
    'Table.runtime.searchColumn': 'Search {{label}}',
    'Table.runtime.filterColumn': 'Filter {{label}}',
    'Table.runtime.columnDisplay': 'Columns',
    'Table.runtime.columnDisplayTip': 'Click to choose visible columns',
  },
}

const TABLE_EVENT_LOCALE: Record<string, { zh: string; en: string }> = {
  selectedChange: { zh: '选中项变更', en: 'Selection changed' },
  columnSort: { zh: '列排序', en: 'Column sort' },
  columnSearch: { zh: '列搜索', en: 'Column search' },
  columnFilter: { zh: '列筛选', en: 'Column filter' },
  columnToggled: { zh: '列显隐变更', en: 'Column toggled' },
  orderChange: { zh: '拖拽排序', en: 'Order changed' },
  rowClick: { zh: '行点击', en: 'Row click' },
  rowDbClick: { zh: '行双击', en: 'Row double click' },
  rowMouseEnter: { zh: '行鼠标移入', en: 'Row mouse enter' },
  rowMouseLeave: { zh: '行鼠标移出', en: 'Row mouse leave' },
  quickEdit: { zh: '快速编辑', en: 'Quick edit' },
  quickEditSubmit: { zh: '快速编辑提交', en: 'Quick edit submit' },
}

const TABLE_EVENT_DESC: Record<string, { zh: string; en: string }> = {
  selectedChange: { zh: '手动选择表格项时触发', en: 'Triggered when table rows are selected' },
  columnSort: { zh: '点击列排序时触发，可阻止排序生效', en: 'Triggered on column sort; can be prevented' },
  columnSearch: { zh: '列搜索提交时触发，可阻止搜索生效', en: 'Triggered on column search; can be prevented' },
  columnFilter: { zh: '列筛选变更时触发，可阻止筛选生效', en: 'Triggered on column filter; can be prevented' },
  columnToggled: { zh: '切换列显隐时触发', en: 'Triggered when visible columns change' },
  orderChange: { zh: '拖拽行排序后触发，可阻止顺序提交', en: 'Triggered after drag sorting; can be prevented' },
  rowClick: { zh: '单击整行时触发', en: 'Triggered when a row is clicked' },
  rowDbClick: { zh: '双击整行时触发', en: 'Triggered when a row is double clicked' },
  rowMouseEnter: { zh: '鼠标移入整行时触发', en: 'Triggered when the mouse enters a row' },
  rowMouseLeave: { zh: '鼠标移出整行时触发', en: 'Triggered when the mouse leaves a row' },
  quickEdit: { zh: '单元格快速编辑写回一行后触发', en: 'Triggered after a quick edit writes back to the row' },
  quickEditSubmit: { zh: '提交快速编辑时触发，可阻止提交', en: 'Triggered on quick edit submit; can be prevented' },
}

const TABLE_EVENT_DATA: Record<string, { zh: string; en: string }> = {
  data: { zh: '事件数据', en: 'Event data' },
  item: { zh: '行数据', en: 'Row item' },
  index: { zh: '行索引', en: 'Row index' },
  indexPath: { zh: '行索引路径', en: 'Row index path' },
  selectedItems: { zh: '已选择行', en: 'Selected rows' },
  selectedIndexes: { zh: '已选择行索引', en: 'Selected row paths' },
  unSelectedItems: { zh: '未选择行', en: 'Unselected rows' },
  orderBy: { zh: '排序列名', en: 'Sort column' },
  orderDir: { zh: '排序方向', en: 'Sort direction' },
  searchName: { zh: '搜索列名', en: 'Search column' },
  searchValue: { zh: '搜索值', en: 'Search value' },
  filterName: { zh: '筛选列名', en: 'Filter column' },
  filterValue: { zh: '筛选值', en: 'Filter value' },
  columns: { zh: '当前显示列', en: 'Visible columns' },
  movedItems: { zh: '拖拽后的行', en: 'Moved rows' },
  name: { zh: '字段名', en: 'Field name' },
  value: { zh: '新值', en: 'New value' },
  rows: { zh: '修改后的行', en: 'Modified rows' },
  rowsDiff: { zh: '行变更内容', en: 'Row diffs' },
  rowsOrigin: { zh: '行原始数据', en: 'Original rows' },
  indexes: { zh: '修改行索引路径', en: 'Modified row paths' },
}

const TABLE_ACTION_LOCALE: Record<string, { zh: string; en: string }> = {
  select: { zh: '选择行', en: 'Select rows' },
  selectAll: { zh: '全选', en: 'Select all' },
  clearAll: { zh: '取消全选', en: 'Clear selection' },
  initDrag: { zh: '开始拖拽排序', en: 'Start drag sorting' },
  cancelDrag: { zh: '取消拖拽排序', en: 'Cancel drag sorting' },
  submitQuickEdit: { zh: '提交快速编辑', en: 'Submit quick edit' },
  toggleExpanded: { zh: '切换行展开', en: 'Toggle row expanded' },
  setExpanded: { zh: '设置行展开', en: 'Set row expanded' },
  setValue: { zh: '写入表格数据', en: 'Set table data' },
}

const TABLE_ACTION_DESC: Record<string, { zh: string; en: string }> = {
  select: { zh: '按 index / condition 或表达式选中行', en: 'Select rows by index, condition or expression' },
  selectAll: { zh: '选中全部可勾选行', en: 'Select all checkable rows' },
  clearAll: { zh: '清空当前选择', en: 'Clear current selection' },
  initDrag: { zh: '进入拖拽排序状态', en: 'Enter drag sorting state' },
  cancelDrag: { zh: '退出拖拽排序状态', en: 'Exit drag sorting state' },
  submitQuickEdit: { zh: '提交未保存的快速编辑行', en: 'Submit pending quick edit rows' },
  toggleExpanded: { zh: '按 index / condition 切换行展开状态', en: 'Toggle expanded state by index or condition' },
  setExpanded: { zh: '按 index / condition 设置行展开或收起', en: 'Set expanded state by index or condition' },
  setValue: { zh: '整表或指定行写入数据（args.value / items）', en: 'Write data to the table or matched rows' },
}

function eventLocaleEntries(): { zh: LocaleConfig; en: LocaleConfig } {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const [name, value] of Object.entries(TABLE_EVENT_LOCALE)) {
    zh[`Table.event.${name}`] = value.zh
    en[`Table.event.${name}`] = value.en
    zh[`Table.event.${name}.description`] = TABLE_EVENT_DESC[name].zh
    en[`Table.event.${name}.description`] = TABLE_EVENT_DESC[name].en
  }
  for (const [name, value] of Object.entries(TABLE_EVENT_DATA)) {
    zh[`Table.event.data.${name}`] = value.zh
    en[`Table.event.data.${name}`] = value.en
  }
  return { zh, en }
}

function actionLocaleEntries(): { zh: LocaleConfig; en: LocaleConfig } {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const [name, value] of Object.entries(TABLE_ACTION_LOCALE)) {
    zh[`Table.action.${name}`] = value.zh
    en[`Table.action.${name}`] = value.en
    zh[`Table.action.${name}.description`] = TABLE_ACTION_DESC[name].zh
    en[`Table.action.${name}.description`] = TABLE_ACTION_DESC[name].en
  }
  return { zh, en }
}

const base = createDisplayLocalePair('Table', TABLE_PROPERTY_SPECS, TABLE_GROUPS)
const columns = createTableColumnLocalePair('Table')
const events = eventLocaleEntries()
const actions = actionLocaleEntries()

/** Table 契约双语词包（属性/列字段/事件/动作/运行时；纯资源，不注册 locale）。 */
export const TABLE_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...base['zh-CN'],
    ...columns['zh-CN'],
    ...events.zh,
    ...actions.zh,
    ...TABLE_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...base['en-US'],
    ...columns['en-US'],
    ...events.en,
    ...actions.en,
    ...TABLE_RUNTIME_LOCALES['en-US'],
  },
}
