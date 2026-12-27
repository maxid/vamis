import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('InputRepeat')

export const INPUT_REPEAT_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Repeat.placeholder': '不重复',
    'Repeat.unsupported': '不支持',
    'Repeat.unit.secondly': '秒',
    'Repeat.unit.minutely': '分',
    'Repeat.unit.hourly': '时',
    'Repeat.unit.daily': '天',
    'Repeat.unit.weekdays': '周中',
    'Repeat.unit.weekly': '周',
    'Repeat.unit.monthly': '月',
    'Repeat.unit.yearly': '年',
  },
  'en-US': {
    'Repeat.placeholder': 'No repeat',
    'Repeat.unsupported': 'Unsupported',
    'Repeat.unit.secondly': 'Second',
    'Repeat.unit.minutely': 'Minute',
    'Repeat.unit.hourly': 'Hour',
    'Repeat.unit.daily': 'Day',
    'Repeat.unit.weekdays': 'Weekday',
    'Repeat.unit.weekly': 'Week',
    'Repeat.unit.monthly': 'Month',
    'Repeat.unit.yearly': 'Year',
  },
}

export const INPUT_REPEAT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'InputRepeat.event.data.data': '事件数据',
    'InputRepeat.event.data.value': '新频率字符串',
    'InputRepeat.event.change': '频率值变化',
    'InputRepeat.event.change.description': '切换周期、拖动次数或 doAction/setData 写值前派发 change；event.data.value 与同名键为新频率字符串（可为空串），context 无 nativeEvent；preventDefault 阻止写入表单域',
    'InputRepeat.group.basic': '基本',
    'InputRepeat.group.frequency': '重复频率设置',
    'InputRepeat.property.value': '默认值（freq:count 格式）',
    'InputRepeat.property.options': '启用周期（逗号分隔字符串或数组）',
    'InputRepeat.property.resetValue': '重置值',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'InputRepeat.event.data.data': 'Event data',
    'InputRepeat.event.data.value': 'New frequency string',
    'InputRepeat.event.change': 'Frequency value change',
    'InputRepeat.event.change.description': 'Fired before write on period switch, count slide, doAction or setData; data.value and same-name key hold the new frequency string (possibly empty), context has no nativeEvent; preventDefault blocks store write',
    'InputRepeat.group.basic': 'Basic',
    'InputRepeat.group.frequency': 'Repeat frequency settings',
    'InputRepeat.property.value': 'Default value (freq:count format)',
    'InputRepeat.property.options': 'Enabled periods (comma-separated string or array)',
    'InputRepeat.property.resetValue': 'Reset value',
  },
}

Object.assign(INPUT_REPEAT_LOCALES['zh-CN'], INPUT_REPEAT_RUNTIME_LOCALES['zh-CN'])
Object.assign(INPUT_REPEAT_LOCALES['en-US'], INPUT_REPEAT_RUNTIME_LOCALES['en-US'])
