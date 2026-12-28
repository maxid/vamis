import type { LocaleConfig } from '@maxid-open/vamis-core'
import { SLIDER_LOCALE_BASE } from '../display-chart-properties'

export const SLIDER_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Slider.event.leftShow': '左侧内容展开',
    'Slider.event.leftShow.description': '左侧内容出现时触发；payload 为当前数据域',
    'Slider.event.leftHide': '左侧内容隐藏',
    'Slider.event.leftHide.description': '左侧内容隐藏时触发；payload 为当前数据域',
    'Slider.event.rightShow': '右侧内容展开',
    'Slider.event.rightShow.description': '右侧内容出现时触发；payload 为当前数据域',
    'Slider.event.rightHide': '右侧内容隐藏',
    'Slider.event.rightHide.description': '右侧内容隐藏时触发；payload 为当前数据域',
    'Slider.event.data.data': '事件数据',
  },
  'en-US': {
    'Slider.event.leftShow': 'Left content show',
    'Slider.event.leftShow.description': 'Fired when the left content appears; payload is the current data scope',
    'Slider.event.leftHide': 'Left content hide',
    'Slider.event.leftHide.description': 'Fired when the left content hides; payload is the current data scope',
    'Slider.event.rightShow': 'Right content show',
    'Slider.event.rightShow.description': 'Fired when the right content appears; payload is the current data scope',
    'Slider.event.rightHide': 'Right content hide',
    'Slider.event.rightHide.description': 'Fired when the right content hides; payload is the current data scope',
    'Slider.event.data.data': 'Event data',
  },
}

export const SLIDER_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...SLIDER_LOCALE_BASE['zh-CN'], ...SLIDER_EXTRA_LOCALES['zh-CN'] },
  'en-US': { ...SLIDER_LOCALE_BASE['en-US'], ...SLIDER_EXTRA_LOCALES['en-US'] },
}
