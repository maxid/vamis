import type { LocaleConfig } from '@maxid-open/vamis-core'
import { CARD_LOCALE_BASE } from './display-card-properties'

export const CARD_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Card.runtime.dragSort': '拖动排序',
  },
  'en-US': {
    'Card.runtime.dragSort': 'Drag to sort',
  },
}

export const CARD_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const CARD_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...CARD_LOCALE_BASE['zh-CN'],
    ...CARD_EXTRA_LOCALES['zh-CN'],
    ...CARD_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...CARD_LOCALE_BASE['en-US'],
    ...CARD_EXTRA_LOCALES['en-US'],
    ...CARD_RUNTIME_LOCALES['en-US'],
  },
}
