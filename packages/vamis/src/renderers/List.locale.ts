import type { LocaleConfig } from '@maxid-open/vamis-core'
import { LIST_LOCALE_BASE } from './display-card-properties'

export const LIST_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'List.runtime.modifiedTip': '当前有 {{count}} 条记录修改了内容, 但并没有提交。请选择:',
    'List.runtime.orderTip': '当前有记录修改了顺序, 但并没有提交。请选择:',
    'List.runtime.submit': '提交',
    'List.runtime.discard': '放弃',
    'List.runtime.dragTip': '请拖动左边的按钮进行排序',
    'List.runtime.dragSort': '拖动排序',
  },
  'en-US': {
    'List.runtime.modifiedTip': '{{count}} record(s) have unsaved changes. Choose:',
    'List.runtime.orderTip': 'The order of records has unsaved changes. Choose:',
    'List.runtime.submit': 'Submit',
    'List.runtime.discard': 'Discard',
    'List.runtime.dragTip': 'Drag the left buttons to reorder',
    'List.runtime.dragSort': 'Drag to sort',
  },
}

export const LIST_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'List.event.itemClick': '行点击',
    'List.event.itemClick.description':
      '点击列表项时派发（需配置 onEvent.itemClick，优先于 itemAction）；data.item 含 data/index、data.index 为行索引并带原生鼠标事件',
    'List.event.data.data': '事件数据',
    'List.event.data.item': '当前项',
    'List.event.data.itemData': '当前行数据',
    'List.event.data.itemIndex': '当前项索引',
    'List.event.data.index': '行索引',
    'List.action.select': '设置选中项',
    'List.action.select.description': '按 args.index（逗号分隔索引）或 args.condition（行条件）选中列表项',
    'List.action.selectAll': '全选',
    'List.action.selectAll.description': '选中全部列表项',
    'List.action.clearAll': '清空选中',
    'List.action.clearAll.description': '清空选中项',
    'List.action.initDrag': '开启拖拽排序',
    'List.action.initDrag.description': '进入拖拽排序模式并保存当前顺序快照',
    'List.action.cancelDrag': '放弃拖拽排序',
    'List.action.cancelDrag.description': '退出拖拽排序模式',
    'List.action.setValue': '更新数据',
    'List.action.setValue.description': '按 args.value/replace/index/condition 更新行或整体替换行集合',
    'List.action.submitQuickEdit': '提交快速编辑',
    'List.action.submitQuickEdit.description': '提交快速编辑行并触发内部 quickEditSubmit 事件',
  },
  'en-US': {
    'List.event.itemClick': 'Item click',
    'List.event.itemClick.description':
      'Fired when a list item is clicked (requires onEvent.itemClick and takes priority over itemAction); data.item carries data/index, data.index is the row index, with the native mouse event',
    'List.event.data.data': 'Event data',
    'List.event.data.item': 'Current item',
    'List.event.data.itemData': 'Current row',
    'List.event.data.itemIndex': 'Item index',
    'List.event.data.index': 'Row index',
    'List.action.select': 'Select items',
    'List.action.select.description':
      'Select list items by args.index (comma separated) or args.condition (row condition)',
    'List.action.selectAll': 'Select all',
    'List.action.selectAll.description': 'Select every list item',
    'List.action.clearAll': 'Clear selection',
    'List.action.clearAll.description': 'Clear the selected items',
    'List.action.initDrag': 'Start drag sorting',
    'List.action.initDrag.description': 'Enter drag sorting mode and snapshot the current order',
    'List.action.cancelDrag': 'Cancel drag sorting',
    'List.action.cancelDrag.description': 'Leave drag sorting mode',
    'List.action.setValue': 'Update data',
    'List.action.setValue.description':
      'Update rows by args.value/replace/index/condition or replace the whole row set',
    'List.action.submitQuickEdit': 'Submit quick edit',
    'List.action.submitQuickEdit.description':
      'Submit quick-edited rows and fire the internal quickEditSubmit event',
  },
}

export const LIST_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...LIST_LOCALE_BASE['zh-CN'],
    ...LIST_EXTRA_LOCALES['zh-CN'],
    ...LIST_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...LIST_LOCALE_BASE['en-US'],
    ...LIST_EXTRA_LOCALES['en-US'],
    ...LIST_RUNTIME_LOCALES['en-US'],
  },
}
