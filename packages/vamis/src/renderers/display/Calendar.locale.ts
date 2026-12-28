import type { LocaleConfig } from '@maxid-open/vamis-core'
import { CALENDAR_LOCALE_BASE } from '../display-chart-properties'

export const CALENDAR_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Calendar.event.change': '值变化',
    'Calendar.event.change.description': '点击日期后值变化时触发；data.value 与同名键为提交格式的日期值，无 nativeEvent',
    'Calendar.event.click': '点击日期',
    'Calendar.event.click.description': '点击日期时触发；data.value 与同名键为提交格式的日期值，context.nativeEvent 为原生鼠标事件',
    'Calendar.event.mouseenter': '鼠标移入日期',
    'Calendar.event.mouseenter.description': '鼠标移入日期格时触发；data.value 为日期值，context.nativeEvent 为原生鼠标事件',
    'Calendar.event.mouseleave': '鼠标移出日期',
    'Calendar.event.mouseleave.description': '鼠标移出日期格时触发；data.value 为日期值，context.nativeEvent 为原生鼠标事件',
    'Calendar.event.data.data': '事件数据',
    'Calendar.event.data.value': '日期值（提交格式）',
    'Calendar.action.clear': '清空',
    'Calendar.action.clear.description': '清空当前日历值，override 为空字符串',
    'Calendar.action.reset': '重置',
    'Calendar.action.reset.description': '将值重置为 schema.value / data[name] 的初始值',
    'Calendar.action.setValue': '设置日期值',
    'Calendar.action.setValue.description': '通过 args.value 更新当前日历值（按 valueFormat || format || X 格式化）',
  },
  'en-US': {
    'Calendar.event.change': 'Value change',
    'Calendar.event.change.description':
      'Fired on value change after picking a date; data.value and the same-name key hold the submitted date value and no nativeEvent is provided',
    'Calendar.event.click': 'Date click',
    'Calendar.event.click.description':
      'Fired when a date is clicked; data.value and the same-name key hold the submitted date value and context.nativeEvent is the native mouse event',
    'Calendar.event.mouseenter': 'Date mouse enter',
    'Calendar.event.mouseenter.description':
      'Fired when the mouse enters a date cell; data.value is the date value and context.nativeEvent is the native mouse event',
    'Calendar.event.mouseleave': 'Date mouse leave',
    'Calendar.event.mouseleave.description':
      'Fired when the mouse leaves a date cell; data.value is the date value and context.nativeEvent is the native mouse event',
    'Calendar.event.data.data': 'Event data',
    'Calendar.event.data.value': 'Date value (submitted format)',
    'Calendar.action.clear': 'Clear',
    'Calendar.action.clear.description': 'Clear the current calendar value (override becomes an empty string)',
    'Calendar.action.reset': 'Reset',
    'Calendar.action.reset.description': 'Reset the value to the initial schema.value / data[name]',
    'Calendar.action.setValue': 'Set date value',
    'Calendar.action.setValue.description':
      'Update the current calendar value from args.value (formatted by valueFormat || format || X)',
  },
}

export const CALENDAR_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...CALENDAR_LOCALE_BASE['zh-CN'], ...CALENDAR_EXTRA_LOCALES['zh-CN'] },
  'en-US': { ...CALENDAR_LOCALE_BASE['en-US'], ...CALENDAR_EXTRA_LOCALES['en-US'] },
}
