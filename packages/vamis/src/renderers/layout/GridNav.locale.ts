import type { LocaleConfig } from '@maxid-open/vamis-core'
import { GRID_NAV_LOCALE_BASE } from '../display-card-properties'

export const GRID_NAV_RUNTIME_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const GRID_NAV_EXTRA_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {},
  'en-US': {},
}

export const GRID_NAV_LOCALES: Record<string, LocaleConfig> = {
  'zh-CN': {
    ...GRID_NAV_LOCALE_BASE['zh-CN'],
    ...GRID_NAV_EXTRA_LOCALES['zh-CN'],
    ...GRID_NAV_RUNTIME_LOCALES['zh-CN'],
  },
  'en-US': {
    ...GRID_NAV_LOCALE_BASE['en-US'],
    ...GRID_NAV_EXTRA_LOCALES['en-US'],
    ...GRID_NAV_RUNTIME_LOCALES['en-US'],
  },
}
