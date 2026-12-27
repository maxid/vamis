import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { OPTIONS_LOCALES } from '../Options.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('ChainedSelect')

export const CHAINED_SELECT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...OPTIONS_LOCALES['zh-CN'],
    ...hostPair.zh,
    'ChainedSelect.event.data.data': '事件数据',
    'ChainedSelect.event.data.value': '本次选中的级联路径值（joinValues 为拼接字符串，false 时为字符串数组）',
    'ChainedSelect.event.change': '值变化',
    'ChainedSelect.event.change.description': '每级下拉点选选项（pick → write）时先经 runOnEvent 派发；payload 仅含 value 与 [name]（及表单已有数据键），无 options/item，context 无 nativeEvent。preventDefault 同时阻止写表单值与收起当前下拉。doAction clear/reset/setValue 直写不派 change。',
    'ChainedSelect.group.basic': '基本',
    'ChainedSelect.group.optionData': '选项与远程数据源',
    'ChainedSelect.group.value': '值拼接格式',
    'ChainedSelect.group.search': '下拉搜索',
    'ChainedSelect.group.overlay': '弹层与移动端',
    'ChainedSelect.group.state': '状态',
    'ChainedSelect.group.validation': '校验',
    'ChainedSelect.property.value': '初始值（拼接串或数组）',
    'ChainedSelect.property.searchPlaceholder': '搜索框占位文案',
    'ChainedSelect.property.overlay': '移动端弹层高度配置',
    'ChainedSelect.property.popOverContainerSelector': '浮层挂载容器选择器',
    'ChainedSelect.property.mobileUI': '强制移动端滚轮弹层',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...OPTIONS_LOCALES['en-US'],
    ...hostPair.en,
    'ChainedSelect.event.data.data': 'Event data',
    'ChainedSelect.event.data.value': 'Selected cascade path value (joined string when joinValues, string array otherwise)',
    'ChainedSelect.event.change': 'Change',
    'ChainedSelect.event.change.description': 'Dispatched first by write when picking an option at any level; payload has value and [name] (plus existing data keys) without options/item and no nativeEvent. preventDefault blocks both form write and closeMenu. doAction clear/reset/setValue write directly without change.',
    'ChainedSelect.group.basic': 'Basic',
    'ChainedSelect.group.optionData': 'Options & remote source',
    'ChainedSelect.group.value': 'Value joining',
    'ChainedSelect.group.search': 'Dropdown search',
    'ChainedSelect.group.overlay': 'Overlay & mobile',
    'ChainedSelect.group.state': 'State',
    'ChainedSelect.group.validation': 'Validation',
    'ChainedSelect.property.value': 'Initial value (string or array)',
    'ChainedSelect.property.searchPlaceholder': 'Search placeholder',
    'ChainedSelect.property.overlay': 'Mobile overlay height config',
    'ChainedSelect.property.popOverContainerSelector': 'Overlay container selector',
    'ChainedSelect.property.mobileUI': 'Force mobile wheel popup',
  },
}
