import type { LocaleConfig } from '@maxid-open/vamis-core'
import {
  SEARCH_BOX_GROUPS,
  SEARCH_BOX_PROPERTY_SPECS,
  createDisplayLocalePair,
} from './text-display-properties'

const base = createDisplayLocalePair('SearchBox', SEARCH_BOX_PROPERTY_SPECS, SEARCH_BOX_GROUPS)

export const SEARCH_BOX_EVENT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'SearchBox.event.search': '搜索',
    'SearchBox.event.search.description': '点击搜索、回车或清空后触发；data 合并当前数据与 name 字段值，preventDefault 阻止后续查询',
    'SearchBox.event.change': '值变化',
    'SearchBox.event.change.description': '输入或程序改值时触发；data.value 为当前字符串，context.nativeEvent 在真实输入时提供原生事件',
    'SearchBox.event.focus': '获取焦点',
    'SearchBox.event.focus.description': '输入框获取焦点时触发；data.value 为当前值，context.nativeEvent 为原生焦点事件',
    'SearchBox.event.blur': '失去焦点',
    'SearchBox.event.blur.description': '输入框失去焦点时触发；data.value 为当前值，context.nativeEvent 为原生焦点事件',
    'SearchBox.event.data.data': '事件数据',
    'SearchBox.event.data.searchDescription': '包含当前数据域及 name（支持点路径）对应字段的字符串值；真实字段名由组件 name 决定',
    'SearchBox.event.data.value': '当前值',
    'SearchBox.event.data.context': '上下文',
    'SearchBox.event.data.nativeEvent': '原生事件对象',
  },
  'en-US': {
    'SearchBox.event.search': 'Search',
    'SearchBox.event.search.description':
      'Triggered by the search button, Enter or clear; data merges current data with the name field value, and preventDefault stops the query',
    'SearchBox.event.change': 'Value change',
    'SearchBox.event.change.description':
      'Triggered on input or programmatic value change; data.value is the current string and context.nativeEvent is provided for real input events',
    'SearchBox.event.focus': 'Focus',
    'SearchBox.event.focus.description':
      'Triggered when the input gains focus; data.value is the current value and context.nativeEvent is the native focus event',
    'SearchBox.event.blur': 'Blur',
    'SearchBox.event.blur.description':
      'Triggered when the input loses focus; data.value is the current value and context.nativeEvent is the native focus event',
    'SearchBox.event.data.data': 'Event data',
    'SearchBox.event.data.searchDescription':
      'Contains current scope data plus the string value at name (dot paths supported); the concrete field name follows the component name',
    'SearchBox.event.data.value': 'Current value',
    'SearchBox.event.data.context': 'Context',
    'SearchBox.event.data.nativeEvent': 'Native event object',
  },
}

export const SEARCH_BOX_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...base['zh-CN'], ...SEARCH_BOX_EVENT_LOCALES['zh-CN'] },
  'en-US': { ...base['en-US'], ...SEARCH_BOX_EVENT_LOCALES['en-US'] },
}
