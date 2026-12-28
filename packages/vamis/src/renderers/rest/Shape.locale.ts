import type { LocaleConfig } from '@maxid-open/vamis-core'
import { SHAPE_LOCALE_BASE } from '../display-chart-properties'

export const SHAPE_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Shape.event.click': '点击',
    'Shape.event.click.description': '点击图形时触发；payload 为当前数据域，context.nativeEvent 为原生鼠标事件',
    'Shape.event.data.data': '事件数据',
  },
  'en-US': {
    'Shape.event.click': 'Click',
    'Shape.event.click.description':
      'Fired when the shape is clicked; payload is the current data scope and context.nativeEvent is the native mouse event',
    'Shape.event.data.data': 'Event data',
  },
}

export const SHAPE_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...SHAPE_LOCALE_BASE['zh-CN'], ...SHAPE_EXTRA_LOCALES['zh-CN'] },
  'en-US': { ...SHAPE_LOCALE_BASE['en-US'], ...SHAPE_EXTRA_LOCALES['en-US'] },
}
