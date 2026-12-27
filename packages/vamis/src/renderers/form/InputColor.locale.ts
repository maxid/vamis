import type { LocaleConfig } from '@maxid-open/vamis-core'
import { FORM_ITEM_LOCALES } from '../FormItem.locale'
import { INPUT_TEXT_EVENT_LOCALES } from '../InputText.locale'
import { hostMouseEventLocalePair } from '../host-mouse-events'

const hostPair = hostMouseEventLocalePair('InputColor')

export const INPUT_COLOR_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...FORM_ITEM_LOCALES['zh-CN'],
    ...hostPair.zh,
    'InputColor.group.format': '颜色设置',
    'InputColor.group.popup': '弹层设置',
    'InputColor.property.format': '颜色格式',
    'InputColor.property.format.option.hex': 'HEX',
    'InputColor.property.format.option.hexa': 'HEXA',
    'InputColor.property.format.option.rgb': 'RGB',
    'InputColor.property.format.option.rgba': 'RGBA',
    'InputColor.property.format.option.hsl': 'HSL',
    'InputColor.property.allowCustomColor': '允许自定义颜色',
    'InputColor.property.clearable': '可清除',
    'InputColor.property.presetColors': '预设颜色',
    'InputColor.property.value': '默认颜色',
    'InputColor.property.resetValue': '清除后重置值',
    'InputColor.property.mobileUI': '移动底部弹层',
    'InputColor.property.popOverContainerSelector': '弹层容器选择器',
  },
  'en-US': {
    ...FORM_ITEM_LOCALES['en-US'],
    ...hostPair.en,
    'InputColor.group.format': 'Color settings',
    'InputColor.group.popup': 'Popup settings',
    'InputColor.property.format': 'Color format',
    'InputColor.property.format.option.hex': 'HEX',
    'InputColor.property.format.option.hexa': 'HEXA',
    'InputColor.property.format.option.rgb': 'RGB',
    'InputColor.property.format.option.rgba': 'RGBA',
    'InputColor.property.format.option.hsl': 'HSL',
    'InputColor.property.allowCustomColor': 'Allow custom color',
    'InputColor.property.clearable': 'Clearable',
    'InputColor.property.presetColors': 'Preset colors',
    'InputColor.property.value': 'Default color',
    'InputColor.property.resetValue': 'Reset value on clear',
    'InputColor.property.mobileUI': 'Mobile bottom popup',
    'InputColor.property.popOverContainerSelector': 'Popup container selector',
  },
}

export const INPUT_COLOR_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'InputColor.runtime.placeholder': '请选择颜色',
    'InputText.runtime.clear': INPUT_TEXT_EVENT_LOCALES['zh-CN']['InputText.runtime.clear'],
  },
  'en-US': {
    'InputColor.runtime.placeholder': 'Select color',
    'InputText.runtime.clear': INPUT_TEXT_EVENT_LOCALES['en-US']['InputText.runtime.clear'],
  },
}

Object.assign(INPUT_COLOR_LOCALES['zh-CN'], INPUT_COLOR_RUNTIME_LOCALES['zh-CN'])
Object.assign(INPUT_COLOR_LOCALES['en-US'], INPUT_COLOR_RUNTIME_LOCALES['en-US'])
