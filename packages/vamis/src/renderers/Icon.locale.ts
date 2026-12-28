import type { LocaleConfig } from '@maxid-open/vamis-core'
import { ICON_LOCALE_BASE } from './display-badge-properties'

export const ICON_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    'Icon.runtime.missing': '没有 icon {{icon}}',
  },
  'en-US': {
    'Icon.runtime.missing': 'No icon {{icon}}',
  },
}

export const ICON_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': { ...ICON_LOCALE_BASE['zh-CN'], ...ICON_RUNTIME_LOCALES['zh-CN'] },
  'en-US': { ...ICON_LOCALE_BASE['en-US'], ...ICON_RUNTIME_LOCALES['en-US'] },
}
