import type { LocaleConfig } from '@maxid-open/vamis-core'
import { EACH_LOCALE_BASE } from './display-card-properties'

export const EACH_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const EACH_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Each.style.baseControlClassName': '循环容器样式',
  },
  'en-US': {
    'Each.style.baseControlClassName': 'Each container style',
  },
}

export const EACH_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...EACH_LOCALE_BASE['zh-CN'],
    ...EACH_EXTRA_LOCALES['zh-CN'],
    ...EACH_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...EACH_LOCALE_BASE['en-US'],
    ...EACH_EXTRA_LOCALES['en-US'],
    ...EACH_RUNTIME_LOCALES['en-US'],
  },
}
