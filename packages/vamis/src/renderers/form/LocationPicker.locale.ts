import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { OPTIONS_LOCALES } from '../Options.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('LocationPicker')

export const LOCATION_PICKER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...OPTIONS_LOCALES['zh-CN'],
    ...hostPair.zh,
    'LocationPicker.event.data.data': '事件数据',
    'LocationPicker.event.data.value': '写入字段的新值（UI 清除时为空串）',
    'LocationPicker.event.change': '值变化',
    'LocationPicker.event.change.description': '当前仅 UI 清除按钮（clearable 且有值且未禁用）经 commit → emitChange 派发；payload 为 {...data, value: 空串, [name]: 空串}，context 无 nativeEvent，preventDefault 阻止写表单域。doAction clear/reset/setValue 与 setData 直接 fieldApi.setValue 不派发 change。',
    'LocationPicker.group.basic': '基本',
    'LocationPicker.group.location': '定位占位与清除',
    'LocationPicker.group.value': '初始值与重置',
    'LocationPicker.group.state': '状态',
    'LocationPicker.group.validation': '校验',
    'LocationPicker.property.value': '初始位置值（字符串或对象）',
    'LocationPicker.property.resetValue': '重置回退位置值',
    'LocationPicker.property.onlySelectCurrentLoc': '仅获取当前定位模式占位',
    'LocationPicker.property.getLocationPlaceholder': '获取定位占位文案',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...OPTIONS_LOCALES['en-US'],
    ...hostPair.en,
    'LocationPicker.event.data.data': 'Event data',
    'LocationPicker.event.data.value': 'New field value (empty string on UI clear)',
    'LocationPicker.event.change': 'Change',
    'LocationPicker.event.change.description': 'Currently dispatched only by the UI clear button (clearable with value and not locked) via commit -> emitChange. Payload is {...data, value, [name]} with no nativeEvent; preventDefault blocks writing to the form store. doAction clear/reset/setValue write directly without change.',
    'LocationPicker.group.basic': 'Basic',
    'LocationPicker.group.location': 'Location placeholder & clear',
    'LocationPicker.group.value': 'Initial & reset value',
    'LocationPicker.group.state': 'State',
    'LocationPicker.group.validation': 'Validation',
    'LocationPicker.property.value': 'Initial location value (string or object)',
    'LocationPicker.property.resetValue': 'Reset fallback location value',
    'LocationPicker.property.onlySelectCurrentLoc': 'Current-location-only placeholder branch',
    'LocationPicker.property.getLocationPlaceholder': 'Get-location placeholder text',
  },
}
