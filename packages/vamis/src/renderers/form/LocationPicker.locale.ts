import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { OPTIONS_LOCALES } from '../Options.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('LocationPicker')

export const LOCATION_PICKER_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'LocationPicker.runtime.unsupportedVendor': '{{vendor}} 地图控件不支持',
    'LocationPicker.runtime.currentLocation': '当前位置',
    'LocationPicker.runtime.loading': '地图加载中...',
    'LocationPicker.runtime.loadFailed': '地图加载失败',
  },
  'en-US': {
    'LocationPicker.runtime.unsupportedVendor': '{{vendor}} map control is not supported',
    'LocationPicker.runtime.currentLocation': 'Current location',
    'LocationPicker.runtime.loading': 'Loading map...',
    'LocationPicker.runtime.loadFailed': 'Failed to load map',
  },
}

export const LOCATION_PICKER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...OPTIONS_LOCALES['zh-CN'],
    ...hostPair.zh,
    'LocationPicker.event.data.data': '事件数据',
    'LocationPicker.event.data.value': '写入字段的新位置值（对象含 address/lng/lat/vendor，清除为空串）',
    'LocationPicker.event.change': '值变化',
    'LocationPicker.event.change.description': '地图选点/搜索结果选择后经 commit → emitChange 派发；UI 清除按钮提交空串；移动端确认时提交草稿。payload 为 {...data, value: 新值, [name]: 新值}（对象值附带 vendor，坐标系按 coordinatesType 转换），context 无 nativeEvent，preventDefault 阻止写表单域。doAction clear/reset/setValue 与 setData 直接 fieldApi.setValue 不派发 change。',
    'LocationPicker.group.basic': '基本',
    'LocationPicker.group.location': '定位占位与清除',
    'LocationPicker.group.map': '地图配置',
    'LocationPicker.group.value': '初始值与重置',
    'LocationPicker.group.state': '状态',
    'LocationPicker.group.validation': '校验',
    'LocationPicker.property.value': '初始位置值（字符串或对象）',
    'LocationPicker.property.resetValue': '重置回退位置值',
    'LocationPicker.property.onlySelectCurrentLoc': '仅允许选择当前定位（隐藏搜索）',
    'LocationPicker.property.getLocationPlaceholder': '获取定位占位文案',
    'LocationPicker.property.vendor': '地图厂商',
    'LocationPicker.property.ak': '地图 ak',
    'LocationPicker.property.coordinatesType': '坐标系类型',
    'LocationPicker.property.autoSelectCurrentLoc': '自动选中当前地理位置',
    'LocationPicker.property.hideViewControl': '隐藏地图控制组件',
    'LocationPicker.option.baidu': '百度地图',
    'LocationPicker.option.gaode': '高德地图（暂不支持）',
    'LocationPicker.option.bd09': 'BD09（百度坐标）',
    'LocationPicker.option.gcj02': 'GCJ02（火星坐标）',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...OPTIONS_LOCALES['en-US'],
    ...hostPair.en,
    'LocationPicker.event.data.data': 'Event data',
    'LocationPicker.event.data.value': 'New location value (object with address/lng/lat/vendor, empty string on clear)',
    'LocationPicker.event.change': 'Change',
    'LocationPicker.event.change.description': 'Dispatched via commit -> emitChange after map click or search result selection; the UI clear button submits an empty string; mobile confirm submits the draft. Payload is {...data, value, [name]} (object values include vendor, coordinates converted by coordinatesType) with no nativeEvent; preventDefault blocks writing to the form store. doAction clear/reset/setValue and setData write directly without change.',
    'LocationPicker.group.basic': 'Basic',
    'LocationPicker.group.location': 'Location placeholder & clear',
    'LocationPicker.group.map': 'Map config',
    'LocationPicker.group.value': 'Initial & reset value',
    'LocationPicker.group.state': 'State',
    'LocationPicker.group.validation': 'Validation',
    'LocationPicker.property.value': 'Initial location value (string or object)',
    'LocationPicker.property.resetValue': 'Reset fallback location value',
    'LocationPicker.property.onlySelectCurrentLoc': 'Only allow current location (hide search)',
    'LocationPicker.property.getLocationPlaceholder': 'Get-location placeholder text',
    'LocationPicker.property.vendor': 'Map vendor',
    'LocationPicker.property.ak': 'Map ak',
    'LocationPicker.property.coordinatesType': 'Coordinate system',
    'LocationPicker.property.autoSelectCurrentLoc': 'Auto select current location',
    'LocationPicker.property.hideViewControl': 'Hide map controls',
    'LocationPicker.option.baidu': 'Baidu Map',
    'LocationPicker.option.gaode': 'Gaode Map (not supported)',
    'LocationPicker.option.bd09': 'BD09',
    'LocationPicker.option.gcj02': 'GCJ02',
  },
}
