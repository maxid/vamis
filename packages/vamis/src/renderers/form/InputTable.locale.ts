import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'
import { createNestedRowLocaleEntries } from './nested-row-properties'

const hostPair = hostMouseEventLocalePair('InputTable')
const nestedRowEntries = createNestedRowLocaleEntries('InputTable')

export const INPUT_TABLE_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'InputTable.runtime.index': '序号',
    'InputTable.runtime.sort': '排序{{label}}',
    'InputTable.runtime.loadFailed': '加载失败',
    'InputTable.runtime.retry': '重试',
    'InputTable.runtime.retryTip': '加载失败，点击重试（{{error}}）',
  },
  'en-US': {
    'InputTable.runtime.index': 'Index',
    'InputTable.runtime.sort': 'Sort {{label}}',
    'InputTable.runtime.loadFailed': 'Failed to load',
    'InputTable.runtime.retry': 'Retry',
    'InputTable.runtime.retryTip': 'Failed to load, click to retry ({{error}})',
  },
}

const EVENT_LOCALE: Record<string, { zh: string; en: string; zhDesc: string; enDesc: string }> = {
  add: { zh: '新增行', en: 'Add row', zhDesc: '点击新增入口时派发；data.item 为草稿行，data.index/indexPath 为目标位置；preventDefault 阻止新增', enDesc: 'Dispatched when adding a row; data.item is the draft row and data.index/indexPath is the target position; preventDefault blocks adding' },
  addConfirm: { zh: '确认新增', en: 'Confirm add', zhDesc: '新增草稿校验通过并确认保存前派发；data.item 为待保存行；preventDefault 阻止保存', enDesc: 'Dispatched after the new row draft validates and before saving; data.item is the row to save; preventDefault blocks saving' },
  addSuccess: { zh: '新增成功', en: 'Add succeeded', zhDesc: '新增行写入表单后派发；data.value 为写入后的数组', enDesc: 'Dispatched after the new row is written to the form; data.value is the new array' },
  addFail: { zh: '新增失败', en: 'Add failed', zhDesc: '新增接口失败时派发；data.error 为接口返回的错误', enDesc: 'Dispatched when the add API fails; data.error is the returned error' },
  edit: { zh: '编辑行', en: 'Edit row', zhDesc: '进入行编辑前派发；data.item 为当前行快照；preventDefault 阻止进入编辑', enDesc: 'Dispatched before entering row edit; data.item is the row snapshot; preventDefault blocks editing' },
  editConfirm: { zh: '确认编辑', en: 'Confirm edit', zhDesc: '编辑草稿校验通过并确认保存前派发；data.item 为修改后的草稿；preventDefault 阻止保存', enDesc: 'Dispatched after the edit draft validates and before saving; data.item is the edited draft; preventDefault blocks saving' },
  editSuccess: { zh: '编辑成功', en: 'Edit succeeded', zhDesc: '编辑写回表单后派发；data.value 为写回后的数组', enDesc: 'Dispatched after the edit is written back; data.value is the new array' },
  editFail: { zh: '编辑失败', en: 'Edit failed', zhDesc: '编辑接口失败时派发；data.error 为接口返回的错误', enDesc: 'Dispatched when the update API fails; data.error is the returned error' },
  delete: { zh: '删除行', en: 'Delete row', zhDesc: '删除行前派发；data.item 为被删行；preventDefault 阻止删除', enDesc: 'Dispatched before deleting a row; data.item is the removed row; preventDefault blocks deletion' },
  deleteSuccess: { zh: '删除成功', en: 'Delete succeeded', zhDesc: '删除写回表单后派发；data.value 为写回后的数组', enDesc: 'Dispatched after the deletion is written back; data.value is the new array' },
  deleteFail: { zh: '删除失败', en: 'Delete failed', zhDesc: '删除接口失败时派发；data.error 为接口返回的错误', enDesc: 'Dispatched when the delete API fails; data.error is the returned error' },
  change: { zh: '值变化', en: 'Value change', zhDesc: '新增/编辑/删除写回表单前派发；data.value 为待写入数组；preventDefault 阻止写回', enDesc: 'Dispatched before adding/editing/deleting writes the form; data.value is the array to write; preventDefault blocks writing' },
  orderChange: { zh: '排序变化', en: 'Order change', zhDesc: '拖拽保存顺序前派发；data.movedItems 为移动后的行，data.value 为完整数组；preventDefault 阻止写回', enDesc: 'Dispatched before saving a drag order; data.movedItems are the moved rows and data.value is the full array; preventDefault blocks writing' },
  rowClick: { zh: '行点击', en: 'Row click', zhDesc: '点击行时派发（点行内控件不派发）；data.rowItem 与 data.item 为行数据', enDesc: 'Dispatched when a row is clicked (clicks on controls are ignored); data.rowItem and data.item hold the row data' },
  rowDbClick: { zh: '行双击', en: 'Row double click', zhDesc: '双击行时派发；data.item 为行数据', enDesc: 'Dispatched when a row is double-clicked; data.item is the row data' },
  rowMouseEnter: { zh: '鼠标移入行', en: 'Row mouse enter', zhDesc: '鼠标移入行时派发；data.item 为行数据', enDesc: 'Dispatched when the mouse enters a row; data.item is the row data' },
  rowMouseLeave: { zh: '鼠标移出行', en: 'Row mouse leave', zhDesc: '鼠标移出行时派发；data.item 为行数据', enDesc: 'Dispatched when the mouse leaves a row; data.item is the row data' },
}

const EVENT_DATA_LOCALE: Record<string, { zh: string; en: string }> = {
  data: { zh: '事件数据', en: 'Event data' },
  value: { zh: '当前值', en: 'Current value' },
  index: { zh: '行索引', en: 'Row index' },
  indexPath: { zh: '行索引路径', en: 'Row index path' },
  item: { zh: '行数据', en: 'Row item' },
  rowItem: { zh: '行数据', en: 'Row item' },
  error: { zh: '错误信息', en: 'Error message' },
  movedItems: { zh: '移动后的行', en: 'Moved rows' },
}

const ACTION_LOCALE: Record<string, { zh: string; en: string; zhDesc: string; enDesc: string }> = {
  add: { zh: '新增行', en: 'Add row', zhDesc: '按 addable / needConfirm 规则新增一行（addable 为 false 时不执行）', enDesc: 'Add a row following addable/needConfirm rules (skipped when addable is false)' },
  addItem: { zh: '新增指定行', en: 'Add item', zhDesc: '按 args.item 或 addApi 返回数据插入指定位置的行', enDesc: 'Insert a row at the given position from args.item or addApi response data' },
  deleteItem: { zh: '删除指定行', en: 'Delete item', zhDesc: '按 index 或 condition 删除行（可连带子孙行）', enDesc: 'Delete rows by index or condition (including descendants)' },
  remove: { zh: '移除匹配行', en: 'Remove rows', zhDesc: '按 valueField + payload 匹配置换并移除行', enDesc: 'Match rows by valueField + payload and remove them' },
  delete: { zh: '删除匹配行', en: 'Delete rows', zhDesc: '与 remove 相同：按 valueField + payload 匹配并删除行', enDesc: 'Same as remove: match rows by valueField + payload and delete them' },
  clear: { zh: '清空', en: 'Clear', zhDesc: '清空表格值并把表单字段写为空数组', enDesc: 'Clear the table value and write an empty array to the form field' },
  reset: { zh: '重置', en: 'Reset', zhDesc: '优先恢复表单初始值（pristine），否则回退 resetValue', enDesc: 'Restore the pristine form value first, otherwise fall back to resetValue' },
  initDrag: { zh: '开始拖拽排序', en: 'Start drag sorting', zhDesc: '进入拖拽排序状态', enDesc: 'Enter drag sorting mode' },
  cancelDrag: { zh: '取消拖拽排序', en: 'Cancel drag sorting', zhDesc: '退出拖拽排序状态并丢弃未保存顺序', enDesc: 'Exit drag sorting and discard the unsaved order' },
  setValue: { zh: '更新数据', en: 'Set value', zhDesc: '整体写入行数组，或按 index 合并/替换指定行（args.value）', enDesc: 'Write the row array, or merge/replace the row at index (args.value)' },
}

function eventLocaleEntries(): { zh: LocaleConfig; en: LocaleConfig } {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const [name, value] of Object.entries(EVENT_LOCALE)) {
    zh[`InputTable.event.${name}`] = value.zh
    en[`InputTable.event.${name}`] = value.en
    zh[`InputTable.event.${name}.description`] = value.zhDesc
    en[`InputTable.event.${name}.description`] = value.enDesc
  }
  for (const [name, value] of Object.entries(EVENT_DATA_LOCALE)) {
    zh[`InputTable.event.data.${name}`] = value.zh
    en[`InputTable.event.data.${name}`] = value.en
  }
  return { zh, en }
}

function actionLocaleEntries(): { zh: LocaleConfig; en: LocaleConfig } {
  const zh: LocaleConfig = {}
  const en: LocaleConfig = {}
  for (const [name, value] of Object.entries(ACTION_LOCALE)) {
    zh[`InputTable.action.${name}`] = value.zh
    en[`InputTable.action.${name}`] = value.en
    zh[`InputTable.action.${name}.description`] = value.zhDesc
    en[`InputTable.action.${name}.description`] = value.enDesc
  }
  return { zh, en }
}

export const INPUT_TABLE_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    ...nestedRowEntries.zh,
    ...eventLocaleEntries().zh,
    ...actionLocaleEntries().zh,
    ...INPUT_TABLE_RUNTIME_LOCALES['zh-CN'],
    'InputTable.group.basic': '基本',
    'InputTable.group.columns': '列与行',
    'InputTable.group.row': '增删与确认',
    'InputTable.group.buttons': '按钮与接口',
    'InputTable.group.tree': '树形与拖拽',
    'InputTable.group.paging': '分页与过滤',
    'InputTable.group.style': '类名与布局',
    'InputTable.group.advanced': '高级',
    'InputTable.group.state': '状态',
    'InputTable.group.validation': '校验',
    'InputTable.property.columns': '列定义',
    'InputTable.property.columns.description': '列 Schema 数组（列可含 quickEdit / quickEditOnUpdate / unique）',
    'InputTable.property.items': '列定义（items）',
    'InputTable.property.items.description': 'columns 的兼容别名；columns 优先',
    'InputTable.property.editable': '可编辑',
    'InputTable.property.needConfirm': '操作需确认',
    'InputTable.property.copyable': '可复制',
    'InputTable.property.copyData': '复制映射',
    'InputTable.property.copyData.description': '复制行时对源行做数据映射，默认 {&: $$}',
    'InputTable.property.copyBtnLabel': '复制按钮文案',
    'InputTable.property.copyBtnIcon': '复制按钮图标',
    'InputTable.property.showCopyBtn': '显示复制按钮',
    'InputTable.property.addBtnLabel': '新增按钮文案',
    'InputTable.property.addBtnIcon': '新增按钮图标',
    'InputTable.property.editBtnLabel': '编辑按钮文案',
    'InputTable.property.editBtnIcon': '编辑按钮图标',
    'InputTable.property.updateBtnLabel': '保存按钮文案',
    'InputTable.property.updateBtnIcon': '保存按钮图标',
    'InputTable.property.deleteBtnLabel': '删除按钮文案',
    'InputTable.property.deleteBtnIcon': '删除按钮图标',
    'InputTable.property.confirmBtnLabel': '确认按钮文案',
    'InputTable.property.confirmBtnIcon': '确认按钮图标',
    'InputTable.property.cancelBtnLabel': '取消按钮文案',
    'InputTable.property.cancelBtnIcon': '取消按钮图标',
    'InputTable.property.showIndex': '显示序号',
    'InputTable.property.resizable': '列宽可调整',
    'InputTable.property.showTableAddBtn': '显示行内新增按钮',
    'InputTable.property.showFooterAddBtn': '显示底部新增按钮',
    'InputTable.property.footerAddBtn': '底部新增按钮配置',
    'InputTable.property.footerAddBtn.description': '底部新增按钮的 Button Schema 对象（label/icon 等）',
    'InputTable.property.childrenAddable': '可新增子节点',
    'InputTable.property.childrenColumnName': '子节点字段名',
    'InputTable.property.subAddBtnLabel': '新增子节点按钮文案',
    'InputTable.property.subAddBtnIcon': '新增子节点按钮图标',
    'InputTable.property.addApi': '新增接口',
    'InputTable.property.addApi.description': '新增确认后请求，失败不写表单（字符串或 API 配置）',
    'InputTable.property.updateApi': '编辑接口',
    'InputTable.property.updateApi.description': '编辑确认后请求，失败不写表单（字符串或 API 配置）',
    'InputTable.property.perPage': '每页条数',
    'InputTable.property.perPage.description': '数字或表达式；大于 0 时按顶层行分页',
    'InputTable.property.deferApi': '子行懒加载接口',
    'InputTable.property.deferApi.description': '行数据 defer: true 时展开拉取子行详情；行上 deferApi 优先',
    'InputTable.property.itemDraggableOn': '行可拖拽条件',
    'InputTable.property.itemDraggableOn.description': '行表达式（字符串）；为空时所有行可拖拽',
    'InputTable.property.matchFunc': '前端过滤函数',
    'InputTable.property.matchFunc.description': '函数体字符串：(items, itemsRaw, options) => items；需 env.trusted',
    'InputTable.property.tableLayout': '表格布局',
    'InputTable.property.tableLayout.option.auto': '自动',
    'InputTable.property.tableLayout.option.fixed': '固定',
    'InputTable.property.toolbarClassName': '工具栏 CSS 类名',
    'InputTable.property.rowClassName': '行 CSS 类名',
    'InputTable.property.rowClassNameExpr': '行 CSS 类名表达式',
    'InputTable.property.valueField': '值字段',
    'InputTable.property.valueField.description': 'remove / delete 动作按该字段匹配待移除行',
    'InputTable.property.resetValue': '重置值',
    'InputTable.property.strictMode': '严格模式',
    'InputTable.property.canAccessSuperData': '自动填充父级变量',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    ...nestedRowEntries.en,
    ...eventLocaleEntries().en,
    ...actionLocaleEntries().en,
    ...INPUT_TABLE_RUNTIME_LOCALES['en-US'],
    'InputTable.group.basic': 'Basic',
    'InputTable.group.columns': 'Columns and rows',
    'InputTable.group.row': 'Add, remove and confirm',
    'InputTable.group.buttons': 'Buttons and APIs',
    'InputTable.group.tree': 'Tree and drag',
    'InputTable.group.paging': 'Paging and filter',
    'InputTable.group.style': 'Classes and layout',
    'InputTable.group.advanced': 'Advanced',
    'InputTable.group.state': 'State',
    'InputTable.group.validation': 'Validation',
    'InputTable.property.columns': 'Columns',
    'InputTable.property.columns.description': 'Column schema array (columns may set quickEdit / quickEditOnUpdate / unique)',
    'InputTable.property.items': 'Columns (items)',
    'InputTable.property.items.description': 'Compatibility alias for columns; columns wins',
    'InputTable.property.editable': 'Editable',
    'InputTable.property.needConfirm': 'Confirm edits',
    'InputTable.property.copyable': 'Copyable',
    'InputTable.property.copyData': 'Copy mapping',
    'InputTable.property.copyData.description': 'Data mapping applied to the source row when copying, default {&: $$}',
    'InputTable.property.copyBtnLabel': 'Copy button text',
    'InputTable.property.copyBtnIcon': 'Copy button icon',
    'InputTable.property.showCopyBtn': 'Show copy button',
    'InputTable.property.addBtnLabel': 'Add button text',
    'InputTable.property.addBtnIcon': 'Add button icon',
    'InputTable.property.editBtnLabel': 'Edit button text',
    'InputTable.property.editBtnIcon': 'Edit button icon',
    'InputTable.property.updateBtnLabel': 'Save button text',
    'InputTable.property.updateBtnIcon': 'Save button icon',
    'InputTable.property.deleteBtnLabel': 'Delete button text',
    'InputTable.property.deleteBtnIcon': 'Delete button icon',
    'InputTable.property.confirmBtnLabel': 'Confirm button text',
    'InputTable.property.confirmBtnIcon': 'Confirm button icon',
    'InputTable.property.cancelBtnLabel': 'Cancel button text',
    'InputTable.property.cancelBtnIcon': 'Cancel button icon',
    'InputTable.property.showIndex': 'Show index column',
    'InputTable.property.resizable': 'Resizable columns',
    'InputTable.property.showTableAddBtn': 'Show inline add button',
    'InputTable.property.showFooterAddBtn': 'Show footer add button',
    'InputTable.property.footerAddBtn': 'Footer add button config',
    'InputTable.property.footerAddBtn.description': 'Button schema object for the footer add button (label/icon etc.)',
    'InputTable.property.childrenAddable': 'Addable children',
    'InputTable.property.childrenColumnName': 'Children field name',
    'InputTable.property.subAddBtnLabel': 'Add child button text',
    'InputTable.property.subAddBtnIcon': 'Add child button icon',
    'InputTable.property.addApi': 'Add API',
    'InputTable.property.addApi.description': 'Requested after confirming an add; the form is not written on failure (string or API config)',
    'InputTable.property.updateApi': 'Update API',
    'InputTable.property.updateApi.description': 'Requested after confirming an edit; the form is not written on failure (string or API config)',
    'InputTable.property.perPage': 'Rows per page',
    'InputTable.property.perPage.description': 'Number or expression; top-level rows are paged when greater than 0',
    'InputTable.property.deferApi': 'Deferred row API',
    'InputTable.property.deferApi.description': 'Fetched when expanding a row with defer: true; row-level deferApi wins',
    'InputTable.property.itemDraggableOn': 'Row draggable condition',
    'InputTable.property.itemDraggableOn.description': 'Row expression string; all rows are draggable when empty',
    'InputTable.property.matchFunc': 'Frontend filter function',
    'InputTable.property.matchFunc.description': 'Function body string: (items, itemsRaw, options) => items; requires env.trusted',
    'InputTable.property.tableLayout': 'Table layout',
    'InputTable.property.tableLayout.option.auto': 'Auto',
    'InputTable.property.tableLayout.option.fixed': 'Fixed',
    'InputTable.property.toolbarClassName': 'Toolbar CSS class',
    'InputTable.property.rowClassName': 'Row CSS class',
    'InputTable.property.rowClassNameExpr': 'Row CSS class expression',
    'InputTable.property.valueField': 'Value field',
    'InputTable.property.valueField.description': 'Field used by remove/delete actions to match rows',
    'InputTable.property.resetValue': 'Reset value',
    'InputTable.property.strictMode': 'Strict mode',
    'InputTable.property.canAccessSuperData': 'Access super data',
  },
}
