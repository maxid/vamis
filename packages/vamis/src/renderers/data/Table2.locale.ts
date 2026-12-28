import type { LocaleConfig } from '@maxid-open/vamis-core'
import { createTableColumnLocalePair } from '../table-column-properties'
import { createDisplayLocalePair } from '../text-display-properties'
import { TABLE2_GROUPS, TABLE2_PROPERTY_SPECS } from './Table2.meta'

/** Table2 运行时内置文案（SFC setup 注册；cover:false 不覆盖宿主预置）。 */
export const TABLE2_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Table2.runtime.saveFailed': '保存失败',
    'Table2.runtime.quickSaveItemApiRequired': 'Table2 快速保存需要配置 quickSaveItemApi！',
    'Table2.runtime.sortColumn': '排序{{col}}',
    'Table2.runtime.searchColumn': '搜索{{label}}',
    'Table2.runtime.filterColumn': '筛选{{label}}',
    'Table2.runtime.columnDisplay': '列显示',
    'Table2.runtime.columnDisplayTip': '点击选择显示列',
    'Table2.runtime.selectionMenu': '选择菜单',
    'Table2.runtime.loading': '加载中',
  },
  'en-US': {
    'Table2.runtime.saveFailed': 'Save failed',
    'Table2.runtime.quickSaveItemApiRequired': 'Table2 quickSaveItemApi is required!',
    'Table2.runtime.sortColumn': 'Sort {{col}}',
    'Table2.runtime.searchColumn': 'Search {{label}}',
    'Table2.runtime.filterColumn': 'Filter {{label}}',
    'Table2.runtime.columnDisplay': 'Columns',
    'Table2.runtime.columnDisplayTip': 'Click to choose visible columns',
    'Table2.runtime.selectionMenu': 'Selection menu',
    'Table2.runtime.loading': 'Loading',
  },
}

const TABLE2_EVENT_LOCALE: Record<string, { zh: string; en: string }> = {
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
  quickSaveSubmitted: { zh: '快速保存已提交', en: 'Quick save submitted' },
}

const TABLE2_EVENT_DESC: Record<string, { zh: string; en: string }> = {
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
  quickSaveSubmitted: { zh: '快速保存成功后触发', en: 'Triggered after quick save succeeds' },
}

const TABLE2_EVENT_DATA: Record<string, { zh: string; en: string }> = {
  data: { zh: '事件数据', en: 'Event data' },
  item: { zh: '行数据', en: 'Row item' },
  index: { zh: '行索引', en: 'Row index' },
  indexPath: { zh: '行索引路径', en: 'Row index path' },
  selectedItems: { zh: '已选择行', en: 'Selected rows' },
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
  ids: { zh: '修改行主键串', en: 'Modified row ids' },
  modified: { zh: '行变更内容', en: 'Row modified' },
  origin: { zh: '行原始数据', en: 'Row origin' },
}

const TABLE2_ACTION_LOCALE: Record<string, { zh: string; en: string }> = {
  select: { zh: '选择行', en: 'Select rows' },
  selectAll: { zh: '全选', en: 'Select all' },
  clearAll: { zh: '取消全选', en: 'Clear selection' },
  expand: { zh: '展开或收起行', en: 'Expand or collapse rows' },
  initDrag: { zh: '开始拖拽排序', en: 'Start drag sorting' },
  submitQuickEdit: { zh: '提交快速编辑', en: 'Submit quick edit' },
  setValue: { zh: '写入表格数据', en: 'Set table data' },
}

const TABLE2_ACTION_DESC: Record<string, { zh: string; en: string }> = {
  select: { zh: '按 index / condition 或表达式选中行', en: 'Select rows by index, condition or expression' },
  selectAll: { zh: '选中全部可勾选行', en: 'Select all checkable rows' },
  clearAll: { zh: '清空当前选择', en: 'Clear current selection' },
  expand: { zh: '按 index / condition 展开或收起行', en: 'Expand or collapse rows by index or condition' },
  initDrag: { zh: '重置拖拽排序基线', en: 'Reset drag sorting baseline' },
  submitQuickEdit: { zh: '提交未保存的快速编辑行', en: 'Submit pending quick edit rows' },
  setValue: { zh: '整表或指定行写入数据（args.value / items）', en: 'Write data to the table or matched rows' },
}

function eventLocaleEntries(): { zh: LocaleConfig; en: LocaleConfig } {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const [name, value] of Object.entries(TABLE2_EVENT_LOCALE)) {
    zh[`Table2.event.${name}`] = value.zh
    en[`Table2.event.${name}`] = value.en
    zh[`Table2.event.${name}.description`] = TABLE2_EVENT_DESC[name].zh
    en[`Table2.event.${name}.description`] = TABLE2_EVENT_DESC[name].en
  }
  for (const [name, value] of Object.entries(TABLE2_EVENT_DATA)) {
    zh[`Table2.event.data.${name}`] = value.zh
    en[`Table2.event.data.${name}`] = value.en
  }
  return { zh, en }
}

function actionLocaleEntries(): { zh: LocaleConfig; en: LocaleConfig } {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const [name, value] of Object.entries(TABLE2_ACTION_LOCALE)) {
    zh[`Table2.action.${name}`] = value.zh
    en[`Table2.action.${name}`] = value.en
    zh[`Table2.action.${name}.description`] = TABLE2_ACTION_DESC[name].zh
    en[`Table2.action.${name}.description`] = TABLE2_ACTION_DESC[name].en
  }
  return { zh, en }
}

const base = createDisplayLocalePair('Table2', TABLE2_PROPERTY_SPECS, TABLE2_GROUPS)
const columns = createTableColumnLocalePair('Table2')
const events = eventLocaleEntries()
const actions = actionLocaleEntries()

/** Table2 契约双语词包（属性/列字段/事件/动作/运行时；纯资源，不注册 locale）。 */
export const TABLE2_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...base['zh-CN'],
    ...columns['zh-CN'],
    ...events.zh,
    ...actions.zh,
    ...TABLE2_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...base['en-US'],
    ...columns['en-US'],
    ...events.en,
    ...actions.en,
    ...TABLE2_RUNTIME_LOCALES['en-US'],
  },
}
