import type { PlainObject } from './types'

export type LocaleConfig = Record<string, string>
export type TranslateFn = (str: string, data?: PlainObject) => string

const locales: Record<string, LocaleConfig> = {}
let defaultLocale = 'zh-CN'

export function normalizeLocale(locale?: string): string {
  const raw = locale || defaultLocale
  if (raw === 'en') return 'en-US'
  if (raw === 'zh' || raw === 'cn') return 'zh-CN'
  return raw.replace('_', '-')
}

export function localeFormatter(str: string, data: PlainObject = {}): string {
  if (!str.includes('{{')) return str
  return str.replace(/(\\)?\{\{([^{}]+?)\}\}/g, (whole, escape: string | undefined, rawKey: string) => {
    if (escape) return whole.slice(1)
    const key = rawKey.trim()
    const value = key.split('.').reduce<unknown>((current, part) => {
      if (!current || typeof current !== 'object') return undefined
      return (current as PlainObject)[part]
    }, data)
    return value == null ? '' : String(value)
  })
}

export function registerLocale(name: string, config: LocaleConfig): void {
  extendLocale(name, config)
}

export function extendLocale(name: string, config: LocaleConfig, cover = true): void {
  const locale = normalizeLocale(name)
  locales[locale] = cover
    ? { ...(locales[locale] || {}), ...config }
    : { ...config, ...(locales[locale] || {}) }
}

export function removeLocaleData(name: string, key: string[] | string): void {
  if (Array.isArray(key)) {
    for (const item of key) removeLocaleData(name, item)
    return
  }
  delete locales[normalizeLocale(name)]?.[key]
}

export function getDefaultLocale(): string {
  return defaultLocale
}

export function setDefaultLocale(locale: string): void {
  defaultLocale = normalizeLocale(locale)
}

export function makeTranslator(locale?: string): TranslateFn {
  const normalized = normalizeLocale(locale)
  return (str, data) => {
    if (!str || typeof str !== 'string') return str
    const value =
      locales[normalized]?.[str] ??
      locales[defaultLocale]?.[str] ??
      locales['zh-CN']?.[str] ??
      str
    return localeFormatter(value, data)
  }
}

registerLocale('zh-CN', {
  'Alert.info': '系统消息',
  'clear': '清空',
  'Combo.minLength': '组合表单数量不足$1个，请添加更多',
  'Combo.maxLength': '组合表单超出$1个，请删除',
  'Combo.dragDropSort': '拖拽排序',
  'Combo.type': '类型',
  'Calendar.year': 'YYYY年',
  'Calendar.month': '{{month}}月',
  'Date.placeholder': '请选择日期',
  'DateTime.placeholder': '请选择日期以及时间',
  'Time.placeholder': '请选择时间',
  'Date.titleYear': '选择年',
  'Date.titleMonth': '选择年月',
  'Date.weekday.1': '一',
  'Date.weekday.2': '二',
  'Date.weekday.3': '三',
  'Date.weekday.4': '四',
  'Date.weekday.5': '五',
  'Date.weekday.6': '六',
  'Date.weekday.7': '日',
  'Dialog.title': '弹框',
  'Form.submit': '提交',
  'Form.submitting': '提交中…',
  'Form.title': '表单',
  'Form.validateFailed': '依赖的部分字段没有通过验证',
  'validateFailed': '表单验证失败',
  'Form.unique': '当前值不唯一',
  'Form.saveSuccess': '保存成功',
  'Form.saveFailed': '保存失败',
  'Form.submitWithoutApi': '已提交（未配置 api）',
  'Form.promptPageLeave': '新的修改没有保存，确认要离开？',
  'FormItem.autoFillLoadFailed': '接口返回错误，请仔细检查',
  'FormItem.autoFillSuggest': '参照录入数据',
  'CRUD.exportCSV': '导出 CSV',
  'CRUD.exportExcel': '导出 Excel',
  'CRUD.exportExcelTemplate': '导出 Excel 模板',
  'CRUD.fetchFailed': '获取失败',
  'CRUD.filter': '筛选',
  'CRUD.selected': '已选{{total}}条：',
  'CRUD.loadMore': '加载更多',
  'CRUD.loadMoreDisableTip': '无数据或最后一页',
  'CRUD.perPage': '每页显示',
  'CRUD.stat': '{{page}}/{{lastPage}} 共：{{total}} 项',
  'CRUD.confirmLeaveUnSavedPage': '分页会丢失未保存的数据，请确认',
  reload: '刷新',
  'Pagination.select': '{{count}}条/页',
  'Pagination.goto': '跳转至',
  'Pagination.go': '前往',
  'Pagination.prev': '上一页',
  'Pagination.next': '下一页',
  'Pagination.totalCount': '共 {{total}} 条',
  'Pagination.totalPage': '共 {{lastPage}} 页',
  'Select.placeholder': '请选择',
  'Select.checkAll': '全选',
  'Checkboxes.selectAll': '全选/不选',
  'placeholder.noOption': '暂无选项',
  'Transfer.available': '可选项',
  'Transfer.selectd': '已选项',
  'Transfer.searchKeyword': '请输入关键字',
  'Transfer.configError': '配置错误，选项无法与左侧选项对应',
  'Transfer.selectFromLeft': '请选择左侧数据',
  'Image.configError': '图片多选配置和裁剪配置只能设置一个',
  'Image.crop': '裁剪图片',
  'Image.zoomIn': '查看大图',
  rotate: '旋转',
  cancel: '取消',
  confirm: '确认',
  delete: '删除',
  deleteConfirm: '确认要删除？',
  deleteFailed: '删除失败',
  'placeholder.enter': '请输入',
  'placeholder.empty': '<空>',
  'placeholder.noData': '暂无数据',
  reset: '重置',
  save: '保存',
  saveSuccess: '保存成功',
  saveFailed: '保存失败',
  'Table.add': '新增',
  'Copyable.tip': '点击复制',
  'Table.addRow': '新增一行',
  'Table.subAddRow': '新增孩子',
  'Table.copyRow': '复制一行',
  'Table.editRow': '编辑当前行',
  'Table.deleteRow': '删除当前行',
  'Table.editing': '请先处理表格编辑项',
  'Table.operation': '操作',
  'Table.valueField': '请配置 valueField',
  'Table.playload': 'action 上请配置 payload, 否则不清楚要删除哪个',
  'Table.dragTip': '请拖动左边的按钮进行排序',
  'Table.moved': '当前有 {{moved}} 条记录修改了顺序但没有提交，你可以：',
  'Table.modified': '当前有 {{modified}} 条记录修改但没有提交，你可以：',
  'Table.startSort': '点击开始排序',
  'Table.discard': '放弃',
  'InputTable.uniqueError': '列`{{label}}`没有通过唯一验证',
  'pullRefresh.normalText': '',
  'pullRefresh.pullingText': '下拉即可刷新...',
  'pullRefresh.loosingText': '释放即可刷新...',
  'pullRefresh.loadingText': '加载中...',
  'pullRefresh.successText': '加载成功',
  'pullRefresh.completedText': '没有更多了',
})

registerLocale('en-US', {
  'Alert.info': 'System Info',
  'clear': 'Clear',
  'Combo.minLength': 'At least $1 item. Please add more',
  'Combo.maxLength': 'Maximum $1 items. Please delete some',
  'Combo.dragDropSort': 'Drag to sort',
  'Combo.type': 'Type',
  'Calendar.year': 'YYYY',
  'Calendar.month': '{{month}}',
  'Date.placeholder': 'Select Date',
  'DateTime.placeholder': 'Select Datetime',
  'Time.placeholder': 'Select Time',
  'Date.titleYear': 'Select year',
  'Date.titleMonth': 'Select month and year',
  'Date.weekday.1': 'Mo',
  'Date.weekday.2': 'Tu',
  'Date.weekday.3': 'We',
  'Date.weekday.4': 'Th',
  'Date.weekday.5': 'Fr',
  'Date.weekday.6': 'Sa',
  'Date.weekday.7': 'Su',
  'Dialog.title': 'Title',
  'Form.submit': 'Submit',
  'Form.submitting': 'Submitting…',
  'Form.title': 'Form',
  'Form.validateFailed': 'Form input validation failed',
  'validateFailed': 'Form validation failed',
  'Form.unique': 'This value must be unique',
  'Form.saveSuccess': 'Saved successfully',
  'Form.saveFailed': 'Save failed',
  'Form.submitWithoutApi': 'Submitted (no api configured)',
  'Form.promptPageLeave': 'Changes you made may not be saved. Leave this page?',
  'FormItem.autoFillLoadFailed': 'The API returned an error. Please check it.',
  'FormItem.autoFillSuggest': 'Reference data',
  'CRUD.exportCSV': 'Export CSV',
  'CRUD.exportExcel': 'Export Excel',
  'CRUD.exportExcelTemplate': 'Export Excel Template',
  'CRUD.fetchFailed': 'Fetch failed',
  'CRUD.filter': 'Filter',
  'CRUD.selected': 'selected {{total}} items: ',
  'CRUD.loadMore': 'Load more',
  'CRUD.loadMoreDisableTip': 'No data or last page',
  'CRUD.perPage': 'Per page',
  'CRUD.stat': '{{page}} of {{lastPage}} total: {{total}}.',
  'CRUD.confirmLeaveUnSavedPage':
    'Paging will lose unsaved data, please confirm',
  reload: 'Reload',
  'Pagination.select': '{{count}} items/page',
  'Pagination.goto': 'Go to',
  'Pagination.go': 'GO',
  'Pagination.prev': 'Previous page',
  'Pagination.next': 'Next page',
  'Pagination.totalCount': 'total {{total}} items',
  'Pagination.totalPage': 'total {{lastPage}} pages',
  'Select.placeholder': 'Select',
  'Select.checkAll': 'Check all',
  'Checkboxes.selectAll': 'Select/Deselect All',
  'placeholder.noOption': 'No options',
  'Transfer.available': 'Available',
  'Transfer.selectd': 'Selected',
  'Transfer.searchKeyword': 'Enter keyword',
  'Transfer.configError': 'Config error',
  'Transfer.selectFromLeft': 'Select from the left',
  'Image.configError': 'Can only set one of crop or multiple',
  'Image.crop': 'Crop image',
  'Image.zoomIn': 'Zoom In',
  rotate: 'Rotate',
  cancel: 'Cancel',
  confirm: 'Confirm',
  delete: 'Delete',
  deleteConfirm: 'Are your sure to delete?',
  deleteFailed: 'Delete failed',
  'placeholder.enter': 'Enter',
  'placeholder.empty': '<Empty>',
  'placeholder.noData': 'No data',
  reset: 'Reset',
  save: 'Save',
  saveSuccess: 'Saved successfully',
  saveFailed: 'Save failed',
  'Table.add': 'Add',
  'Copyable.tip': 'Copy',
  'Table.addRow': 'Add row',
  'Table.subAddRow': 'Add sub row',
  'Table.copyRow': 'Copy row',
  'Table.editRow': 'Edit current row',
  'Table.deleteRow': 'Delete current row',
  'Table.editing': 'You should finished editing',
  'Table.operation': 'Operation',
  'Table.valueField': 'Must have valueField',
  'Table.playload': 'Must have playload',
  'Table.dragTip': 'Drag the button on the left to sort',
  'Table.moved': 'There are {{moved}} records changed the order, you can:',
  'Table.modified': 'There are {{modified}} records modified but not submitted, you can:',
  'Table.startSort': 'Click to start sorting',
  'Table.discard': 'Discard',
  'InputTable.uniqueError': 'Column `{{label}}` unique validate failed',
  'pullRefresh.normalText': '',
  'pullRefresh.pullingText': 'Pull down to refresh...',
  'pullRefresh.loosingText': 'Release to refresh...',
  'pullRefresh.loadingText': 'Loading...',
  'pullRefresh.successText': 'Loading success',
  'pullRefresh.completedText': 'No more data',
  'validate.equals': 'value must be $1',
  'validate.equalsField': 'value must be $1',
  'validate.gt': 'Please enter a value greater than $1',
  'validate.isAlpha': 'Please enter letters',
  'validate.isAlphanumeric': 'Please enter letters or numbers',
  'validate.isEmail': 'Email format is incorrect',
  'validate.isFloat': 'Please enter a floating point value',
  'validate.isId': 'Invalid ID card number',
  'validate.isInt': 'Please enter an integer number',
  'validate.isJson': 'Invalid JSON format.',
  'validate.isLength': 'Please make sure the length of contents is $1',
  'validate.isNumeric': 'Please enter a number',
  'validate.isPhoneNumber': 'Invalid phone number',
  'validate.isRequired': 'This is required',
  'validate.isTelNumber': 'Invalid telephone number',
  'validate.isUrl': 'Incorrect URL format',
  'validate.isUrlPath': 'You can only enter letters, numbers, `-` and `_`.',
  'validate.isWords': 'Please enter a word',
  'validate.isZipcode': 'Invalid postal address',
  'validate.lt': 'Please enter a value less than $1',
  'validate.matchRegexp': 'The format is not correct. Please enter content matching `${1|raw}`.',
  'validate.maximum': 'The input value exceeds the maximum value of $1',
  'validate.maxLength': 'Please do not enter more than $1 characters',
  'validate.array.maxLength': 'The number of members cannot exceed $1',
  'validate.minimum': 'The input value is lower than the minimum value of $1',
  'validate.minLength': 'Please enter more, at least $1 characters.',
  'validate.array.minLength': 'Please add more members, at least $1 members',
  'validate.notEmptyString': 'Please do not enter only blank characters',
  'validate.isDateTimeSame': 'Please enter the same date value as $1',
  'validate.isDateTimeBefore': 'Please enter a date value before $1',
  'validate.isDateTimeAfter': 'Please enter a date value after $1',
  'validate.isDateTimeSameOrBefore': 'Please enter a date value that is the same as or before $1',
  'validate.isDateTimeSameOrAfter': 'Please enter a date value that is the same as or after $1',
  'validate.isDateTimeBetween': 'Please enter a date value between $1 and $2',
  'validate.isTimeSame': 'Please enter the same time value as $1',
  'validate.isTimeBefore': 'Please enter a time value before $1',
  'validate.isTimeAfter': 'Please enter a time value after $1',
  'validate.isTimeSameOrBefore': 'Please enter a time value that is the same as or before $1',
  'validate.isTimeSameOrAfter': 'Please enter a time value that is the same as or after $1',
  'validate.isTimeBetween': 'Please enter a time value between $1 and $2',
  'validate.isVariableName': 'Please enter a valid variable name',
})
