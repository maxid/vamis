import type { LocaleConfig } from '@maxid-open/vamis-core'
import { TAG_LOCALE_BASE } from '../display-badge-properties'

export const TAG_EVENT_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Tag.event.close': '关闭',
    'Tag.event.close.description': '点击关闭按钮时触发',
    'Tag.event.data.label': '标签文案',
    'Tag.event.data.data': '事件数据',
  },
  'en-US': {
    'Tag.event.close': 'Close',
    'Tag.event.close.description': 'Triggered when the close button is clicked',
    'Tag.event.data.label': 'Tag label',
    'Tag.event.data.data': 'Event data',
  },
}

export const TAG_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...TAG_LOCALE_BASE['zh-CN'], ...TAG_EVENT_LOCALES['zh-CN'] },
  'en-US': { ...TAG_LOCALE_BASE['en-US'], ...TAG_EVENT_LOCALES['en-US'] },
}
