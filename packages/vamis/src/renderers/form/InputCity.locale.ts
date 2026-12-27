import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { OPTIONS_LOCALES } from '../Options.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('InputCity')

export const INPUT_CITY_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'InputCity.runtime.noResults': '未找到任何结果',
  },
  'en-US': {
    'InputCity.runtime.noResults': 'No results found',
  },
}

export const INPUT_CITY_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...OPTIONS_LOCALES['zh-CN'],
    ...hostPair.zh,
    'InputCity.event.data.data': '事件数据',
    'InputCity.event.data.value': '城市编码字符串或完整省市区街道对象',
    'InputCity.event.change': '值变化',
    'InputCity.event.change.description': '切换省/市/区选项或街道输入框失焦（blur）提交时先经 syncOut 派发 change；payload 仅 value 与 [name]（extractValue 未设时随 joinValues!==false 默认输出编码字符串，否则输出完整省市区街道对象），context 无 nativeEvent，preventDefault 阻止写表单域但本地 state 已先行变更。doAction clear/reset/setValue 直接写值不派发 change。',
    'InputCity.group.basic': '基本',
    'InputCity.group.city': '城市层级设置',
    'InputCity.group.value': '值格式',
    'InputCity.group.state': '状态',
    'InputCity.group.validation': '校验',
    'InputCity.property.value': '初始值（编码或对象）',
    'InputCity.property.resetValue': '重置回退值',
    'InputCity.property.allowCity': '允许选到市',
    'InputCity.property.allowDistrict': '允许选到区/县',
    'InputCity.property.allowStreet': '允许输入街道',
    'InputCity.property.itemClassName': '候选选项类名',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...OPTIONS_LOCALES['en-US'],
    ...hostPair.en,
    'InputCity.event.data.data': 'Event data',
    'InputCity.event.data.value': 'City code string or full province/city/district/street object',
    'InputCity.event.change': 'Change',
    'InputCity.event.change.description': 'Dispatched first by syncOut on province/city/district selection or street input blur. Payload has only value and [name] (code string by default when joinValues !== false, full object when extractValue is false); no nativeEvent. preventDefault blocks writing to the form store, though local state has already updated. doAction clear/reset/setValue write directly without change.',
    'InputCity.group.basic': 'Basic',
    'InputCity.group.city': 'City levels',
    'InputCity.group.value': 'Value format',
    'InputCity.group.state': 'State',
    'InputCity.group.validation': 'Validation',
    'InputCity.property.value': 'Initial value (code or object)',
    'InputCity.property.resetValue': 'Reset fallback value',
    'InputCity.property.allowCity': 'Allow city level',
    'InputCity.property.allowDistrict': 'Allow district level',
    'InputCity.property.allowStreet': 'Allow street input',
    'InputCity.property.itemClassName': 'Option item class',
  },
}
