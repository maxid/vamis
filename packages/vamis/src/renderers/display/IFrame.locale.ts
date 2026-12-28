import type { LocaleConfig } from '@maxid-open/vamis-core'
import { IFRAME_LOCALE_BASE } from '../display-media-properties'

export const IFRAME_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const IFRAME_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const IFRAME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...IFRAME_LOCALE_BASE['zh-CN'],
    ...IFRAME_EXTRA_LOCALES['zh-CN'],
    ...IFRAME_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...IFRAME_LOCALE_BASE['en-US'],
    ...IFRAME_EXTRA_LOCALES['en-US'],
    ...IFRAME_RUNTIME_LOCALES['en-US'],
  },
}
